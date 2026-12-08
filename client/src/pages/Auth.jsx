import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, API_BASE } from "../api.js";
import { useAuth } from "../App.jsx";
import logo from "../assets/logo.png";

export default function Auth() {
  const { login } = useAuth();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState("login"); // "login" | "register" | "forgot" | "reset"
  const [form, setForm] = useState({ name: "", email: "", password: "", code: "", confirmPassword: "" });
  const [error, setError] = useState(() => searchParams.get("error") || "");
  const [notice, setNotice] = useState("");
  const [devCode, setDevCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [googleEnabled, setGoogleEnabled] = useState(true);
  const [busy, setBusy] = useState(false);

  const setField = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    api("/auth/providers")
      .then((p) => {
        if (typeof p?.google === "boolean") setGoogleEnabled(p.google);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  async function submitAuth(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const id = form.email.trim();
      const body =
        mode === "register"
          ? { name: form.name.trim(), userId: id, email: id, password: form.password }
          : { userId: id, email: id, password: form.password };
      const { token, user } = await api(`/auth/${mode}`, { method: "POST", body });
      login(token, user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function requestReset(e) {
    e?.preventDefault?.();
    setError("");
    setNotice("");
    setDevCode("");
    setBusy(true);
    try {
      const res = await api("/auth/forgot-password", {
        method: "POST",
        body: { email: form.email.trim() },
      });
      if (res?.devCode) setDevCode(res.devCode);
      setResendCooldown(60);
      setMode("reset");
      setNotice("If an account exists for that email, a 6-digit reset code was sent.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReset(e) {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: { email: form.email.trim(), code: form.code.trim(), password: form.password },
      });
      setDevCode("");
      setForm((f) => ({ ...f, password: "", confirmPassword: "", code: "" }));
      setMode("login");
      setNotice("Password reset successful. Log in with your new password.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next) {
    setMode(next);
    setError("");
    setNotice("");
    setDevCode("");
  }

  function startGoogleAuth() {
    if (!googleEnabled) {
      setError("Google sign-in is not configured on the server yet (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env).");
      return;
    }
    window.location.href = `${API_BASE}/api/auth/google`;
  }

  const isResetFlow = mode === "forgot" || mode === "reset";

  return (
    <div className="app" style={{ display: "flex", flexDirection: "column", justifyContent: "center", minHeight: "100vh", paddingBottom: 16 }}>
      <div className="center" style={{ marginBottom: 32 }}>
        <img src={logo} alt="" width="88" height="88" style={{ display: "block", margin: "0 auto 8px" }} />
        <h1>CalSnap</h1>
        <p className="muted" style={{ marginTop: 6 }}>Snap a photo. Know your calories.</p>
      </div>

      {!isResetFlow ? (
        <div className="tabs" style={{ marginBottom: 18 }}>
          <button className={mode === "login" ? "active" : ""} onClick={() => switchMode("login")}>Log in</button>
          <button className={mode === "register" ? "active" : ""} onClick={() => switchMode("register")}>Sign up</button>
        </div>
      ) : (
        <div className="row between" style={{ marginBottom: 14 }}>
          <button type="button" className="btn secondary sm" onClick={() => switchMode("login")}>
            ← Back to log in
          </button>
          <span className="small muted" style={{ fontWeight: 600 }}>Reset password</span>
        </div>
      )}

      {notice && <div className="card small" style={{ marginBottom: 12, color: "var(--good)" }}>{notice}</div>}

      {!isResetFlow && (
        <form className="stack" onSubmit={submitAuth}>
          {mode === "register" && (
            <>
              <p className="small muted" style={{ margin: 0 }}>
                Create a CalAI account with any User id (e.g. razan123 or name@gmail.com) and password.
              </p>
              <input
                className="input"
                placeholder="Your name"
                value={form.name}
                onChange={setField("name")}
                required
                autoComplete="name"
                disabled={busy}
              />
            </>
          )}
          <input
            className="input"
            type="text"
            placeholder="User id"
            value={form.email}
            onChange={setField("email")}
            required
            autoComplete="username"
            disabled={busy}
          />
          <input
            className="input"
            type="password"
            placeholder={mode === "register" ? "Password (min 6 chars)" : "Password"}
            value={form.password}
            onChange={setField("password")}
            required
            minLength={6}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            disabled={busy}
          />
          {mode === "login" && (
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: -4 }}>
              <button
                type="button"
                className="small muted"
                style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline" }}
                onClick={() => {
                  setForm((f) => ({ ...f, password: "", code: "", confirmPassword: "" }));
                  switchMode("forgot");
                }}
              >
                Forgot password?
              </button>
            </div>
          )}
          {error && <div className="error">{error}</div>}
          <button className="btn" disabled={busy}>
            {busy ? <div className="spinner" /> : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
      )}

      {mode === "forgot" && (
        <form className="stack" onSubmit={requestReset}>
          <p className="small muted" style={{ margin: 0 }}>
            Enter your account email and we&apos;ll send a 6-digit password reset code.
          </p>
          <input
            className="input"
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={setField("email")}
            required
            autoComplete="email"
            disabled={busy}
          />
          {error && <div className="error">{error}</div>}
          <button className="btn" disabled={busy || !form.email.trim()}>
            {busy ? <div className="spinner" /> : "Send reset code"}
          </button>
        </form>
      )}

      {mode === "reset" && (
        <form className="stack" onSubmit={submitReset}>
          <p className="small muted" style={{ margin: 0 }}>
            Enter the 6-digit code for <strong>{form.email}</strong> and choose a new password.
          </p>
          {devCode && (
            <div className="card small" style={{ color: "var(--muted)" }}>
              Dev mode (no email service configured): use code <strong>{devCode}</strong>
            </div>
          )}
          <input
            className="input"
            type="text"
            placeholder="6-digit code"
            value={form.code}
            onChange={setField("code")}
            required
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            style={{ textAlign: "center", letterSpacing: 6, fontSize: 20 }}
            disabled={busy}
          />
          <input
            className="input"
            type="password"
            placeholder="New password (min 6 chars)"
            value={form.password}
            onChange={setField("password")}
            required
            minLength={6}
            autoComplete="new-password"
            disabled={busy}
          />
          <input
            className="input"
            type="password"
            placeholder="Confirm new password"
            value={form.confirmPassword}
            onChange={setField("confirmPassword")}
            required
            minLength={6}
            autoComplete="new-password"
            disabled={busy}
          />
          {error && <div className="error">{error}</div>}
          <button className="btn" disabled={busy || form.code.trim().length !== 6 || form.password.length < 6}>
            {busy ? <div className="spinner" /> : "Reset password"}
          </button>
          <button type="button" className="btn secondary sm" onClick={requestReset} disabled={resendCooldown > 0 || busy}>
            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
          </button>
        </form>
      )}

      {!isResetFlow && (
        <>
          <div className="divider" style={{ margin: "20px 0", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
            <span className="small muted">or</span>
            <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
          </div>

          <button className="btn secondary" onClick={startGoogleAuth} disabled={busy}>
            <svg width="20" height="20" viewBox="0 0 24 24" style={{ marginRight: 10 }}>
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>
        </>
      )}
    </div>
  );
}
