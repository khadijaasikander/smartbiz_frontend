import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';

import Dashboard from './pages/dashboard/Dashboard';
import { RequireRole } from './components/auth/RequiredRole';
import Register from './pages/auth/Register';
import VerifyOTP from './pages/auth/VerifyOTP';
import Login from './pages/auth/Login';
import AcceptInvite from './pages/auth/AcceptInvite';
import Inventory from './pages/inventory/Inventory';
import Orders from './pages/orders/Orders';
import Vendors from './pages/vendors/Vendors';
import PurchaseOrders from './pages/purchase-orders/PurchaseOrders';
import Expenses from './pages/expenses/Expenses';
import Users from './pages/users/Users';
import AIAssistant from './pages/ai-assistant/AIAssistant';
import Settings from './pages/settings/Settings';
import Billing from './pages/billing/Billing';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOTP />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />

        {/* Layout route — AppShell (Sidebar/Header) mounts ONCE and
            stays mounted across every child route below. Previously
            each route wrapped its own separate <AppShell> instance,
            so navigating between pages fully remounted Sidebar/Header
            every time (resetting local UI state like the tablet-
            collapse toggle, and doing unnecessary re-render work). */}
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/vendors" element={<Vendors />} />
          <Route path="/purchase-orders" element={<PurchaseOrders />} />
          <Route path="/orders" element={<Orders />} />
          <Route
            path="/expenses"
            element={
              <RequireRole allowed={['owner', 'admin']}>
                <Expenses />
              </RequireRole>
            }
          />
          <Route path="/users" element={<Users />} />
          <Route
            path="/ai-assistant"
            element={
              <RequireRole allowed={['owner', 'admin']}>
                <AIAssistant />
              </RequireRole>
            }
          />
          <Route
            path="/billing"
            element={
              <RequireRole allowed={['owner']}>
                <Billing />
              </RequireRole>
            }
          />
          <Route path="/settings" element={<Settings />} />
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;