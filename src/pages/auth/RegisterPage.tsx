import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { addToast } from '@/store/slices/uiSlice';
import { AppDispatch } from '@/store';
import { fetchSessionAndProfile } from '@/store/slices/authSlice';

export function RegisterPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    if (!isSupabaseConfigured) {
      const demoUser = { id: 'demo-customer', email };
      const demoProfile = {
        id: demoUser.id, role: 'customer' as const, full_name: fullName, email, phone,
        avatar_url: null, date_of_birth: null, gender: null, is_active: true, created_at: new Date().toISOString(),
      };
      localStorage.setItem('vl_demo_session', JSON.stringify({
        user: demoUser, profile: demoProfile, vendor: null, store: null,
      }));
      await dispatch(fetchSessionAndProfile());
      setLoading(false);
      dispatch(addToast({ title: 'Account created! Welcome to Verve & Loom.', type: 'success' }));
      navigate('/dashboard');
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: new URL(`${import.meta.env.BASE_URL}login`, window.location.origin).href,
        data: {
          full_name: fullName,
          phone,
          role: 'customer',
        },
      },
    });
    setLoading(false);
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
      return;
    }

    if (data.session) {
      dispatch(addToast({ title: 'Account created! Welcome to Verve & Loom.', type: 'success' }));
      navigate('/dashboard');
    } else {
      dispatch(
        addToast({
          title: 'Verification email sent! Please verify your email before signing in.',
          type: 'info',
        })
      );
      navigate('/login');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card-surface p-8">
        <span className="text-xs font-bold uppercase tracking-widest text-[#D5A56D]">
          Customer Registration
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#123C3A]">Create Your Account</h1>
        <form onSubmit={handleRegister} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-field mt-1"
              placeholder="Diya Sharma"
            />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field mt-1"
              placeholder="diya@example.com"
            />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Mobile Number</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-field mt-1"
              placeholder="+91 98200 00000"
            />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field mt-1"
              placeholder="Minimum 8 characters"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-[#758B83]">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-[#123C3A] hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
