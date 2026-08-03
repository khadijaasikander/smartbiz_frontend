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

function PlaceholderPage({ name }: { name: string }) {
  return <div style={{ padding: '2rem' }}>{name} page — coming soon</div>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOTP />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />

        <Route
          path="/dashboard"
          element={
            <AppShell>
              <Dashboard />
            </AppShell>
          }
        />
        <Route
          path="/inventory"
          element={
            <AppShell>
              <Inventory />
            </AppShell>
          }
        />
        <Route
          path="/vendors"
          element={
            <AppShell>
              <Vendors />
            </AppShell>
          }
        />
        <Route
          path="/purchase-orders"
          element={
            <AppShell>
              <PurchaseOrders />
            </AppShell>
          }
        />
        <Route
          path="/orders"
          element={
            <AppShell>
              <Orders />
            </AppShell>
          }
        />
        <Route
          path="/expenses"
          element={
            <AppShell>
              <RequireRole allowed={['owner', 'admin']}>
                <Expenses />
              </RequireRole>
            </AppShell>
          }
        />
        <Route
          path="/users"
          element={
            <AppShell>
              <Users />
            </AppShell>
          }
        />
        <Route
          path="/ai-assistant"
          element={
            <AppShell>
              <RequireRole allowed={['owner', 'admin']}>
                <AIAssistant />
              </RequireRole>
            </AppShell>
          }
        />
        <Route
          path="/billing"
          element={
            <AppShell>
              <RequireRole allowed={['owner', 'admin']}>
                <PlaceholderPage name="Billing" />
              </RequireRole>
            </AppShell>
          }
        />
        <Route
          path="/settings"
          element={
            <AppShell>
              <Settings />
            </AppShell>
          }
        />

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;