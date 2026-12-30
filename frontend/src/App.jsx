import { Navigate, Route, Routes } from 'react-router';

import GuestOnly from './auth/GuestOnly';
import { CartProvider } from './cart/CartProvider';
import CartStatus from './cart/CartStatus';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import ProductDetailPage from './pages/ProductDetailPage';
import SearchResultsPage from './pages/SearchResultsPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import NotFoundPage from './pages/NotFoundPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import ProtectedRoute from './components/ProtectedRoute';
import OrderConfirmationPage from './pages/OrderConfirmationPage';
import OrderHistoryPage from './pages/OrderHistoryPage';
import DeliveryListPage from './pages/DeliveryListPage';
import CommentApprovalPage from './pages/CommentApprovalPage';
import ProductManagementPage from './pages/ProductManagementPage';
import AdminLayout from './admin/AdminLayout';
import AdminHome from './admin/AdminHome';
import AdminPage from './admin/AdminPage';

// The router itself lives in main.jsx so tests can wrap App in a MemoryRouter.
// CartProvider wraps every page, so the navbar, product cards and cart page share one cart.
export default function App() {
  return (
    <CartProvider>
      <CartStatus />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="search" element={<SearchResultsPage />} />
          <Route path="products/:id" element={<ProductDetailPage />} />
          <Route path="login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<ProtectedRoute> <CheckoutPage /> </ProtectedRoute>} />
          <Route path="order-confirmation" element={<ProtectedRoute> <OrderConfirmationPage /> </ProtectedRoute>} />
          <Route path="orders" element={<OrderHistoryPage />} />
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<AdminHome />} />
            <Route
              path="deliveries"
              element={
                <AdminPage path="deliveries">
                  <DeliveryListPage />
                </AdminPage>
              }
            />
            <Route
              path="comments"
              element={
                <AdminPage path="comments">
                  <CommentApprovalPage />
                </AdminPage>
              }
            />
            <Route
              path="products"
              element={
                <AdminPage path="products">
                  <ProductManagementPage />
                </AdminPage>
              }
            />
          </Route>
          {/* The manager pages moved into the manager area; old links still work */}
          <Route path="manager/deliveries" element={<Navigate to="/admin/deliveries" replace />} />
          <Route path="manager/comments" element={<Navigate to="/admin/comments" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </CartProvider>
  );
}
