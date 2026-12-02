import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Mail, Phone, MapPin, ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { addToast } from '@/store/slices/uiSlice';

export function Footer() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useDispatch();

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    const { error } = await supabase
      .from('newsletter_subscribers')
      .insert({ email: email.trim().toLowerCase() });
    setSubmitting(false);
    if (error && !error.message.includes('duplicate')) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else {
      dispatch(addToast({ title: 'Welcome to the Verve & Loom Journal!', type: 'success' }));
      setEmail('');
    }
  };

  return (
    <footer className="border-t border-[#E9E3D8] bg-[#123C3A] text-[#F7F4ED]">
      {/* Newsletter Band */}
      <div className="border-b border-white/10 bg-[#0D2C2A]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <h3 className="font-display text-2xl font-semibold text-white">
              Join the Atelier Dispatch
            </h3>
            <p className="mt-1 text-sm text-[#E9E3D8]/80">
              Early access to seasonal handloom edits, trunk shows, and member privileges.
            </p>
          </div>
          <form onSubmit={handleSubscribe} className="flex w-full max-w-md gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/60 focus:border-[#D5A56D] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="btn-secondary shrink-0"
            >
              Subscribe <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <span className="font-display text-2xl font-bold text-white">Verve & Loom</span>
          <p className="mt-3 text-sm leading-relaxed text-[#E9E3D8]/80">
            A curated multi-vendor fashion and lifestyle marketplace connecting discerning shoppers with verified independent Indian ateliers.
          </p>
          <div className="mt-4 space-y-2 text-xs text-[#E9E3D8]/80">
            <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-[#D5A56D]" /> 14 Kala Ghoda Heritage Lane, Mumbai</p>
            <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-[#D5A56D]" /> +91 22 4890 1200</p>
            <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[#D5A56D]" /> concierge@verveandloom.in</p>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-[#D5A56D]">Categories</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-[#E9E3D8]/80">
            <li><Link to="/shop?category=women" className="hover:text-white">Women</Link></li>
            <li><Link to="/shop?category=men" className="hover:text-white">Men</Link></li>
            <li><Link to="/shop?category=ethnic-wear" className="hover:text-white">Ethnic Wear</Link></li>
            <li><Link to="/shop?category=western-wear" className="hover:text-white">Western Wear</Link></li>
            <li><Link to="/shop?category=footwear" className="hover:text-white">Footwear</Link></li>
            <li><Link to="/shop?category=jewellery" className="hover:text-white">Jewellery & Beauty</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-[#D5A56D]">Marketplace</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-[#E9E3D8]/80">
            <li><Link to="/vendor/register" className="hover:text-white">Register as a Vendor</Link></li>
            <li><Link to="/vendor" className="hover:text-white">Vendor Portal</Link></li>
            <li><Link to="/dashboard" className="hover:text-white">Customer Dashboard</Link></li>
            <li><Link to="/compare" className="hover:text-white">Compare Products</Link></li>
            <li><Link to="/admin/login" className="hover:text-white">Super Admin Login</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-[#D5A56D]">Concierge & Policies</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-[#E9E3D8]/80">
            <li><Link to="/help" className="hover:text-white">Help Center & FAQ</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact Support</Link></li>
            <li><Link to="/policy/returns" className="hover:text-white">Returns & Refunds</Link></li>
            <li><Link to="/policy/terms" className="hover:text-white">Terms & Conditions</Link></li>
            <li><Link to="/policy/privacy" className="hover:text-white">Privacy Policy</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-5 text-center text-xs text-[#E9E3D8]/70">
        © {new Date().getFullYear()} Verve & Loom Marketplace. All rights reserved.
      </div>
    </footer>
  );
}
