-- CBMerch Row Level Security (RLS) & Storage Policies

-- ---------------------------------------------------------------------------
-- 1. ENABLE RLS ON ALL TABLES
-- ---------------------------------------------------------------------------
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. PRODUCTS POLICIES
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published products" ON public.products;
CREATE POLICY "Public can view published products"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

DROP POLICY IF EXISTS "Admins can view all products" ON public.products;
CREATE POLICY "Admins can view all products"
  ON public.products FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
CREATE POLICY "Admins can insert products"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update products" ON public.products;
CREATE POLICY "Admins can update products"
  ON public.products FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete products" ON public.products;
CREATE POLICY "Admins can delete products"
  ON public.products FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. PRODUCT MEDIA POLICIES
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view media of published products" ON public.product_media;
CREATE POLICY "Public can view media of published products"
  ON public.product_media FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_media.product_id AND p.is_published = true
    )
  );

DROP POLICY IF EXISTS "Admins can manage product media" ON public.product_media;
CREATE POLICY "Admins can manage product media"
  ON public.product_media FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. ANNOUNCEMENTS POLICIES
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published announcements" ON public.announcements;
CREATE POLICY "Public can view published announcements"
  ON public.announcements FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

DROP POLICY IF EXISTS "Admins can view all announcements" ON public.announcements;
CREATE POLICY "Admins can view all announcements"
  ON public.announcements FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage announcements" ON public.announcements;
CREATE POLICY "Admins can manage announcements"
  ON public.announcements FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- 5. SITE CONTENT (CMS) POLICIES
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read site content" ON public.site_content;
CREATE POLICY "Public can read site content"
  ON public.site_content FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can manage site content" ON public.site_content;
CREATE POLICY "Admins can manage site content"
  ON public.site_content FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- 6. SITE SETTINGS (OWNER-ONLY WRITE, PUBLIC READ)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings"
  ON public.site_settings FOR SELECT
  TO anon, authenticated
  USING (
    setting_key IN (
      'site_title',
      'site_tagline',
      'contact_destination_url',
      'contact_button_label',
      'contact_discord_handle',
      'contact_email',
      'support_hours',
      'maintenance_message'
    )
  );

DROP POLICY IF EXISTS "Owner can manage site settings" ON public.site_settings;
CREATE POLICY "Owner can manage site settings"
  ON public.site_settings FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- ---------------------------------------------------------------------------
-- 7. ADMINS & INVITATIONS POLICIES (OWNER-ONLY WRITE)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can view admin roster" ON public.admins;
CREATE POLICY "Admins can view admin roster"
  ON public.admins FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Only owner can manage admins" ON public.admins;
CREATE POLICY "Only owner can manage admins"
  ON public.admins FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS "Only owner can view invitations" ON public.admin_invitations;
CREATE POLICY "Only owner can view invitations"
  ON public.admin_invitations FOR SELECT
  TO authenticated
  USING (public.is_owner());

DROP POLICY IF EXISTS "Only owner can manage invitations" ON public.admin_invitations;
CREATE POLICY "Only owner can manage invitations"
  ON public.admin_invitations FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- ---------------------------------------------------------------------------
-- 8. AUDIT LOGS
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can view audit logs"
  ON public.admin_audit_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can insert audit logs"
  ON public.admin_audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- ---------------------------------------------------------------------------
-- 9. STORAGE BUCKETS & POLICIES
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'product-banners',
    'product-banners',
    true,
    5242880, -- 5 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'product-previews',
    'product-previews',
    true,
    52428800, -- 50 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
  ),
  (
    'site-media',
    'site-media',
    true,
    10485760, -- 10 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read on media buckets
DROP POLICY IF EXISTS "Public read product banners" ON storage.objects;
CREATE POLICY "Public read product banners"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-banners');

DROP POLICY IF EXISTS "Public read product previews" ON storage.objects;
CREATE POLICY "Public read product previews"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-previews');

DROP POLICY IF EXISTS "Public read site media" ON storage.objects;
CREATE POLICY "Public read site media"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'site-media');

-- Admin upload/replace/delete on media buckets
DROP POLICY IF EXISTS "Admins manage product banners" ON storage.objects;
CREATE POLICY "Admins manage product banners"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'product-banners' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-banners' AND public.is_admin());

DROP POLICY IF EXISTS "Admins manage product previews" ON storage.objects;
CREATE POLICY "Admins manage product previews"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'product-previews' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-previews' AND public.is_admin());

DROP POLICY IF EXISTS "Admins manage site media" ON storage.objects;
CREATE POLICY "Admins manage site media"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'site-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'site-media' AND public.is_admin());
