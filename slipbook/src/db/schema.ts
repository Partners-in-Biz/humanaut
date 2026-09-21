export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL,
  email TEXT NOT NULL,
  first_name TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free',
  plan_renews_at TEXT,
  plan_cancelled_at TEXT,
  cloud_delete_after TEXT,
  ai_included_used_this_month INTEGER NOT NULL DEFAULT 0,
  ai_month_key TEXT NOT NULL,
  purchased_credits_balance INTEGER NOT NULL DEFAULT 0,
  first_expense_saved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  amount_zar_cents INTEGER,
  credits INTEGER,
  remaining INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  trading_name TEXT,
  fy_end_month INTEGER NOT NULL,
  vat_status TEXT NOT NULL,
  vat_number TEXT,
  accountant_email TEXT,
  notes TEXT,
  archived_at TEXT,
  currency TEXT NOT NULL DEFAULT 'ZAR',
  last_used_at TEXT
);

CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  registration TEXT NOT NULL,
  nickname TEXT,
  make TEXT,
  model TEXT,
  year INTEGER,
  colour TEXT,
  notes TEXT,
  opening_odometer_fy INTEGER,
  closing_odometer_fy INTEGER,
  current_odometer INTEGER
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  date TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  vat_cents INTEGER,
  amount_includes_vat INTEGER NOT NULL DEFAULT 1,
  category TEXT NOT NULL,
  vendor TEXT,
  who_with TEXT,
  client_job TEXT,
  payment_method TEXT,
  notes TEXT,
  billable INTEGER NOT NULL DEFAULT 0,
  split_business_percent INTEGER NOT NULL DEFAULT 100,
  evidence_status TEXT NOT NULL,
  linked_trip_id TEXT,
  sealed_period_id TEXT,
  source TEXT NOT NULL,
  local_photo_uri TEXT,
  local_photo_uri_2 TEXT,
  cloud_photo_key TEXT,
  cloud_photo_key_2 TEXT,
  is_example INTEGER NOT NULL DEFAULT 0,
  posted INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  vehicle_id TEXT NOT NULL,
  date TEXT NOT NULL,
  from_place TEXT NOT NULL,
  to_place TEXT NOT NULL,
  reason TEXT NOT NULL,
  open_km INTEGER,
  close_km INTEGER,
  trip_km INTEGER NOT NULL,
  linked_expense_id TEXT,
  notes TEXT,
  client_job TEXT,
  local_open_photo_uri TEXT,
  local_close_photo_uri TEXT,
  cloud_open_photo_key TEXT,
  cloud_close_photo_key TEXT,
  sealed_period_id TEXT,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recurring_templates (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  payee TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  category TEXT NOT NULL,
  cadence TEXT NOT NULL,
  next_due_on TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  label TEXT NOT NULL,
  cost_cents INTEGER NOT NULL,
  in_use_on TEXT NOT NULL,
  photo_uri TEXT,
  serial TEXT,
  supplier TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS home_office (
  business_id TEXT PRIMARY KEY,
  home_m2 REAL NOT NULL,
  office_m2 REAL NOT NULL,
  percent REAL NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS period_seals (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  marked_sent_at TEXT NOT NULL,
  slip_count INTEGER NOT NULL,
  trip_count INTEGER NOT NULL,
  total_cents INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS change_requests (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  field TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  why TEXT NOT NULL,
  status TEXT NOT NULL,
  new_business_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
