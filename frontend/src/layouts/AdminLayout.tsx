import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAdminAuth } from "../admin/useAdminAuth";

const LINKS = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/orders", label: "Orders" },
  { to: "/admin/products", label: "Products" },
  { to: "/admin/reviews", label: "Reviews" },
];

function LogoutIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const contentRef = useRef<HTMLDivElement>(null);
  const { admin, logout } = useAdminAuth();

  useEffect(() => {
    contentRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  async function handleLogout() {
    await logout();
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <NavLink to="/admin" className="admin-brand">
          <img src="/brand/logo.svg" alt="" />
          <span>Healthy Bites</span>
        </NavLink>
        <nav className="admin-nav">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-user">
          <div className="admin-user-row">
            <span className="admin-avatar" aria-hidden="true">
              A
            </span>
            <div>
              <strong>Admin</strong>
              <span>{admin?.email}</span>
            </div>
          </div>
          <button type="button" className="admin-logout" onClick={handleLogout}>
            <LogoutIcon />
            Log out
          </button>
        </div>
      </aside>

      <div className="admin-content" ref={contentRef}>
        <header className="admin-mobile-bar">
          <div className="admin-mobile-top">
            <NavLink to="/admin" className="admin-brand">
              <img src="/brand/logo.svg" alt="" />
              <span>Healthy Bites</span>
            </NavLink>
            <button type="button" className="admin-logout" onClick={handleLogout}>
              <LogoutIcon />
              Log out
            </button>
          </div>
          <nav className="admin-mobile-nav">
            {LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end}>
                {link.label}
              </NavLink>
            ))}
          </nav>
        </header>
        <div className="admin-main">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
