-- ============================================================================
-- HisaabKitab — Production PostgreSQL / Supabase Schema
-- Strictly enforces user-specific data isolation via Row Level Security (RLS).
-- Never stores UPI PINs, banking passwords, or OTPs.
-- Run this entire file in your Supabase SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. User Profiles & Preferences
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  currency text not null default 'INR',
  theme text not null default 'dark' check (theme in ('light', 'dark', 'system')),
  accent_color text not null default 'indigo',
  session_timeout_minutes integer not null default 30,
  biometric_lock_enabled boolean not null default false,
  notification_preferences jsonb not null default '{
    "newTransaction": true,
    "uncategorized": true,
    "upcomingEmi": true,
    "budgetAlerts": true,
    "savingsMilestone": true,
    "recurringReminder": true,
    "salaryCredited": true,
    "unusualSpending": true,
    "monthlySummary": true
  }'::jsonb,
  dashboard_layout jsonb not null default '["kpis","pending_detected","charts","health_score","budgets_preview","upcoming_emis","goals_preview"]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

-- Automatically create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'User'), '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. Bank Accounts & Wallets
-- ---------------------------------------------------------------------------
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('savings', 'salary', 'current', 'cash', 'credit_card', 'other')),
  institution text default '',
  account_last4 text default '',
  opening_balance numeric(14,2) not null default 0,
  current_balance numeric(14,2) not null default 0,
  credit_limit numeric(14,2),
  billing_due_day integer check (billing_due_day between 1 and 31),
  source text not null default 'manual' check (source in ('manual', 'imported', 'connected')),
  color text not null default '#6366F1',
  last_reconciled_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_accounts_user on public.accounts(user_id);
alter table public.accounts enable row level security;
create policy "accounts_crud_own" on public.accounts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 3. Transactions (Expenses, Income, Transfers, Detected Payments)
-- ---------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  type text not null check (type in ('expense', 'income', 'transfer')),
  amount numeric(14,2) not null check (amount > 0),
  category text not null,
  income_source text,
  merchant text not null default '',
  description text not null default '',
  notes text default '',
  payment_method text not null default 'UPI',
  tags text[] not null default '{}',
  date timestamptz not null default now(),
  source text not null default 'manual' check (source in ('manual', 'imported', 'android_notification', 'sms_parsed', 'ios_shortcut', 'connected_api')),
  status text not null default 'confirmed' check (status in ('confirmed', 'pending_categorization', 'duplicate')),
  is_reimbursable boolean not null default false,
  reimbursed boolean not null default false,
  is_recurring boolean not null default false,
  recurring_interval text check (recurring_interval in ('weekly', 'monthly', 'quarterly', 'yearly')),
  splits jsonb, -- array of { category, amount, note }
  attachment_name text,
  attachment_data_url text,
  external_ref text, -- UPI reference ID or statement hash for deduplication
  dedupe_hash text,
  raw_preview text, -- sanitized notification snippet (OTP/PIN scrubbed)
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tx_user_date on public.transactions(user_id, date desc);
create index if not exists idx_tx_dedupe on public.transactions(user_id, dedupe_hash);
alter table public.transactions enable row level security;
create policy "transactions_crud_own" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 4. Monthly Budgets
-- ---------------------------------------------------------------------------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  monthly_limit numeric(14,2) not null check (monthly_limit > 0),
  month text not null, -- YYYY-MM
  alert_thresholds integer[] not null default '{50,75,90,100}',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique(user_id, category, month)
);

alter table public.budgets enable row level security;
create policy "budgets_crud_own" on public.budgets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 5. Savings Goals
-- ---------------------------------------------------------------------------
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Personal',
  target_amount numeric(14,2) not null check (target_amount > 0),
  current_amount numeric(14,2) not null default 0,
  target_date date not null,
  color text not null default '#10B981',
  icon text not null default 'Target',
  reminder_enabled boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.savings_goals enable row level security;
create policy "goals_crud_own" on public.savings_goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 6. EMI & Loans
-- ---------------------------------------------------------------------------
create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('personal', 'home', 'car', 'bike', 'education', 'credit_card_emi', 'other')),
  lender text not null default '',
  principal_amount numeric(14,2) not null,
  outstanding_principal numeric(14,2) not null,
  interest_rate numeric(6,3) not null,
  emi_amount numeric(14,2) not null,
  start_date date not null,
  end_date date not null,
  due_day integer not null check (due_day between 1 and 31),
  total_tenure_months integer not null,
  paid_emis integer not null default 0,
  interest_paid numeric(14,2) not null default 0,
  principal_paid numeric(14,2) not null default 0,
  last_paid_month text, -- YYYY-MM
  account_id uuid references public.accounts(id) on delete set null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.loans enable row level security;
create policy "loans_crud_own" on public.loans for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 7. Investments
-- ---------------------------------------------------------------------------
create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('mutual_fund', 'stock', 'fd', 'ppf_epf', 'gold', 'bond', 'crypto', 'other')),
  invested_amount numeric(14,2) not null,
  current_value numeric(14,2) not null,
  units numeric(14,4),
  monthly_sip numeric(14,2),
  sip_day integer,
  platform text default '',
  purchase_date date not null,
  notes text default '',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.investments enable row level security;
create policy "investments_crud_own" on public.investments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 8. Notifications Center
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in (
    'new_transaction', 'uncategorized', 'upcoming_emi', 'budget_alert',
    'savings_milestone', 'recurring_reminder', 'salary_credited',
    'unusual_spending', 'monthly_summary', 'system'
  )),
  title text not null,
  message text not null,
  read boolean not null default false,
  severity text not null default 'info' check (severity in ('info', 'success', 'warning', 'danger')),
  transaction_id uuid references public.transactions(id) on delete cascade,
  meta jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_notif_user_created on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "notifications_crud_own" on public.notifications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 9. Paired Devices (Android Companion App & iOS Shortcuts)
-- Stores only SHA-256 hash of pairing token, never raw secret.
-- ---------------------------------------------------------------------------
create table if not exists public.paired_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null,
  platform text not null check (platform in ('android', 'ios', 'web')),
  token_hash text not null unique,
  last_seen_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.paired_devices enable row level security;
create policy "devices_crud_own" on public.paired_devices for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 10. Web Push Subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
create policy "push_crud_own" on public.push_subscriptions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
