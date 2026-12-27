import { Navigate, Outlet } from "react-router-dom";
import { LoadingState } from "../components/LoadingState";
import { useAdminAuth } from "./useAdminAuth";

export function RequireAdmin() {
  const { admin, ready } = useAdminAuth();

  if (!ready) {
    return (
      <main className="admin-login-page">
        <LoadingState label="Checking admin session…" />
      </main>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
}
