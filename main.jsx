import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';

// Общие страницы
import LoginPage from './pages/auth/LoginPage';
import MenuPage from './pages/MenuPage';
import OrdersPage from './pages/OrdersPage';
import MeasurementsPage from './pages/MeasurementsPage';
import RequestsPage from './pages/RequestsPage';
import ChatsPage from './pages/ChatsPage';
import CatalogPage from './pages/CatalogPage';
import CartPage from './pages/CartPage';
import ProfilePage from './pages/ProfilePage';
import FavoritesPage from './pages/FavoritesPage';
import ModelsPage from './pages/ModelsPage';
import ExecutorsPage from './pages/ExecutorsPage';
import PortfolioPage from './pages/PortfolioPage';
import CustomOrderPage from './pages/CustomOrderPage';
import OrderRoomPage from './pages/OrderRoomPage';
import NotificationsPage from './pages/NotificationsPage';

// Admin
import AdminUsers from './pages/admin/AdminUsers';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminPricesPage from './pages/admin/AdminPricesPage';
import AdminDashboard from './pages/admin/AdminDashboard';

// Executor
import ExecutorServicesPage from './pages/executor/ExecutorServicesPage';
import ExecutorOrdersPage from './pages/executor/ExecutorOrdersPage';
import ExecutorPortfolioPage from './pages/executor/ExecutorPortfolioPage';
import ExecutorMeasurementsPage from './pages/executor/ExecutorMeasurementsPage';

// Dealer
import DealerInventoryPage from './pages/DealerInventoryPage';
import DealerRequestsPage from './pages/dealer/DealerRequestsPage';
import DealerCartPage from './pages/dealer/DealerCartPage';

// Executor
import ExecutorDealerRequestsPage from './pages/executor/ExecutorDealerRequestsPage';

function PrivateRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ background: '#0a0a0f', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontFamily: 'Segoe UI, sans-serif' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>🦅</div>
        <div style={{ color: '#4a7ab5' }}>Загрузка...</div>
      </div>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/" element={<PrivateRoute><AppLayout /></PrivateRoute>}>
        <Route index element={<MenuPage />} />

        {/* ── Общие маршруты ── */}
        <Route path="orders" element={<OrdersPage />} />
        <Route path="measurements" element={<MeasurementsPage />} />
        <Route path="requests" element={<RequestsPage />} />
        <Route path="chats" element={<ChatsPage />} />
        <Route path="chats/:chatId" element={<ChatsPage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="models" element={<ModelsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />

        {/* ── Buyer ── */}
        <Route path="executors" element={<ExecutorsPage />} />
        <Route path="custom-order" element={<CustomOrderPage />} />
        <Route path="custom-order/:orderId" element={<OrderRoomPage />} />
        <Route path="order-room/:orderId" element={<OrderRoomPage />} />
        <Route path="reviews" element={<OrdersPage />} />
        <Route path="my-models" element={<ModelsPage />} />

        {/* ── Admin ── */}
        <Route path="users" element={<PrivateRoute roles={['admin']}><AdminUsers /></PrivateRoute>} />
        <Route path="admin/orders" element={<PrivateRoute roles={['admin']}><AdminOrdersPage /></PrivateRoute>} />
        <Route path="prices" element={<PrivateRoute roles={['admin']}><AdminPricesPage /></PrivateRoute>} />
        <Route path="admin/dashboard" element={<PrivateRoute roles={['admin']}><AdminDashboard /></PrivateRoute>} />

        {/* ── Executor ── */}
        <Route path="executor/services" element={<PrivateRoute roles={['executor', 'admin']}><ExecutorServicesPage /></PrivateRoute>} />
        <Route path="executor/orders" element={<PrivateRoute roles={['executor', 'admin']}><ExecutorOrdersPage /></PrivateRoute>} />
        <Route path="executor/measurements" element={<PrivateRoute roles={['executor', 'admin']}><ExecutorMeasurementsPage /></PrivateRoute>} />
        <Route path="portfolio" element={<PrivateRoute roles={['executor', 'admin']}><ExecutorPortfolioPage /></PrivateRoute>} />

        {/* ── Dealer ── */}
        <Route path="dealer/inventory" element={<PrivateRoute roles={['dealer', 'admin']}><DealerInventoryPage /></PrivateRoute>} />
        <Route path="dealer/requests" element={<PrivateRoute roles={['dealer', 'admin']}><DealerRequestsPage /></PrivateRoute>} />
        <Route path="dealer/cart" element={<PrivateRoute roles={['dealer', 'admin']}><DealerCartPage /></PrivateRoute>} />
        <Route path="executor/dealer-requests" element={<PrivateRoute roles={['executor', 'admin']}><ExecutorDealerRequestsPage /></PrivateRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  </BrowserRouter>
);