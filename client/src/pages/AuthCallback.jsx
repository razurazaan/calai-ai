import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { API_BASE, CLIENT } from "../api.js";
import { useAuth } from "../App.jsx";
import logo from "../assets/logo.png";

export default function AuthCallback() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const error = searchParams.get("error");
  const loginRef = useRef(login);
  loginRef.current = login;

  useEffect(() => {
    if (error) {
      navigate(`/auth?error=${encodeURIComponent(error)}`, { replace: true });
      return;
    }
    if (!token) {
      navigate("/auth?error=No+token+received", { replace: true });
      return;
    }
    let cancelled = false;
    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "X-Client": CLIENT },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?._id) throw new Error(data?.message || "Invalid token");
        return data;
      })
      .then((user) => {
        if (cancelled) return;
        loginRef.current(token, user);
        navigate("/", { replace: true });
      })
      .catch((err) => {
        if (cancelled) return;
        navigate(`/auth?error=${encodeURIComponent(err.message || "Invalid token")}`, { replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [token, error, navigate]);

  return (
    <div className="app" style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
      <div className="center">
        <img src={logo} alt="" width="88" height="88" style={{ display: "block", margin: "0 auto 16px" }} />
        <div className="spinner" />
        <p className="muted" style={{ marginTop: 16 }}>Completing sign in...</p>
      </div>
    </div>
  );
}