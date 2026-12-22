CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS finance_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  monthly_income numeric(14, 2) NOT NULL DEFAULT 0 CHECK (monthly_income >= 0),
  current_balance numeric(14, 2) NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
  fixed_obligations numeric(14, 2) NOT NULL DEFAULT 0 CHECK (fixed_obligations >= 0),
  essential_expenses numeric(14, 2) NOT NULL DEFAULT 0 CHECK (essential_expenses >= 0),
  savings_commitment numeric(14, 2) NOT NULL DEFAULT 0 CHECK (savings_commitment >= 0),
  planned_expenses numeric(14, 2) NOT NULL DEFAULT 0 CHECK (planned_expenses >= 0),
  payday_day smallint NOT NULL DEFAULT 1 CHECK (payday_day BETWEEN 1 AND 28),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  category varchar(32) NOT NULL CHECK (category IN (
    'Housing', 'Groceries', 'Food', 'Transport', 'Shopping', 'Healthcare',
    'Entertainment', 'Education', 'EMI', 'Utilities', 'Travel', 'Salary', 'Other'
  )),
  type varchar(8) NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  occurred_at date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON transactions(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS transactions_user_category_idx ON transactions(user_id, category);

CREATE TABLE IF NOT EXISTS recurring_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  category varchar(32) NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  due_day smallint NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS financial_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  target_amount numeric(14, 2) NOT NULL CHECK (target_amount > 0),
  saved_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (saved_amount >= 0),
  target_date date,
  monthly_contribution numeric(14, 2) NOT NULL DEFAULT 0 CHECK (monthly_contribution >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  outstanding_principal numeric(14, 2) NOT NULL CHECK (outstanding_principal >= 0),
  annual_interest_rate numeric(7, 4) NOT NULL CHECK (annual_interest_rate >= 0),
  monthly_payment numeric(14, 2) NOT NULL CHECK (monthly_payment >= 0),
  next_due_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS financial_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  inputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(160) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role varchar(16) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action varchar(64) NOT NULL,
  record_type varchar(64) NOT NULL,
  record_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_user_date_idx ON audit_logs(user_id, created_at DESC);
