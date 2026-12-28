export interface AdminSession {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'support' | 'auditor' | 'readonly';
  permissions: string[];
  created_at: string;
}

export interface AdminDashboardStats {
  active_tenants: number;
  trial_tenants: number;
  suspended_tenants: number;
  total_tenants: number;
  total_users: number;
  new_signups_month: number;
  messages_today: number;
  messages_month: number;
  total_platform_cost_month: number;
  campaigns_month: number;
  messages_in_range?: number;
  signups_in_range?: number;
  campaigns_in_range?: number;
  mrr: number;
  pending_invoices_amount: number;
  open_conversations: number;
}

export interface AdminDashboardMetrics {
  daily_messages: { date: string; inbound: number; outbound: number; total: number }[];
  plan_distribution: { name: string; tenants: number }[];
}

export interface AdminTenantRow {
  id: number;
  name: string;
  slug?: string;
  business_name?: string;
  email: string;
  phone?: string | null;
  status: string;
  plan_name?: string;
  plan_slug?: string | null;
  messages_month: number;
  mrr: number;
  payment_status?: string;
  auto_renew?: boolean;
  contacts_count?: number;
  users_count?: number;
  last_login_at: string | null;
  created_at: string;
}

export interface PlatformHealth {
  cpu_usage: number | null;
  ram_usage: number | null;
  disk_usage: number | null;
  queue_depth_inbound: number;
  queue_depth_campaign: number;
  queue_depth_ai: number;
  queue_depth_failed: number;
  meta_api_latency_ms: number | null;
  openai_api_latency_ms: number | null;
  total_tenants_active: number;
  total_messages_today: number;
  recorded_at: string;
}

export interface AdminAlert {
  id: number;
  severity: 'info' | 'warning' | 'critical';
  category: 'system' | 'billing' | 'abuse' | 'meta' | 'tenant';
  title: string;
  message: string;
  tenant_id: number | null;
  is_read: boolean;
  is_resolved: boolean;
  created_at: string;
}

export interface ImpersonationSession {
  url: string;
  expires_at: string;
  ttl_minutes: number;
}