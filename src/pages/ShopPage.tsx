import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, SlidersHorizontal, Search, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Brand, Category, Product, Store } from '@/types/database';
import { ProductCard } from '@/components/common/ProductCard';
import { getDiscountPercent } from '@/lib/format';
import { isSupabaseConfigured } from '@/lib/supabase';
import { demoBrands, demoCategories, demoProducts, demoStores } from '@/lib/demoData';

const PAGE_SIZE = 12;

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFilters, setMobileFilters] = useState(false);

  // Filter states
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') ?? '');
  const [selectedBrand, setSelectedBrand] = useState(searchParams.get('brand') ?? '');
  const [selectedVendor, setSelectedVendor] = useState(searchParams.get('vendor') ?? '');
  const [maxPrice, setMaxPrice] = useState<number>(25000);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [minRating, setMinRating] = useState<number>(0);
  const [minDiscount, setMinDiscount] = useState<number>(
    searchParams.get('filter') === 'sale' ? 1 : 0
  );
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState(searchParams.get('sort') ?? 'newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setQuery(searchParams.get('q') ?? '');
    setSelectedCategory(searchParams.get('category') ?? '');
    setSelectedBrand(searchParams.get('brand') ?? '');
    setSelectedVendor(searchParams.get('vendor') ?? '');
    if (searchParams.get('filter') === 'sale') setMinDiscount(1);
    if (searchParams.get('sort')) setSortBy(searchParams.get('sort')!);
  }, [searchParams]);

  useEffect(() => {
    async function loadCatalog() {
      setLoading(true);
      if (!isSupabaseConfigured) {
        setProducts(demoProducts);
        setCategories(demoCategories);
        setBrands(demoBrands);
        setStores(demoStores);
        setLoading(false);
        return;
      }
      const [pRes, cRes, bRes, sRes] = await Promise.all([
        supabase
          .from('products')
          .select('*, product_images(*), product_variants(*), categories(*), brands(*), stores(*)')
          .eq('is_published', true)
          .eq('approval_status', 'approved'),
        supabase.from('categories').select('*').eq('is_visible', true).order('display_order'),
        supabase.from('brands').select('*').eq('is_active', true).order('name'),
        supabase.from('stores').select('*').eq('is_active', true).order('name'),
      ]);
      if (pRes.data) setProducts(pRes.data as Product[]);
      if (cRes.data) setCategories(cRes.data);
      if (bRes.data) setBrands(bRes.data);
      if (sRes.data) setStores(sRes.data);
      setLoading(false);
    }
    loadCatalog();
  }, []);

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.product_variants?.forEach((v) => set.add(v.size)));
    return Array.from(set);
  }, [products]);

  const allColors = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.product_variants?.forEach((v) => set.add(v.color_name)));
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    return products
      .filter((p) => {
        const activePrice = p.sale_price ?? p.price;
        if (query.trim()) {
          const q = query.toLowerCase();
          const match =
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.brands?.name.toLowerCase().includes(q) ||
            p.categories?.name.toLowerCase().includes(q);
          if (!match) return false;
        }
        if (selectedCategory && p.categories?.slug !== selectedCategory) return false;
        if (selectedBrand && p.brands?.slug !== selectedBrand) return false;
        if (selectedVendor && p.vendor_id !== selectedVendor) return false;
        if (activePrice > maxPrice) return false;
        if (selectedSize && !p.product_variants?.some((v) => v.size === selectedSize)) return false;
        if (selectedColor && !p.product_variants?.some((v) => v.color_name === selectedColor)) return false;
        if (minRating > 0 && Number(p.rating_avg) < minRating) return false;
        if (minDiscount > 0 && getDiscountPercent(p.price, p.sale_price) < minDiscount) return false;
        if (inStockOnly) {
          const stock = (p.product_variants ?? []).reduce((s, v) => s + v.stock_qty, 0);
          if (stock <= 0) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = a.sale_price ?? a.price;
        const pb = b.sale_price ?? b.price;
        if (sortBy === 'price_asc') return pa - pb;
        if (sortBy === 'price_desc') return pb - pa;
        if (sortBy === 'rating') return Number(b.rating_avg) - Number(a.rating_avg);
        if (sortBy === 'bestselling') return b.sales_count - a.sales_count;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [
    products,
    query,
    selectedCategory,
    selectedBrand,
    selectedVendor,
    maxPrice,
    selectedSize,
    selectedColor,
    minRating,
    minDiscount,
    inStockOnly,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('');
    setSelectedBrand('');
    setSelectedVendor('');
    setMaxPrice(25000);
    setSelectedSize('');
    setSelectedColor('');
    setMinRating(0);
    setMinDiscount(0);
    setInStockOnly(false);
    setPage(1);
    setSearchParams({});
  };

  const FilterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl font-bold text-[#123C3A]">Filters</h3>
        <button onClick={resetFilters} className="text-xs font-semibold text-[#B95D50] hover:underline">
          Reset All
        </button>
      </div>

      {/* Search */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Search</label>
        <div className="relative mt-1.5">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Keyword..."
            className="input-field block h-10 pl-12 pr-4 py-2"
          />
        </div>
      </div>

      {/* Category */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Category</label>
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setPage(1);
          }}
          className="input-field mt-1.5 block h-10 py-2 pr-10"
        >
          <option value="">All Fashion & Lifestyle</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Brand */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Brand</label>
        <select
          value={selectedBrand}
          onChange={(e) => {
            setSelectedBrand(e.target.value);
            setPage(1);
          }}
          className="input-field mt-1.5 block h-10 py-2 pr-10"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>{b.name}</option>
          ))}
        </select>
      </div>

      {/* Vendor */}
      <div>
        <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Atelier / Vendor</label>
        <select
          value={selectedVendor}
          onChange={(e) => {
            setSelectedVendor(e.target.value);
            setPage(1);
          }}
          className="input-field mt-1.5 block h-10 py-2 pr-10"
        >
          <option value="">All Verified Vendors</option>
          {stores.map((s) => (
            <option key={s.id} value={s.vendor_id}>{s.name}</option>
          ))}
        </select>
      </div>

      {/* Max Price */}
      <div>
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-[#758B83]">Max Price</span>
          <span className="font-bold text-[#123C3A]">₹{maxPrice.toLocaleString('en-IN')}</span>
        </div>
        <input
          type="range"
          min={500}
          max={25000}
          step={500}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
          }}
          className="mt-2 w-full accent-[#123C3A]"
        />
      </div>

      {/* Size */}
      {allSizes.length > 0 && (
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Size</label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {allSizes.map((sz) => (
              <button
                key={sz}
                onClick={() => setSelectedSize(selectedSize === sz ? '' : sz)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  selectedSize === sz
                    ? 'border-[#123C3A] bg-[#123C3A] text-white'
                    : 'border-[#E9E3D8] bg-white text-[#202B2A]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Colour */}
      {allColors.length > 0 && (
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Colour</label>
          <select
            value={selectedColor}
            onChange={(e) => setSelectedColor(e.target.value)}
            className="input-field mt-1.5 block h-10 py-2 pr-10"
          >
            <option value="">All Colours</option>
            {allColors.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      )}

      {/* Rating & Discount & Stock */}
      <div className="space-y-3 border-t border-[#E9E3D8] pt-4">
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Minimum Rating</label>
          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="input-field mt-1.5 block h-10 py-2 pr-10"
          >
            <option value={0}>Any Rating</option>
            <option value={4}>4★ & above</option>
            <option value={4.5}>4.5★ & above</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">Minimum Discount</label>
          <select
            value={minDiscount}
            onChange={(e) => setMinDiscount(Number(e.target.value))}
            className="input-field mt-1.5 block h-10 py-2 pr-10"
          >
            <option value={0}>All Products</option>
            <option value={1}>On Sale (Any %)</option>
            <option value={15}>15% or more</option>
            <option value={25}>25% or more</option>
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm text-[#202B2A]">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="rounded border-[#758B83] text-[#123C3A] focus:ring-[#123C3A]"
          />
          In Stock Only
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9E3D8] pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#123C3A]">
            {selectedCategory
              ? categories.find((c) => c.slug === selectedCategory)?.name ?? 'Catalog'
              : 'All Fashion & Lifestyle'}
          </h1>
          <p className="mt-1 text-sm text-[#758B83]">
            Showing {paginated.length} of {filtered.length} curated pieces
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileFilters(true)}
            className="btn-outline lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </button>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input-field w-auto py-2"
          >
            <option value="newest">Sort: Newest</option>
            <option value="bestselling">Sort: Best Selling</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <div className="hidden sm:flex rounded-lg border border-[#E9E3D8] bg-white p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`rounded-md p-1.5 ${viewMode === 'grid' ? 'bg-[#123C3A] text-white' : 'text-[#758B83]'}`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`rounded-md p-1.5 ${viewMode === 'list' ? 'bg-[#123C3A] text-white' : 'text-[#758B83]'}`}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="card-surface sticky top-28 p-5">{FilterPanel}</div>
        </aside>

        <main className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 animate-pulse rounded-xl bg-[#E9E3D8]" />
              ))}
            </div>
          ) : paginated.length === 0 ? (
            <div className="card-surface p-12 text-center">
              <p className="font-display text-2xl font-semibold text-[#123C3A]">No matching pieces found</p>
              <p className="mt-2 text-sm text-[#758B83]">
                Try clearing some filters or adjusting your price range.
              </p>
              <button onClick={resetFilters} className="btn-primary mt-5">
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3'
                    : 'flex flex-col gap-5'
                }
              >
                {paginated.map((p) => (
                  <ProductCard key={p.id} product={p} viewMode={viewMode} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      onClick={() => setPage(n)}
                      className={`h-9 w-9 rounded-lg text-sm font-semibold ${
                        n === page
                          ? 'bg-[#123C3A] text-white'
                          : 'border border-[#E9E3D8] bg-white text-[#202B2A] hover:bg-[#E9E3D8]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Filters Modal */}
      {mobileFilters && (
        <div className="fixed inset-0 z-50 flex bg-black/50 lg:hidden">
          <div className="ml-auto h-full w-full max-w-xs overflow-y-auto bg-[#F7F4ED] p-5">
            <div className="mb-4 flex justify-end">
              <button onClick={() => setMobileFilters(false)} className="rounded-lg p-1.5 hover:bg-[#E9E3D8]">
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
