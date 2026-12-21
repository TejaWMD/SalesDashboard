-- =============================================================================
-- WMD Sales Dashboard — Supabase Database Schema
-- Project: mjichzlfjhmmjuxwizaj (https://mjichzlfjhmmjuxwizaj.supabase.co)
-- Compatible with MainApp (omkpwhlvidwyhdivqpoe) `sync-user-access`
-- & SQL Accounting Firebird Order Tracking Sync
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- 1. Users table (aligned with MainApp & Purchase)
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT,
  role TEXT NOT NULL DEFAULT 'staff'
    CHECK (role IN ('superadmin', 'admin', 'manager', 'account_manager', 'staff')),
  role_label TEXT DEFAULT 'Staff',
  department TEXT NOT NULL DEFAULT 'Sales',
  avatar_initials TEXT DEFAULT 'WM',
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'Active'
    CHECK (status IN ('Active', 'Inactive')),
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON public.users (lower(email));
CREATE INDEX IF NOT EXISTS idx_users_status ON public.users (status);

-- 2. Sales Orders (Order Tracking Header synced from SQL Accounting SL_SO + SL_IV + SL_DO)
CREATE TABLE IF NOT EXISTS public.sales_orders (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_db TEXT NOT NULL CHECK (source_db IN ('ACC-0002', 'ACC-0006')),
  doc_key BIGINT NOT NULL,
  doc_no TEXT NOT NULL,
  doc_date DATE NOT NULL,
  po_code TEXT NOT NULL DEFAULT '',
  company_code TEXT NOT NULL DEFAULT '',
  company_name TEXT NOT NULL DEFAULT '',
  amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  has_invoice BOOLEAN NOT NULL DEFAULT false,
  invoice_nos TEXT[] NOT NULL DEFAULT '{}',
  first_invoice_date DATE,
  has_do BOOLEAN NOT NULL DEFAULT false,
  do_nos TEXT[] NOT NULL DEFAULT '{}',
  first_do_date DATE,
  auto_status TEXT NOT NULL DEFAULT 'order_received'
    CHECK (auto_status IN ('order_received', 'ready_for_production', 'out_for_delivery')),
  manual_status TEXT
    CHECK (manual_status IS NULL OR manual_status IN ('order_received', 'ready_for_production', 'ready_for_delivery', 'out_for_delivery', 'delivered', 'late')),
  manual_status_updated_by TEXT,
  manual_status_updated_at TIMESTAMPTZ,
  delivery_remark TEXT,
  delivery_remark_updated_by TEXT,
  delivery_remark_updated_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sales_orders_source_db_doc_key_key UNIQUE (source_db, doc_key)
);

-- Idempotent column additions for existing deployments
ALTER TABLE public.sales_orders
  ADD COLUMN IF NOT EXISTS delivery_remark TEXT,
  ADD COLUMN IF NOT EXISTS delivery_remark_updated_by TEXT,
  ADD COLUMN IF NOT EXISTS delivery_remark_updated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_sales_orders_doc_date
  ON public.sales_orders (doc_date DESC);
CREATE INDEX IF NOT EXISTS idx_sales_orders_source_doc_no
  ON public.sales_orders (source_db, doc_no);
CREATE INDEX IF NOT EXISTS idx_sales_orders_has_do_doc_date
  ON public.sales_orders (has_do, doc_date DESC);

-- 3. Sales Order Line Items (SKU breakdown synced from SQL Accounting SL_SODTL + SL_DODTL)
CREATE TABLE IF NOT EXISTS public.sales_order_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sales_order_id BIGINT NOT NULL REFERENCES public.sales_orders(id) ON DELETE CASCADE,
  source_db TEXT NOT NULL CHECK (source_db IN ('ACC-0002', 'ACC-0006')),
  dtl_key BIGINT NOT NULL,
  seq INTEGER NOT NULL DEFAULT 0,
  item_code TEXT NOT NULL,
  item_desc TEXT NOT NULL DEFAULT '',
  uom TEXT NOT NULL DEFAULT '',
  ordered_qty NUMERIC(14, 4) NOT NULL DEFAULT 0,
  delivered_qty NUMERIC(14, 4) NOT NULL DEFAULT 0,
  balance_qty NUMERIC(14, 4) NOT NULL DEFAULT 0,
  unit_price NUMERIC(14, 4) NOT NULL DEFAULT 0,
  amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sales_order_items_source_db_dtl_key_key UNIQUE (source_db, dtl_key)
);

CREATE INDEX IF NOT EXISTS idx_sales_order_items_order_seq
  ON public.sales_order_items (sales_order_id, seq);

-- 4. Auto-update `updated_at` trigger function (immutable search_path)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_sales_orders_updated_at ON public.sales_orders;
CREATE TRIGGER trg_sales_orders_updated_at
  BEFORE UPDATE ON public.sales_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Row Level Security & Column-Scoped Privileges
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_order_items ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.users TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.sales_orders TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.sales_order_items TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO anon, authenticated;

REVOKE ALL ON public.sales_orders FROM anon, authenticated;
GRANT SELECT ON public.sales_orders TO anon, authenticated;
GRANT UPDATE (
  manual_status,
  manual_status_updated_by,
  manual_status_updated_at,
  delivery_remark,
  delivery_remark_updated_by,
  delivery_remark_updated_at
) ON public.sales_orders TO anon, authenticated;

REVOKE ALL ON public.sales_order_items FROM anon, authenticated;
GRANT SELECT ON public.sales_order_items TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'users' AND policyname = 'sales_users_all'
  ) THEN
    CREATE POLICY sales_users_all ON public.users FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sales_orders' AND policyname = 'sales_orders_select'
  ) THEN
    CREATE POLICY sales_orders_select ON public.sales_orders FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sales_orders' AND policyname = 'sales_orders_update_status'
  ) THEN
    CREATE POLICY sales_orders_update_status ON public.sales_orders FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sales_order_items' AND policyname = 'sales_order_items_select'
  ) THEN
    CREATE POLICY sales_order_items_select ON public.sales_order_items FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;
