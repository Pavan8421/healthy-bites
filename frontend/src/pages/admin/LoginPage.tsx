import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAdminAuth } from "../../admin/useAdminAuth";
import { LoadingState } from "../../components/LoadingState";

export function LoginPage() {
  const navigate = useNavigate();
  const { admin, ready, login } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await login(email.trim(), password);
      navigate("/admin", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not log in");
    } finally {
      setSaving(false);
    }
  }

  if (!ready) {
    return (
      <main className="admin-login-page">
        <LoadingState label="Checking admin session…" />
      </main>
    );
  }

  if (admin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <main className="admin-login-page">
      <form className="admin-login-card" noValidate onSubmit={handleSubmit}>
        <img src="/brand/logo.svg" alt="" />
        <h1>Admin login</h1>
        <div className="field">
          <label htmlFor="admin-email">Email</label>
          <input
            id="admin-email"
            type="email"
            placeholder="admin@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
          />
        </div>
        <div className="field">
          <label htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            placeholder="Your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
          />
        </div>
        {error ? <p className="status-error">{error}</p> : null}
        <button type="submit" className="btn btn-green" disabled={saving}>
          Log in
        </button>
      </form>
    </main>
  );
}
