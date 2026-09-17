-- ReviveBot core schema (POPIA-aware waitlist + slot offers)
-- Apply with: supabase db push  OR  run in Supabase SQL editor

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- merchants
-- ---------------------------------------------------------------------------
create table if not exists public.merchants (
  id uuid primary key default gen_random_uuid(),
  business_name text not null,
  yoco_secret_key text not null,
  yoco_webhook_secret text,
  sms_portal_key text not null,
  default_deposit_zar numeric(10, 2) not null default 150.00
    check (default_deposit_zar > 0),
  hold_time_minutes integer not null default 15
    check (hold_time_minutes > 0 and hold_time_minutes <= 120),
  timezone text not null default 'Africa/Johannesburg',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- waitlists
-- client_phone is AES-256-GCM ciphertext (app-level), never plaintext.
-- preferred_days: lowercase weekday codes e.g. {mon,tue,wed}
-- ---------------------------------------------------------------------------
create table if not exists public.waitlists (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  client_name text not null,
  client_phone_ciphertext text not null,
  client_phone_iv text not null,
  client_phone_tag text not null,
  client_phone_last4 char(4),
  popia_opt_in boolean not null default false,
  preferred_days text[] not null default '{}',
  status text not null default 'active'
    check (status in ('active', 'fulfilled', 'opt_out')),
  rank_score integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists waitlists_merchant_active_idx
  on public.waitlists (merchant_id, status, popia_opt_in, created_at)
  where status = 'active' and popia_opt_in = true;

create index if not exists waitlists_preferred_days_idx
  on public.waitlists using gin (preferred_days);

-- ---------------------------------------------------------------------------
-- slot_offers
-- ---------------------------------------------------------------------------
create table if not exists public.slot_offers (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  waitlist_id uuid not null references public.waitlists (id) on delete restrict,
  cancellation_time timestamptz not null,
  slot_start timestamptz not null,
  discounted_price_zar numeric(10, 2) not null check (discounted_price_zar > 0),
  expires_at timestamptz not null,
  yoco_checkout_id text,
  yoco_redirect_url text,
  qstash_message_id text,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'expired', 'paid')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists slot_offers_pending_expiry_idx
  on public.slot_offers (expires_at)
  where status = 'pending';

create index if not exists slot_offers_checkout_idx
  on public.slot_offers (yoco_checkout_id)
  where yoco_checkout_id is not null;

create index if not exists slot_offers_merchant_slot_idx
  on public.slot_offers (merchant_id, slot_start, status);

-- One pending offer per waitlist lead per canceled slot
create unique index if not exists slot_offers_unique_pending_lead
  on public.slot_offers (merchant_id, waitlist_id, slot_start)
  where status in ('pending', 'paid', 'accepted');

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists merchants_set_updated_at on public.merchants;
create trigger merchants_set_updated_at
  before update on public.merchants
  for each row execute function public.set_updated_at();

drop trigger if exists waitlists_set_updated_at on public.waitlists;
create trigger waitlists_set_updated_at
  before update on public.waitlists
  for each row execute function public.set_updated_at();

drop trigger if exists slot_offers_set_updated_at on public.slot_offers;
create trigger slot_offers_set_updated_at
  before update on public.slot_offers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: service role bypasses; no anon/authenticated access for MVP APIs
-- ---------------------------------------------------------------------------
alter table public.merchants enable row level security;
alter table public.waitlists enable row level security;
alter table public.slot_offers enable row level security;

-- Deny-by-default for anon/authenticated; server uses service role key.
-- Future merchant dashboard policies can be added here.
