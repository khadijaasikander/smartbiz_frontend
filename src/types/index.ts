// ===== Auth =====

export interface Business {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  currency: string;
  timezone: string;
  isActive: boolean;
}

export type UserRole =
  | 'owner'
  | 'admin'
  | 'floor_manager'
  | 'salesperson'
  | 'front_desk';

export interface User {
  id: number;
  email: string;
  username: string | null;
  firstName: string;
  lastName: string;
  role: UserRole;
  isVerified: boolean;
}

export interface AuthResponse {
  access: string;
  refresh: string;
  user: User;
  business: Business | null;
}

// ===== Billing =====

export type PlanTier = 'free' | 'pro' | 'enterprise';
export type SubscriptionStatus = 'active' | 'past_due' | 'canceled' | 'trialing';

export interface Subscription {
  id: number;
  business: number;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  plan: PlanTier;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
}

export interface PlanUsageItem {
  used: number;
  limit: number | null; // null = unlimited
}

export interface CurrentPlanResponse {
  subscription: {
    plan: PlanTier;
    status: SubscriptionStatus;
    currentPeriodEnd: string | null;
  };
  usage: {
    products: PlanUsageItem;
    ordersPerMonth: PlanUsageItem;
    teamMembers: PlanUsageItem;
    aiInsightsPerMonth: PlanUsageItem;
  };
}

// ===== Inventory =====

export interface Category {
  id: number;
  name: string;
  business: number | null;
  isGlobal: boolean;
}

export type StockStatus = 'out_of_stock' | 'low_stock' | 'in_stock';

export interface Product {
  id: number;
  name: string;
  sku: string;
  category: number;
  categoryName?: string;
  costPrice: string;
  sellPrice: string;
  currentStockCached: number;
  reorderThreshold: number;
  isActive: boolean;
  stockStatus: StockStatus;
  business: number;
}

export type StockMovementReason = 'sale' | 'purchase' | 'manual_adjustment' | 'initial_stock';

export interface StockMovement {
  id: number;
  product: number;
  productName?: string;
  delta: number;
  reason: StockMovementReason;
  note: string;
  createdAt: string;
}

// ===== Vendors + Purchase Orders =====

export interface Vendor {
  id: number;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
  updatedAt: string;
}

export interface VendorProduct {
  id: number;
  vendor: number;
  vendorName: string;
  product: number;
  productName: string;
  supplyPrice: string;
  leadTimeDays: number;
  isPreferred: boolean;
}

export type PurchaseOrderStatus = 'draft' | 'sent' | 'received' | 'cancelled';

export interface PurchaseOrderItem {
  id: number;
  product: number;
  productName: string;
  quantity: number;
  unitCost: string;
  subtotal: string;
}

export interface PurchaseOrder {
  id: number;
  poNumber: string;
  vendor: number;
  vendorName: string;
  status: PurchaseOrderStatus;
  totalComputed: string;
  expectedDeliveryDate: string | null;
  notes: string;
  items: PurchaseOrderItem[];
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
  receivedAt: string | null;
}

// ===== Orders =====

export type OrderStatus = 'pending' | 'completed' | 'cancelled';
export type OrderType = 'online' | 'walk_in';
export interface OrderItem {
  id: number;
  order: number;
  product: number;
  productName?: string;
  quantity: number;
  unitPrice: number;
  costPriceAtSale: number;
  subtotal?: number;
}

export type DiscountTaxType = 'flat' | 'percentage';

export interface Order {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  orderType: OrderType;
  customerName: string;
  customerEmail: string;
  subtotalComputed: string;
  discountType: DiscountTaxType;
  discountValue: string;
  discountAmount: string;
  taxType: DiscountTaxType;
  taxValue: string;
  taxAmount: string;
  deliveryCharge: string;
  totalComputed: string;
  items: OrderItem[];
  createdAt: string;
  updatedAt?: string;
}
// ===== Expenses & Employees =====

export interface Expense {
  id: number;
  amount: string;
  category: string;
  categoryDisplay: string;
  description: string;
  incurredAt: string;
  isAiCategorized: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SalaryFrequency = 'monthly' | 'weekly' | 'biweekly';

export interface Employee {
  id: number;
  name: string;
  email: string;
  roleTitle: string;
  department: string;
  salary: number;
  salaryFrequency: SalaryFrequency;
  nextSalaryDue: string;
  joinedAt: string;
  isActive: boolean;
}

// ===== Team (Users page — invite flow) =====

// Owner is established once at registration and is never assigned
// via invite — every invite must pick one of the other four roles.
export type InvitableRole = Exclude<UserRole, 'owner'>;

export interface TeamMember {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  dateJoined: string;
}

export interface PendingInvite {
  id: number;
  email: string;
  role: UserRole;
  invitedByName: string;
  createdAt: string;
  expiresAt: string;
}

export interface TeamListResponse {
  members: TeamMember[];
  pendingInvites: PendingInvite[];
}

export interface InviteRequest {
  email: string;
  role: InvitableRole;
}

export interface AcceptInviteRequest {
  email: string;
  code: string;
  firstName: string;
  lastName: string;
  password: string;
}

// ===== Dashboard =====

export interface TopProductStat {
  productId: number;
  productName: string;
  quantitySold: number;
}

export interface DashboardFinancial {
  expensesThisMonth: string;
  revenue: string | null;
}

export interface DashboardStats {
  ordersTodayCount: number;
  lowStockProducts: Product[];
  recentOrders: Order[];
  topProducts: TopProductStat[];
  financial: DashboardFinancial | null;
}

// ===== AI Agent (Week 7) =====

export interface InsightReport {
  id: number;
  business: number;
  triggerQuery: string;
  content: string;
  modelUsed: string;
  // Stays as an array of raw records deliberately — this is one of the
  // OPAQUE_PATHS in api.ts. The key itself becomes toolCallsLog, but
  // the objects INSIDE the array are runtime LLM tool-call data, not
  // field names, so their internal keys are never camelCased.
  toolCallsLog: Record<string, unknown>[];
  createdAt: string;
}