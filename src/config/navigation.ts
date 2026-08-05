import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Package,
  Truck,
  ClipboardList,
  ShoppingBag,
  Receipt,
  Users as UsersIcon,
  Sparkles,
  Settings,
  CreditCard,
  DollarSign,
} from 'lucide-react';
import type { UserRole } from '../types';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  // Omit entirely = visible to every authenticated role. Only list
  // roles here when a page must be actively restricted. This alone
  // is NOT the security boundary — it just matches the UI to what
  // the backend will actually allow. RequireRole (route-level) and
  // the backend's permission_classes are the real gates.
  requiresRole?: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/vendors', label: 'Vendors', icon: Truck },
  { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
  { to: '/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/expenses', label: 'Expenses', icon: Receipt, requiresRole: ['owner', 'admin'] },
  { to: '/users', label: 'Users', icon: UsersIcon },
  { to: '/ai-assistant', label: 'AI Assistant', icon: Sparkles, requiresRole: ['owner', 'admin'] },
  { to: '/financial-summary', label: 'Financial Summary', icon: DollarSign, requiresRole: ['owner', 'admin'] },
  { to: '/billing', label: 'Billing', icon: CreditCard, requiresRole: ['owner'] },
  { to: '/settings', label: 'Settings', icon: Settings },
];