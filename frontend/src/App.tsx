import { Route, Routes } from "react-router-dom";
import { RequireAdmin } from "./admin/RequireAdmin";
import { AdminLayout } from "./layouts/AdminLayout";
import { ShopLayout } from "./layouts/ShopLayout";
import { LoginPage } from "./pages/admin/LoginPage";
import { OrderDetailPage } from "./pages/admin/OrderDetailPage";
import { OrdersPage } from "./pages/admin/OrdersPage";
import { OverviewPage } from "./pages/admin/OverviewPage";
import { ProductFormPage } from "./pages/admin/ProductFormPage";
import { ProductsPage } from "./pages/admin/ProductsPage";
import { ReviewsPage } from "./pages/admin/ReviewsPage";
import { CartPage } from "./pages/shop/CartPage";
import { CheckoutPage } from "./pages/shop/CheckoutPage";
import { HomePage } from "./pages/shop/HomePage";
import { OrderPlacedPage } from "./pages/shop/OrderPlacedPage";
import { ShopPage } from "./pages/shop/ShopPage";

export default function App() {
  return (
    <Routes>
      <Route element={<ShopLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order/:orderNumber" element={<OrderPlacedPage />} />
      </Route>
      <Route path="/admin/login" element={<LoginPage />} />
      <Route element={<RequireAdmin />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductFormPage />} />
          <Route path="products/:id" element={<ProductFormPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
