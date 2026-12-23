-- =============================================================================
-- WMD Sales Dashboard — SKU Listing Tracking Schema
-- Project: mjichzlfjhmmjuxwizaj (https://mjichzlfjhmmjuxwizaj.supabase.co)
-- Synced from Google Sheet "LISTING FOR OUTLETS" via Google Apps Script
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- Ensure shared updated_at trigger function exists (immutable search_path)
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

-- 1. Single-row pre-aggregated executive snapshot (~50-80 KB)
--    Allows the dashboard to load AM KPI, SE KPI, Customer list & SKU coverage
--    in ONE fast (~120 ms) request, plus an 80-byte `synced_at` delta check.
CREATE TABLE IF NOT EXISTS public.listing_snapshots (
  id TEXT PRIMARY KEY DEFAULT 'current',
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  spreadsheet_id TEXT NOT NULL DEFAULT '',
  total_active_skus INTEGER NOT NULL DEFAULT 0,
  total_customers INTEGER NOT NULL DEFAULT 0,
  total_outlets INTEGER NOT NULL DEFAULT 0,
  skus JSONB NOT NULL DEFAULT '[]'::jsonb,
  am_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  se_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  customers JSONB NOT NULL DEFAULT '[]'::jsonb,
  sku_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Per-customer compact SKU x Outlet matrix (loaded on-demand when drilling in)
--    Uses 1-character status codes in `matrix` JSONB:
--    L = LISTED, A = APPROVED, D = DE-LISTED, N = NOT LISTED, X = NOT APPLICABLE
CREATE TABLE IF NOT EXISTS public.listing_customer_matrices (
  customer_key TEXT PRIMARY KEY,
  tab_name TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  am TEXT NOT NULL DEFAULT '',
  outlet_mode TEXT NOT NULL DEFAULT 'chain'
    CHECK (outlet_mode IN ('outlet', 'chain')),
  outlets JSONB NOT NULL DEFAULT '[]'::jsonb,
  matrix JSONB NOT NULL DEFAULT '{}'::jsonb,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_listing_matrices_am
  ON public.listing_customer_matrices (am);
CREATE INDEX IF NOT EXISTS idx_listing_matrices_synced_at
  ON public.listing_customer_matrices (synced_at DESC);

-- 3. Automatic change log populated by Apps Script diff on every sync
--    Tracks monthly new listings, approvals, delistings, and relistings.
CREATE TABLE IF NOT EXISTS public.listing_change_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  change_month TEXT NOT NULL,
  customer_key TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  outlet_name TEXT NOT NULL DEFAULT '',
  am TEXT NOT NULL DEFAULT '',
  se TEXT NOT NULL DEFAULT '',
  sku_code TEXT NOT NULL,
  sku_name TEXT NOT NULL DEFAULT '',
  old_status TEXT NOT NULL DEFAULT '',
  new_status TEXT NOT NULL,
  change_type TEXT NOT NULL
    CHECK (change_type IN ('NEW_LISTING', 'APPROVED', 'DELISTED', 'RELISTED', 'STATUS_CHANGE'))
);

CREATE INDEX IF NOT EXISTS idx_listing_change_log_changed_at
  ON public.listing_change_log (changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_listing_change_log_month_type
  ON public.listing_change_log (change_month, change_type);
CREATE INDEX IF NOT EXISTS idx_listing_change_log_am
  ON public.listing_change_log (am, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_listing_change_log_se
  ON public.listing_change_log (se, changed_at DESC);

-- 4. Updated-at triggers
DROP TRIGGER IF EXISTS trg_listing_snapshots_updated_at ON public.listing_snapshots;
CREATE TRIGGER trg_listing_snapshots_updated_at
  BEFORE UPDATE ON public.listing_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_listing_customer_matrices_updated_at ON public.listing_customer_matrices;
CREATE TRIGGER trg_listing_customer_matrices_updated_at
  BEFORE UPDATE ON public.listing_customer_matrices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Row Level Security & Least-Privilege Grants
--    Frontend (`anon` / `authenticated`) is strictly READ-ONLY.
--    Only Google Apps Script using `service_role` writes synced data.
ALTER TABLE public.listing_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_customer_matrices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_change_log ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.listing_snapshots TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.listing_customer_matrices TO service_role;
GRANT ALL PRIVILEGES ON TABLE public.listing_change_log TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

REVOKE ALL ON public.listing_snapshots FROM anon, authenticated;
GRANT SELECT ON public.listing_snapshots TO anon, authenticated;

REVOKE ALL ON public.listing_customer_matrices FROM anon, authenticated;
GRANT SELECT ON public.listing_customer_matrices TO anon, authenticated;

REVOKE ALL ON public.listing_change_log FROM anon, authenticated;
GRANT SELECT ON public.listing_change_log TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'listing_snapshots' AND policyname = 'listing_snapshots_select'
  ) THEN
    CREATE POLICY listing_snapshots_select
      ON public.listing_snapshots FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'listing_customer_matrices' AND policyname = 'listing_customer_matrices_select'
  ) THEN
    CREATE POLICY listing_customer_matrices_select
      ON public.listing_customer_matrices FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'listing_change_log' AND policyname = 'listing_change_log_select'
  ) THEN
    CREATE POLICY listing_change_log_select
      ON public.listing_change_log FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;
