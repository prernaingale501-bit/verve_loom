-- ============================================================================
-- Migration 00002: Row Level Security (RLS) & Access Control Policies
-- Enforces strict Customer, Approved Vendor, and Super Admin boundaries.
-- ============================================================================

-- Helper functions
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.current_vendor_id()
RETURNS UUID AS $$
  SELECT id FROM public.vendors WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_approved_vendor()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.vendors
    WHERE user_id = auth.uid() AND status = 'approved'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods_saved ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suborders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fashion_blogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- PROFILES & PERSONAL DATA
-- ----------------------------------------------------------------------------
CREATE POLICY "Users view own profile or admin views all"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "Users update own profile (non-role) or admin updates all"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (
    public.is_admin() OR (
      id = auth.uid() AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
    )
  );

CREATE POLICY "Addresses owned by user or admin"
  ON public.addresses FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Saved payment methods owned by user"
  ON public.payment_methods_saved FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- VENDORS, APPLICATIONS, DOCUMENTS & STORES
-- ----------------------------------------------------------------------------
CREATE POLICY "Vendors view own record or admin views all"
  ON public.vendors FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users can register as pending vendor"
  ON public.vendors FOR INSERT
  WITH CHECK (user_id = auth.uid() AND status = 'pending');

CREATE POLICY "Only admin updates vendor status"
  ON public.vendors FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Vendor applications owner or admin"
  ON public.vendor_applications FOR ALL
  USING (
    public.is_admin() OR
    vendor_id = public.current_vendor_id()
  )
  WITH CHECK (
    public.is_admin() OR
    vendor_id = public.current_vendor_id()
  );

CREATE POLICY "Vendor documents owner or admin"
  ON public.vendor_documents FOR ALL
  USING (
    public.is_admin() OR
    vendor_id = public.current_vendor_id()
  )
  WITH CHECK (
    public.is_admin() OR
    vendor_id = public.current_vendor_id()
  );

CREATE POLICY "Public reads active approved stores"
  ON public.stores FOR SELECT
  USING (
    public.is_admin()
    OR vendor_id = public.current_vendor_id()
    OR (is_active = TRUE AND EXISTS (
      SELECT 1 FROM public.vendors v WHERE v.id = stores.vendor_id AND v.status = 'approved'
    ))
  );

CREATE POLICY "Vendor inserts own store on registration"
  ON public.stores FOR INSERT
  WITH CHECK (vendor_id = public.current_vendor_id() OR public.is_admin());

CREATE POLICY "Approved vendor updates own store or admin"
  ON public.stores FOR UPDATE
  USING (public.is_admin() OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor()))
  WITH CHECK (public.is_admin() OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor()));

-- ----------------------------------------------------------------------------
-- CATALOG: CATEGORIES, SUBCATEGORIES, BRANDS, PRODUCTS, VARIANTS
-- ----------------------------------------------------------------------------
CREATE POLICY "Public reads visible categories"
  ON public.categories FOR SELECT
  USING (is_visible = TRUE OR public.is_admin());

CREATE POLICY "Admin manages categories"
  ON public.categories FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public reads visible subcategories"
  ON public.subcategories FOR SELECT
  USING (is_visible = TRUE OR public.is_admin());

CREATE POLICY "Admin manages subcategories"
  ON public.subcategories FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public reads active brands"
  ON public.brands FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manages brands"
  ON public.brands FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public reads published approved products from approved vendors"
  ON public.products FOR SELECT
  USING (
    public.is_admin()
    OR vendor_id = public.current_vendor_id()
    OR (
      is_published = TRUE
      AND approval_status = 'approved'
      AND EXISTS (
        SELECT 1 FROM public.vendors v WHERE v.id = products.vendor_id AND v.status = 'approved'
      )
    )
  );

CREATE POLICY "Only approved vendors insert own products"
  ON public.products FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  );

CREATE POLICY "Only approved vendors update own products or admin"
  ON public.products FOR UPDATE
  USING (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  )
  WITH CHECK (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  );

CREATE POLICY "Only approved vendors delete own products or admin"
  ON public.products FOR DELETE
  USING (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  );

CREATE POLICY "Public reads product images"
  ON public.product_images FOR SELECT USING (TRUE);

CREATE POLICY "Approved vendors manage own product images"
  ON public.product_images FOR ALL
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id
        AND p.vendor_id = public.current_vendor_id()
        AND public.is_approved_vendor()
    )
  )
  WITH CHECK (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id
        AND p.vendor_id = public.current_vendor_id()
        AND public.is_approved_vendor()
    )
  );

CREATE POLICY "Public reads product variants"
  ON public.product_variants FOR SELECT USING (TRUE);

CREATE POLICY "Approved vendors manage own product variants"
  ON public.product_variants FOR ALL
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id
        AND p.vendor_id = public.current_vendor_id()
        AND public.is_approved_vendor()
    )
  )
  WITH CHECK (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_variants.product_id
        AND p.vendor_id = public.current_vendor_id()
        AND public.is_approved_vendor()
    )
  );

CREATE POLICY "Vendors view own inventory logs or admin"
  ON public.inventory_logs FOR SELECT
  USING (public.is_admin() OR vendor_id = public.current_vendor_id());

-- ----------------------------------------------------------------------------
-- CARTS, WISHLISTS & COUPONS
-- ----------------------------------------------------------------------------
CREATE POLICY "User manages own cart"
  ON public.carts FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "User manages own cart items"
  ON public.cart_items FOR ALL
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid()));

CREATE POLICY "User manages own wishlist"
  ON public.wishlists FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Public reads active coupons"
  ON public.coupons FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manages coupons"
  ON public.coupons FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- ORDERS, SUBORDERS, PAYMENTS, COMMISSIONS, PAYOUTS, RETURNS, REFUNDS
-- ----------------------------------------------------------------------------
CREATE POLICY "Customer views own orders or admin views all"
  ON public.orders FOR SELECT
  USING (customer_id = auth.uid() OR public.is_admin());

CREATE POLICY "Admin updates orders"
  ON public.orders FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Customer/Vendor/Admin view scoped suborders"
  ON public.suborders FOR SELECT
  USING (
    public.is_admin()
    OR vendor_id = public.current_vendor_id()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = suborders.parent_order_id AND o.customer_id = auth.uid())
  );

CREATE POLICY "Approved vendor updates own suborder fulfillment or admin"
  ON public.suborders FOR UPDATE
  USING (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  )
  WITH CHECK (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  );

CREATE POLICY "Customer/Vendor/Admin view scoped order items"
  ON public.order_items FOR SELECT
  USING (
    public.is_admin()
    OR vendor_id = public.current_vendor_id()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.customer_id = auth.uid())
  );

CREATE POLICY "Customer views own payments or admin"
  ON public.payments FOR SELECT
  USING (customer_id = auth.uid() OR public.is_admin());

CREATE POLICY "Vendor views own commissions or admin"
  ON public.commissions FOR SELECT
  USING (vendor_id = public.current_vendor_id() OR public.is_admin());

CREATE POLICY "Vendor views/requests own payouts or admin"
  ON public.payouts FOR SELECT
  USING (vendor_id = public.current_vendor_id() OR public.is_admin());

CREATE POLICY "Approved vendor requests payout"
  ON public.payouts FOR INSERT
  WITH CHECK (
    vendor_id = public.current_vendor_id()
    AND public.is_approved_vendor()
    AND status = 'pending'
  );

CREATE POLICY "Admin updates payouts"
  ON public.payouts FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Customer/Vendor/Admin view returns"
  ON public.returns FOR SELECT
  USING (
    public.is_admin()
    OR customer_id = auth.uid()
    OR vendor_id = public.current_vendor_id()
  );

CREATE POLICY "Customer creates return request"
  ON public.returns FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Vendor or admin updates return"
  ON public.returns FOR UPDATE
  USING (public.is_admin() OR vendor_id = public.current_vendor_id());

CREATE POLICY "Customer/Admin view refunds"
  ON public.refunds FOR SELECT
  USING (
    public.is_admin()
    OR customer_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.suborders s WHERE s.id = refunds.suborder_id AND s.vendor_id = public.current_vendor_id())
  );

CREATE POLICY "Admin manages refunds"
  ON public.refunds FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Customer/Vendor/Admin view cancellations"
  ON public.cancellations FOR SELECT
  USING (
    public.is_admin()
    OR customer_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.suborders s WHERE s.id = cancellations.suborder_id AND s.vendor_id = public.current_vendor_id())
  );

CREATE POLICY "Customer requests cancellation"
  ON public.cancellations FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Shipping records scoped read"
  ON public.shipping_records FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.suborders s
      LEFT JOIN public.orders o ON o.id = s.parent_order_id
      WHERE s.id = shipping_records.suborder_id
        AND (s.vendor_id = public.current_vendor_id() OR o.customer_id = auth.uid())
    )
  );

CREATE POLICY "Vendor or admin manages shipping records"
  ON public.shipping_records FOR ALL
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.suborders s WHERE s.id = shipping_records.suborder_id AND s.vendor_id = public.current_vendor_id())
  );

-- ----------------------------------------------------------------------------
-- REVIEWS, NOTIFICATIONS, BANNERS, BLOGS, SUPPORT, SETTINGS, AUDIT
-- ----------------------------------------------------------------------------
CREATE POLICY "Public reads reviews"
  ON public.reviews FOR SELECT USING (TRUE);

CREATE POLICY "Authenticated customer writes own review"
  ON public.reviews FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Customer deletes own review or admin"
  ON public.reviews FOR DELETE
  USING (customer_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users read own notifications or role notifications"
  ON public.notifications FOR SELECT
  USING (
    public.is_admin()
    OR user_id = auth.uid()
    OR (target_role = 'admin' AND public.is_admin())
  );

CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Public reads active banners"
  ON public.banners FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manages banners"
  ON public.banners FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public reads published blogs"
  ON public.fashion_blogs FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Admin manages blogs"
  ON public.fashion_blogs FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Users manage own support tickets or admin"
  ON public.support_tickets FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Public reads website settings"
  ON public.website_settings FOR SELECT USING (TRUE);

CREATE POLICY "Admin updates website settings"
  ON public.website_settings FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admin reads audit logs"
  ON public.audit_logs FOR SELECT USING (public.is_admin());

CREATE POLICY "Anyone subscribes to newsletter"
  ON public.newsletter_subscribers FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "Admin views newsletter subscribers"
  ON public.newsletter_subscribers FOR SELECT USING (public.is_admin());
