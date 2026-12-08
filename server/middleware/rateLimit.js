// In-memory sliding-window rate limiter for authentication routes.
// Limits brute-force password guessing and mass account creation per IP / email.

const buckets = new Map();
let lastSweep = 0;

function sweep(now) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) buckets.delete(key);
  }
}

export function clientIp(req) {
  return String(req.ip || req.socket?.remoteAddress || "unknown");
}

export function createRateLimiter({ windowMs, max, keyOf, message }) {
  return function rateLimit(req, res, next) {
    const now = Date.now();
    sweep(now);
    const key = keyOf(req);
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({ message });
    }
    next();
  };
}

const loginIpKey = (req) => `login:ip:${clientIp(req)}`;
const loginAcctKey = (req) => {
  const raw = req.body?.userId ?? req.body?.email;
  const id = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return `login:acct:${clientIp(req)}:${id}`;
};

const ipLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 30,
  keyOf: loginIpKey,
  message: "Too many login attempts from this device. Please wait a few minutes and try again.",
});

const accountLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 8,
  keyOf: loginAcctKey,
  message: "Too many login attempts for this account. Please wait a few minutes and try again.",
});

export function loginRateLimiter(req, res, next) {
  ipLimiter(req, res, (err) => {
    if (err) return next(err);
    accountLimiter(req, res, next);
  });
}

export function clearLoginLimit(req) {
  buckets.delete(loginAcctKey(req));
}

export const registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 20,
  keyOf: (req) => `register:${clientIp(req)}`,
  message: "Too many registration attempts. Please wait a few minutes and try again.",
});

export const resetRateLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 10,
  keyOf: (req) => `reset:${clientIp(req)}`,
  message: "Too many password reset attempts. Please wait a few minutes and try again.",
});
