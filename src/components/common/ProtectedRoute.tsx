import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '@/store';
import type { UserRole } from '@/types/database';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  requireApprovedVendor?: boolean;
  children: React.ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  requireApprovedVendor = false,
  children,
}: ProtectedRouteProps) {
  const { user, profile, vendor, initialized, loading } = useSelector(
    (s: RootState) => s.auth
  );
  const location = useLocation();

  if (!initialized || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#E9E3D8] border-t-[#123C3A]" />
      </div>
    );
  }

  if (!user || !profile) {
    const loginPath = allowedRoles.includes('admin') ? '/admin/login' : '/login';
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (!profile.is_active) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="card-surface p-8">
          <h2 className="text-2xl font-semibold text-[#B95D50]">Account Deactivated</h2>
          <p className="mt-2 text-sm text-[#758B83]">
            Your account has been deactivated by an administrator. Please contact concierge@verveandloom.in for assistance.
          </p>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to="/" replace />;
  }

  if (requireApprovedVendor && profile.role === 'vendor') {
    if (!vendor || vendor.status !== 'approved') {
      return <Navigate to="/vendor/status" replace />;
    }
  }

  return <>{children}</>;
}
