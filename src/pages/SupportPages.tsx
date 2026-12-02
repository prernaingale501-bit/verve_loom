import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { HelpCircle, Mail } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { RootState } from '@/store';
import { addToast } from '@/store/slices/uiSlice';
import type { WebsiteSettings } from '@/types/database';

export function HelpCenterPage() {
  const faqs = [
    {
      q: 'How do multi-vendor orders ship?',
      a: 'When you purchase from multiple boutiques in one bag, Verve & Loom splits your order into dedicated atelier suborders so each vendor dispatches directly with independent tracking.',
    },
    {
      q: 'What payment methods are supported?',
      a: 'We accept UPI, Credit/Debit Cards, and Netbanking via Razorpay, as well as Cash on Delivery (COD) across serviceable PIN codes.',
    },
    {
      q: 'How do returns and refunds work?',
      a: 'Eligible unworn items with original tags can be returned within 14 days from your Customer Dashboard under Order Details.',
    },
    {
      q: 'How can independent fashion labels join as vendors?',
      a: 'Apply through our Vendor Registration portal. All applications are reviewed by our curation team before store activation.',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center">
        <HelpCircle className="mx-auto h-10 w-10 text-[#123C3A]" />
        <h1 className="mt-3 font-display text-4xl font-bold text-[#123C3A]">Help Center & FAQ</h1>
        <p className="mt-2 text-sm text-[#758B83]">Answers on multi-vendor shipping, payments, returns, and atelier partnerships.</p>
      </div>
      <div className="space-y-4">
        {faqs.map((f) => (
          <div key={f.q} className="card-surface p-6">
            <h3 className="font-display text-xl font-bold text-[#123C3A]">{f.q}</h3>
            <p className="mt-2 text-sm text-[#758B83]">{f.a}</p>
          </div>
        ))}
      </div>
      <div className="card-surface flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
        <div>
          <h3 className="font-display text-xl font-bold text-[#123C3A]">Need personalized assistance?</h3>
          <p className="text-sm text-[#758B83]">Submit a support ticket to our Mumbai concierge team.</p>
        </div>
        <Link to="/contact" className="btn-primary">Contact Concierge</Link>
      </div>
    </div>
  );
}

export function ContactSupportPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const profile = useSelector((s: RootState) => s.auth.profile);
  const dispatch = useDispatch();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('order');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ title: 'Please sign in to submit a support ticket', type: 'info' }));
      return;
    }
    setSending(true);
    const { error } = await supabase.from('support_tickets').insert({
      user_id: user.id,
      user_role: profile?.role ?? 'customer',
      subject,
      category,
      message,
    });
    setSending(false);
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else {
      setSubject('');
      setMessage('');
      dispatch(addToast({ title: 'Support ticket submitted! Our concierge will respond shortly.', type: 'success' }));
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="card-surface p-8">
        <div className="flex items-center gap-2 text-[#D5A56D]">
          <Mail className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-widest">Concierge Support</span>
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#123C3A]">Contact Us</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Topic</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field mt-1">
              <option value="order">Order & Shipping</option>
              <option value="return">Returns & Refunds</option>
              <option value="vendor">Vendor Partnership</option>
              <option value="general">General Inquiry</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Subject</label>
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} className="input-field mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Message</label>
            <textarea required rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="input-field mt-1" />
          </div>
          <button type="submit" disabled={sending} className="btn-primary w-full py-3">
            {sending ? 'Sending...' : 'Submit Support Request'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function PolicyPage({ type }: { type: 'returns' | 'terms' | 'privacy' }) {
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  useEffect(() => {
    supabase.from('website_settings').select('*').limit(1).single().then(({ data }) => {
      if (data) setSettings(data as WebsiteSettings);
    });
  }, []);

  const title =
    type === 'returns'
      ? 'Return & Refund Policy'
      : type === 'terms'
        ? 'Terms & Conditions'
        : 'Privacy Policy';
  const body =
    type === 'returns'
      ? settings?.return_policy
      : type === 'terms'
        ? settings?.terms_conditions
        : settings?.privacy_policy;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="card-surface p-8">
        <h1 className="font-display text-3xl font-bold text-[#123C3A]">{title}</h1>
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#202B2A]/90">
          {body || 'Loading policy details...'}
        </p>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <p className="font-display text-6xl font-bold text-[#D5A56D]">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#123C3A]">Page Not Found</h1>
      <p className="mt-2 text-sm text-[#758B83]">The page you are looking for may have moved or no longer exists.</p>
      <Link to="/" className="btn-primary mt-6">Return Home</Link>
    </div>
  );
}
