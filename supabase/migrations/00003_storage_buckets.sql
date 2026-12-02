-- ============================================================================
-- Migration 00003: Supabase Storage Buckets & Bucket Policies
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('product-images', 'product-images', TRUE),
  ('store-assets', 'store-assets', TRUE),
  ('brand-category-assets', 'brand-category-assets', TRUE),
  ('site-assets', 'site-assets', TRUE),
  ('vendor-documents', 'vendor-documents', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Public read on public buckets
CREATE POLICY "Public read product-images"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('product-images', 'store-assets', 'brand-category-assets', 'site-assets'));

-- Approved vendors upload product images into their own folder (<vendor_id>/...)
CREATE POLICY "Approved vendors upload product-images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'product-images'
    AND (public.is_admin() OR public.is_approved_vendor())
  );

-- Vendors upload store assets (logo/banner)
CREATE POLICY "Vendors upload store-assets"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'store-assets'
    AND auth.role() = 'authenticated'
  );

-- Private vendor-documents bucket: only owner or admin can read/upload
CREATE POLICY "Vendor or admin reads vendor-documents"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'vendor-documents'
    AND (
      public.is_admin()
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

CREATE POLICY "Authenticated vendor uploads vendor-documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'vendor-documents'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admin manages brand, category, and site assets
CREATE POLICY "Admin manages brand-category-assets and site-assets"
  ON storage.objects FOR ALL
  USING (
    bucket_id IN ('brand-category-assets', 'site-assets')
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id IN ('brand-category-assets', 'site-assets')
    AND public.is_admin()
  );
