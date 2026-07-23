import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import Register from './pages/auth/Register';

// Placeholder pages — real versions come in Prompt 5 (auth pages)
// and Prompt 6 (app shell + dashboard). These just prove routing works.
function PlaceholderPage({ name }: { name: string }) {
  return <div style={{ padding: '2rem' }}>{name} page — coming soon</div>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<PlaceholderPage name="Login" />} />
        <Route path="/register" element={<Register/>} />
        <Route path="/verify-otp" element={<PlaceholderPage name="Verify OTP" />} />

        {/* Protected routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Dashboard" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Inventory" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendors"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Vendors" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Orders" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/expenses"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Expenses" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/employees"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Employees" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai-assistant"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="AI Assistant" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/billing"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Billing" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <PlaceholderPage name="Settings" />
            </ProtectedRoute>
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