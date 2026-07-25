import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Truck,
  ShoppingBag,
  Receipt,
  Users,
  Sparkles,
  Settings,
  CreditCard,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';
import styles from './Sidebar.module.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, ownerOnly: false },
  { to: '/inventory', label: 'Inventory', icon: Package, ownerOnly: false },
  { to: '/vendors', label: 'Vendors', icon: Truck, ownerOnly: false },
  { to: '/orders', label: 'Orders', icon: ShoppingBag, ownerOnly: false },
  { to: '/expenses', label: 'Expenses', icon: Receipt, ownerOnly: false },
  { to: '/employees', label: 'Employees', icon: Users, ownerOnly: true },
  { to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles, ownerOnly: false },
  { to: '/billing', label: 'Billing', icon: CreditCard, ownerOnly: false },
  { to: '/settings', label: 'Settings', icon: Settings, ownerOnly: false },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, business, logout } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);

  const initials = user
    ? `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase()
    : '?';

  async function handleLogout() {
    await logout();
  }

  return (
    <>
      {isOpen && <div className={styles.overlay} onClick={onClose} />}

      <aside
        className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ''} ${
          isExpanded ? styles.expanded : ''
        }`}
      >
        {/* Only visible in the tablet breakpoint (768-1024px) via CSS —
            lets the user manually override the automatic icon-only mode */}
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

        <nav className={styles.nav}>
          {NAV_ITEMS.filter((item) => !item.ownerOnly || user?.role === 'superuser').map(
            (item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onClose}
                  title={item.label}
                  className={({ isActive }) =>
                    `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
                  }
                >
                  <Icon size={20} />
                  <span>{item.label}</span>
                </NavLink>
              );
            }
          )}
        </nav>

        <div className={styles.userSection}>
          <div className={styles.avatar}>{initials}</div>
          <div className={styles.userInfo}>
            <div className={styles.userName}>
              {user?.first_name} {user?.last_name}
            </div>
            <Badge variant="purple">{business ? 'Free plan' : '—'}</Badge>
          </div>
          <button className={styles.logoutButton} onClick={handleLogout} title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
    </>
  );
}