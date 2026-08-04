import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, User, Settings, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLogoutConfirm } from '../../hooks/useLogoutConfirm';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import styles from './Header.module.css';

function labelFromPath(pathname: string): string {
  const segment = pathname.split('/')[1] || 'dashboard';
  return segment.replace(/-/g, ' ');
}

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const location = useLocation();
  const { user, business } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { isConfirmOpen, isLoggingOut, requestLogout, cancelLogout, confirmLogout } = useLogoutConfirm();

  const initials = user
    ? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase()
    : '?';

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  function handleLogoutClick() {
    setDropdownOpen(false);
    requestLogout();
  }

  return (
    <header className={styles.header}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button className={styles.hamburger} onClick={onMenuClick} title="Menu" aria-label="Open menu">
          <Menu size={22} />
        </button>
        <div className={styles.breadcrumb}>{labelFromPath(location.pathname)}</div>
      </div>

      <div className={styles.rightSection}>
        {business && <div className={styles.businessInfo}>{business.name}</div>}

        <div className={styles.notificationWrapper}>
          <button className={styles.iconButton} aria-label="Notifications (coming soon)" disabled>
            <Bell size={18} />
          </button>
          <span className={styles.notificationTooltip}>Coming soon</span>
        </div>

        <div className={styles.dropdownWrapper} ref={dropdownRef}>
          <button
            ref={triggerRef}
            className={styles.avatarButton}
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-label={`Account menu for ${user?.firstName ?? 'your account'}`}
            aria-haspopup="menu"
            aria-expanded={dropdownOpen}
          >
            {initials}
          </button>

          {dropdownOpen && (
            <div className={styles.dropdown} role="menu">
              <a href="/settings" className={styles.dropdownItem} role="menuitem" onClick={() => setDropdownOpen(false)}>
                <User size={16} /> Profile
              </a>
              <a href="/settings" className={styles.dropdownItem} role="menuitem" onClick={() => setDropdownOpen(false)}>
                <Settings size={16} /> Settings
              </a>
              <div className={styles.dropdownDivider} />
              <button className={styles.dropdownItem} role="menuitem" onClick={handleLogoutClick}>
                <LogOut size={16} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>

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
    </header>
  );
}