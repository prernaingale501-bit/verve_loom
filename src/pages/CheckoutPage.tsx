import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ShieldCheck, Truck, CreditCard, Banknote, CheckCircle2, Printer } from 'lucide-react';
import { RootState, AppDispatch } from '@/store';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Address, WebsiteSettings } from '@/types/database';
import { formatINR } from '@/lib/format';
import { clearCartState } from '@/store/slices/cartSlice';
import { addToast } from '@/store/slices/uiSlice';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, profile } = useSelector((s: RootState) => s.auth);
  const { items, couponCode, discountAmount } = useSelector((s: RootState) => s.cart);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [deliveryOption, setDeliveryOption] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [processing, setProcessing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<any | null>(null);

  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    full_name: profile?.full_name ?? '',
    phone: profile?.phone ?? '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    pin_code: '',
    country: 'India',
  });

  useEffect(() => {
    if (!user) {
      navigate('/login?redirect=/checkout');
      return;
    }
    supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setAddresses(data as Address[]);
          setSelectedAddressId(data[0].id);
        }
      });
    supabase.from('website_settings').select('*').limit(1).single().then(({ data }) => {
      if (data) setSettings(data as WebsiteSettings);
    });
  }, [user, navigate]);

  const subtotal = items.reduce((sum, i) => sum + Number(i.product.sale_price ?? i.product.price) * i.quantity, 0);
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const freeThreshold = Number(settings?.free_shipping_threshold ?? 1999);
  const flatShipping = Number(settings?.flat_shipping_fee ?? 99);
  const shipping =
    deliveryOption === 'express' ? 199 : discountedSubtotal >= freeThreshold ? 0 : flatShipping;
  const tax = Number(((discountedSubtotal * Number(settings?.tax_rate ?? 12)) / 100).toFixed(2));
  const total = Number((discountedSubtotal + shipping + tax).toFixed(2));

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || items.length === 0) return;

    let addressSnapshot: any;
    if (selectedAddressId === 'new') {
      if (!newAddress.full_name || !newAddress.phone || !newAddress.line1 || !newAddress.city || !newAddress.pin_code) {
        dispatch(addToast({ title: 'Please complete all required shipping address fields', type: 'error' }));
        return;
      }
      if (isSupabaseConfigured) {
        const { data: savedAddr } = await supabase
          .from('addresses')
          .insert({ ...newAddress, user_id: user.id, is_default: addresses.length === 0 })
          .select()
          .single();
        addressSnapshot = savedAddr ?? newAddress;
      } else {
        addressSnapshot = newAddress;
      }
    } else {
      addressSnapshot = addresses.find((a) => a.id === selectedAddressId);
    }

    setProcessing(true);
    if (!isSupabaseConfigured) {
      const demoOrder = {
        id: `demo-order-${Date.now()}`,
        order_number: `VL${String(Date.now()).slice(-8)}`,
        invoice_number: `INV-${String(Date.now()).slice(-8)}`,
        payment_method: paymentMethod,
        total_amount: total,
      };
      dispatch(clearCartState());
      setConfirmedOrder(demoOrder);
      setProcessing(false);
      dispatch(addToast({ title: `Order ${demoOrder.order_number} confirmed!`, type: 'success' }));
      return;
    }
    try {
      // 1. Server-side validation & multi-vendor order creation via Edge Function
      const { data: orderRes, error: orderErr } = await supabase.functions.invoke('create-order', {
        body: {
          items: items.map((i) => ({
            product_id: i.product_id,
            variant_id: i.variant_id,
            quantity: i.quantity,
            selected_size: i.selected_size,
            selected_color: i.selected_color,
          })),
          address_snapshot: addressSnapshot,
          coupon_code: couponCode,
          delivery_option: deliveryOption,
          payment_method: paymentMethod,
        },
      });

      if (orderErr || orderRes?.error) {
        throw new Error(orderRes?.error ?? orderErr?.message ?? 'Order creation failed');
      }

      const parentOrder = orderRes.order;

      if (paymentMethod === 'cod') {
        dispatch(clearCartState());
        setConfirmedOrder(parentOrder);
        dispatch(addToast({ title: `Order ${parentOrder.order_number} confirmed!`, type: 'success' }));
        setProcessing(false);
        return;
      }

      // 2. Razorpay Order Creation via Edge Function
      const { data: rzpOrder, error: rzpErr } = await supabase.functions.invoke(
        'create-razorpay-order',
        { body: { order_id: parentOrder.id } }
      );
      if (rzpErr || rzpOrder?.error) {
        throw new Error(rzpOrder?.error ?? rzpErr?.message ?? 'Failed to initialize Razorpay');
      }

      if (!window.Razorpay) {
        throw new Error('Razorpay SDK failed to load. Please refresh or use Cash on Delivery.');
      }

      const rzp = new window.Razorpay({
        key: rzpOrder.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        name: 'Verve & Loom',
        description: `Order ${parentOrder.order_number}`,
        order_id: rzpOrder.razorpay_order_id,
        prefill: {
          name: addressSnapshot.full_name,
          email: profile?.email,
          contact: addressSnapshot.phone,
        },
        theme: { color: '#123C3A' },
        handler: async (response: any) => {
          const { data: verifyRes, error: verifyErr } = await supabase.functions.invoke(
            'verify-razorpay-payment',
            {
              body: {
                order_id: parentOrder.id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
            }
          );
          if (verifyErr || verifyRes?.error) {
            dispatch(addToast({ title: verifyRes?.error ?? 'Payment verification failed', type: 'error' }));
          } else {
            dispatch(clearCartState());
            setConfirmedOrder(verifyRes.order ?? parentOrder);
            dispatch(addToast({ title: 'Payment verified & order confirmed!', type: 'success' }));
          }
          setProcessing(false);
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
            dispatch(addToast({ title: 'Payment cancelled', type: 'info' }));
          },
        },
      });
      rzp.open();
    } catch (err: any) {
      setProcessing(false);
      dispatch(addToast({ title: err.message ?? 'Checkout failed', type: 'error' }));
    }
  };

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="card-surface p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-[#123C3A]" />
          <h1 className="mt-4 font-display text-3xl font-bold text-[#123C3A]">
            Thank You for Your Order
          </h1>
          <p className="mt-2 text-sm text-[#758B83]">
            Order <strong className="text-[#202B2A]">{confirmedOrder.order_number}</strong> • Invoice{' '}
            <strong className="text-[#202B2A]">{confirmedOrder.invoice_number}</strong>
          </p>
          <div className="mt-6 rounded-xl bg-[#F7F4ED] p-5 text-left text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-[#758B83]">Payment Method</span>
              <span className="font-semibold uppercase">{confirmedOrder.payment_method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#758B83]">Total Amount</span>
              <span className="font-bold text-[#123C3A]">{formatINR(confirmedOrder.total_amount)}</span>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button onClick={() => window.print()} className="btn-outline">
              <Printer className="h-4 w-4" /> Print Invoice
            </button>
            <Link to={`/dashboard/orders/${confirmedOrder.id}`} className="btn-primary">
              Track & View Order
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-[#123C3A]">Secure Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          {/* Shipping Address */}
          <div className="card-surface p-6">
            <h2 className="font-display text-2xl font-bold text-[#123C3A]">1. Shipping Address</h2>
            <div className="mt-4 space-y-3">
              {addresses.map((addr) => (
                <label
                  key={addr.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                    selectedAddressId === addr.id
                      ? 'border-[#123C3A] bg-[#123C3A]/5'
                      : 'border-[#E9E3D8]'
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={selectedAddressId === addr.id}
                    onChange={() => setSelectedAddressId(addr.id)}
                    className="mt-1 accent-[#123C3A]"
                  />
                  <div className="text-sm">
                    <p className="font-bold text-[#202B2A]">
                      {addr.full_name} <span className="ml-2 rounded bg-[#E9E3D8] px-2 py-0.5 text-xs">{addr.label}</span>
                    </p>
                    <p className="mt-1 text-[#758B83]">
                      {addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} - {addr.pin_code}
                    </p>
                    <p className="mt-0.5 text-xs text-[#758B83]">Phone: {addr.phone}</p>
                  </div>
                </label>
              ))}

              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${
                  selectedAddressId === 'new' ? 'border-[#123C3A] bg-[#123C3A]/5' : 'border-[#E9E3D8]'
                }`}
              >
                <input
                  type="radio"
                  name="address"
                  checked={selectedAddressId === 'new'}
                  onChange={() => setSelectedAddressId('new')}
                  className="accent-[#123C3A]"
                />
                <span className="text-sm font-semibold text-[#123C3A]">Add a New Shipping Address</span>
              </label>

              {selectedAddressId === 'new' && (
                <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                  <input
                    placeholder="Full Name *"
                    value={newAddress.full_name}
                    onChange={(e) => setNewAddress({ ...newAddress, full_name: e.target.value })}
                    className="input-field"
                  />
                  <input
                    placeholder="Mobile Number *"
                    value={newAddress.phone}
                    onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                    className="input-field"
                  />
                  <input
                    placeholder="Address Line 1 *"
                    value={newAddress.line1}
                    onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
                    className="input-field sm:col-span-2"
                  />
                  <input
                    placeholder="City *"
                    value={newAddress.city}
                    onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                    className="input-field"
                  />
                  <input
                    placeholder="State *"
                    value={newAddress.state}
                    onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                    className="input-field"
                  />
                  <input
                    placeholder="6-Digit PIN Code *"
                    value={newAddress.pin_code}
                    onChange={(e) => setNewAddress({ ...newAddress, pin_code: e.target.value })}
                    className="input-field"
                  />
                  <input
                    placeholder="Label (Home / Office)"
                    value={newAddress.label}
                    onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                    className="input-field"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Delivery Options */}
          <div className="card-surface p-6">
            <h2 className="font-display text-2xl font-bold text-[#123C3A]">2. Delivery Method</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 ${
                  deliveryOption === 'standard' ? 'border-[#123C3A] bg-[#123C3A]/5' : 'border-[#E9E3D8]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="delivery"
                    checked={deliveryOption === 'standard'}
                    onChange={() => setDeliveryOption('standard')}
                    className="accent-[#123C3A]"
                  />
                  <div>
                    <p className="text-sm font-semibold">Standard Delivery</p>
                    <p className="text-xs text-[#758B83]">4–6 business days</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-[#123C3A]">
                  {discountedSubtotal >= freeThreshold ? 'FREE' : formatINR(flatShipping)}
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 ${
                  deliveryOption === 'express' ? 'border-[#123C3A] bg-[#123C3A]/5' : 'border-[#E9E3D8]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="delivery"
                    checked={deliveryOption === 'express'}
                    onChange={() => setDeliveryOption('express')}
                    className="accent-[#123C3A]"
                  />
                  <div>
                    <p className="text-sm font-semibold">Express Air Courier</p>
                    <p className="text-xs text-[#758B83]">1–2 business days</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-[#123C3A]">₹199</span>
              </label>
            </div>
          </div>

          {/* Payment Method */}
          <div className="card-surface p-6">
            <h2 className="font-display text-2xl font-bold text-[#123C3A]">3. Payment Method</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${
                  paymentMethod === 'razorpay' ? 'border-[#123C3A] bg-[#123C3A]/5' : 'border-[#E9E3D8]'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="accent-[#123C3A]"
                />
                <CreditCard className="h-5 w-5 text-[#123C3A]" />
                <div>
                  <p className="text-sm font-semibold">Razorpay (Cards, UPI, Netbanking)</p>
                  <p className="text-xs text-[#758B83]">256-bit HMAC verified checkout</p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${
                  paymentMethod === 'cod' ? 'border-[#123C3A] bg-[#123C3A]/5' : 'border-[#E9E3D8]'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="accent-[#123C3A]"
                />
                <Banknote className="h-5 w-5 text-[#123C3A]" />
                <div>
                  <p className="text-sm font-semibold">Cash on Delivery (COD)</p>
                  <p className="text-xs text-[#758B83]">Pay via cash or UPI at doorstep</p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-4">
          <div className="card-surface sticky top-28 space-y-4 p-6">
            <h2 className="font-display text-2xl font-bold text-[#123C3A]">Order Summary</h2>
            <div className="max-h-60 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={`${item.product_id}-${item.selected_size}-${item.selected_color}`}
                  className="flex justify-between text-sm"
                >
                  <div className="pr-3">
                    <p className="font-medium text-[#202B2A]">{item.product.name}</p>
                    <p className="text-xs text-[#758B83]">
                      {item.selected_size} / {item.selected_color} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold">
                    {formatINR(Number(item.product.sale_price ?? item.product.price) * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <dl className="space-y-2 border-t border-[#E9E3D8] pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-[#758B83]">Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#B95D50]"><dt>Coupon ({couponCode})</dt><dd>-{formatINR(discountAmount)}</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-[#758B83]">Shipping</dt><dd>{shipping === 0 ? 'FREE' : formatINR(shipping)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#758B83]">GST</dt><dd>{formatINR(tax)}</dd></div>
              <div className="flex justify-between border-t border-[#E9E3D8] pt-3 text-base font-bold text-[#123C3A]">
                <dt>Payable Total</dt><dd>{formatINR(total)}</dd>
              </div>
            </dl>
            <button type="submit" disabled={processing} className="btn-primary w-full py-3">
              <ShieldCheck className="h-4 w-4" />
              {processing
                ? 'Validating & Processing...'
                : paymentMethod === 'razorpay'
                  ? `Pay ${formatINR(total)} with Razorpay`
                  : `Confirm COD Order (${formatINR(total)})`}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-[#758B83]">
              <Truck className="h-3.5 w-3.5" /> Multi-vendor orders split automatically per boutique
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
