// ===== Auth =====

export interface Business {
  id: string;
  name: string;
  slug: string;
  currency: string;
  timezone: string;
}

export interface User {
  id: string;
  email: string;
  username: string | null;
  first_name: string;
  last_name: string;
  role: 'owner' | 'admin' | 'employee';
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
  id: string;
  business: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  plan: PlanTier;
  status: SubscriptionStatus;
  current_period_end: string | null;
}

// ===== Inventory (Week 6) =====

export interface Category {
  id: string;
  name: string;
  business: string | null;
  is_global: boolean;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  cost_price: number;
  sell_price: number;
  current_stock_cached: number;
  reorder_threshold: number;
  business: string;
}

// ===== Vendors (Week 6) =====

// ===== Vendors (Week 6) =====

export interface Vendor {
  id: number;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  created_at: string;
  updated_at: string;
}

export interface VendorProduct {
  id: number;
  vendor: number;
  vendor_name: string;
  product: number;
  product_name: string;
  supply_price: string;
  lead_time_days: number;
  is_preferred: boolean;
}

export type PurchaseOrderStatus = 'draft' | 'sent' | 'confirmed' | 'received' | 'cancelled';

export interface PurchaseOrderItem {
  id: number;
  product: number;
  product_name: string;
  quantity: number;
  unit_cost: string;
  subtotal: string;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  vendor: number;
  vendor_name: string;
  status: PurchaseOrderStatus;
  total_computed: string;
  expected_delivery_date: string | null;
  notes: string;
  items: PurchaseOrderItem[];
  created_at: string;
  updated_at: string;
  sent_at: string | null;
  received_at: string | null;
}

// ===== Orders (Week 6) =====

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  order_number: string;
  status: OrderStatus;
  customer_name: string;
  customer_email: string;
  total_computed: number;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order: string;
  product: string;
  quantity: number;
  unit_price: number;
  cost_price_at_sale: number;
}

// ===== Expenses & Employees (Week 6) =====

export interface Expense {
  id: string;
  amount: number;
  category: string;
  description: string;
  incurred_at: string;
}

export type SalaryFrequency = 'monthly' | 'weekly' | 'biweekly';

export interface Employee {
  id: string;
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
  id: string;
  business: string;
  trigger_query: string;
  content: string;
  model_used: string;
  tool_calls_log: Record<string, unknown>[];
  created_at: string;
}
