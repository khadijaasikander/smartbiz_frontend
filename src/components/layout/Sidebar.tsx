import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLogoutConfirm } from '../../hooks/useLogoutConfirm';
import { NAV_ITEMS } from '../../config/navigation';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import styles from './Sidebar.module.css';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const { isConfirmOpen, isLoggingOut, requestLogout, cancelLogout, confirmLogout } = useLogoutConfirm();

  const initials = user
    ? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()
    : '?';

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.requiresRole || (user && item.requiresRole.includes(user.role))
  );

  return (
    <>
      {isOpen && <div className={styles.overlay} onClick={onClose} />}

      <aside
        className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ''} ${isExpanded ? styles.expanded : ''}`}
      >
        <button
          className={styles.collapseToggle}
          onClick={() => setIsExpanded((prev) => !prev)}
          title={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {isExpanded ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>

        <Link to="/dashboard" className={styles.logo} onClick={onClose}>
          SmartBiz
        </Link>

        <nav className={styles.nav} aria-label="Main navigation">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                title={item.label}
                className={({ isActive }) => `${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className={styles.userSection}>
          <div className={styles.avatar}>{initials}</div>
          <div className={styles.userInfo}>
          <div className={styles.userName}>
              {user?.firstName} {user?.lastName}
            </div>
            {user?.username && <div className={styles.userHandle}>@{user.username}</div>}
            {/* Removed hardcoded "Free plan" — it lied to Pro/Enterprise
                customers. Restore once real subscription data is fetched. */}
          </div>
          <button className={styles.logoutButton} onClick={requestLogout} title="Log out" aria-label="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Log out"
        message="Are you sure you want to log out?"
        confirmLabel="Log out"
        cancelLabel="Cancel"
        danger
        isLoading={isLoggingOut}
        onConfirm={confirmLogout}
        onCancel={cancelLogout}
      />
    </>
  );
}