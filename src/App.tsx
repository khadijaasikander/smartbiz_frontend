import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import Register from './pages/auth/Register';
import VerifyOTP from './pages/auth/VerifyOTP';
import Login from './pages/auth/Login';
import Inventory from './pages/inventory/Inventory';
import Orders from './pages/orders/Orders';
import Vendors from './pages/vendors/Vendors';
import PurchaseOrders from './pages/purchase-orders/PurchaseOrders';
import Expenses from './pages/expenses/Expenses';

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
              <Expenses />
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

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;