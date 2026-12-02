import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Store, Upload, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { slugify } from '@/lib/format';
import { addToast } from '@/store/slices/uiSlice';
import { fetchSessionAndProfile } from '@/store/slices/authSlice';
import { AppDispatch } from '@/store';

export function VendorRegisterPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    mobile: '',
    password: '',
    business_name: '',
    store_name: '',
    store_description: '',
    business_category: 'Women & Ethnic Wear',
    business_address: '',
    city: '',
    state: '',
    pin_code: '',
    country: 'India',
    gst_number: '',
    pan_number: '',
    bank_account_name: '',
    bank_account_number: '',
    bank_ifsc: '',
    bank_name: '',
  });

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // 1. Create Auth user with vendor role
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            full_name: form.full_name,
            phone: form.mobile,
            role: 'vendor',
          },
        },
      });
      if (authErr || !authData.user) throw new Error(authErr?.message ?? 'Registration failed');

      const userId = authData.user.id;

      // 2. Create Vendor record with PENDING status (never approved on frontend)
      const { data: vendor, error: vErr } = await supabase
        .from('vendors')
        .insert({ user_id: userId, status: 'pending' })
        .select()
        .single();
      if (vErr || !vendor) throw new Error(vErr?.message ?? 'Failed to create vendor profile');

      // 3. Upload optional assets if session is active
      let logoUrl: string | null = null;
      let bannerUrl: string | null = null;

      if (authData.session) {
        if (logoFile) {
          const path = `${userId}/logo-${Date.now()}-${logoFile.name}`;
          const { error: upErr } = await supabase.storage.from('store-assets').upload(path, logoFile);
          if (!upErr) {
            logoUrl = supabase.storage.from('store-assets').getPublicUrl(path).data.publicUrl;
          }
        }
        if (bannerFile) {
          const path = `${userId}/banner-${Date.now()}-${bannerFile.name}`;
          const { error: upErr } = await supabase.storage.from('store-assets').upload(path, bannerFile);
          if (!upErr) {
            bannerUrl = supabase.storage.from('store-assets').getPublicUrl(path).data.publicUrl;
          }
        }
        if (docFile) {
          const path = `${userId}/doc-${Date.now()}-${docFile.name}`;
          const { error: upErr } = await supabase.storage.from('vendor-documents').upload(path, docFile);
          if (!upErr) {
            await supabase.from('vendor_documents').insert({
              vendor_id: vendor.id,
              doc_type: 'business_license',
              file_url: path,
              file_name: docFile.name,
            });
          }
        }
      }

      // 4. Save Vendor Application & Inactive Store
      await supabase.from('vendor_applications').insert({
        vendor_id: vendor.id,
        full_name: form.full_name,
        email: form.email,
        mobile: form.mobile,
        business_name: form.business_name,
        store_name: form.store_name,
        store_description: form.store_description,
        business_category: form.business_category,
        business_address: form.business_address,
        city: form.city,
        state: form.state,
        pin_code: form.pin_code,
        country: form.country,
        gst_number: form.gst_number || null,
        pan_number: form.pan_number || null,
        bank_account_name: form.bank_account_name,
        bank_account_number: form.bank_account_number,
        bank_ifsc: form.bank_ifsc,
        bank_name: form.bank_name,
      });

      await supabase.from('stores').insert({
        vendor_id: vendor.id,
        name: form.store_name,
        slug: `${slugify(form.store_name)}-${Math.random().toString(36).slice(2, 6)}`,
        description: form.store_description,
        logo_url: logoUrl,
        banner_url: bannerUrl,
        contact_email: form.email,
        contact_phone: form.mobile,
        address: form.business_address,
        city: form.city,
        state: form.state,
        pin_code: form.pin_code,
        country: form.country,
        is_active: false,
      });

      await supabase.from('notifications').insert({
        target_role: 'admin',
        title: 'New Vendor Application',
        message: `${form.store_name} (${form.business_name}) has applied for vendor onboarding.`,
        type: 'vendor_application',
        link: '/admin/vendors',
      });

      await dispatch(fetchSessionAndProfile());
      dispatch(
        addToast({
          title: 'Application submitted! Your store is pending Super Admin approval.',
          type: 'success',
        })
      );
      navigate('/vendor/status');
    } catch (err: any) {
      dispatch(addToast({ title: err.message ?? 'Submission failed', type: 'error' }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9E3D8] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#123C3A]">
          <Store className="h-3.5 w-3.5" /> Partner With Verve & Loom
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold text-[#123C3A]">
          Vendor & Atelier Registration
        </h1>
        <p className="mt-2 text-sm text-[#758B83]">
          Submit your business credentials for curation review. Only approved vendors can publish products.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Personal Information */}
        <section className="card-surface p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#123C3A]">1. Personal Information</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input required placeholder="Full Name *" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-field" />
            <input required type="email" placeholder="Business Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
            <input required type="tel" placeholder="Mobile Number *" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="input-field" />
            <input required type="password" minLength={8} placeholder="Password (min 8 chars) *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-field" />
          </div>
        </section>

        {/* Business Information */}
        <section className="card-surface p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#123C3A]">2. Business & Store Details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input required placeholder="Legal Business Name *" value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className="input-field" />
            <input required placeholder="Public Store / Atelier Name *" value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} className="input-field" />
            <select value={form.business_category} onChange={(e) => setForm({ ...form, business_category: e.target.value })} className="input-field sm:col-span-2">
              <option value="Women & Ethnic Wear">Women & Ethnic Wear</option>
              <option value="Men & Tailoring">Men & Tailoring</option>
              <option value="Kids & Organic Muslin">Kids & Organic Muslin</option>
              <option value="Footwear & Leather Craft">Footwear & Leather Craft</option>
              <option value="Jewellery & Accessories">Jewellery & Accessories</option>
              <option value="Clean Beauty & Botanicals">Clean Beauty & Botanicals</option>
            </select>
            <textarea required rows={3} placeholder="Store Description & Craft Story *" value={form.store_description} onChange={(e) => setForm({ ...form, store_description: e.target.value })} className="input-field sm:col-span-2" />
            <input required placeholder="Business Address *" value={form.business_address} onChange={(e) => setForm({ ...form, business_address: e.target.value })} className="input-field sm:col-span-2" />
            <input required placeholder="City *" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-field" />
            <input required placeholder="State *" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field" />
            <input required placeholder="PIN Code *" value={form.pin_code} onChange={(e) => setForm({ ...form, pin_code: e.target.value })} className="input-field" />
            <input required placeholder="Country *" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="input-field" />
          </div>
        </section>

        {/* Verification & Banking */}
        <section className="card-surface p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#123C3A]">3. Verification, Banking & Assets</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input placeholder="GST Number (where applicable)" value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} className="input-field uppercase" />
            <input placeholder="PAN Number (where applicable)" value={form.pan_number} onChange={(e) => setForm({ ...form, pan_number: e.target.value })} className="input-field uppercase" />
            <input required placeholder="Bank Account Holder Name *" value={form.bank_account_name} onChange={(e) => setForm({ ...form, bank_account_name: e.target.value })} className="input-field" />
            <input required placeholder="Bank Account Number *" value={form.bank_account_number} onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })} className="input-field" />
            <input required placeholder="IFSC Code *" value={form.bank_ifsc} onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value })} className="input-field uppercase" />
            <input required placeholder="Bank Name *" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} className="input-field" />
          </div>

          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3 text-xs">
            <label className="flex flex-col gap-1.5 rounded-xl border border-dashed border-[#758B83]/50 p-4 cursor-pointer hover:bg-[#F7F4ED]">
              <span className="font-semibold text-[#123C3A] flex items-center gap-1.5"><Upload className="h-4 w-4" /> Store Logo</span>
              <span className="text-[#758B83] truncate">{logoFile ? logoFile.name : 'PNG/JPG image'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="flex flex-col gap-1.5 rounded-xl border border-dashed border-[#758B83]/50 p-4 cursor-pointer hover:bg-[#F7F4ED]">
              <span className="font-semibold text-[#123C3A] flex items-center gap-1.5"><Upload className="h-4 w-4" /> Store Banner</span>
              <span className="text-[#758B83] truncate">{bannerFile ? bannerFile.name : 'Wide landscape image'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="flex flex-col gap-1.5 rounded-xl border border-dashed border-[#758B83]/50 p-4 cursor-pointer hover:bg-[#F7F4ED]">
              <span className="font-semibold text-[#123C3A] flex items-center gap-1.5"><Upload className="h-4 w-4" /> Business Document</span>
              <span className="text-[#758B83] truncate">{docFile ? docFile.name : 'GST/PAN PDF or image'}</span>
              <input type="file" accept=".pdf,image/*" className="hidden" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2 text-xs text-[#758B83]">
            <ShieldCheck className="h-4 w-4 text-[#123C3A]" />
            Applications are reviewed securely by our Super Admin team.
          </p>
          <button type="submit" disabled={submitting} className="btn-primary px-8 py-3">
            {submitting ? 'Submitting Application...' : 'Submit Vendor Application'}
          </button>
        </div>

        <p className="text-center text-sm text-[#758B83]">
          Already applied? <Link to="/login" className="font-semibold text-[#123C3A] hover:underline">Sign in to check status</Link>
        </p>
      </form>
    </div>
  );
}
