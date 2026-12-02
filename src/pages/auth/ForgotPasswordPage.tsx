import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { supabase } from '@/lib/supabase';
import { addToast } from '@/store/slices/uiSlice';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const dispatch = useDispatch();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: new URL(`${import.meta.env.BASE_URL}reset-password`, window.location.origin).href,
    });
    setLoading(false);
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else {
      setSent(true);
      dispatch(addToast({ title: 'Password reset link sent to your email', type: 'success' }));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card-surface p-8">
        <h1 className="font-display text-3xl font-bold text-[#123C3A]">Reset Password</h1>
        {sent ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-[#758B83]">
              We have sent a password recovery link to <strong>{email}</strong>.
            </p>
            <Link to="/login" className="btn-primary w-full">Return to Sign In</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase text-[#758B83]">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field mt-1"
                placeholder="you@example.com"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else {
      dispatch(addToast({ title: 'Password updated successfully!', type: 'success' }));
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card-surface p-8">
        <h1 className="font-display text-3xl font-bold text-[#123C3A]">Set New Password</h1>
        <form onSubmit={handleUpdate} className="mt-5 space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase text-[#758B83]">New Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field mt-1"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
