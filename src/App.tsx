import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import Register from './pages/auth/Register';
import VerifyOTP from './pages/auth/VerifyOTP';
import Login from './pages/auth/Login';
import Inventory from './pages/inventory/Inventory';
import Orders from './pages/orders/Orders';

// Placeholder pages — real versions come in later prompts
// (Dashboard, Inventory, Orders, etc.). These just prove routing
// and the app shell work correctly.
function PlaceholderPage({ name }: { name: string }) {
  return <div style={{ padding: '2rem' }}>{name} page — coming soon</div>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOTP />} />

        {/* Protected routes — each wrapped in AppShell, which handles
            the auth check AND renders the sidebar/header frame */}
        <Route
          path="/dashboard"
          element={
            <AppShell>
              <PlaceholderPage name="Dashboard" />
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
              <PlaceholderPage name="Vendors" />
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
              <PlaceholderPage name="Expenses" />
            </AppShell>
          }
        />
        <Route
          path="/employees"
          element={
            <AppShell>
              <PlaceholderPage name="Employees" />
            </AppShell>
          }
        />
        <Route
          path="/ai-assistant"
          element={
            <AppShell>
              <PlaceholderPage name="AI Assistant" />
            </AppShell>
          }
        />
        <Route
          path="/billing"
          element={
            <AppShell>
              <PlaceholderPage name="Billing" />
            </AppShell>
          }
        />
        <Route
          path="/settings"
          element={
            <AppShell>
              <PlaceholderPage name="Settings" />
            </AppShell>
          }
        />

        {/* Root redirect + catch-all */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;