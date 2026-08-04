import { useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import styles from './AppShell.module.css';

export function AppShell() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (isLoading) {
    return <div style={{ padding: '2rem' }}>Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user && !user.isVerified) {
    return <Navigate to="/verify-otp" replace />;
  }

  return (
    <div className={styles.shell}>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className={styles.mainColumn}>
        <Header onMenuClick={() => setSidebarOpen(true)} />
        {/* Outlet renders whichever child route matched — Sidebar and
            Header stay mounted across navigation between child routes,
            since they're no longer remounted along with the page
            content. This is what makes the sidebar "persist" instead
            of resetting (e.g. its tablet-collapse toggle state) on
            every single page change. */}
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}