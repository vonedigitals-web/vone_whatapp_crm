// Shared TypeScript types for the WhatsApp CRM platform.

export interface Tenant {
  id: number;
  uuid: string;
  name: string;
  slug: string;
  email: string;
  phone?: string;
  business_name?: string;
  status: 'active' | 'suspended' | 'cancelled' | 'trial';
  trial_ends_at?: string | null;
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Plan {
  id: number;
  name: string;
  slug: string;
  price_monthly: number;
  price_yearly: number;
  message_quota: number;
  max_agents: number;
  max_waba: number;
  max_contacts: number;
  max_campaigns: number;
  features: Record<string, boolean>;
  is_active: boolean;
}

export interface User {
  id: number;
  tenant_id: number;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'agent';
  is_online: boolean;
  is_active: boolean;
  last_login_at?: string | null;
  created_at: string;
}

export interface WABA {
  id: number;
  tenant_id: number;
  waba_id: string;
  business_name?: string;
  status: string;
  verification_status: string;
  display_name?: string;
  green_tick_status: string;
  quality_rating: string;
  tier: string;
}

export interface PhoneNumber {
  id: number;
  tenant_id: number;
  waba_id: number;
  phone_number_id: string;
  display_phone_number: string;
  verified_name?: string;
  status: string;
  is_primary: boolean;
}

export interface Contact {
  id: number;
  tenant_id: number;
  phone: string;
  name?: string;
  email?: string;
  avatar_url?: string;
  tags: string[] | { id: number; name: string; color?: string }[];
  custom_fields?: Record<string, any>;
  source?: string;
  opt_in_status?: string;
  is_opted_out?: boolean;
  opted_out_at?: string | null;
  notes?: string;
  last_contacted_at?: string | null;
  last_message_at?: string | null;
  created_at: string;
}

export interface Conversation {
  id: number;
  tenant_id: number;
  contact_id: number;
  phone_number_id: number;
  assigned_agent_id?: number | null;
  status: 'open' | 'pending' | 'resolved' | 'needs_human';
  chat_mode: 'bot' | 'human';
  customer_service_window?: string | null;
  last_message_preview?: string;
  last_message_at?: string | null;
  unread_count: number;
  labels: string[];
  contact?: Contact;
  assigned_agent?: { id: number; name: string } | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: number;
  conversation_id: number;
  wamid: string;
  direction: 'inbound' | 'outbound';
  type: string;
  content: any;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  sender_type: 'customer' | 'agent' | 'bot' | 'system';
  is_template: boolean;
  template_name?: string;
  cost?: number;
  created_at: string;
}

export interface Template {
  id: number;
  tenant_id: number;
  waba_id: number;
  name: string;
  language: string;
  category: 'marketing' | 'utility' | 'authentication';
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  header_type: string;
  header_content?: string | null;
  body_text: string;
  footer_text?: string | null;
  buttons?: any[] | null;
  variables?: any[] | null;
  meta_template_id?: string | null;
  meta_status?: string;
  created_at: string;
}

export interface Campaign {
  id: number;
  tenant_id: number;
  name: string;
  template_id: number;
  segment_id?: number | null;
  status: string;
  scheduled_at?: string | null;
  total_contacts: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
  cost: number;
  template?: { id: number; name: string; category?: string; language?: string };
  created_at: string;
}

export interface Flow {
  id: number;
  tenant_id: number;
  name: string;
  is_active: boolean;
  trigger_type: string;
  trigger_config?: any;
  flow_data?: any;
  node_count: number;
  execution_count: number;
}

export interface Subscription {
  id: number;
  tenant_id: number;
  plan_id: number;
  status: string;
  trial_ends_at?: string | null;
  current_period_start?: string | null;
  current_period_end?: string | null;
  messages_used: number;
  plan?: Plan;
}

export interface MessageStatus {
  message_id: string;
  conversation_id: number;
  status: string;
}

export interface WebSocketEventPayloads {
  MessageReceived: { conversationId: number; message: Message };
  MessageSent: { messageId: number; conversationId: number };
  MessageDelivered: { messageId: number; status: string };
  ConversationUpdated: { conversation: Conversation };
  typing: { conversationId: number; userId: number; isTyping: boolean };
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}