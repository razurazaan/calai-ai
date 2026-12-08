import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, download } from "../api.js";
import { useAuth } from "../App.jsx";
import { fmt } from "./charts.jsx";
import { AccountStatusBadge, Loading, Pager, PlanBadge, ProviderBadges, Tile, dateOnly, dateTime, shortPlatform, timeAgo, useApi } from "./shared.jsx";

export default function Users() {
  const { user: me } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const sort = params.get("sort") || "lastActive";
  const status = params.get("status") || "";
  const platform = params.get("platform") || "";
  const provider = params.get("provider") || "";
  const page = Number(params.get("page")) || 1;
  const navigate = useNavigate();

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== "page") next.delete("page");
    setParams(next, { replace: true });
  };

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => q !== (params.get("q") || "") && set("q", q), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const qs = new URLSearchParams({
    sort,
    page,
    ...(status && { status }),
    ...(platform && { platform }),
    ...(provider && { provider }),
    ...(params.get("q") && { q: params.get("q") }),
  });
  const { data, error, loading, reload } = useApi(`/admin/users?${qs}`);
  const [dlError, setDlError] = useState("");
  const [busyId, setBusyId] = useState("");

  async function toggleStatus(e, u) {
    e.stopPropagation();
    setDlError("");
    setBusyId(u._id);
    try {
      await api(`/admin/users/${u._id}`, { method: "PATCH", body: { disabled: !u.disabled } });
      reload();
    } catch (err) {
      setDlError(err.message);
    } finally {
      setBusyId("");
    }
  }

  const s = data?.summary;

  return (
    <div className="stack" style={{ gap: 16 }}>
      {s && (
        <div className="admin-grid tiles">
          <Tile label="Total registered users" value={fmt(s.totalRegistered)} sub={`${fmt(s.activeAccounts)} active accounts`} />
          <Tile label="Active users (7d)" value={fmt(s.activeUsers)} sub={`${fmt(s.activeUsers24h)} active in last 24h`} />
          <Tile label="New registrations (7d)" value={fmt(s.newRegistrations7d)} sub={`${fmt(s.newRegistrations30d)} in last 30 days`} />
        </div>
      )}

      <div className="card">
        <div className="row between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <div>
            <h2>User management</h2>
            <div className="small muted">Account IDs, User IDs, registration dates, last logins, login counts, auth methods and status</div>
          </div>
          {data && <div className="small muted">{fmt(data.total)} matching users</div>}
        </div>

        <div className="toolbar">
          <input className="input grow" placeholder="Search User id, name or account ID…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input" value={status} onChange={(e) => set("status", e.target.value)} aria-label="Filter">
            <option value="">All users</option>
            <option value="active">Active accounts</option>
            <option value="disabled">Disabled accounts</option>
            <option value="pro">★ Pro (paying now)</option>
            <option value="trial">On free trial</option>
            <option value="comp">Pro given free</option>
            <option value="free">Free plan</option>
            <option value="lapsed">Pro lapsed</option>
            <option value="active7">Active last 7 days</option>
            <option value="inactive">Inactive 30+ days</option>
            <option value="admin">Admins</option>
          </select>
          <select className="input" value={provider} onChange={(e) => set("provider", e.target.value)} aria-label="Auth method">
            <option value="">All auth methods</option>
            <option value="email">User id &amp; password</option>
            <option value="google">Google</option>
            <option value="both">User id + Google linked</option>
          </select>
          <select className="input" value={platform} onChange={(e) => set("platform", e.target.value)} aria-label="Platform">
            <option value="">All platforms</option>
            <option value="android">Android app</option>
            <option value="ios">iOS app</option>
            <option value="web">Website</option>
          </select>
          <select className="input" value={sort} onChange={(e) => set("sort", e.target.value)} aria-label="Sort">
            <option value="lastActive">Recently active</option>
            <option value="newest">Newest sign-ups</option>
            <option value="oldest">Oldest sign-ups</option>
            <option value="logins">Most logins</option>
            <option value="aiCalls">Most AI usage</option>
            <option value="logs">Most food logs</option>
            <option value="name">Name A–Z</option>
            <option value="proSince">Newest Pro</option>
            <option value="expiring">Pro expiring soonest</option>
          </select>
          <button className="btn secondary sm" onClick={() => download("/admin/export/users.csv", "users.csv").catch((e) => setDlError(e.message))}>
            ⬇ Export CSV
          </button>
        </div>
        {dlError && <div className="error" style={{ marginBottom: 12 }}>{dlError}</div>}
        {error && <div className="error">{error}</div>}
        {!data ? <Loading /> : (
          <>
            <div className="table-wrap" style={{ opacity: loading ? 0.6 : 1 }}>
              <table>
                <thead>
                  <tr>
                    <th>Account ID</th>
                    <th>Name / User id</th>
                    <th>Auth method</th>
                    <th>Status</th>
                    <th>Registered</th>
                    <th>Last login</th>
                    <th className="num">Logins</th>
                    <th>Plan</th>
                    <th>Platform</th>
                    <th className="num">Photo scans</th>
                    <th className="num">Text AI</th>
                    <th className="num">Food logs</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u._id} className="click" onClick={() => navigate(`/users/${u._id}`)}>
                      <td className="small muted" title={u._id} style={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {String(u._id).slice(-8)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {u.name}{" "}
                          <PlanBadge user={u} />{" "}
                          {u.role === "admin" && <span className="badge good">Admin</span>}
                        </div>
                        <div className="small muted">{u.email}</div>
                      </td>
                      <td className="small"><ProviderBadges providers={u.authProviders} /></td>
                      <td><AccountStatusBadge disabled={u.disabled} /></td>
                      <td className="small" title={dateTime(u.createdAt)}>{dateOnly(u.createdAt)}</td>
                      <td className="small" title={dateTime(u.lastLoginAt)}>{timeAgo(u.lastLoginAt)}</td>
                      <td className="num">{fmt(u.loginCount || 0)}</td>
                      <td className="small">
                        {u.isPro ? <>{u.plan?.period}<div className="muted">{u.plan?.expiresAt ? `until ${dateOnly(u.plan.expiresAt)}` : "never expires"}</div></> : "Free"}
                      </td>
                      <td className="small">{shortPlatform(u.lastPlatform || u.signupPlatform)}</td>
                      <td className="num">{fmt(u.stats.aiPhoto)}</td>
                      <td className="num">{fmt(u.stats.aiText)}</td>
                      <td className="num">{fmt(u.stats.logs)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          className="btn secondary sm"
                          disabled={u._id === me?._id || busyId === u._id}
                          onClick={(e) => toggleStatus(e, u)}
                        >
                          {u.disabled ? "Enable" : "Disable"}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!data.users.length && (
                    <tr><td colSpan={13} className="muted center" style={{ padding: 24 }}>No users match</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager page={data.page} pages={data.pages} setPage={(p) => set("page", String(p))} />
          </>
        )}
      </div>
    </div>
  );
}
