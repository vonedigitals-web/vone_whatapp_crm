-- =====================================================
-- WhatsApp CRM - MySQL 8 Schema
-- Generated from Laravel migrations (000001 - 000032)
-- Charset: utf8mb4 / Collation: utf8mb4_unicode_ci
-- =====================================================

CREATE TABLE IF NOT EXISTS migrations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  migration VARCHAR(255) NOT NULL,
  batch INT NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000001 create_plans_table
CREATE TABLE IF NOT EXISTS plans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  price_monthly DECIMAL(10,2) NOT NULL,
  price_yearly DECIMAL(10,2) NOT NULL,
  message_quota INT NOT NULL DEFAULT 1000,
  max_agents INT NOT NULL DEFAULT 1,
  max_waba INT NOT NULL DEFAULT 1,
  max_contacts INT NOT NULL DEFAULT 1000,
  max_campaigns INT NOT NULL DEFAULT 10,
  features JSON NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ui_plans_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000002 create_tenants_table
CREATE TABLE IF NOT EXISTS tenants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  uuid CHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(255) NULL,
  business_name VARCHAR(255) NULL,
  business_category VARCHAR(255) NULL,
  website VARCHAR(255) NULL,
  logo_url VARCHAR(255) NULL,
  timezone VARCHAR(255) NOT NULL DEFAULT 'Asia/Kolkata',
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  status ENUM('active','suspended','cancelled','trial') NOT NULL DEFAULT 'trial',
  trial_ends_at TIMESTAMP NULL,
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY tenants_uuid_unique (uuid),
  UNIQUE KEY ui_tenants_slug (slug),
  UNIQUE KEY ui_tenants_email (email),
  KEY idx_tenants_status (status),
  KEY idx_tenants_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000003 create_admin_users_table
CREATE TABLE IF NOT EXISTS admin_users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('owner','admin','support','auditor','readonly') NOT NULL,
  permissions JSON NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  two_factor_secret VARCHAR(255) NULL,
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  last_login_at TIMESTAMP NULL,
  last_login_ip VARCHAR(45) NULL,
  failed_logins INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ui_admin_users_email (email),
  KEY idx_admin_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000004 create_users_table
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','manager','agent') NOT NULL DEFAULT 'agent',
  avatar_url VARCHAR(255) NULL,
  is_online TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  max_concurrent_chats INT NOT NULL DEFAULT 10,
  working_hours JSON NULL,
  two_factor_enabled TINYINT(1) NOT NULL DEFAULT 0,
  two_factor_secret VARCHAR(255) NULL,
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY users_tenant_id_email_unique (tenant_id, email),
  KEY idx_users_tenant_id (tenant_id),
  CONSTRAINT fk_users_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000005 create_wabas_table
CREATE TABLE IF NOT EXISTS wabas (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  waba_id VARCHAR(50) NOT NULL,
  business_name VARCHAR(255) NOT NULL,
  status ENUM('pending','active','suspended','disabled') NOT NULL DEFAULT 'pending',
  verification_status ENUM('unverified','pending','verified') NOT NULL DEFAULT 'unverified',
  display_name VARCHAR(255) NULL,
  green_tick_status ENUM('none','requested','approved','rejected') NOT NULL DEFAULT 'none',
  quality_rating ENUM('green','yellow','red') NOT NULL DEFAULT 'green',
  tier ENUM('unverified','TIER_100','TIER_1K','TIER_10K','TIER_100K','TIER_UNLIMITED') NOT NULL DEFAULT 'unverified',
  token_encrypted TEXT NULL,
  token_expires_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY wabas_tenant_id_waba_id_unique (tenant_id, waba_id),
  CONSTRAINT fk_wabas_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000006 create_phone_numbers_table
CREATE TABLE IF NOT EXISTS phone_numbers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  waba_id BIGINT UNSIGNED NOT NULL,
  phone_number_id VARCHAR(50) NOT NULL,
  display_phone_number VARCHAR(20) NOT NULL,
  verified_name VARCHAR(255) NULL,
  status ENUM('pending','verified','flagged','disabled') NOT NULL DEFAULT 'pending',
  webhook_url VARCHAR(500) NULL,
  webhook_verify_token VARCHAR(255) NULL,
  quality_rating ENUM('green','yellow','red') NOT NULL DEFAULT 'green',
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY phone_numbers_tenant_id_phone_number_id_unique (tenant_id, phone_number_id),
  CONSTRAINT fk_phone_numbers_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_phone_numbers_waba_id FOREIGN KEY (waba_id) REFERENCES wabas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000007 create_contacts_table
CREATE TABLE IF NOT EXISTS contacts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  phone VARCHAR(20) NOT NULL,
  name VARCHAR(255) NULL,
  email VARCHAR(255) NULL,
  avatar_url VARCHAR(255) NULL,
  tags JSON NULL,
  custom_fields JSON NULL,
  source ENUM('whatsapp','csv','api','manual','webhook') NOT NULL DEFAULT 'whatsapp',
  opt_in_status ENUM('opted_in','opted_out','pending') NOT NULL DEFAULT 'opted_in',
  opt_in_date TIMESTAMP NULL,
  opt_out_date TIMESTAMP NULL,
  last_message_at TIMESTAMP NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY contacts_tenant_id_phone_unique (tenant_id, phone),
  KEY idx_contacts_tenant_id (tenant_id),
  KEY idx_contacts_last_message_at (last_message_at),
  FULLTEXT KEY ft_contacts_name_email (name, email),
  CONSTRAINT fk_contacts_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000008 create_conversations_table
CREATE TABLE IF NOT EXISTS conversations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  contact_id BIGINT UNSIGNED NOT NULL,
  phone_number_id BIGINT UNSIGNED NOT NULL,
  assigned_agent_id BIGINT UNSIGNED NULL,
  status ENUM('open','pending','resolved','needs_human') NOT NULL DEFAULT 'open',
  chat_mode ENUM('bot','human') NOT NULL DEFAULT 'bot',
  customer_service_window TIMESTAMP NULL,
  last_message_at TIMESTAMP NULL,
  last_message_preview VARCHAR(255) NULL,
  unread_count INT NOT NULL DEFAULT 0,
  labels JSON NULL,
  flow_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_conversations_tenant_id_status (tenant_id, status),
  KEY idx_conversations_assigned_agent_id (assigned_agent_id),
  KEY idx_conversations_last_message_at (last_message_at),
  CONSTRAINT fk_conversations_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_conversations_contact_id FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
  CONSTRAINT fk_conversations_phone_number_id FOREIGN KEY (phone_number_id) REFERENCES phone_numbers(id) ON DELETE CASCADE,
  CONSTRAINT fk_conversations_assigned_agent_id FOREIGN KEY (assigned_agent_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000009 create_messages_table
CREATE TABLE IF NOT EXISTS messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  tenant_id BIGINT UNSIGNED NOT NULL,
  wamid VARCHAR(50) NOT NULL,
  direction ENUM('inbound','outbound') NOT NULL,
  type ENUM('text','image','video','audio','document','location','sticker','reaction','interactive','template','system') NOT NULL,
  content JSON NULL,
  status ENUM('pending','sent','delivered','read','failed') NOT NULL DEFAULT 'pending',
  failure_reason TEXT NULL,
  sender_type ENUM('customer','agent','bot','system') NOT NULL,
  agent_id BIGINT UNSIGNED NULL,
  is_template TINYINT(1) NOT NULL DEFAULT 0,
  template_name VARCHAR(255) NULL,
  template_category ENUM('marketing','utility','authentication') NULL,
  cost DECIMAL(10,4) NULL,
  sent_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ui_messages_wamid (wamid),
  KEY idx_messages_conversation_id (conversation_id),
  KEY idx_messages_tenant_id (tenant_id),
  KEY idx_messages_wamid (wamid),
  KEY idx_messages_status (status),
  KEY idx_messages_created_at (created_at),
  CONSTRAINT fk_messages_conversation_id FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000010 create_internal_notes_table
CREATE TABLE IF NOT EXISTS internal_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  agent_id BIGINT UNSIGNED NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_internal_notes_conversation_id (conversation_id),
  CONSTRAINT fk_internal_notes_conversation_id FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_internal_notes_agent_id FOREIGN KEY (agent_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000011 create_quick_replies_table
CREATE TABLE IF NOT EXISTS quick_replies (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  shortcut VARCHAR(50) NOT NULL,
  message TEXT NOT NULL,
  category VARCHAR(100) NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_quick_replies_tenant_id (tenant_id),
  CONSTRAINT fk_quick_replies_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000012 create_templates_table
CREATE TABLE IF NOT EXISTS templates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  waba_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  category ENUM('marketing','utility','authentication') NOT NULL,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  rejection_reason TEXT NULL,
  header_type ENUM('none','text','image','video','document') NOT NULL DEFAULT 'none',
  header_content TEXT NULL,
  body_text TEXT NOT NULL,
  footer_text VARCHAR(255) NULL,
  buttons JSON NULL,
  variables JSON NULL,
  meta_template_id VARCHAR(50) NULL,
  meta_status ENUM('PENDING','APPROVED','REJECTED') NULL,
  usage_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_templates_tenant_id (tenant_id),
  KEY idx_templates_status (status),
  CONSTRAINT fk_templates_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_templates_waba_id FOREIGN KEY (waba_id) REFERENCES wabas(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000013 create_segments_table
CREATE TABLE IF NOT EXISTS segments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  filters JSON NULL,
  contact_count INT NOT NULL DEFAULT 0,
  last_calculated_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_segments_tenant_id (tenant_id),
  CONSTRAINT fk_segments_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000014 create_campaigns_table
CREATE TABLE IF NOT EXISTS campaigns (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  template_id BIGINT UNSIGNED NOT NULL,
  segment_id BIGINT UNSIGNED NULL,
  status ENUM('draft','scheduled','sending','completed','paused','failed') NOT NULL DEFAULT 'draft',
  scheduled_at TIMESTAMP NULL,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  total_contacts INT NOT NULL DEFAULT 0,
  sent_count INT NOT NULL DEFAULT 0,
  delivered_count INT NOT NULL DEFAULT 0,
  read_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  cost DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_campaigns_tenant_id (tenant_id),
  KEY idx_campaigns_status (status),
  CONSTRAINT fk_campaigns_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_campaigns_template_id FOREIGN KEY (template_id) REFERENCES templates(id) ON DELETE CASCADE,
  CONSTRAINT fk_campaigns_segment_id FOREIGN KEY (segment_id) REFERENCES segments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000015 create_flows_table
CREATE TABLE IF NOT EXISTS flows (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  trigger_type ENUM('keyword','button_click','new_contact','no_reply_timeout','tag_added') NOT NULL,
  trigger_config JSON NULL,
  flow_data JSON NULL,
  node_count INT NOT NULL DEFAULT 0,
  execution_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_flows_tenant_id (tenant_id),
  KEY idx_flows_trigger_type (trigger_type),
  CONSTRAINT fk_flows_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000016 create_flow_executions_table
CREATE TABLE IF NOT EXISTS flow_executions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  flow_id BIGINT UNSIGNED NOT NULL,
  conversation_id BIGINT UNSIGNED NOT NULL,
  contact_id BIGINT UNSIGNED NOT NULL,
  current_node_id VARCHAR(50) NULL,
  status ENUM('active','completed','failed','paused') NOT NULL DEFAULT 'active',
  started_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  collected_data JSON NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_flow_executions_flow_id (flow_id),
  KEY idx_flow_executions_status (status),
  CONSTRAINT fk_flow_executions_flow_id FOREIGN KEY (flow_id) REFERENCES flows(id) ON DELETE CASCADE,
  CONSTRAINT fk_flow_executions_conversation_id FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_flow_executions_contact_id FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000017 create_ai_agent_configs_table
CREATE TABLE IF NOT EXISTS ai_agent_configs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 0,
  system_prompt TEXT NULL,
  model VARCHAR(50) NOT NULL DEFAULT 'llama-3.3-70b-versatile',
  temperature DECIMAL(3,2) NOT NULL DEFAULT 0.7,
  max_tokens INT NOT NULL DEFAULT 500,
  confidence_threshold DECIMAL(3,2) NOT NULL DEFAULT 0.8,
  context_window INT NOT NULL DEFAULT 10,
  knowledge_base TEXT NULL,
  language_override VARCHAR(10) NULL,
  handoff_message TEXT NOT NULL DEFAULT 'Let me connect you with a human agent.',
  auto_handoff_keywords JSON NULL,
  monthly_cost DECIMAL(10,2) NOT NULL DEFAULT 0,
  messages_used INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ai_agent_configs_tenant_id_unique (tenant_id),
  CONSTRAINT fk_ai_agent_configs_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000018 create_subscriptions_table
CREATE TABLE IF NOT EXISTS subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  plan_id BIGINT UNSIGNED NOT NULL,
  payment_provider ENUM('razorpay','stripe','manual') NOT NULL,
  payment_subscription_id VARCHAR(255) NULL,
  payment_customer_id VARCHAR(255) NULL,
  status ENUM('active','past_due','cancelled','trialing') NOT NULL DEFAULT 'trialing',
  trial_ends_at TIMESTAMP NULL,
  current_period_start TIMESTAMP NULL,
  current_period_end TIMESTAMP NULL,
  messages_used INT NOT NULL DEFAULT 0,
  contacts_used INT NOT NULL DEFAULT 0,
  auto_renew TINYINT(1) NOT NULL DEFAULT 1,
  cancelled_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_subscriptions_tenant_id (tenant_id),
  KEY idx_subscriptions_status (status),
  CONSTRAINT fk_subscriptions_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_subscriptions_plan_id FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000019 create_invoices_table
CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  subscription_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM('pending','paid','failed','refunded') NOT NULL DEFAULT 'pending',
  payment_id VARCHAR(255) NULL,
  invoice_url VARCHAR(255) NULL,
  invoice_number VARCHAR(50) NULL,
  paid_at TIMESTAMP NULL,
  due_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ui_invoices_invoice_number (invoice_number),
  KEY idx_invoices_tenant_id (tenant_id),
  KEY idx_invoices_status (status),
  CONSTRAINT fk_invoices_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_invoices_subscription_id FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000020 create_analytics_daily_table
CREATE TABLE IF NOT EXISTS analytics_daily (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  date DATE NOT NULL,
  messages_sent INT NOT NULL DEFAULT 0,
  messages_delivered INT NOT NULL DEFAULT 0,
  messages_read INT NOT NULL DEFAULT 0,
  messages_failed INT NOT NULL DEFAULT 0,
  messages_inbound INT NOT NULL DEFAULT 0,
  new_contacts INT NOT NULL DEFAULT 0,
  conversations_opened INT NOT NULL DEFAULT 0,
  conversations_resolved INT NOT NULL DEFAULT 0,
  avg_first_reply_seconds INT NULL,
  avg_resolution_seconds INT NULL,
  campaign_count INT NOT NULL DEFAULT 0,
  cost_total DECIMAL(10,4) NOT NULL DEFAULT 0,
  ai_messages INT NOT NULL DEFAULT 0,
  ai_handoffs INT NOT NULL DEFAULT 0,
  templates_used INT NOT NULL DEFAULT 0,
  contacts_added INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY analytics_daily_tenant_id_date_unique (tenant_id, date),
  KEY idx_analytics_daily_tenant_id (tenant_id),
  KEY idx_analytics_daily_date (date),
  CONSTRAINT fk_analytics_daily_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000021 create_feature_flags_table
CREATE TABLE IF NOT EXISTS feature_flags (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  is_global TINYINT(1) NOT NULL DEFAULT 0,
  enabled_by_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ui_feature_flags_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000022 create_feature_flag_tenants_table
CREATE TABLE IF NOT EXISTS feature_flag_tenants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  feature_flag_id BIGINT UNSIGNED NOT NULL,
  tenant_id BIGINT UNSIGNED NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY feature_flag_tenants_feature_flag_id_tenant_id_unique (feature_flag_id, tenant_id),
  CONSTRAINT fk_feature_flag_tenants_feature_flag_id FOREIGN KEY (feature_flag_id) REFERENCES feature_flags(id) ON DELETE CASCADE,
  CONSTRAINT fk_feature_flag_tenants_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000023 create_abuse_scores_table
CREATE TABLE IF NOT EXISTS abuse_scores (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  total_score INT NOT NULL DEFAULT 0,
  signup_risk INT NOT NULL DEFAULT 0,
  usage_anomaly INT NOT NULL DEFAULT 0,
  behavior_risk INT NOT NULL DEFAULT 0,
  status ENUM('clean','watch','warn','block') NOT NULL DEFAULT 'clean',
  last_calculated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  flagged_at TIMESTAMP NULL,
  reviewed_by BIGINT UNSIGNED NULL,
  review_notes TEXT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY abuse_scores_tenant_id_unique (tenant_id),
  KEY idx_abuse_scores_status (status),
  KEY idx_abuse_scores_total_score (total_score),
  CONSTRAINT fk_abuse_scores_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_abuse_scores_reviewed_by FOREIGN KEY (reviewed_by) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000024 create_platform_metrics_table
CREATE TABLE IF NOT EXISTS platform_metrics (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  recorded_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  cpu_usage DECIMAL(5,2) NULL,
  ram_usage DECIMAL(5,2) NULL,
  disk_usage DECIMAL(5,2) NULL,
  db_connections_active INT NULL,
  db_connections_max INT NULL,
  redis_memory_used_mb INT NULL,
  redis_memory_max_mb INT NULL,
  redis_keys INT NULL,
  queue_depth_inbound INT NOT NULL DEFAULT 0,
  queue_depth_campaign INT NOT NULL DEFAULT 0,
  queue_depth_ai INT NOT NULL DEFAULT 0,
  queue_depth_failed INT NOT NULL DEFAULT 0,
  meta_api_latency_ms INT NULL,
  openai_api_latency_ms INT NULL,
  webhook_error_rate DECIMAL(5,4) NULL,
  active_websocket_connections INT NULL,
  total_tenants_active INT NULL,
  total_messages_today BIGINT NULL,
  PRIMARY KEY (id),
  KEY idx_platform_metrics_recorded_at (recorded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000025 create_alerts_table
CREATE TABLE IF NOT EXISTS alerts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  severity ENUM('info','warning','critical') NOT NULL,
  category ENUM('system','billing','abuse','meta','tenant') NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  tenant_id BIGINT UNSIGNED NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  is_resolved TINYINT(1) NOT NULL DEFAULT 0,
  resolved_by BIGINT UNSIGNED NULL,
  resolved_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_alerts_is_read_created_at (is_read, created_at),
  KEY idx_alerts_severity (severity),
  KEY idx_alerts_tenant_id (tenant_id),
  CONSTRAINT fk_alerts_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL,
  CONSTRAINT fk_alerts_resolved_by FOREIGN KEY (resolved_by) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000026 create_admin_activity_log_table
CREATE TABLE IF NOT EXISTS admin_activity_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id BIGINT UNSIGNED NOT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NULL,
  entity_id INT NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_admin_activity_log_admin_id (admin_id),
  KEY idx_admin_activity_log_action (action),
  KEY idx_admin_activity_log_entity_type_entity_id (entity_type, entity_id),
  KEY idx_admin_activity_log_created_at (created_at),
  CONSTRAINT fk_admin_activity_log_admin_id FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000027 create_audit_logs_table
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id INT NOT NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_audit_logs_tenant_id (tenant_id),
  KEY idx_audit_logs_entity_type_entity_id (entity_type, entity_id),
  KEY idx_audit_logs_created_at (created_at),
  CONSTRAINT fk_audit_logs_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_audit_logs_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000028 create_impersonation_logs_table
CREATE TABLE IF NOT EXISTS impersonation_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id BIGINT UNSIGNED NOT NULL,
  tenant_id BIGINT UNSIGNED NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  started_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP NULL,
  expires_at TIMESTAMP NULL,
  ip_address VARCHAR(45) NULL,
  actions_performed JSON NULL,
  PRIMARY KEY (id),
  KEY idx_impersonation_logs_admin_id (admin_id),
  KEY idx_impersonation_logs_tenant_id (tenant_id),
  KEY idx_impersonation_logs_expires_at (expires_at),
  CONSTRAINT fk_impersonation_logs_admin_id FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE,
  CONSTRAINT fk_impersonation_logs_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000029 create_webhook_events_table
CREATE TABLE IF NOT EXISTS webhook_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tenant_id BIGINT UNSIGNED NULL,
  source ENUM('meta','razorpay','stripe','n8n','custom') NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  payload JSON NULL,
  processed TINYINT(1) NOT NULL DEFAULT 0,
  processed_at TIMESTAMP NULL,
  error TEXT NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_webhook_events_tenant_id (tenant_id),
  KEY idx_webhook_events_source_event_type (source, event_type),
  KEY idx_webhook_events_processed (processed),
  CONSTRAINT fk_webhook_events_tenant_id FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000030 create_platform_settings_table
CREATE TABLE IF NOT EXISTS platform_settings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key VARCHAR(100) NOT NULL,
  setting_value JSON NULL,
  description TEXT NULL,
  updated_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  UNIQUE KEY ui_platform_settings_setting_key (setting_key),
  CONSTRAINT fk_platform_settings_updated_by FOREIGN KEY (updated_by) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000031 create_announcements_table
CREATE TABLE IF NOT EXISTS announcements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  type ENUM('info','warning','maintenance','feature') NOT NULL DEFAULT 'info',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  show_from TIMESTAMP NULL,
  show_until TIMESTAMP NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_announcements_created_by FOREIGN KEY (created_by) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2024_01_01_000032 create_global_search_table
CREATE TABLE IF NOT EXISTS global_search (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  searchable_type VARCHAR(50) NOT NULL,
  searchable_id INT NOT NULL,
  tenant_id INT NULL,
  title VARCHAR(255) NOT NULL,
  subtitle VARCHAR(255) NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NULL,
  updated_at TIMESTAMP NULL,
  PRIMARY KEY (id),
  KEY idx_global_search_searchable_type (searchable_type),
  KEY idx_global_search_tenant_id (tenant_id),
  FULLTEXT KEY ft_global_search_title_subtitle (title, subtitle)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Mark all migrations as already run (batch 1)
INSERT INTO migrations (migration, batch) VALUES
  ('2024_01_01_000001_create_plans_table', 1),
  ('2024_01_01_000002_create_tenants_table', 1),
  ('2024_01_01_000003_create_admin_users_table', 1),
  ('2024_01_01_000004_create_users_table', 1),
  ('2024_01_01_000005_create_wabas_table', 1),
  ('2024_01_01_000006_create_phone_numbers_table', 1),
  ('2024_01_01_000007_create_contacts_table', 1),
  ('2024_01_01_000008_create_conversations_table', 1),
  ('2024_01_01_000009_create_messages_table', 1),
  ('2024_01_01_000010_create_internal_notes_table', 1),
  ('2024_01_01_000011_create_quick_replies_table', 1),
  ('2024_01_01_000012_create_templates_table', 1),
  ('2024_01_01_000013_create_segments_table', 1),
  ('2024_01_01_000014_create_campaigns_table', 1),
  ('2024_01_01_000015_create_flows_table', 1),
  ('2024_01_01_000016_create_flow_executions_table', 1),
  ('2024_01_01_000017_create_ai_agent_configs_table', 1),
  ('2024_01_01_000018_create_subscriptions_table', 1),
  ('2024_01_01_000019_create_invoices_table', 1),
  ('2024_01_01_000020_create_analytics_daily_table', 1),
  ('2024_01_01_000021_create_feature_flags_table', 1),
  ('2024_01_01_000022_create_feature_flag_tenants_table', 1),
  ('2024_01_01_000023_create_abuse_scores_table', 1),
  ('2024_01_01_000024_create_platform_metrics_table', 1),
  ('2024_01_01_000025_create_alerts_table', 1),
  ('2024_01_01_000026_create_admin_activity_log_table', 1),
  ('2024_01_01_000027_create_audit_logs_table', 1),
  ('2024_01_01_000028_create_impersonation_logs_table', 1),
  ('2024_01_01_000029_create_webhook_events_table', 1),
  ('2024_01_01_000030_create_platform_settings_table', 1),
  ('2024_01_01_000031_create_announcements_table', 1),
  ('2024_01_01_000032_create_global_search_table', 1);