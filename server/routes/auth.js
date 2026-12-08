import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import passport from "passport";
import User, { clientPlatform } from "../models/User.js";
import VerificationCode from "../models/VerificationCode.js";
import { requireAuth, getJwtSecret, isAdminClient } from "../middleware/auth.js";
import { clearLoginLimit, loginRateLimiter, registerRateLimiter, resetRateLimiter } from "../middleware/rateLimit.js";
import { computeGoals } from "../utils/goals.js";
import { wrap } from "../utils/wrap.js";
import { deleteUserAndData } from "../utils/deleteUser.js";
import { sendVerificationEmail } from "../utils/email.js";
import { isGoogleConfigured } from "../utils/googleOAuth.js";

const router = Router();
const sign = (user) => jwt.sign({ id: user._id }, getJwtSecret(), { expiresIn: "30d" });
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Any custom CalAI User ID (username or email-shaped), 3-64 chars, no spaces
const USER_ID_RE = /^[a-z0-9._@-]{3,64}$/i;
const PROFILE_NUMS = {
  age: [10, 120],
  heightCm: [50, 280],
  weightKg: [15, 500],
  targetWeightKg: [15, 500],
};
const CODE_LENGTH = 6;
const CODE_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;

function generateCode() {
  return Math.floor(10 ** (CODE_LENGTH - 1) + Math.random() * 9 * 10 ** (CODE_LENGTH - 1)).toString();
}

async function createVerificationCode(email, purpose) {
  const code = generateCode();
  const expiresAt = new Date(Date.now() + CODE_TTL_MIN * 60 * 1000);
  await VerificationCode.findOneAndUpdate(
    { email, purpose },
    { code, expiresAt, attempts: 0 },
    { upsert: true, returnDocument: "after" }
  );
  return code;
}

async function verifyCode(email, code, purpose) {
  const doc = await VerificationCode.findOne({ email, purpose });
  if (!doc) return { valid: false, message: "Code expired or not found" };
  if (doc.expiresAt <= new Date()) {
    await VerificationCode.deleteOne({ _id: doc._id });
    return { valid: false, message: "Code expired. Request a new code." };
  }
  if (doc.attempts >= MAX_ATTEMPTS) {
    await VerificationCode.deleteOne({ email, purpose });
    return { valid: false, message: "Too many attempts. Request a new code." };
  }
  if (doc.code !== code) {
    doc.attempts += 1;
    await doc.save();
    return { valid: false, message: "Invalid code" };
  }
  // Mark as verified instead of deleting - allows register to check
  doc.verified = true;
  await doc.save();
  return { valid: true };
}

// Stamp login stats. lastActiveAt tracks app usage only (excluding admin dashboard views).
async function recordLogin(user, req) {
  const now = new Date();
  user.lastLoginAt = now;
  if (!isAdminClient(req)) user.lastActiveAt = now;
  user.loginCount = (user.loginCount || 0) + 1;
  await user.save();
}

// ---- Registration (custom CalAI User ID + password, no email verification) ----

router.post(
  "/register",
  registerRateLimiter,
  wrap(async (req, res) => {
    const { name, userId, email, password } = req.body || {};
    const rawId = userId ?? email;
    if (typeof rawId !== "string" || typeof password !== "string" || (name !== undefined && typeof name !== "string"))
      return res.status(400).json({ message: "Name, User id and password must be text" });
    const cleanId = rawId.trim().toLowerCase();
    const cleanName = (typeof name === "string" && name.trim()) || cleanId.split("@")[0];
    if (!cleanName || !cleanId || !password)
      return res.status(400).json({ message: "User id and password are required" });
    if (!USER_ID_RE.test(cleanId))
      return res.status(400).json({ message: "User id must be 3-64 characters (letters, numbers, ., _, -, @, no spaces)" });
    if (password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    const existing = await User.findOne({ email: cleanId });
    if (existing) {
      return res.status(409).json({
        message:
          !existing.password && existing.googleId
            ? "An account with this User id already exists. Continue with Google to sign in."
            : "This User id is already taken",
      });
    }

    let user;
    try {
      user = await User.create({
        name: cleanName,
        email: cleanId,
        password: await bcrypt.hash(password, 10),
        signupPlatform: clientPlatform(req),
        emailVerified: true,
        authProviders: ["email"],
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({ message: "This User id is already taken" });
      }
      throw err;
    }
    await recordLogin(user, req);
    res.status(201).json({ token: sign(user), user });
  })
);

// ---- Login ----

router.post(
  "/login",
  loginRateLimiter,
  wrap(async (req, res) => {
    const { userId, email, password = "" } = req.body || {};
    const rawId = userId ?? email ?? "";
    if (typeof rawId !== "string" || typeof password !== "string")
      return res.status(400).json({ message: "User id and password must be text" });
    const cleanId = rawId.trim();
    if (!cleanId || !password)
      return res.status(400).json({ message: "User id and password are required" });

    const query = mongoose.isValidObjectId(cleanId) ? { _id: cleanId } : { email: cleanId.toLowerCase() };
    const user = await User.findOne(query);
    if (!user) return res.status(401).json({ message: "Wrong user id or password" });
    if (!user.password) {
      return res.status(401).json({ message: "This account uses Google sign-in. Click Continue with Google." });
    }
    if (!(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: "Wrong user id or password" });
    if (user.disabled) return res.status(403).json({ message: "This account has been disabled." });

    if (!Array.isArray(user.authProviders) || !user.authProviders.includes("email")) {
      user.authProviders = [...(user.authProviders || []), "email"];
    }
    clearLoginLimit(req);
    await recordLogin(user, req);
    res.json({ token: sign(user), user });
  })
);

// ---- Get current user ----

router.get(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  })
);

// ---- Delete account ----

router.delete(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    const { password = "", confirm = "" } = req.body || {};
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.password) {
      if (typeof password !== "string" || !password)
        return res.status(400).json({ message: "Enter your password to delete your account" });
      if (!(await bcrypt.compare(password, user.password)))
        return res.status(401).json({ message: "Wrong password", code: "wrong_password" });
    } else {
      const ok = String(confirm || password).trim().toUpperCase() === "DELETE";
      if (!ok) return res.status(400).json({ message: "Type DELETE to confirm account deletion" });
    }
    await deleteUserAndData(user._id);
    res.json({ ok: true });
  })
);

// ---- Profile & Goals ----

router.put(
  "/profile",
  requireAuth,
  wrap(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    const p = req.body?.profile;
    if (p && typeof p === "object") {
      for (const f of ["gender", "activity", "goal"]) {
        if (p[f] !== undefined && p[f] !== "") user.profile[f] = p[f];
      }
      for (const [f, [min, max]] of Object.entries(PROFILE_NUMS)) {
        if (p[f] === undefined || p[f] === "") continue;
        const v = Number(p[f]);
        if (!Number.isFinite(v) || v < min || v > max)
          return res.status(400).json({ message: `Enter a valid ${f}` });
        user.profile[f] = v;
      }
    }
    if (typeof req.body?.name === "string" && req.body.name.trim()) user.name = req.body.name.trim();

    if (!user.onboarded && (!user.profile.age || !user.profile.heightCm || !user.profile.weightKg)) {
      return res.status(400).json({ message: "Age, height and weight are required" });
    }

    const goals = computeGoals(user.profile);
    if (goals) user.goals = { ...goals, steps: user.goals?.steps ?? 10000, water: user.goals?.water ?? 2500 };

    if (!user.onboarded && user.profile.weightKg) {
      const today = DATE_RE.test(req.body?.today || "") ? req.body.today : new Date().toISOString().slice(0, 10);
      user.weights.push({ date: today, kg: user.profile.weightKg });
    }
    user.onboarded = true;
    await user.save();
    res.json(user);
  })
);

router.put(
  "/goals",
  requireAuth,
  wrap(async (req, res) => {
    const user = await User.findById(req.userId);
    for (const k of ["calories", "protein", "carbs", "fat", "steps", "water"]) {
      const raw = req.body[k];
      if (raw === "" || raw == null) continue;
      const v = Number(raw);
      if (Number.isFinite(v) && v >= (k === "calories" || k === "steps" || k === "water" ? 1 : 0)) user.goals[k] = Math.round(v);
    }
    await user.save();
    res.json(user);
  })
);

router.post(
  "/weight",
  requireAuth,
  wrap(async (req, res) => {
    const kg = Number(req.body?.kg);
    const date = req.body?.date;
    if (!Number.isFinite(kg) || kg <= 0 || !DATE_RE.test(String(date || "")))
      return res.status(400).json({ message: "Enter a valid weight and date" });
    const user = await User.findById(req.userId);
    const existing = user.weights.find((w) => w.date === date);
    if (existing) existing.kg = kg;
    else user.weights.push({ date, kg });
    user.weights.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    user.profile.weightKg = kg;
    await user.save();
    res.json(user);
  })
);

// ---- Google OAuth ----

function appBase(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.RENDER_EXTERNAL_URL) return process.env.RENDER_EXTERNAL_URL.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    const proto = String(req.headers["x-forwarded-proto"] || req.protocol).split(",")[0].trim();
    return `${proto}://${req.get("host")}`;
  }
  return "http://localhost:5173";
}

// GET /api/auth/providers -> tells the client which OAuth providers are configured
router.get("/providers", (_req, res) => {
  res.json({ google: isGoogleConfigured() });
});

// GET /api/auth/google - Start Google OAuth flow
router.get("/google", (req, res, next) => {
  if (!isGoogleConfigured()) {
    return res.redirect(
      `${appBase(req)}/auth?error=${encodeURIComponent("Google sign-in is not configured on the server (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env).")}`
    );
  }
  return passport.authenticate("google", { scope: ["profile", "email"], session: false })(req, res, next);
});

// GET /api/auth/google/callback - Google OAuth callback
router.get(
  "/google/callback",
  (req, res, next) => {
    if (!isGoogleConfigured()) {
      return res.redirect(`${appBase(req)}/auth?error=${encodeURIComponent("Google sign-in is not configured on the server.")}`);
    }
    return passport.authenticate("google", {
      session: false,
      failureRedirect: `${appBase(req)}/auth?error=${encodeURIComponent("Google authentication failed")}`,
    })(req, res, next);
  },
  wrap(async (req, res) => {
    const user = req.user;
    if (!user) {
      return res.redirect(`${appBase(req)}/auth?error=${encodeURIComponent("Google authentication failed")}`);
    }
    if (user.disabled) {
      return res.redirect(`${appBase(req)}/auth?error=${encodeURIComponent("This account has been disabled.")}`);
    }
    await recordLogin(user, req);
    const token = sign(user);
    res.redirect(`${appBase(req)}/auth/callback?token=${encodeURIComponent(token)}`);
  })
);

// GET /api/auth/google/failure - OAuth failure
router.get("/google/failure", (req, res) => {
  res.redirect(`${appBase(req)}/auth?error=${encodeURIComponent("Google authentication failed")}`);
});

// POST /api/auth/link-google - Link Google to existing account (requires auth)
router.post(
  "/link-google",
  requireAuth,
  wrap(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.googleId) return res.status(400).json({ message: "Google already linked" });

    res.json({ message: "Continue with Google using the same email address to link your Google account." });
  })
);

// ---- Password Reset ----

router.post(
  "/forgot-password",
  resetRateLimiter,
  wrap(async (req, res) => {
    const { email, userId } = req.body || {};
    const rawId = userId ?? email;
    if (typeof rawId !== "string" || !rawId.includes("@"))
      return res.status(400).json({ message: "Password reset by email is only available when your User id is an email address." });
    const cleanEmail = rawId.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      // Don't reveal if email exists
      return res.json({ message: "If the email exists, a reset code was sent" });
    }
    if (user.disabled) return res.status(403).json({ message: "This account has been disabled." });
    if (!user.password) {
      return res.status(400).json({ message: "This account uses Google sign-in. No password to reset." });
    }
    const code = await createVerificationCode(cleanEmail, "password-reset");
    const sent = await sendVerificationEmail({ to: cleanEmail, code, purpose: "password-reset" });
    res.json({
      message: "If the email exists, a reset code was sent",
      ...(sent?.devCode ? { devCode: sent.devCode } : {}),
    });
  })
);

router.post(
  "/reset-password",
  resetRateLimiter,
  wrap(async (req, res) => {
    const { email, code, password } = req.body || {};
    if (typeof email !== "string" || typeof code !== "string" || typeof password !== "string")
      return res.status(400).json({ message: "Email, code and new password required" });
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();
    if (!cleanEmail || !cleanCode || !password)
      return res.status(400).json({ message: "Email, code and new password required" });
    if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters" });

    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(400).json({ message: "Invalid or expired reset code" });
    if (user.disabled) return res.status(403).json({ message: "This account has been disabled." });

    const result = await verifyCode(cleanEmail, cleanCode, "password-reset");
    if (!result.valid) return res.status(400).json({ message: result.message });

    user.password = await bcrypt.hash(password, 10);
    if (!Array.isArray(user.authProviders) || !user.authProviders.includes("email")) {
      user.authProviders = [...(user.authProviders || []), "email"];
    }
    await user.save();
    await VerificationCode.deleteOne({ email: cleanEmail, purpose: "password-reset" });
    res.json({ message: "Password reset successful" });
  })
);

export default router;