import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard, Store, Users, Package, ShoppingBag, FolderTree, Tag,
  Percent, Wallet, Ticket, Image as ImageIcon, BarChart3, Settings, Bell,
  Download, LogOut, Check, X, Ban, RefreshCw
} from 'lucide-react';
import { AppDispatch } from '@/store';
import { supabase } from '@/lib/supabase';
import { exportToCSV, formatINR, slugify } from '@/lib/format';
import { addToast } from '@/store/slices/uiSlice';
import { signOutUser } from '@/store/slices/authSlice';

type AdminTab =
  | 'overview'
  | 'vendors'
  | 'customers'
  | 'products'
  | 'orders'
  | 'categories'
  | 'brands'
  | 'commissions'
  | 'payouts'
  | 'coupons'
  | 'banners'
  | 'reports'
  | 'settings'
  | 'notifications';

export function AdminDashboard() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [vendors, setVendors] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [settings, setSettings] = useState<any | null>(null);

  // Filters & Modals
  const [vendorFilter, setVendorFilter] = useState('all');
  const [selectedVendor, setSelectedVendor] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [payoutRefMap, setPayoutRefMap] = useState<Record<string, string>>({});
  const [orderSearch, setOrderSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');

  // Forms for Category, Brand, Coupon, Banner
  const [newCat, setNewCat] = useState({ name: '', description: '', image_url: '', commission_rate: '12' });
  const [newBrand, setNewBrand] = useState({ name: '', description: '' });
  const [newCoupon, setNewCoupon] = useState({
    code: '', description: '', discount_type: 'percentage', discount_value: '15',
    min_order_value: '1500', max_discount: '1000', usage_limit: '100',
  });
  const [newBanner, setNewBanner] = useState({
    title: '', subtitle: '', cta_text: 'Shop Now', cta_link: '/shop', image_url: '', placement: 'hero',
  });

  async function loadAdminData() {
    const [vRes, cRes, pRes, oRes, catRes, brRes, comRes, payRes, coupRes, banRes, nRes, tRes, setRes] =
      await Promise.all([
        supabase.from('vendors').select('*, profiles(full_name, email), stores(*), vendor_applications(*), vendor_documents(*)').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').eq('role', 'customer').order('created_at', { ascending: false }),
        supabase.from('products').select('*, categories(name), stores(name)').order('created_at', { ascending: false }),
        supabase.from('orders').select('*, profiles(full_name, email), suborders(*, stores(name))').order('created_at', { ascending: false }),
        supabase.from('categories').select('*').order('display_order'),
        supabase.from('brands').select('*').order('name'),
        supabase.from('commissions').select('*, vendors(stores(name))').order('created_at', { ascending: false }),
        supabase.from('payouts').select('*, vendors(stores(name))').order('requested_at', { ascending: false }),
        supabase.from('coupons').select('*').order('created_at', { ascending: false }),
        supabase.from('banners').select('*').order('display_order'),
        supabase.from('notifications').select('*').eq('target_role', 'admin').order('created_at', { ascending: false }).limit(30),
        supabase.from('support_tickets').select('*, profiles(full_name, email)').order('created_at', { ascending: false }),
        supabase.from('website_settings').select('*').limit(1).single(),
      ]);

    if (vRes.data) setVendors(vRes.data);
    if (cRes.data) setCustomers(cRes.data);
    if (pRes.data) setProducts(pRes.data);
    if (oRes.data) setOrders(oRes.data);
    if (catRes.data) setCategories(catRes.data);
    if (brRes.data) setBrands(brRes.data);
    if (comRes.data) setCommissions(comRes.data);
    if (payRes.data) setPayouts(payRes.data);
    if (coupRes.data) setCoupons(coupRes.data);
    if (banRes.data) setBanners(banRes.data);
    if (nRes.data) setNotifications(nRes.data);
    if (tRes.data) setTickets(tRes.data);
    if (setRes.data) setSettings(setRes.data);
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  const totalRevenue = orders.filter((o) => o.order_status !== 'cancelled').reduce((s, o) => s + Number(o.total_amount), 0);
  const totalCommissions = commissions.reduce((s, c) => s + Number(c.commission_amount), 0);
  const pendingPayoutsTotal = payouts.filter((p) => p.status === 'pending').reduce((s, p) => s + Number(p.amount), 0);

  const handleVendorAction = async (
    vendorId: string,
    action: 'approve' | 'reject' | 'request_info' | 'suspend' | 'reactivate',
    reasonText?: string
  ) => {
    if (action === 'reject' && !reasonText?.trim()) {
      dispatch(addToast({ title: 'Please provide a rejection reason', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.functions.invoke('vendor-approval', {
      body: { vendor_id: vendorId, action, reason: reasonText },
    });
    if (error || data?.error) {
      dispatch(addToast({ title: data?.error ?? error?.message ?? 'Action failed', type: 'error' }));
      return;
    }
    dispatch(addToast({ title: `Vendor ${action} completed`, type: 'success' }));
    setSelectedVendor(null);
    setRejectReason('');
    loadAdminData();
  };

  const handlePayoutAction = async (payoutId: string, action: 'approve' | 'reject' | 'mark_paid') => {
    const ref = payoutRefMap[payoutId];
    if (action === 'mark_paid' && !ref?.trim()) {
      dispatch(addToast({ title: 'Enter an authorized UTR / Payment Reference first', type: 'error' }));
      return;
    }
    const { data, error } = await supabase.functions.invoke('process-payout', {
      body: { payout_id: payoutId, action, payment_reference: ref },
    });
    if (error || data?.error) {
      dispatch(addToast({ title: data?.error ?? error?.message ?? 'Payout update failed', type: 'error' }));
      return;
    }
    dispatch(addToast({ title: `Payout ${action} succeeded`, type: 'success' }));
    loadAdminData();
  };

  const navItems: { key: AdminTab; label: string; icon: any }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'vendors', label: 'Vendor Management', icon: Store },
    { key: 'customers', label: 'Customers & Support', icon: Users },
    { key: 'products', label: 'Products', icon: Package },
    { key: 'orders', label: 'Orders', icon: ShoppingBag },
    { key: 'categories', label: 'Categories', icon: FolderTree },
    { key: 'brands', label: 'Brands', icon: Tag },
    { key: 'commissions', label: 'Commissions', icon: Percent },
    { key: 'payouts', label: 'Payouts', icon: Wallet },
    { key: 'coupons', label: 'Coupons', icon: Ticket },
    { key: 'banners', label: 'Banners', icon: ImageIcon },
    { key: 'reports', label: 'Reports & CSV', icon: BarChart3 },
    { key: 'settings', label: 'Website Settings', icon: Settings },
    { key: 'notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="card-surface p-4 space-y-1">
            <div className="border-b border-[#E9E3D8] px-3 pb-4 mb-2">
              <span className="rounded-full bg-[#D5A56D]/25 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#123C3A]">
                Super Admin
              </span>
              <p className="mt-1 font-display text-xl font-bold text-[#123C3A]">Marketplace Control</p>
            </div>
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  tab === item.key ? 'bg-[#123C3A] text-white' : 'text-[#202B2A] hover:bg-[#F7F4ED]'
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
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#B95D50] hover:bg-[#B95D50]/10"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </aside>

        <main className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Total Revenue</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(totalRevenue)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Total Commissions</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(totalCommissions)}</p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Pending Vendors</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#B95D50]">
                    {vendors.filter((v) => v.status === 'pending').length}
                  </p>
                </div>
                <div className="card-surface p-5">
                  <p className="text-xs uppercase text-[#758B83]">Pending Payouts</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#123C3A]">{formatINR(pendingPayoutsTotal)}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
                <div className="card-surface p-4"><span className="text-[#758B83]">Orders:</span> <strong>{orders.length}</strong></div>
                <div className="card-surface p-4"><span className="text-[#758B83]">Customers:</span> <strong>{customers.length}</strong></div>
                <div className="card-surface p-4"><span className="text-[#758B83]">Approved Vendors:</span> <strong>{vendors.filter((v) => v.status === 'approved').length}</strong></div>
                <div className="card-surface p-4"><span className="text-[#758B83]">Live Products:</span> <strong>{products.length}</strong></div>
              </div>

              <div className="card-surface p-6">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Recent Vendor Applications</h2>
                <div className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                  {vendors.slice(0, 5).map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="font-bold text-[#123C3A]">{v.stores?.name ?? v.vendor_applications?.[0]?.store_name}</p>
                        <p className="text-xs text-[#758B83]">{v.profiles?.email}</p>
                      </div>
                      <span className="rounded-full bg-[#E9E3D8] px-2.5 py-0.5 text-xs font-bold uppercase">{v.status}</span>
                      <button onClick={() => { setSelectedVendor(v); setTab('vendors'); }} className="btn-outline py-1 text-xs">
                        Review
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'vendors' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">Vendor Management</h2>
                <select value={vendorFilter} onChange={(e) => setVendorFilter(e.target.value)} className="input-field w-auto py-1.5 text-xs">
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                  <option value="info_requested">Info Requested</option>
                </select>
              </div>

              <div className="card-surface overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F4ED] text-xs uppercase text-[#758B83]">
                    <tr>
                      <th className="p-3.5">Store / Business</th>
                      <th className="p-3.5">Applicant</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E3D8]">
                    {vendors
                      .filter((v) => vendorFilter === 'all' || v.status === vendorFilter)
                      .map((v) => (
                        <tr key={v.id}>
                          <td className="p-3.5">
                            <p className="font-bold text-[#123C3A]">{v.stores?.name ?? v.vendor_applications?.[0]?.store_name}</p>
                            <p className="text-xs text-[#758B83]">{v.vendor_applications?.[0]?.business_name}</p>
                          </td>
                          <td className="p-3.5 text-xs">{v.profiles?.full_name} ({v.profiles?.email})</td>
                          <td className="p-3.5">
                            <span className="rounded-full bg-[#E9E3D8] px-2.5 py-0.5 text-xs font-bold uppercase">{v.status}</span>
                          </td>
                          <td className="p-3.5 text-right space-x-2">
                            <button onClick={() => setSelectedVendor(v)} className="btn-outline py-1 px-2.5 text-xs">
                              Inspect
                            </button>
                            {v.status !== 'approved' && (
                              <button onClick={() => handleVendorAction(v.id, 'approve')} className="btn-primary py-1 px-2.5 text-xs">
                                <Check className="h-3.5 w-3.5" /> Approve
                              </button>
                            )}
                            {v.status === 'approved' && (
                              <button onClick={() => handleVendorAction(v.id, 'suspend', 'Admin review')} className="btn-outline py-1 px-2.5 text-xs text-[#B95D50]">
                                <Ban className="h-3.5 w-3.5" /> Suspend
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'customers' && (
            <div className="space-y-6">
              <div className="card-surface p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-2xl font-bold text-[#123C3A]">Customers ({customers.length})</h2>
                  <input
                    placeholder="Search name or email..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="input-field w-64 py-1.5 text-xs"
                  />
                </div>
                <div className="divide-y divide-[#E9E3D8] text-sm">
                  {customers
                    .filter((c) => !customerSearch || c.full_name?.toLowerCase().includes(customerSearch.toLowerCase()) || c.email?.toLowerCase().includes(customerSearch.toLowerCase()))
                    .map((c) => (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-bold">{c.full_name || 'Unnamed'}</p>
                          <p className="text-xs text-[#758B83]">{c.email} • {c.phone || 'No phone'}</p>
                        </div>
                        <button
                          onClick={async () => {
                            await supabase.from('profiles').update({ is_active: !c.is_active }).eq('id', c.id);
                            setCustomers((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_active: !c.is_active } : x)));
                            dispatch(addToast({ title: `Customer ${c.is_active ? 'deactivated' : 'activated'}`, type: 'info' }));
                          }}
                          className={`btn-outline py-1 text-xs ${c.is_active ? 'text-[#B95D50]' : 'text-[#123C3A]'}`}
                        >
                          {c.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              {tickets.length > 0 && (
                <div className="card-surface p-6">
                  <h3 className="font-display text-xl font-bold text-[#123C3A]">Support Tickets</h3>
                  <div className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                    {tickets.map((t) => (
                      <div key={t.id} className="py-3">
                        <div className="flex justify-between">
                          <strong>{t.subject}</strong>
                          <select
                            value={t.status}
                            onChange={async (e) => {
                              await supabase.from('support_tickets').update({ status: e.target.value }).eq('id', t.id);
                              setTickets((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: e.target.value } : x)));
                            }}
                            className="input-field w-auto py-1 text-xs"
                          >
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>
                        <p className="text-xs text-[#758B83]">{t.profiles?.email} — {t.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'products' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Marketplace Products ({products.length})</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F4ED] text-xs uppercase text-[#758B83]">
                    <tr>
                      <th className="p-3">Product</th>
                      <th className="p-3">Vendor</th>
                      <th className="p-3">Price</th>
                      <th className="p-3">Featured</th>
                      <th className="p-3 text-right">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E3D8]">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3 font-semibold">{p.name}</td>
                        <td className="p-3 text-xs text-[#758B83]">{p.stores?.name}</td>
                        <td className="p-3">{formatINR(p.sale_price ?? p.price)}</td>
                        <td className="p-3">
                          <button
                            onClick={async () => {
                              await supabase.from('products').update({ is_featured: !p.is_featured }).eq('id', p.id);
                              setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_featured: !p.is_featured } : x)));
                            }}
                            className="text-xs font-semibold text-[#123C3A] underline"
                          >
                            {p.is_featured ? 'Featured' : 'Feature'}
                          </button>
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <button
                            onClick={async () => {
                              const next = p.approval_status === 'approved' ? 'rejected' : 'approved';
                              await supabase.from('products').update({ approval_status: next }).eq('id', p.id);
                              setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, approval_status: next } : x)));
                            }}
                            className="btn-outline py-1 px-2 text-xs"
                          >
                            {p.approval_status === 'approved' ? 'Reject' : 'Approve'}
                          </button>
                          <button
                            onClick={async () => {
                              await supabase.from('products').delete().eq('id', p.id);
                              setProducts((prev) => prev.filter((x) => x.id !== p.id));
                            }}
                            className="text-xs text-[#B95D50]"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="card-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold text-[#123C3A]">All Marketplace Orders ({orders.length})</h2>
                <input
                  placeholder="Search Order ID..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="input-field w-56 py-1.5 text-xs"
                />
              </div>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {orders
                  .filter((o) => !orderSearch || o.order_number.toLowerCase().includes(orderSearch.toLowerCase()))
                  .map((o) => (
                    <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                      <div>
                        <p className="font-bold text-[#123C3A]">{o.order_number}</p>
                        <p className="text-xs text-[#758B83]">
                          {o.profiles?.full_name} • {o.suborders?.length ?? 0} vendor suborder(s) • {o.payment_method.toUpperCase()}
                        </p>
                      </div>
                      <span className="font-bold">{formatINR(o.total_amount)}</span>
                      <select
                        value={o.order_status}
                        onChange={async (e) => {
                          await supabase.from('orders').update({ order_status: e.target.value }).eq('id', o.id);
                          setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, order_status: e.target.value } : x)));
                        }}
                        className="input-field w-auto py-1 text-xs"
                      >
                        {['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'].map((st) => (
                          <option key={st} value={st}>{st.toUpperCase()}</option>
                        ))}
                      </select>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Category Management</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { data, error } = await supabase
                    .from('categories')
                    .insert({
                      name: newCat.name,
                      slug: slugify(newCat.name),
                      description: newCat.description,
                      image_url: newCat.image_url || null,
                      commission_rate: Number(newCat.commission_rate),
                    })
                    .select()
                    .single();
                  if (!error && data) {
                    setCategories((prev) => [...prev, data]);
                    setNewCat({ name: '', description: '', image_url: '', commission_rate: '12' });
                    dispatch(addToast({ title: 'Category added', type: 'success' }));
                  }
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input required placeholder="Category Name" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} className="input-field" />
                <input placeholder="Commission %" type="number" value={newCat.commission_rate} onChange={(e) => setNewCat({ ...newCat, commission_rate: e.target.value })} className="input-field" />
                <input placeholder="Image URL" value={newCat.image_url} onChange={(e) => setNewCat({ ...newCat, image_url: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">Add Category</button>
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2.5">
                    <span><strong>{c.name}</strong> ({c.commission_rate ?? 12}% commission)</span>
                    <button
                      onClick={async () => {
                        await supabase.from('categories').update({ is_visible: !c.is_visible }).eq('id', c.id);
                        setCategories((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_visible: !c.is_visible } : x)));
                      }}
                      className="text-xs font-semibold text-[#123C3A] underline"
                    >
                      {c.is_visible ? 'Visible' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'brands' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Brand Management</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { data, error } = await supabase
                    .from('brands')
                    .insert({ name: newBrand.name, slug: slugify(newBrand.name), description: newBrand.description })
                    .select()
                    .single();
                  if (!error && data) {
                    setBrands((prev) => [...prev, data]);
                    setNewBrand({ name: '', description: '' });
                    dispatch(addToast({ title: 'Brand added', type: 'success' }));
                  }
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-3"
              >
                <input required placeholder="Brand Name" value={newBrand.name} onChange={(e) => setNewBrand({ ...newBrand, name: e.target.value })} className="input-field" />
                <input placeholder="Description" value={newBrand.description} onChange={(e) => setNewBrand({ ...newBrand, description: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">Add Brand</button>
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {brands.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <span className="font-semibold">{b.name}</span>
                    <button
                      onClick={async () => {
                        await supabase.from('brands').delete().eq('id', b.id);
                        setBrands((prev) => prev.filter((x) => x.id !== b.id));
                      }}
                      className="text-xs text-[#B95D50]"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'commissions' && (
            <div className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Commission Ledger</h2>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {commissions.map((c) => (
                  <div key={c.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                    <span>{c.vendors?.stores?.name ?? 'Vendor'} • Rate: {c.commission_rate}%</span>
                    <span>Order: {formatINR(c.order_amount)} • Fee: <strong className="text-[#123C3A]">{formatINR(c.commission_amount)}</strong></span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'payouts' && (
            <div className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Vendor Payout Management</h2>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {payouts.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-bold text-[#123C3A]">{p.vendors?.stores?.name} — {formatINR(p.amount)}</p>
                      <p className="text-xs text-[#758B83]">Status: {p.status.toUpperCase()} {p.payment_reference ? `• Ref: ${p.payment_reference}` : ''}</p>
                    </div>
                    {p.status !== 'paid' && p.status !== 'rejected' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          placeholder="UTR / Payment Ref"
                          value={payoutRefMap[p.id] ?? ''}
                          onChange={(e) => setPayoutRefMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          className="input-field w-40 py-1 text-xs"
                        />
                        <button onClick={() => handlePayoutAction(p.id, 'mark_paid')} className="btn-primary py-1 px-3 text-xs">
                          Mark Paid
                        </button>
                        <button onClick={() => handlePayoutAction(p.id, 'reject')} className="btn-outline py-1 px-3 text-xs text-[#B95D50]">
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'coupons' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Coupon Management</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { data, error } = await supabase
                    .from('coupons')
                    .insert({
                      code: newCoupon.code.toUpperCase(),
                      description: newCoupon.description,
                      discount_type: newCoupon.discount_type,
                      discount_value: Number(newCoupon.discount_value),
                      min_order_value: Number(newCoupon.min_order_value),
                      max_discount: Number(newCoupon.max_discount),
                      usage_limit: Number(newCoupon.usage_limit),
                      expiry_date: new Date(Date.now() + 90 * 86400000).toISOString(),
                    })
                    .select()
                    .single();
                  if (!error && data) {
                    setCoupons((prev) => [data, ...prev]);
                    dispatch(addToast({ title: 'Coupon created', type: 'success' }));
                  }
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input required placeholder="CODE (e.g. SILK20)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} className="input-field uppercase" />
                <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className="input-field">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (₹)</option>
                </select>
                <input required type="number" placeholder="Value" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">Create Coupon</button>
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {coupons.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2.5">
                    <span><strong>{c.code}</strong> ({c.discount_value}{c.discount_type === 'percentage' ? '%' : '₹'} off)</span>
                    <button
                      onClick={async () => {
                        await supabase.from('coupons').update({ is_active: !c.is_active }).eq('id', c.id);
                        setCoupons((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_active: !c.is_active } : x)));
                      }}
                      className="text-xs font-semibold text-[#123C3A] underline"
                    >
                      {c.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'banners' && (
            <div className="card-surface p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Homepage Banners</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const { data, error } = await supabase.from('banners').insert(newBanner).select().single();
                  if (!error && data) {
                    setBanners((prev) => [...prev, data]);
                    dispatch(addToast({ title: 'Banner created', type: 'success' }));
                  }
                }}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <input required placeholder="Headline" value={newBanner.title} onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })} className="input-field" />
                <input required placeholder="Image URL" value={newBanner.image_url} onChange={(e) => setNewBanner({ ...newBanner, image_url: e.target.value })} className="input-field" />
                <input placeholder="Subtitle" value={newBanner.subtitle} onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })} className="input-field" />
                <button type="submit" className="btn-primary">Add Banner</button>
              </form>
              <div className="divide-y divide-[#E9E3D8] text-sm">
                {banners.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5">
                    <span><strong>{b.title}</strong> ({b.placement})</span>
                    <button
                      onClick={async () => {
                        await supabase.from('banners').delete().eq('id', b.id);
                        setBanners((prev) => prev.filter((x) => x.id !== b.id));
                      }}
                      className="text-xs text-[#B95D50]"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="card-surface p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Export Marketplace Reports (CSV)</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button onClick={() => exportToCSV('orders-report.csv', orders)} className="btn-outline"><Download className="h-4 w-4" /> Orders Report</button>
                <button onClick={() => exportToCSV('commissions-report.csv', commissions)} className="btn-outline"><Download className="h-4 w-4" /> Commissions Report</button>
                <button onClick={() => exportToCSV('payouts-report.csv', payouts)} className="btn-outline"><Download className="h-4 w-4" /> Payouts Report</button>
                <button onClick={() => exportToCSV('vendors-report.csv', vendors)} className="btn-outline"><Download className="h-4 w-4" /> Vendors Report</button>
                <button onClick={() => exportToCSV('customers-report.csv', customers)} className="btn-outline"><Download className="h-4 w-4" /> Customers Report</button>
                <button onClick={() => exportToCSV('products-report.csv', products)} className="btn-outline"><Download className="h-4 w-4" /> Products Report</button>
              </div>
            </div>
          )}

          {tab === 'settings' && settings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const { error } = await supabase.from('website_settings').update(settings).eq('id', settings.id);
                if (!error) dispatch(addToast({ title: 'Website settings saved', type: 'success' }));
              }}
              className="card-surface p-6 space-y-4"
            >
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Website Settings</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input value={settings.site_name} onChange={(e) => setSettings({ ...settings, site_name: e.target.value })} className="input-field" placeholder="Site Name" />
                <input value={settings.contact_email} onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })} className="input-field" placeholder="Contact Email" />
                <input type="number" value={settings.default_commission_rate} onChange={(e) => setSettings({ ...settings, default_commission_rate: Number(e.target.value) })} className="input-field" placeholder="Default Commission %" />
                <input type="number" value={settings.flat_shipping_fee} onChange={(e) => setSettings({ ...settings, flat_shipping_fee: Number(e.target.value) })} className="input-field" placeholder="Flat Shipping ₹" />
                <input type="number" value={settings.free_shipping_threshold} onChange={(e) => setSettings({ ...settings, free_shipping_threshold: Number(e.target.value) })} className="input-field" placeholder="Free Shipping Threshold ₹" />
                <input type="number" value={settings.tax_rate} onChange={(e) => setSettings({ ...settings, tax_rate: Number(e.target.value) })} className="input-field" placeholder="GST %" />
                <textarea rows={2} value={settings.return_policy} onChange={(e) => setSettings({ ...settings, return_policy: e.target.value })} className="input-field sm:col-span-2" placeholder="Return Policy" />
              </div>
              <button type="submit" className="btn-primary">Save Settings</button>
            </form>
          )}

          {tab === 'notifications' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-2xl font-bold text-[#123C3A]">Admin Notifications</h2>
              <div className="mt-4 divide-y divide-[#E9E3D8] text-sm">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3">
                    <p className="font-bold text-[#123C3A]">{n.title}</p>
                    <p className="text-[#758B83]">{n.message}</p>
                  </div>
                ))}
                {notifications.length === 0 && <p className="py-4 text-[#758B83]">No admin notifications.</p>}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Vendor Application Review Modal */}
      {selectedVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card-surface w-full max-w-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E9E3D8] pb-3">
              <h3 className="font-display text-2xl font-bold text-[#123C3A]">
                Review Vendor: {selectedVendor.stores?.name ?? selectedVendor.vendor_applications?.[0]?.store_name}
              </h3>
              <button onClick={() => setSelectedVendor(null)}><X className="h-5 w-5" /></button>
            </div>

            {selectedVendor.vendor_applications?.[0] && (
              <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                <p><strong>Business:</strong> {selectedVendor.vendor_applications[0].business_name}</p>
                <p><strong>Applicant:</strong> {selectedVendor.vendor_applications[0].full_name}</p>
                <p><strong>Email:</strong> {selectedVendor.vendor_applications[0].email}</p>
                <p><strong>Mobile:</strong> {selectedVendor.vendor_applications[0].mobile}</p>
                <p><strong>GST:</strong> {selectedVendor.vendor_applications[0].gst_number || 'N/A'}</p>
                <p><strong>PAN:</strong> {selectedVendor.vendor_applications[0].pan_number || 'N/A'}</p>
                <p className="sm:col-span-2">
                  <strong>Bank:</strong> {selectedVendor.vendor_applications[0].bank_name} • {selectedVendor.vendor_applications[0].bank_account_number} ({selectedVendor.vendor_applications[0].bank_ifsc})
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold uppercase text-[#758B83]">Review Note / Rejection Reason</label>
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Required when rejecting or requesting additional documents..."
                className="input-field mt-1"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button onClick={() => handleVendorAction(selectedVendor.id, 'request_info', rejectReason)} className="btn-outline text-xs">
                <RefreshCw className="h-3.5 w-3.5" /> Request Info
              </button>
              <button onClick={() => handleVendorAction(selectedVendor.id, 'reject', rejectReason)} className="btn-outline text-xs text-[#B95D50]">
                <X className="h-3.5 w-3.5" /> Reject
              </button>
              <button onClick={() => handleVendorAction(selectedVendor.id, 'approve', rejectReason)} className="btn-primary text-xs">
                <Check className="h-3.5 w-3.5" /> Approve Vendor
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
