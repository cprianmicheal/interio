-- ============================================================================
-- NORVIK FURNITURE AND INTERIORS — SUPABASE POSTGRESQL SCHEMA
-- Run this complete script inside your Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Site Configuration & Brand Settings (Single active configuration row)
CREATE TABLE IF NOT EXISTS public.site_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  brand_name TEXT NOT NULL DEFAULT 'NORVIK',
  sub_brand TEXT NOT NULL DEFAULT 'FURNITURE AND INTERIORS',
  phone TEXT NOT NULL DEFAULT '+234 706 719 4177',
  whatsapp TEXT NOT NULL DEFAULT '2347067194177',
  hours TEXT NOT NULL DEFAULT 'Mon – Sat: 8am – 7pm',
  slogan TEXT NOT NULL DEFAULT 'Crafting Comfort. Inspiring Living.',
  footer_slogan TEXT NOT NULL DEFAULT 'Where Elegance Meets Comfort',
  address TEXT NOT NULL DEFAULT 'Lagos & Abuja Delivery Studios, Nigeria',
  email TEXT NOT NULL DEFAULT 'hello@norvikfurniture.com',
  recovery_pin TEXT NOT NULL DEFAULT 'Noo1001',
  hero_slides JSONB NOT NULL DEFAULT '[]'::jsonb,
  craftsmanship_title TEXT NOT NULL DEFAULT 'STYLE MEETS COMFORT',
  craftsmanship_desc TEXT NOT NULL DEFAULT '',
  craftsmanship_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  admin_passcode_hash TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.site_config ADD COLUMN IF NOT EXISTS admin_passcode_hash TEXT;

-- 2. Bank Accounts (Configured in Admin Panel -> Payment Setup)
CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id TEXT PRIMARY KEY,
  bank_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  instructions TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Payment Gateways (Configured in Admin Panel -> Payment Setup)
CREATE TABLE IF NOT EXISTS public.payment_gateways (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  payment_link TEXT NOT NULL,
  instructions TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Furniture Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  image TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Products (Supports multi-section placement: hero, new-arrivals, all-products, curated-combos)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category_id TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  price NUMERIC(14, 2) NOT NULL CHECK (price >= 0),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  sections TEXT[] NOT NULL DEFAULT ARRAY['all-products']::TEXT[],
  dimensions TEXT,
  material TEXT,
  description TEXT,
  image TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Portfolio Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  category TEXT NOT NULL,
  image TEXT NOT NULL,
  summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Client Customer Accounts (PBKDF2 / SHA-256 salted hash + 5-trial lockout tracking)
CREATE TABLE IF NOT EXISTS public.customer_accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Admin Auto-Dispatched Password Recovery Messages
CREATE TABLE IF NOT EXISTS public.recovery_messages (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES public.customer_accounts(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pin TEXT NOT NULL,
  message TEXT NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES public.customer_accounts(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  payment_account_used TEXT,
  payment_status TEXT NOT NULL DEFAULT 'Awaiting Confirmation'
    CHECK (payment_status IN ('Awaiting Confirmation', 'Confirmed')),
  notes TEXT,
  subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  delivery_fee NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'In Production', 'Out for Delivery', 'Delivered', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Order Items (Includes Per-Product Generated Tracking Code & Live Production State)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES public.products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  price NUMERIC(14, 2) NOT NULL CHECK (price >= 0),
  qty INTEGER NOT NULL CHECK (qty > 0),
  image TEXT,
  tracking_code TEXT UNIQUE,
  item_state TEXT NOT NULL DEFAULT 'Payment Submitted'
    CHECK (item_state IN (
      'Payment Submitted',
      'Payment Confirmed',
      'In Workshop',
      'Finishing & QC',
      'Out for Delivery',
      'Delivered'
    )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Custom Bespoke Design Requests
CREATE TABLE IF NOT EXISTS public.custom_requests (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  furniture_type TEXT NOT NULL,
  dimensions TEXT,
  material_color TEXT,
  budget TEXT,
  notes TEXT NOT NULL,
  reference_image TEXT,
  status TEXT NOT NULL DEFAULT 'New'
    CHECK (status IN ('New', 'Quoted', 'In Progress', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Newsletter Subscribers
CREATE TABLE IF NOT EXISTS public.subscribers (
  email TEXT PRIMARY KEY,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==================== INDEXES ====================
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products (category_id);
CREATE INDEX IF NOT EXISTS idx_orders_account_id ON public.orders (account_id);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders (phone);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_tracking_code ON public.order_items (tracking_code);
CREATE INDEX IF NOT EXISTS idx_recovery_messages_account ON public.recovery_messages (account_id);

-- ==================== UPDATED_AT TRIGGER ====================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_site_config_updated_at ON public.site_config;
CREATE TRIGGER trg_site_config_updated_at
  BEFORE UPDATE ON public.site_config
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==================== SEED DEFAULT SITE CONFIG ====================
INSERT INTO public.site_config (id, brand_name, sub_brand, recovery_pin)
VALUES ('default', 'NORVIK', 'FURNITURE AND INTERIORS', 'Noo1001')
ON CONFLICT (id) DO NOTHING;

-- ==================== ROW LEVEL SECURITY (RLS) ====================
ALTER TABLE public.site_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;

-- Public Read Policies for Storefront Catalog (all orders, auth & admin mutations go through server /api/* using service_role)
DROP POLICY IF EXISTS "Public read site_config" ON public.site_config;
DROP POLICY IF EXISTS "Public read active bank_accounts" ON public.bank_accounts;
DROP POLICY IF EXISTS "Public read active payment_gateways" ON public.payment_gateways;
DROP POLICY IF EXISTS "Public read categories" ON public.categories;
DROP POLICY IF EXISTS "Public read products" ON public.products;
DROP POLICY IF EXISTS "Public read projects" ON public.projects;
DROP POLICY IF EXISTS "Public create orders" ON public.orders;
DROP POLICY IF EXISTS "Public create order_items" ON public.order_items;
DROP POLICY IF EXISTS "Public track orders" ON public.orders;
DROP POLICY IF EXISTS "Public track order_items" ON public.order_items;
DROP POLICY IF EXISTS "Public submit custom_requests" ON public.custom_requests;
DROP POLICY IF EXISTS "Public subscribe newsletter" ON public.subscribers;

CREATE POLICY "Public read active bank_accounts" ON public.bank_accounts FOR SELECT USING (active = TRUE);
CREATE POLICY "Public read active payment_gateways" ON public.payment_gateways FOR SELECT USING (active = TRUE);
CREATE POLICY "Public read categories" ON public.categories FOR SELECT USING (TRUE);
CREATE POLICY "Public read products" ON public.products FOR SELECT USING (TRUE);
CREATE POLICY "Public read projects" ON public.projects FOR SELECT USING (TRUE);
