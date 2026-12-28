export interface TenantUser {
  id: number;
  tenant_id: number;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'agent';
  is_online: boolean;
  avatar_url?: string | null;
}

export interface MetaIncreaseStep {
  step: number;
  title: string;
  badge?: string;
  description: string;
  action_url?: string | null;
  action_text?: string;
}

export interface MetaMessagingLimits {
  tier: string;
  tier_label: string;
  messaging_limit: number;
  quality_rating: string;
  status: string;
  verified_name?: string;
  code_verification_status?: string;
  phone_number?: string;
  connected?: boolean;
  used_24h?: number;
  percent?: number;
  is_unlimited?: boolean;
  next_tier?: {
    tier: string;
    limit: number;
    label: string;
  } | null;
  meta_manager_url?: string;
  increase_steps?: MetaIncreaseStep[];
}

export interface TenantDashboardData {
  open_conversations: number;
  unassigned_conversations: number;
  unread_messages: number;
  new_contacts_week: number;
  messages_today: number;
  messages_week: number;
  ai_messages_today: number;
  is_paid?: boolean;
  is_expired?: boolean;
  plan_name?: string;
  plan_message_quota?: number;
  plan_slug?: string | null;
  meta_payment_card_added?: boolean;
  subscription?: {
    status: string;
    is_active: boolean;
    is_expired: boolean;
    plan_name: string;
    expires_at: string | null;
    days_left: number | null;
    validity_label: string;
  };
  quota: {
    limit_type?: string;
    used: number;
    used_today?: number;
    total: number | string;
    percent: number;
    is_unlimited?: boolean;
    plan_name?: string;
    meta_tier?: string;
    meta_tier_label?: string;
    validity_label?: string;
    is_expired?: boolean;
    crm_platform_unlimited?: boolean;
  };
  meta_messaging_limits?: MetaMessagingLimits;
  meta?: {
    connected: boolean;
    waba_id?: string;
    business_name?: string;
    tier?: string;
    tier_label?: string;
    messaging_limit?: number;
    credit_balance?: number;
    has_credit_line?: boolean;
    month_spend?: number;
    billing_model?: string;
    currency?: string;
    payment_status?: string;
    is_balance_low?: boolean;
    alert?: string | null;
    quality_rating?: string;
    phone_number?: string;
  };
  meta_payment_issue?: {
    has_issue: boolean;
    error_code?: number;
    reason?: string;
    failed_at?: string;
    broadcast_id?: number;
    broadcast_name?: string;
    template_name?: string;
    waba_id?: string;
    waba_name?: string;
    phone_number?: string;
  } | null;
  recent_conversations: any[];
  daily_messages: { date: string; total: number }[];
}

export interface MetaSetupStatus {
  connected: boolean;
  waba?: {
    id: number;
    waba_id: string;
    business_name?: string;
    status: string;
    quality_rating?: string;
    green_tick?: string;
    tier?: string;
    tier_label?: string;
    messaging_limit?: number;
    credit_balance?: number;
    currency?: string;
    payment_method_status?: string;
    is_balance_low?: boolean;
    token_expires_at?: string;
  };
  meta_messaging_limits?: MetaMessagingLimits;
  phone_numbers: any[];
  templates?: {
    total: number;
    approved: number;
    marketing: number;
    utility: number;
    preview: Array<{
      id: number;
      name: string;
      category: string;
      status: string;
      language: string;
      meta_status?: string;
      body_text?: string;
    }>;
  };
  checklist: {
    connected: boolean;
    phone_verified: boolean;
    webhook_registered: boolean;
    template_category: boolean;
  };
  defaults: {
    app_id: string;
    config_id?: string;
    graph_version: string;
    redirect_uri?: string;
    has_system_config?: boolean;
    system_waba_id?: string;
    system_phone_id?: string;
  };
}

export interface BillingStatus {
  plan: any;
  status: string;
  is_paid?: boolean;
  is_expired?: boolean;
  days_left?: number | null;
  validity_label?: string;
  payment_provider?: string;
  provider?: string;
  trial_ends_at: string | null;
  current_period_end: string | null;
  messages_used: number;
  messages_this_month: number;
  message_quota: number | string;
  usage_percent: number;
  meta_tier?: string;
  meta_tier_label?: string;
  meta_payment_card_added?: boolean;
  crm_unlimited?: boolean;
  plan_message_quota?: number | string;
  plan_messages_used?: number;
  plan_messages_remaining?: number | string;
  plan_usage_percent?: number;
  max_agents: number;
  max_waba: number;
  max_contacts: number;
  max_campaigns?: number | null;
  month_spend: number;
  meta_connected: boolean;
  meta_messaging_limits?: MetaMessagingLimits;
  features: Record<string, boolean>;
}