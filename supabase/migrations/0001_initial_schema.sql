-- CBMerch Schema (Community-Managed Digital Resource Library & CMS)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Drop obsolete order-processing artifacts if upgrading an existing instance
DROP FUNCTION IF EXISTS public.get_free_product_download(uuid);
DROP TABLE IF EXISTS public.download_logs CASCADE;
DROP TABLE IF EXISTS public.download_grants CASCADE;
DROP TABLE IF EXISTS public.payment_submissions CASCADE;
DROP TABLE IF EXISTS public.orders CASCADE;
DROP TABLE IF EXISTS public.product_downloads CASCADE;
DROP TABLE IF EXISTS public.rate_limits CASCADE;

-- ---------------------------------------------------------------------------
-- 1. ADMINS & INVITATIONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('OWNER', 'ADMIN')),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admins_auth_user_id ON public.admins (auth_user_id);
CREATE INDEX IF NOT EXISTS idx_admins_email ON public.admins (lower(email));

CREATE TABLE IF NOT EXISTS public.admin_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  role text NOT NULL DEFAULT 'ADMIN' CHECK (role IN ('ADMIN')),
  invitation_token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_invitations_email ON public.admin_invitations (lower(email));
CREATE INDEX IF NOT EXISTS idx_admin_invitations_token_hash ON public.admin_invitations (invitation_token_hash);

-- ---------------------------------------------------------------------------
-- 2. PRODUCTS & MEDIA
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 160),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text DEFAULT '',
  category text NOT NULL CHECK (
    category IN (
      'Twixtor Clips',
      'Anime Twixtors',
      'Sports & Action Twixtors',
      'Cinema & IRL Twixtors',
      'Color Corrections (CCs)',
      'Shake Presets',
      'Effects',
      'Editing Packs',
      'Other Editing Resources'
    )
  ),
  product_type text NOT NULL CHECK (product_type IN ('FREE', 'PREMIUM')),
  price_inr integer NOT NULL DEFAULT 0 CHECK (price_inr >= 0),
  banner_path text DEFAULT '',
  external_download_url text CHECK (
    external_download_url IS NULL
    OR external_download_url = ''
    OR external_download_url ~ '^https://'
  ),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_product_price_consistency CHECK (
    (product_type = 'FREE' AND price_inr = 0)
    OR (product_type = 'PREMIUM' AND price_inr > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_products_published_type_created
  ON public.products (is_published, product_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_category
  ON public.products (category) WHERE is_published = true;
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products (slug);

CREATE TABLE IF NOT EXISTS public.product_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  storage_path text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_media_product_sort
  ON public.product_media (product_id, sort_order ASC);

-- ---------------------------------------------------------------------------
-- 3. ANNOUNCEMENTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 180),
  description text NOT NULL DEFAULT '',
  image_path text DEFAULT '',
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_published_created
  ON public.announcements (is_published, created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. SITE CONTENT (CMS) & SITE SETTINGS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_key text NOT NULL UNIQUE,
  content_value text NOT NULL DEFAULT '',
  content_type text NOT NULL DEFAULT 'text' CHECK (content_type IN ('text', 'image', 'url', 'boolean')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_site_content_key ON public.site_content (content_key);

CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text NOT NULL UNIQUE,
  setting_value text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.admin_audit_logs (created_at DESC);

-- ---------------------------------------------------------------------------
-- 5. TRIGGERS & ROLE HELPERS
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_announcements_updated_at ON public.announcements;
CREATE TRIGGER trg_announcements_updated_at
  BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_site_content_updated_at ON public.site_content;
CREATE TRIGGER trg_site_content_updated_at
  BEFORE UPDATE ON public.site_content
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins
    WHERE auth_user_id = auth.uid()
      AND role IN ('OWNER', 'ADMIN')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins
    WHERE auth_user_id = auth.uid()
      AND role = 'OWNER'
  );
$$;

-- Clean initial CMS keys (empty banners by default—no demo/stock images)
INSERT INTO public.site_content (content_key, content_value, content_type)
VALUES
  ('hero_kicker', 'CBMerch · Chor Bazzar', 'text'),
  ('hero_heading', 'EDIT WITHOUT LIMITS.', 'text'),
  ('hero_subtitle', 'Your Editing Resources. One Marketplace.', 'text'),
  ('hero_description', 'Free Twixtor clips and admin-curated Color Corrections, Shake Presets, Effects, and Editing Packs for the Chor Bazzar community.', 'text'),
  ('hero_banner_path', '', 'image'),
  ('hero_bg_path', '', 'image'),
  ('hero_primary_btn_label', 'Explore Twixtors', 'text'),
  ('hero_primary_btn_dest', '/twixtors', 'url'),
  ('hero_secondary_btn_label', 'Explore Premium', 'text'),
  ('hero_secondary_btn_dest', '/premium', 'url'),
  ('show_announcements_section', 'true', 'boolean'),
  ('announcements_heading', 'Community Announcements', 'text'),
  ('announcements_description', 'Latest drops, pack updates, and notes from the Chor Bazzar team.', 'text'),
  ('show_featured_twixtors', 'true', 'boolean'),
  ('featured_twixtors_heading', 'Twixtor Clips', 'text'),
  ('featured_twixtors_description', 'Free high-framerate clips ready to download from verified cloud storage.', 'text'),
  ('twixtors_section_banner_path', '', 'image'),
  ('show_featured_premium', 'true', 'boolean'),
  ('featured_premium_heading', 'Premium Editing Resources', 'text'),
  ('featured_premium_description', 'Paid CCs, shakes, effects, and editing packs. Contact our admin to purchase.', 'text'),
  ('premium_section_banner_path', '', 'image'),
  ('nav_home_label', 'Home', 'text'),
  ('nav_twixtors_label', 'Twixtors', 'text'),
  ('nav_premium_label', 'Premium', 'text'),
  ('nav_contact_label', 'Contact', 'text'),
  ('twixtors_page_heading', 'Twixtors', 'text'),
  ('twixtors_page_description', 'All Twixtor clips are free to browse and download via external cloud-storage links.', 'text'),
  ('premium_page_heading', 'Premium Editing Resources', 'text'),
  ('premium_page_description', 'Explore Color Corrections, Shake Presets, Effects, and Editing Packs. Contact an administrator to purchase.', 'text'),
  ('about_heading', 'About CBMerch', 'text'),
  ('about_paragraph_1', 'CBMerch is the official resource library of the Chor Bazzar editing collective—bringing free Twixtor clips and premium editing packs together in one structured place.', 'text'),
  ('about_paragraph_2', 'Browse freely without creating an account. Download Twixtors directly or contact our admin team to purchase premium toolkits.', 'text'),
  ('about_banner_path', '', 'image'),
  ('contact_heading', 'Contact Admin', 'text'),
  ('contact_description', 'Reach out to our team to purchase premium resources, ask pack compatibility questions, or report broken links.', 'text'),
  ('contact_promo_text', 'All premium resource purchases are handled directly by our administrators.', 'text'),
  ('footer_description', 'Admin-managed digital editing-resource library for the Chor Bazzar community.', 'text'),
  ('footer_copyright', '© CBMerch · Chor Bazzar Community', 'text'),
  ('footer_note', 'Free Twixtors open external cloud links. Premium packs are purchased directly through Admin Contact.', 'text')
ON CONFLICT (content_key) DO NOTHING;

INSERT INTO public.site_settings (setting_key, setting_value)
VALUES
  ('site_title', 'CBMerch'),
  ('site_tagline', 'Your Editing Resources. One Marketplace.'),
  ('contact_destination_url', ''),
  ('contact_button_label', 'Contact Admin'),
  ('contact_discord_handle', ''),
  ('contact_email', ''),
  ('support_hours', ''),
  ('maintenance_message', 'Resources are currently being updated by our administrators. Please check back shortly.')
ON CONFLICT (setting_key) DO NOTHING;
