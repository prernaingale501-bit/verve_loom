import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard, User, Package, Heart, MapPin, CreditCard, Star,
  RotateCcw, RefreshCw, XCircle, Bell, Lock, LogOut, Trash2, Plus, Printer
} from 'lucide-react';
import { RootState, AppDispatch } from '@/store';
import { supabase } from '@/lib/supabase';
import { formatINR } from '@/lib/format';
import { signOutUser, setProfile } from '@/store/slices/authSlice';
import { addToast } from '@/store/slices/uiSlice';
import { ProductCard } from '@/components/common/ProductCard';
import type { Address, Product } from '@/types/database';

type TabKey =
  | 'overview'
  | 'profile'
  | 'orders'
  | 'wishlist'
  | 'addresses'
  | 'payments'
  | 'reviews'
  | 'returns'
  | 'refunds'
  | 'cancellations'
  | 'notifications'
  | 'password';

export function CustomerDashboard({ initialTab = 'overview' }: { initialTab?: TabKey }) {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, profile } = useSelector((s: RootState) => s.auth);
  const wishlistIds = useSelector((s: RootState) => s.wishlist.productIds);

  const [tab, setTab] = useState<TabKey>(orderId ? 'orders' : initialTab);
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [savedPayments, setSavedPayments] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [cancellations, setCancellations] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  // Profile form
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [gender, setGender] = useState(profile?.gender ?? '');
  const [dob, setDob] = useState(profile?.date_of_birth ?? '');

  // Address form
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    full_name: profile?.full_name ?? '',
    phone: profile?.phone ?? '',
    line1: '',
    city: '',
    state: '',
    pin_code: '',
  });

  // Saved payment form
  const [payForm, setPayForm] = useState({ label: 'Personal Card', method_type: 'card', brand: 'Visa', last4: '' });

  // Return / Cancel modal state
  const [actionModal, setActionModal] = useState<{ type: 'return' | 'cancel'; orderId: string; suborder: any } | null>(null);
  const [actionReason, setActionReason] = useState('');

  // Password form
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    setTab(orderId ? 'orders' : initialTab);
  }, [initialTab, orderId]);

  useEffect(() => {
    if (!user) return;
    async function loadAll() {
      const [oRes, aRes, pRes, rRes, retRes, refRes, canRes, nRes] = await Promise.all([
        supabase
          .from('orders')
          .select('*, suborders(*, stores(name), order_items(*), shipping_records(*))')
          .eq('customer_id', user!.id)
          .order('created_at', { ascending: false }),
        supabase.from('addresses').select('*').eq('user_id', user!.id).order('is_default', { ascending: false }),
        supabase.from('payment_methods_saved').select('*').eq('user_id', user!.id),
        supabase.from('reviews').select('*, products(name, slug)').eq('customer_id', user!.id),
        supabase.from('returns').select('*').eq('customer_id', user!.id).order('created_at', { ascending: false }),
        supabase.from('refunds').select('*').eq('customer_id', user!.id).order('created_at', { ascending: false }),
        supabase.from('cancellations').select('*').eq('customer_id', user!.id).order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('user_id', user!.id).order('created_at', { ascending: false }),
      ]);
      if (oRes.data) {
        setOrders(oRes.data);
        if (orderId) {
          setSelectedOrder(oRes.data.find((o) => o.id === orderId) ?? null);
        }
      }
      if (aRes.data) setAddresses(aRes.data as Address[]);
      if (pRes.data) setSavedPayments(pRes.data);
      if (rRes.data) setReviews(rRes.data);
      if (retRes.data) setReturns(retRes.data);
      if (refRes.data) setRefunds(refRes.data);
      if (canRes.data) setCancellations(canRes.data);
      if (nRes.data) setNotifications(nRes.data);
    }
    loadAll();
  }, [user, orderId]);

  useEffect(() => {
    if (!wishlistIds.length) {
      setWishlistProducts([]);
      return;
    }
    supabase
      .from('products')
      .select('*, product_images(*), product_variants(*), brands(*), stores(*)')
      .in('id', wishlistIds)
      .then(({ data }) => {
        if (data) setWishlistProducts(data as Product[]);
      });
  }, [wishlistIds]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, phone, gender: gender || null, date_of_birth: dob || null })
      .eq('id', user.id)
      .select()
      .single();
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else if (data) {
      dispatch(setProfile(data));
      dispatch(addToast({ title: 'Profile updated', type: 'success' }));
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const { data, error } = await supabase
      .from('addresses')
      .insert({ ...addrForm, user_id: user.id, country: 'India', is_default: addresses.length === 0 })
      .select()
      .single();
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else if (data) {
      setAddresses((prev) => [...prev, data as Address]);
      setAddrForm({ ...addrForm, line1: '', city: '', state: '', pin_code: '' });
      dispatch(addToast({ title: 'Address saved', type: 'success' }));
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await supabase.from('addresses').delete().eq('id', id);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    dispatch(addToast({ title: 'Address removed', type: 'info' }));
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const { data, error } = await supabase
      .from('payment_methods_saved')
      .insert({ ...payForm, user_id: user.id })
      .select()
      .single();
    if (!error && data) {
      setSavedPayments((prev) => [...prev, data]);
      setPayForm({ ...payForm, last4: '' });
      dispatch(addToast({ title: 'Payment method saved', type: 'success' }));
    }
  };

  const handleOrderAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !actionModal) return;
    if (actionModal.type === 'cancel') {
      const { data, error } = await supabase
        .from('cancellations')
        .insert({
          order_id: actionModal.orderId,
          suborder_id: actionModal.suborder.id,
          customer_id: user.id,
          reason: actionReason,
        })
        .select()
        .single();
      if (!error && data) {
        setCancellations((prev) => [data, ...prev]);
        dispatch(addToast({ title: 'Cancellation request submitted', type: 'success' }));
      }
    } else {
      const { data, error } = await supabase
        .from('returns')
        .insert({
          order_id: actionModal.orderId,
          suborder_id: actionModal.suborder.id,
          customer_id: user.id,
          vendor_id: actionModal.suborder.vendor_id,
          reason: actionReason,
        })
        .select()
        .single();
      if (!error && data) {
        setReturns((prev) => [data, ...prev]);
        dispatch(addToast({ title: 'Return request submitted', type: 'success' }));
      }
    }
    setActionModal(null);
    setActionReason('');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else {
      setNewPassword('');
      dispatch(addToast({ title: 'Password updated successfully', type: 'success' }));
    }
  };

  const navItems: { key: TabKey; label: string; icon: any }[] = [
    { key: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
    { key: 'profile', label: 'My Profile & Info', icon: User },
    { key: 'orders', label: 'My Orders & Tracking', icon: Package },
    { key: 'wishlist', label: 'My Wishlist', icon: Heart },
    { key: 'addresses', label: 'Saved Addresses', icon: MapPin },
    { key: 'payments', label: 'Payment Information', icon: CreditCard },
    { key: 'reviews', label: 'My Reviews', icon: Star },
    { key: 'returns', label: 'Return Requests', icon: RotateCcw },
    { key: 'refunds', label: 'Refund History', icon: RefreshCw },
    { key: 'cancellations', label: 'Cancellations', icon: XCircle },
    { key: 'notifications', label: 'Notifications', icon: Bell },
    { key: 'password', label: 'Change Password', icon: Lock },
  ];

  const totalSpent = orders.reduce((s, o) => s + Number(o.total_amount), 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <div className="card-surface p-4 space-y-1">
            <div className="border-b border-[#E9E3D8] px-3 pb-4 mb-2">
              <p className="font-display text-xl font-bold text-[#123C3A]">{profile?.full_name || 'Shopper'}</p>
              <p className="text-xs text-[#758B83] truncate">{profile?.email}</p>
            </div>
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => {
                  setTab(item.key);
                  setSelectedOrder(null);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  tab === item.key
                    ? 'bg-[#123C3A] text-white'
                    : 'text-[#202B2A] hover:bg-[#F7F4ED]'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
            <button
              onClick={() => {
                dispatch(signOutUser());
                navigate('/');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#B95D50] hover:bg-[#B95D50]/10"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Total Orders</p>
                  <p className="mt-1 font-display text-3xl font-bold text-[#123C3A]">{orders.length}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Total Spent</p>
                  <p className="mt-1 font-display text-3xl font-bold text-[#123C3A]">{formatINR(totalSpent)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Wishlist Items</p>
                  <p className="mt-1 font-display text-3xl font-bold text-[#123C3A]">{wishlistIds.length}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Unread Alerts</p>
                  <p className="mt-1 font-display text-3xl font-bold text-[#123C3A]">
                    {notifications.filter((n) => !n.is_read).length}
                  </p>
                </div>
              </div>

              <div className="card-surface p-6">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Recent Orders</h2>
                {orders.length === 0 ? (
                  <p className="mt-3 text-sm text-[#758B83]">No orders placed yet. <Link to="/shop" className="font-semibold text-[#123C3A] underline">Browse catalog</Link></p>
                ) : (
                  <div className="mt-4 divide-y divide-[#E9E3D8]">
                    {orders.slice(0, 5).map((o) => (
                      <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                        <div>
                          <p className="font-bold text-[#123C3A]">{o.order_number}</p>
                          <p className="text-xs text-[#758B83]">{new Date(o.created_at).toLocaleDateString()}</p>
                        </div>
                        <span className="rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-semibold uppercase">
                          {o.order_status}
                        </span>
                        <span className="font-bold">{formatINR(o.total_amount)}</span>
                        <button
                          onClick={() => {
                            setSelectedOrder(o);
                            setTab('orders');
                          }}
                          className="btn-outline py-1.5 text-xs"
                        >
                          View Details
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Personal Information</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">Full Name</label>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="input-field mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">Email</label>
                  <input value={profile?.email ?? ''} disabled className="input-field mt-1 bg-[#F7F4ED]" />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">Phone</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">Gender</label>
                  <select value={gender} onChange={(e) => setGender(e.target.value)} className="input-field mt-1">
                    <option value="">Prefer not to say</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#758B83]">Date of Birth</label>
                  <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="input-field mt-1" />
                </div>
              </div>
              <button type="submit" className="btn-primary">Save Profile Changes</button>
            </form>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              {selectedOrder ? (
                <div className="card-surface p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E3D8] pb-4">
                    <div>
                      <button onClick={() => setSelectedOrder(null)} className="text-xs font-semibold text-[#123C3A] hover:underline">
                        ← Back to All Orders
                      </button>
                      <h2 className="mt-1 font-display text-2xl font-bold text-[#123C3A]">
                        Order {selectedOrder.order_number}
                      </h2>
                      <p className="text-xs text-[#758B83]">Invoice: {selectedOrder.invoice_number}</p>
                    </div>
                    <button onClick={() => window.print()} className="btn-outline text-xs">
                      <Printer className="h-4 w-4" /> Print Invoice
                    </button>
                  </div>

                  {/* Vendor-split suborders & tracking */}
                  {(selectedOrder.suborders ?? []).map((sub: any) => (
                    <div key={sub.id} className="rounded-xl border border-[#E9E3D8] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold uppercase text-[#D5A56D]">
                            {sub.stores?.name ?? 'Atelier'} • {sub.suborder_number}
                          </span>
                          <p className="text-xs text-[#758B83]">
                            Status: <strong className="uppercase text-[#123C3A]">{sub.status}</strong>
                            {sub.tracking_number && ` • Tracking: ${sub.courier_name ?? 'Courier'} #${sub.tracking_number}`}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {['pending', 'confirmed', 'processing'].includes(sub.status) && (
                            <button
                              onClick={() => setActionModal({ type: 'cancel', orderId: selectedOrder.id, suborder: sub })}
                              className="btn-outline py-1 px-3 text-xs text-[#B95D50]"
                            >
                              Cancel
                            </button>
                          )}
                          {sub.status === 'delivered' && (
                            <button
                              onClick={() => setActionModal({ type: 'return', orderId: selectedOrder.id, suborder: sub })}
                              className="btn-outline py-1 px-3 text-xs"
                            >
                              Request Return
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="divide-y divide-[#E9E3D8]">
                        {(sub.order_items ?? []).map((it: any) => (
                          <div key={it.id} className="flex items-center justify-between py-2 text-sm">
                            <span>{it.product_name} ({it.size} / {it.color}) × {it.quantity}</span>
                            <span className="font-semibold">{formatINR(it.line_total)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-surface p-6">
                  <h2 className="font-display text-2xl font-bold text-[#123C3A]">My Orders</h2>
                  <div className="mt-4 divide-y divide-[#E9E3D8]">
                    {orders.map((o) => (
                      <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 py-4 text-sm">
                        <div>
                          <p className="font-bold text-[#123C3A]">{o.order_number}</p>
                          <p className="text-xs text-[#758B83]">
                            {new Date(o.created_at).toLocaleDateString()} • {o.payment_method.toUpperCase()} ({o.payment_status})
                          </p>
                        </div>
                        <span className="rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-semibold uppercase">
                          {o.order_status}
                        </span>
                        <span className="font-bold">{formatINR(o.total_amount)}</span>
                        <button onClick={() => setSelectedOrder(o)} className="btn-primary py-1.5 text-xs">
                          Track / Details
                        </button>
                      </div>
                    ))}
                    {orders.length === 0 && <p className="py-6 text-sm text-[#758B83]">No orders found.</p>}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div>
              <h2 className="mb-4 font-display text-2xl font-bold text-[#123C3A]">My Wishlist</h2>
              {wishlistProducts.length === 0 ? (
                <div className="card-surface p-8 text-center text-sm text-[#758B83]">Your wishlist is empty.</div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {wishlistProducts.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <form onSubmit={handleAddAddress} className="card-surface p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Add New Address</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input placeholder="Label (Home / Work)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="input-field" required />
                  <input placeholder="Full Name" value={addrForm.full_name} onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })} className="input-field" required />
                  <input placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="input-field" required />
                  <input placeholder="PIN Code" value={addrForm.pin_code} onChange={(e) => setAddrForm({ ...addrForm, pin_code: e.target.value })} className="input-field" required />
                  <input placeholder="Street Address" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} className="input-field sm:col-span-2" required />
                  <input placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="input-field" required />
                  <input placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="input-field" required />
                </div>
                <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Save Address</button>
              </form>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {addresses.map((a) => (
                  <div key={a.id} className="card-surface flex justify-between p-5 text-sm">
                    <div>
                      <span className="rounded bg-[#E9E3D8] px-2 py-0.5 text-xs font-bold">{a.label}</span>
                      <p className="mt-2 font-bold">{a.full_name}</p>
                      <p className="text-[#758B83]">{a.line1}, {a.city}, {a.state} - {a.pin_code}</p>
                      <p className="text-xs text-[#758B83]">{a.phone}</p>
                    </div>
                    <button onClick={() => handleDeleteAddress(a.id)} className="text-[#758B83] hover:text-[#B95D50]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'payments' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Saved Payment Preferences</h2>
              <form onSubmit={handleAddPayment} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <input placeholder="Label" value={payForm.label} onChange={(e) => setPayForm({ ...payForm, label: e.target.value })} className="input-field" required />
                <select value={payForm.brand} onChange={(e) => setPayForm({ ...payForm, brand: e.target.value })} className="input-field">
                  <option value="Visa">Visa</option>
                  <option value="Mastercard">Mastercard</option>
                  <option value="RuPay">RuPay</option>
                  <option value="UPI">UPI</option>
                </select>
                <input placeholder="Last 4 digits / UPI" value={payForm.last4} onChange={(e) => setPayForm({ ...payForm, last4: e.target.value })} className="input-field" required />
                <button type="submit" className="btn-primary">Save</button>
              </form>
              <div className="divide-y divide-[#E9E3D8]">
                {savedPayments.map((p) => (
                  <div key={p.id} className="flex justify-between py-3 text-sm">
                    <span><strong>{p.label}</strong> ({p.brand} •••• {p.last4})</span>
                    <button
                      onClick={async () => {
                        await supabase.from('payment_methods_saved').delete().eq('id', p.id);
                        setSavedPayments((prev) => prev.filter((x) => x.id !== p.id));
                      }}
                      className="text-xs text-[#B95D50]"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">My Reviews</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8]">
                {reviews.map((r) => (
                  <div key={r.id} className="py-3 text-sm">
                    <Link to={`/product/${r.products?.slug}`} className="font-bold text-[#123C3A] hover:underline">
                      {r.products?.name}
                    </Link>
                    <p className="text-xs text-[#D5A56D]">Rating: {r.rating}/5</p>
                    <p className="mt-1 text-[#758B83]">{r.comment}</p>
                  </div>
                ))}
                {reviews.length === 0 && <p className="py-4 text-sm text-[#758B83]">You haven't written any reviews yet.</p>}
              </div>
            </div>
          )}

          {tab === 'returns' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Return Requests</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8]">
                {returns.map((r) => (
                  <div key={r.id} className="flex justify-between py-3 text-sm">
                    <div>
                      <p className="font-semibold">{r.reason}</p>
                      <p className="text-xs text-[#758B83]">{new Date(r.created_at).toLocaleDateString()}</p>
                    </div>
                    <span className="rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-semibold uppercase">{r.status}</span>
                  </div>
                ))}
                {returns.length === 0 && <p className="py-4 text-sm text-[#758B83]">No return requests.</p>}
              </div>
            </div>
          )}

          {tab === 'refunds' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Refund History</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8]">
                {refunds.map((r) => (
                  <div key={r.id} className="flex justify-between py-3 text-sm">
                    <span>{r.reason}</span>
                    <span className="font-bold text-[#123C3A]">{formatINR(r.amount)} ({r.status})</span>
                  </div>
                ))}
                {refunds.length === 0 && <p className="py-4 text-sm text-[#758B83]">No refunds recorded.</p>}
              </div>
            </div>
          )}

          {tab === 'cancellations' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Cancellation Requests</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8]">
                {cancellations.map((c) => (
                  <div key={c.id} className="flex justify-between py-3 text-sm">
                    <span>{c.reason}</span>
                    <span className="rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-semibold uppercase">{c.status}</span>
                  </div>
                ))}
                {cancellations.length === 0 && <p className="py-4 text-sm text-[#758B83]">No cancellation requests.</p>}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Notifications</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8]">
                {notifications.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-[#123C3A]">{n.title}</p>
                      <p className="text-[#758B83]">{n.message}</p>
                    </div>
                    {!n.is_read && (
                      <button
                        onClick={async () => {
                          await supabase.from('notifications').update({ is_read: true }).eq('id', n.id);
                          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
                        }}
                        className="text-xs font-semibold text-[#123C3A] hover:underline"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
                {notifications.length === 0 && <p className="py-4 text-sm text-[#758B83]">You're all caught up.</p>}
              </div>
            </div>
          )}

          {tab === 'password' && (
            <form onSubmit={handleChangePassword} className="card-surface p-6 space-y-4 max-w-md">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Change Password</h2>
              <input
                type="password"
                required
                minLength={8}
                placeholder="New password (min 8 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field"
              />
              <button type="submit" className="btn-primary">Update Password</button>
            </form>
          )}
        </main>
      </div>

      {/* Cancel / Return Reason Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleOrderAction} className="card-surface w-full max-w-md p-6 space-y-4">
            <h3 className="font-display text-2xl font-bold text-[#123C3A]">
              {actionModal.type === 'cancel' ? 'Request Cancellation' : 'Request Return'}
            </h3>
            <p className="text-xs text-[#758B83]">Suborder: {actionModal.suborder.suborder_number}</p>
            <textarea
              required
              rows={3}
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="Please describe your reason..."
              className="input-field"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActionModal(null)} className="btn-outline">Close</button>
              <button type="submit" className="btn-primary">Submit Request</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
