import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';

import Dashboard from './pages/dashboard/Dashboard';
import { RequireRole } from './components/auth/RequiredRole';
import Landing from './pages/marketing/Landing';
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
import FinancialSummary from './pages/finance/FinancialSummary';

function RootRoute() {
  const hasToken = !!sessionStorage.getItem('access_token');
  return hasToken ? <Navigate to="/dashboard" replace /> : <Landing />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRoute />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOTP />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />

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
            path="/financial-summary"
            element={
              <RequireRole allowed={['owner', 'admin']}>
                <FinancialSummary />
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

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;