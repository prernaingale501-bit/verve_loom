import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Trash2, Tag, ArrowRight, ShoppingBag } from 'lucide-react';
import { RootState, AppDispatch } from '@/store';
import { formatINR } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { applyCouponState, updateCartItemRemote } from '@/store/slices/cartSlice';
import { addToast } from '@/store/slices/uiSlice';
import type { WebsiteSettings } from '@/types/database';

export function CartPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((s: RootState) => s.auth.user);
  const { items, couponCode, discountAmount } = useSelector((s: RootState) => s.cart);

  const [couponInput, setCouponInput] = useState(couponCode ?? '');
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    supabase.from('website_settings').select('*').limit(1).single().then(({ data }) => {
      if (data) setSettings(data as WebsiteSettings);
    });
  }, []);

  const subtotal = items.reduce((sum, item) => {
    const unit = item.product.sale_price ?? item.product.price;
    return sum + Number(unit) * item.quantity;
  }, 0);

  const freeThreshold = Number(settings?.free_shipping_threshold ?? 1999);
  const flatShipping = Number(settings?.flat_shipping_fee ?? 99);
  const taxRate = Number(settings?.tax_rate ?? 12);

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const shipping = items.length === 0 ? 0 : discountedSubtotal >= freeThreshold ? 0 : flatShipping;
  const tax = Number(((discountedSubtotal * taxRate) / 100).toFixed(2));
  const total = Number((discountedSubtotal + shipping + tax).toFixed(2));

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      dispatch(applyCouponState({ code: null, discountAmount: 0 }));
      return;
    }
    setApplying(true);
    const { data: coupon, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('code', code)
      .eq('is_active', true)
      .maybeSingle();
    setApplying(false);

    if (error || !coupon) {
      dispatch(addToast({ title: 'Invalid or expired coupon code', type: 'error' }));
      return;
    }
    if (subtotal < Number(coupon.min_order_value)) {
      dispatch(
        addToast({
          title: `Minimum order value of ${formatINR(coupon.min_order_value)} required`,
          type: 'error',
        })
      );
      return;
    }

    let disc =
      coupon.discount_type === 'percentage'
        ? (subtotal * Number(coupon.discount_value)) / 100
        : Number(coupon.discount_value);
    if (coupon.max_discount) disc = Math.min(disc, Number(coupon.max_discount));
    disc = Number(Math.min(disc, subtotal).toFixed(2));

    dispatch(applyCouponState({ code, discountAmount: disc }));
    if (user) {
      await supabase.from('carts').update({ coupon_code: code }).eq('user_id', user.id);
    }
    dispatch(addToast({ title: `Coupon ${code} applied (-${formatINR(disc)})`, type: 'success' }));
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="card-surface p-10">
          <ShoppingBag className="mx-auto h-12 w-12 text-[#758B83]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-[#123C3A]">Your Bag is Empty</h1>
          <p className="mt-2 text-sm text-[#758B83]">
            Explore our curated boutiques for handwoven apparel, footwear, and lifestyle pieces.
          </p>
          <Link to="/shop" className="btn-primary mt-6">Start Shopping</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-[#123C3A]">Shopping Bag ({items.length})</h1>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => {
            const img =
              item.product.product_images?.find((i) => i.is_primary)?.image_url ??
              item.product.product_images?.[0]?.image_url ??
              'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=400&q=80';
            const unitPrice = item.product.sale_price ?? item.product.price;
            const sizes = Array.from(
              new Set((item.product.product_variants ?? []).map((v) => v.size))
            );
            const colors = Array.from(
              new Set((item.product.product_variants ?? []).map((v) => v.color_name))
            );

            return (
              <div
                key={`${item.product_id}-${item.selected_size}-${item.selected_color}`}
                className="card-surface flex flex-col sm:flex-row gap-4 p-4"
              >
                <Link to={`/product/${item.product.slug}`} className="h-32 w-24 shrink-0 overflow-hidden rounded-lg bg-[#E9E3D8]">
                  <img src={img} alt={item.product.name} className="h-full w-full object-cover" />
                </Link>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium uppercase text-[#758B83]">
                        {item.product.stores?.name ?? item.product.brands?.name}
                      </p>
                      <Link
                        to={`/product/${item.product.slug}`}
                        className="font-display text-lg font-bold text-[#202B2A] hover:text-[#123C3A]"
                      >
                        {item.product.name}
                      </Link>
                    </div>
                    <button
                      onClick={() =>
                        dispatch(
                          updateCartItemRemote({
                            userId: user?.id,
                            product_id: item.product_id,
                            selected_size: item.selected_size,
                            selected_color: item.selected_color,
                            quantity: 0,
                          })
                        )
                      }
                      className="text-[#758B83] hover:text-[#B95D50]"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {sizes.length > 0 && (
                        <select
                          value={item.selected_size}
                          onChange={(e) =>
                            dispatch(
                              updateCartItemRemote({
                                userId: user?.id,
                                product_id: item.product_id,
                                selected_size: item.selected_size,
                                selected_color: item.selected_color,
                                new_size: e.target.value,
                              })
                            )
                          }
                          className="rounded-md border border-[#E9E3D8] bg-[#F7F4ED] px-2 py-1"
                        >
                          {sizes.map((s) => (
                            <option key={s} value={s}>Size: {s}</option>
                          ))}
                        </select>
                      )}
                      {colors.length > 0 && (
                        <select
                          value={item.selected_color}
                          onChange={(e) =>
                            dispatch(
                              updateCartItemRemote({
                                userId: user?.id,
                                product_id: item.product_id,
                                selected_size: item.selected_size,
                                selected_color: item.selected_color,
                                new_color: e.target.value,
                              })
                            )
                          }
                          className="rounded-md border border-[#E9E3D8] bg-[#F7F4ED] px-2 py-1"
                        >
                          {colors.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      )}
                      <div className="flex items-center rounded-md border border-[#E9E3D8]">
                        <button
                          onClick={() =>
                            dispatch(
                              updateCartItemRemote({
                                userId: user?.id,
                                product_id: item.product_id,
                                selected_size: item.selected_size,
                                selected_color: item.selected_color,
                                quantity: item.quantity - 1,
                              })
                            )
                          }
                          className="px-2.5 py-1 font-bold"
                        >
                          -
                        </button>
                        <span className="px-2 font-semibold">{item.quantity}</span>
                        <button
                          onClick={() =>
                            dispatch(
                              updateCartItemRemote({
                                userId: user?.id,
                                product_id: item.product_id,
                                selected_size: item.selected_size,
                                selected_color: item.selected_color,
                                quantity: item.quantity + 1,
                              })
                            )
                          }
                          className="px-2.5 py-1 font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <span className="text-base font-bold text-[#123C3A]">
                      {formatINR(Number(unitPrice) * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="lg:col-span-4">
          <div className="card-surface sticky top-28 space-y-5 p-6">
            <h2 className="font-display text-2xl font-bold text-[#123C3A]">Order Summary</h2>

            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#758B83]" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon (e.g. VERVE15)"
                  className="input-field pl-9 py-2 uppercase"
                />
              </div>
              <button type="submit" disabled={applying} className="btn-outline shrink-0">
                Apply
              </button>
            </form>

            <dl className="space-y-2.5 border-t border-[#E9E3D8] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#758B83]">Subtotal</dt>
                <dd className="font-medium">{formatINR(subtotal)}</dd>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#B95D50]">
                  <dt>Discount ({couponCode})</dt>
                  <dd className="font-semibold">-{formatINR(discountAmount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#758B83]">Shipping</dt>
                <dd className="font-medium">{shipping === 0 ? 'FREE' : formatINR(shipping)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#758B83]">Estimated GST ({taxRate}%)</dt>
                <dd className="font-medium">{formatINR(tax)}</dd>
              </div>
              <div className="flex justify-between border-t border-[#E9E3D8] pt-3 text-base font-bold text-[#123C3A]">
                <dt>Total</dt>
                <dd>{formatINR(total)}</dd>
              </div>
            </dl>

            <button
              onClick={() => navigate(user ? '/checkout' : '/login?redirect=/checkout')}
              className="btn-primary w-full py-3"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
