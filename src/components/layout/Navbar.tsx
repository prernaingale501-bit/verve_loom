import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Search, ShoppingBag, Heart, User, Menu, X, ChevronDown,
  Store, ShieldCheck, LogOut, GitCompare
} from 'lucide-react';
import { RootState, AppDispatch } from '@/store';
import { supabase } from '@/lib/supabase';
import type { Category } from '@/types/database';
import { signOutUser } from '@/store/slices/authSlice';
import { isSupabaseConfigured } from '@/lib/supabase';
import { demoCategories } from '@/lib/demoData';

export function Navbar() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user, profile } = useSelector((s: RootState) => s.auth);
  const cartCount = useSelector((s: RootState) =>
    s.cart.items.reduce((sum, i) => sum + i.quantity, 0)
  );
  const wishlistCount = useSelector((s: RootState) => s.wishlist.productIds.length);
  const compareCount = useSelector((s: RootState) => s.ui.compareIds.length);

  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setCategories(demoCategories);
      return;
    }
    supabase
      .from('categories')
      .select('*')
      .eq('is_visible', true)
      .order('display_order')
      .then(({ data }) => {
        if (data) setCategories(data);
      });
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
      setMobileMenuOpen(false);
    }
  };

  const dashboardRoute =
    profile?.role === 'admin'
      ? '/admin'
      : profile?.role === 'vendor'
        ? '/vendor'
        : '/dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-[#E9E3D8] bg-white/95 backdrop-blur-md">
      {/* Announcement Bar */}
      <div className="bg-[#123C3A] px-4 py-2 text-center text-xs font-medium text-[#F7F4ED]">
        <span>Complimentary shipping on orders above ₹1,999 • Use code </span>
        <span className="font-bold text-[#D5A56D]">VERVE15</span>
        <span> for 15% off curated ateliers</span>
      </div>

      {/* Main Header */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-[#202B2A] hover:bg-[#E9E3D8]/50 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#123C3A] font-display text-lg font-bold text-[#D5A56D]">
              V
            </div>
            <div>
              <span className="font-display text-2xl font-bold tracking-tight text-[#123C3A]">
                Verve & Loom
              </span>
            </div>
          </Link>
        </div>

        {/* Global Search Bar */}
        <form onSubmit={handleSearch} className="hidden flex-1 max-w-md lg:flex">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#758B83]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sarees, linen blazers, juttis, skincare..."
              className="block h-10 w-full rounded-full border border-[#E9E3D8] bg-[#F7F4ED] py-2 pl-12 pr-4 text-sm leading-5 text-[#202B2A] placeholder:text-[#758B83] focus:border-[#123C3A] focus:bg-white focus:outline-none"
            />
          </div>
        </form>

        {/* Action Icons */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/vendor/register"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#D5A56D] px-3 py-1.5 text-xs font-semibold text-[#123C3A] hover:bg-[#D5A56D]/15"
          >
            <Store className="h-3.5 w-3.5 text-[#D5A56D]" />
            Sell on Verve & Loom
          </Link>

          {compareCount > 0 && (
            <Link
              to="/compare"
              className="relative rounded-full p-2 text-[#202B2A] hover:bg-[#E9E3D8]/50"
              title="Compare Products"
            >
              <GitCompare className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#D5A56D] text-[10px] font-bold text-[#202B2A]">
                {compareCount}
              </span>
            </Link>
          )}

          <Link
            to="/dashboard/wishlist"
            className="relative rounded-full p-2 text-[#202B2A] hover:bg-[#E9E3D8]/50"
            title="Wishlist"
          >
            <Heart className="h-5 w-5" />
            {wishlistCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#B95D50] text-[10px] font-bold text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            className="relative rounded-full p-2 text-[#202B2A] hover:bg-[#E9E3D8]/50"
            title="Shopping Bag"
          >
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#123C3A] text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </Link>

          {user && profile ? (
            <div className="flex items-center gap-1.5">
              <Link
                to={dashboardRoute}
                className="flex items-center gap-2 rounded-full bg-[#E9E3D8]/60 px-3 py-1.5 text-xs font-semibold text-[#123C3A] hover:bg-[#E9E3D8]"
              >
                {profile.role === 'admin' ? (
                  <ShieldCheck className="h-4 w-4 text-[#123C3A]" />
                ) : (
                  <User className="h-4 w-4" />
                )}
                <span className="hidden md:inline max-w-[110px] truncate">
                  {profile.full_name || 'Account'}
                </span>
              </Link>
              <button
                onClick={() => dispatch(signOutUser())}
                className="rounded-full p-2 text-[#758B83] hover:bg-[#E9E3D8]/50 hover:text-[#B95D50]"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-primary py-1.5 px-4 text-xs">
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Desktop Navigation & Mega Menu */}
      <nav className="hidden border-t border-[#E9E3D8]/70 bg-white lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-7 text-sm font-medium text-[#202B2A]">
            <div
              className="relative"
              onMouseEnter={() => setMegaOpen(true)}
              onMouseLeave={() => setMegaOpen(false)}
            >
              <button className="flex items-center gap-1.5 py-3 font-semibold text-[#123C3A]">
                All Categories <ChevronDown className="h-4 w-4" />
              </button>
              {megaOpen && (
                <div className="absolute left-0 top-full z-50 w-[720px] rounded-b-2xl border border-[#E9E3D8] bg-white p-6 shadow-xl">
                  <div className="grid grid-cols-3 gap-4">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/shop?category=${cat.slug}`}
                        onClick={() => setMegaOpen(false)}
                        className="flex items-center gap-3 rounded-lg p-2 transition hover:bg-[#F7F4ED]"
                      >
                        {cat.image_url && (
                          <img
                            src={cat.image_url}
                            alt={cat.name}
                            className="h-10 w-10 rounded-md object-cover"
                          />
                        )}
                        <div>
                          <div className="text-sm font-semibold text-[#202B2A]">{cat.name}</div>
                          <div className="line-clamp-1 text-xs text-[#758B83]">
                            Explore {cat.name}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {categories.slice(0, 7).map((cat) => (
              <Link
                key={cat.id}
                to={`/shop?category=${cat.slug}`}
                className="py-3 transition hover:text-[#123C3A]"
              >
                {cat.name}
              </Link>
            ))}
            <Link to="/shop?filter=sale" className="py-3 font-semibold text-[#B95D50]">
              Sale
            </Link>
          </div>
          <div className="flex items-center gap-5 text-xs font-medium text-[#758B83]">
            <Link to="/help" className="hover:text-[#123C3A]">Help Center</Link>
            <Link to="/admin/login" className="hover:text-[#123C3A]">Admin Portal</Link>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E9E3D8] bg-white px-4 py-4 lg:hidden">
          <form onSubmit={handleSearch} className="mb-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#758B83]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search fashion & lifestyle..."
                className="input-field block h-11 pl-12 pr-4"
              />
            </div>
          </form>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Link to="/shop" onClick={() => setMobileMenuOpen(false)} className="rounded-lg bg-[#F7F4ED] px-3 py-2 font-medium">
              All Products
            </Link>
            {categories.map((c) => (
              <Link
                key={c.id}
                to={`/shop?category=${c.slug}`}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-[#F7F4ED]"
              >
                {c.name}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-[#E9E3D8] pt-3 text-sm">
            <Link to="/vendor/register" onClick={() => setMobileMenuOpen(false)} className="font-semibold text-[#123C3A]">
              Become a Vendor
            </Link>
            <Link to="/help" onClick={() => setMobileMenuOpen(false)}>Help Center & FAQ</Link>
            <Link to="/admin/login" onClick={() => setMobileMenuOpen(false)}>Admin Portal</Link>
          </div>
        </div>
      )}
    </header>
  );
}
