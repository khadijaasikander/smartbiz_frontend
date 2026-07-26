import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Truck,
  ClipboardList,  
  ShoppingBag,
  Receipt,
  Users,
  Sparkles,
  Settings,
  CreditCard,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';
import styles from './Sidebar.module.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, ownerOnly: false },
  { to: '/inventory', label: 'Inventory', icon: Package, ownerOnly: false },
  { to: '/vendors', label: 'Vendors', icon: Truck, ownerOnly: false },
  { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList, ownerOnly: false },  // 👈 add this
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

  const initials = user
    ? `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase()
    : '?';

  async function handleLogout() {
    await logout();
  }

  return (
    <>
      {/* Backdrop — only visible on mobile when sidebar is open;
          tapping it closes the sidebar, same as tapping outside a modal */}
      {isOpen && <div className={styles.overlay} onClick={onClose} />}

      <aside className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.logo}>SmartBiz</div>

        <nav className={styles.nav}>
          {NAV_ITEMS.filter((item) => !item.ownerOnly || user?.role === 'owner').map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose} // tapping a nav item on mobile closes the sidebar too
                className={({ isActive }) =>
                  `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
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