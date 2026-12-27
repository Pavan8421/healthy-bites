import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useCart } from "../cart/useCart";

export function ShopLayout() {
  const { count } = useCart();
  const location = useLocation();
  const hideFooter = location.pathname.startsWith("/order/");

  return (
    <>
      <header className="shop-header">
        <div className="shop-header-inner">
          <NavLink to="/" className="brand">
            <img src="/brand/logo.svg" alt="" />
            <span>Healthy Bites</span>
          </NavLink>
          <nav className="shop-nav">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/shop">Shop all</NavLink>
          </nav>
          <NavLink to="/cart" className="cart-link" aria-label={`Cart, ${count} items`}>
            <svg className="cart-link-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M6.2 6.5h14.3l-1.4 8.2H8.1L6.2 6.5Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M6.2 6.5 5.4 3.8H3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="9.2" cy="19.2" r="1.4" fill="currentColor" />
              <circle cx="17.2" cy="19.2" r="1.4" fill="currentColor" />
            </svg>
            <span>Cart · {count}</span>
          </NavLink>
        </div>
      </header>
      <Outlet />
      {hideFooter ? null : <footer className="shop-footer">© 2026 Healthy Bites</footer>}
    </>
  );
}
