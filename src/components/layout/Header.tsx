import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Bell, User, Settings, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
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
  const navigate = useNavigate();
  const { user, business, logout } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const initials = user
    ? `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase()
    : '?';

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function handleLogout() {
    setDropdownOpen(false);
    await logout();
    navigate('/login');
  }

  return (
    <header className={styles.header}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <button className={styles.hamburger} onClick={onMenuClick} title="Menu">
          <Menu size={22} />
        </button>
        <div className={styles.breadcrumb}>{labelFromPath(location.pathname)}</div>
      </div>

      <div className={styles.rightSection}>
        {business && <div className={styles.businessInfo}>{business.name}</div>}

        <button className={styles.iconButton} title="Notifications">
          <Bell size={18} />
        </button>

        <div className={styles.dropdownWrapper} ref={dropdownRef}>
          <button
            className={styles.avatarButton}
            onClick={() => setDropdownOpen((prev) => !prev)}
          >
            {initials}
          </button>

          {dropdownOpen && (
            <div className={styles.dropdown}>
              <Link
                to="/settings"
                className={styles.dropdownItem}
                onClick={() => setDropdownOpen(false)}
              >
                <User size={16} /> Profile
              </Link>
              <Link
                to="/settings"
                className={styles.dropdownItem}
                onClick={() => setDropdownOpen(false)}
              >
                <Settings size={16} /> Settings
              </Link>
              <div className={styles.dropdownDivider} />
              <button className={styles.dropdownItem} onClick={handleLogout}>
                <LogOut size={16} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}