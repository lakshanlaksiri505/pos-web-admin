export type PlatformAdminRole = 'super_admin' | 'platform_support' | 'billing_admin';

export interface PlatformAdmin {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: PlatformAdminRole;
  is_active: boolean;
  mfa_enforced: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlatformSettings {
  id: number;
  platform_name: string;
  platform_logo_url: string | null;
  support_email: string;
  default_plan_code: string;
  default_trial_days: number;
  notify_new_business: boolean;
  notify_subscription_expiry: boolean;
  notify_payment_failed: boolean;
  maintenance_mode: boolean;
  require_admin_2fa: boolean;
  session_timeout_minutes: number;
  allowed_admin_ips: string[];
  system_config: Record<string, unknown>;
  updated_at: string;
}

export interface PlatformActivity {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  business_id: string | null;
  business_name: string | null;
  actor_email: string | null;
  actor_name: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface DashboardMetrics {
  total_businesses: number;
  active_businesses: number;
  trial_businesses: number;
  expired_businesses: number;
  suspended_businesses: number;
  total_users: number;
  mrr_cents: number;
  total_revenue_cents: number;
  recent_activities: PlatformActivity[];
}

export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'suspended'
  | 'canceled'
  | 'expired';

export interface BusinessListItem {
  id: string;
  name: string;
  business_type: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  is_active: boolean;
  created_at: string;
  subscription_id: string | null;
  plan_code: string | null;
  plan_name: string | null;
  billing_interval: 'monthly' | 'yearly' | null;
  subscription_status: SubscriptionStatus | null;
  suspended_reason: string | null;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  branch_count: number;
  register_count: number;
  member_count: number;
  sales_count: number;
  last_sale_at: string | null;
}

export interface Plan {
  code: string;
  name: string;
  monthly_price_cents: number;
  yearly_price_cents: number;
  max_branches: number;
  max_devices: number;
  max_registers: number;
  max_staff: number;
  features: Record<string, boolean>;
}

export interface SubscriptionInvoice {
  id: string;
  business_id: string;
  subscription_id: string;
  amount_cents: number;
  currency: string;
  status: 'paid' | 'open' | 'failed';
  invoice_pdf_url: string | null;
  billed_at: string;
  businesses?: { name: string } | null;
}

export interface BusinessDetails {
  business: {
    id: string;
    name: string;
    business_type: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    tagline: string | null;
    is_active: boolean;
    created_at: string;
  };
  subscription: (Plan & {
    id: string;
    plan_code: string;
    plan_name: string;
    billing_interval: 'monthly' | 'yearly';
    status: SubscriptionStatus;
    suspended_reason: string | null;
    trial_starts_at: string;
    trial_ends_at: string;
    current_period_start: string | null;
    current_period_end: string | null;
  }) | null;
  branches: Array<{
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    is_main: boolean;
    is_active: boolean;
  }>;
  members: Array<{
    id: string;
    user_id: string;
    is_active: boolean;
    created_at: string;
    full_name: string | null;
    email: string | null;
    phone: string | null;
    role_name: string;
  }>;
  invoices: SubscriptionInvoice[];
  recent_activity: Array<{
    id: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    created_at: string;
  }>;
  summary: {
    branch_count: number;
    register_count: number;
    member_count: number;
    product_count: number;
    sales_count: number;
    last_sale_at: string | null;
  };
}

export interface PlatformUserItem {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
  is_platform_admin: boolean;
  memberships: Array<{
    business_id: string;
    business_name: string;
    role_name: string;
    is_active: boolean;
  }>;
}

export interface AnalyticsResponse {
  monthly: Array<{
    month: string;
    label: string;
    new_businesses: number;
    active_subscriptions: number;
    expired_subscriptions: number;
    revenue_cents: number;
    sales_activity_count: number;
  }>;
  plan_breakdown: Array<{
    code: string;
    name: string;
    business_count: number;
  }>;
}
