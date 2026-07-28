// ===== Auth =====

export interface Business {
  id: number;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
}

export type UserRole =
  | 'superuser'
  | 'admin'
  | 'floor_manager'
  | 'salesperson'
  | 'front_desk';

export interface User {
  id: number;
  email: string;
  username: string | null;
  first_name: string;
  last_name: string;
  role: UserRole;
  is_verified: boolean;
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
  stripe_customer_id: string;
  stripe_subscription_id: string;
  plan: PlanTier;
  status: SubscriptionStatus;
  current_period_end: string | null;
}

// ===== Inventory =====

export interface Category {
  id: number;
  name: string;
  business: number | null;
  is_global: boolean;
}

export type StockStatus = 'out_of_stock' | 'low_stock' | 'in_stock';

export interface Product {
  id: number;
  name: string;
  sku: string;
  category: number;
  category_name?: string;
  cost_price: number;
  sell_price: number;
  current_stock_cached: number;
  reorder_threshold: number;
  is_active: boolean;
  stock_status: StockStatus;
  business: number;
}

export type StockMovementReason = 'sale' | 'purchase' | 'manual_adjustment' | 'initial_stock';

export interface StockMovement {
  id: number;
  product: number;
  product_name?: string;
  delta: number;
  reason: StockMovementReason;
  note: string;
  created_at: string;
}

// ===== Vendors (Week 6) =====

export interface Vendor {
  id: number;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  is_active: boolean;
}

export interface VendorProduct {
  id: number;
  vendor: number;
  product: number;
  supply_price: number;
  lead_time_days: number;
  is_preferred: boolean;
}

export type PurchaseOrderStatus = 'draft' | 'sent' | 'confirmed' | 'received' | 'cancelled';

export interface PurchaseOrder {
  id: number;
  vendor: number;
  po_number: string;
  status: PurchaseOrderStatus;
  total_computed: number;
}

// ===== Orders (Week 6) =====

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'completed' | 'cancelled';

export interface Order {
  id: number;
  order_number: string;
  status: OrderStatus;
  customer_name: string;
  customer_email: string;
  total_computed: number;
  created_at: string;
}

export interface OrderItem {
  id: number;
  order: number;
  product: number;
  quantity: number;
  unit_price: number;
  cost_price_at_sale: number;
}

// ===== Expenses & Employees (Week 6) =====

export interface Expense {
  id: number;
  amount: string;
  category: string;
  category_display: string;
  description: string;
  incurred_at: string;
  is_ai_categorized: boolean;
  created_at: string;
  updated_at: string;
}

export type SalaryFrequency = 'monthly' | 'weekly' | 'biweekly';

export interface Employee {
  id: number;
  name: string;
  email: string;
  role_title: string;
  department: string;
  salary: number;
  salary_frequency: SalaryFrequency;
  next_salary_due: string;
  joined_at: string;
  is_active: boolean;
}

// ===== AI Agent (Week 7) =====

export interface InsightReport {
  id: number;
  business: number;
  trigger_query: string;
  content: string;
  model_used: string;
  tool_calls_log: Record<string, unknown>[];
  created_at: string;
}