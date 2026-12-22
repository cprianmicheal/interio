-- ============================================================================
-- NORVIK FURNITURE AND INTERIORS — COMPLETE SUPABASE SETUP & SEED SQL SCRIPT
-- Paste this ENTIRE script into Supabase -> SQL Editor -> New query -> Run.
-- Safe & idempotent: creates all 12 tables, triggers, RLS security policies,
-- public image storage bucket (norvik-media), and seeds all default website
-- data (site config, bank account, payment gateway, 12 categories including
-- Luxury Interiors, 8 products, and 4 portfolio projects).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Site Configuration & Brand Settings (Single active configuration row)
CREATE TABLE IF NOT EXISTS public.site_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  brand_name TEXT NOT NULL DEFAULT 'NORVIK',
  sub_brand TEXT NOT NULL DEFAULT 'Furniture & Interiors',
  phone TEXT NOT NULL DEFAULT '+234 706 719 4177',
  whatsapp TEXT NOT NULL DEFAULT '2347067194177',
  hours TEXT NOT NULL DEFAULT 'Mon – Sat: 8am – 7pm',
  slogan TEXT NOT NULL DEFAULT 'Crafting Comfort. Inspiring Living.',
  footer_slogan TEXT NOT NULL DEFAULT 'Your Dream Home. Our Craftsmanship.',
  address TEXT NOT NULL DEFAULT 'Plot 14, Lekki-Epe Expressway, Victoria Island / Lekki Phase 1, Lagos, Nigeria',
  email TEXT NOT NULL DEFAULT 'hello@norvikinteriors.com',
  recovery_pin TEXT NOT NULL DEFAULT 'Noo1001',
  hero_slides JSONB NOT NULL DEFAULT '[]'::jsonb,
  craftsmanship_title TEXT NOT NULL DEFAULT 'Our Craftsmanship',
  craftsmanship_desc TEXT NOT NULL DEFAULT 'From our workshop to your home, experience the fine quality of our handwork.',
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

-- 7. Client Customer Accounts (scrypt salted hash + 5-trial lockout tracking)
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

-- ==================== SEED ALL DEFAULT WEBSITE DATA ====================
-- Site Configuration
INSERT INTO public.site_config (
  id, brand_name, sub_brand, phone, whatsapp, hours, slogan, footer_slogan,
  address, email, recovery_pin, hero_slides, craftsmanship_title, craftsmanship_desc, craftsmanship_images
)
VALUES (
  'default',
  'NORVIK',
  'Furniture & Interiors',
  '+234 706 719 4177',
  '2347067194177',
  'Mon – Sat: 8am – 7pm',
  'Crafting Comfort. Inspiring Living.',
  'Your Dream Home. Our Craftsmanship.',
  'Plot 14, Lekki-Epe Expressway, Victoria Island / Lekki Phase 1, Lagos, Nigeria',
  'hello@norvikinteriors.com',
  'Noo1001',
  '[
    {"title":"Modern Furniture for Modern Living","subtitle":"Beautifully crafted sofas, beds, kitchen cabinets and more – designed for your comfort.","image":"/src/assets/images/hero_modern_living_room_1795849439760.jpg"},
    {"title":"Bespoke Interiors Tailored for Elegance","subtitle":"Hand-built Nigerian hardwood frames, Italian upholstery fabrics, and timeless architectural finishes.","image":"https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80"},
    {"title":"Luxury Kitchens & Master Bedrooms","subtitle":"Precision cabinetry, soft-close hardware, and custom wardrobes crafted to fit your exact space.","image":"https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80"}
  ]'::jsonb,
  'Our Craftsmanship',
  'From our workshop to your home, experience the fine quality of our handwork.',
  '[
    {"title":"Precision Hardwood Joinery","image":"https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=80"},
    {"title":"Master Upholstery Finishing","image":"https://images.unsplash.com/photo-1581783898377-1c85bf937427?auto=format&fit=crop&w=800&q=80"},
    {"title":"Bespoke Kitchen Installation","image":"https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80"},
    {"title":"Turnkey Living Room Styling","image":"https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80"}
  ]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- Bank Account
INSERT INTO public.bank_accounts (id, bank_name, account_name, account_number, instructions, active)
VALUES (
  'bank-1',
  'Moniepoint MFB',
  'NORVIK FURNITURE AND INTERIORS',
  '8045219301',
  'Use your full name as transfer narration, then click "I Have Made Payment".',
  TRUE
)
ON CONFLICT (id) DO NOTHING;

-- Payment Gateway
INSERT INTO public.payment_gateways (id, name, payment_link, instructions, active)
VALUES (
  'gw-1',
  'Paystack Online Checkout',
  'https://paystack.com',
  'Pay securely by debit card, USSD, or instant bank transfer via gateway.',
  TRUE
)
ON CONFLICT (id) DO NOTHING;

-- All 12 Furniture & Luxury Interior Categories
INSERT INTO public.categories (id, name, image, sort_order) VALUES
  ('sofas', 'Sofas & Chairs', 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=700&q=80', 0),
  ('beds', 'Beds & Bed Frames', 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=700&q=80', 1),
  ('kitchen', 'Kitchen Cabinets', 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=700&q=80', 2),
  ('dining', 'Dining Furniture', 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=700&q=80', 3),
  ('wardrobes', 'Wardrobes', 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=700&q=80', 4),
  ('office', 'Office Furniture', 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=700&q=80', 5),
  ('luxury-interiors', 'Luxury Interiors', 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=700&q=80', 6),
  ('living-room', 'Living Room Sets', 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=700&q=80', 7),
  ('accent-chairs', 'Accent Chairs', 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=700&q=80', 8),
  ('tv-consoles', 'TV Units & Consoles', 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=700&q=80', 9),
  ('lighting-decor', 'Lighting & Decor', 'https://images.unsplash.com/photo-1581783898377-1c85bf937427?auto=format&fit=crop&w=700&q=80', 10),
  ('outdoor-lounge', 'Outdoor Lounge', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=700&q=80', 11)
ON CONFLICT (id) DO NOTHING;

-- All 8 Default Furniture Products
INSERT INTO public.products (id, name, category_id, price, featured, sections, dimensions, material, description, image) VALUES
  ('p1', 'Luxury 3-Seater Sofa', 'sofas', 450000, TRUE, ARRAY['hero','new-arrivals','all-products']::TEXT[], '230cm (W) × 95cm (D) × 82cm (H)', 'Kiln-dried hardwood frame, high-density foam, stain-resistant linen fabric', 'Handcrafted Norvik signature 3-seater sofa featuring deep plush cushions, solid wood legs, and timeless channel-tufted elegance.', 'https://images.unsplash.com/photo-1540574163026-643ea20ade25?auto=format&fit=crop&w=800&q=80'),
  ('p2', 'Modern Bed Frame', 'beds', 380000, TRUE, ARRAY['new-arrivals','all-products']::TEXT[], 'King Size (6ft × 6ft) / Queen Available', 'Solid Mahogany base, soft-touch velvet upholstery, orthopedic slats', 'Low-profile architectural bed frame with a padded headboard designed for luxurious hotel-grade rest in your master suite.', 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80'),
  ('p3', 'Fitted Kitchen Cabinet', 'kitchen', 650000, TRUE, ARRAY['new-arrivals','all-products']::TEXT[], 'Custom L-Shape / U-Shape / Island', 'Moisture-resistant HDF, Blum soft-close hinges, quartz countertop ready', 'Complete modular fitted kitchen cabinetry with sleek matte woodgrain doors, under-cabinet LED channels, and deep pantry pull-outs.', 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80'),
  ('p4', 'Elegant Dining Set', 'dining', 520000, TRUE, ARRAY['new-arrivals','all-products']::TEXT[], '6-Seater Table (180cm × 95cm) + 6 Chairs', 'Natural Teak veneer top, solid hardwood legs, suede-upholstered chairs', 'Warm modern dining ensemble built for memorable family gatherings and dinner hosting, complete with six ergonomic padded dining chairs.', 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80'),
  ('p5', 'Royal L-Shape Sectional', 'sofas', 780000, FALSE, ARRAY['all-products','curated-combos']::TEXT[], '310cm × 190cm Chaise', 'Seasoned Iroko frame, Turkish velvet upholstery, feather-blend cushions', 'Spacious corner sectional sofa designed for contemporary open-plan living rooms, available in custom left or right chaise orientation.', 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80'),
  ('p6', 'Glass-Door Master Wardrobe', 'wardrobes', 590000, FALSE, ARRAY['all-products']::TEXT[], '240cm (W) × 220cm (H) × 60cm (D)', 'Walnut laminate, tinted tempered glass doors, motion sensor LEDs', 'Floor-to-ceiling boutique wardrobe featuring soft-close drawers, velvet jewelry organizer, and illuminated hanging bays.', 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=800&q=80'),
  ('p7', 'Executive Office Desk Set', 'office', 340000, FALSE, ARRAY['all-products']::TEXT[], '160cm × 80cm Desk + Ergonomic Chair', 'Scratch-resistant oak finish, powder-coated steel frame, cable grommets', 'Sleek executive workstation with side return storage and breathable mesh ergonomic chair for productive home or corporate offices.', 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=80'),
  ('p8', 'Velvet Accent Lounge Chair', 'accent-chairs', 195000, FALSE, ARRAY['all-products','curated-combos']::TEXT[], '78cm (W) × 80cm (D) × 76cm (H)', 'Brushed brass legs, plush boucle/velvet upholstery', 'Sculpted reading and lounge armchair that adds instant warmth and sophistication to bedrooms, lounges, or reception spaces.', 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80')
ON CONFLICT (id) DO NOTHING;

-- All 4 Portfolio Projects
INSERT INTO public.projects (id, title, location, category, image, summary) VALUES
  ('proj1', 'Ikoyi Penthouse Full Furnishing', 'Ikoyi, Lagos', 'Residential Interior', 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=900&q=80', 'Custom L-shaped living room sofa, fluted walnut TV media wall, and 8-seater marble dining room installation.'),
  ('proj2', 'Lekki Phase 1 Contemporary Kitchen', 'Lekki, Lagos', 'Kitchen Cabinetry', 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80', 'Bespoke matte espresso & warm oak kitchen island with integrated appliances and concealed pantry.'),
  ('proj3', 'Maitama Luxury Villa Bedrooms', 'Abuja', 'Beds & Wardrobes', 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80', 'Four bespoke upholstered king bed frames paired with walk-in glass-front wardrobes.'),
  ('proj4', 'Victoria Island Executive Suite', 'Victoria Island, Lagos', 'Corporate Office', 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=900&q=80', 'Boardroom tables, executive desks, acoustic wall paneling, and reception lounge seating.')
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

-- ==================== STORAGE BUCKET FOR UPLOADED IMAGES ====================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('norvik-media', 'norvik-media', TRUE, 4194304, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read norvik-media" ON storage.objects;
CREATE POLICY "Public read norvik-media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'norvik-media');
