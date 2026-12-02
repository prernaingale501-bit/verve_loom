import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Heart, ShoppingBag, Zap, Star, Ruler, MapPin, Check, Store as StoreIcon, X
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Product } from '@/types/database';
import { formatINR, getDiscountPercent } from '@/lib/format';
import { RootState, AppDispatch } from '@/store';
import { persistCartItem } from '@/store/slices/cartSlice';
import { toggleWishlistItem } from '@/store/slices/wishlistSlice';
import { addToast, recordRecentlyViewed } from '@/store/slices/uiSlice';
import { ProductCard } from '@/components/common/ProductCard';
import { demoProducts } from '@/lib/demoData';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((s: RootState) => s.auth.user);
  const wishlistIds = useSelector((s: RootState) => s.wishlist.productIds);

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeImage, setActiveImage] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  // PIN code checker
  const [pinCode, setPinCode] = useState('');
  const [pinMessage, setPinMessage] = useState<string | null>(null);

  // Review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    async function loadProduct() {
      if (!slug) return;
      setLoading(true);
      if (!isSupabaseConfigured) {
        const prod = demoProducts.find((item) => item.slug === slug);
        if (prod) {
          setProduct(prod);
          dispatch(recordRecentlyViewed(prod.id));
          const firstVar = prod.product_variants?.[0];
          if (firstVar) {
            setSelectedSize(firstVar.size);
            setSelectedColor(firstVar.color_name);
          }
          setRelated(demoProducts.filter((item) => item.category_id === prod.category_id && item.id !== prod.id).slice(0, 4));
        }
        setLoading(false);
        return;
      }
      const { data } = await supabase
        .from('products')
        .select('*, product_images(*), product_variants(*), categories(*), brands(*), stores(*)')
        .eq('slug', slug)
        .single();

      if (data) {
        const prod = data as Product;
        setProduct(prod);
        dispatch(recordRecentlyViewed(prod.id));
        const firstVar = prod.product_variants?.[0];
        if (firstVar) {
          setSelectedSize(firstVar.size);
          setSelectedColor(firstVar.color_name);
        }

        const [relRes, revRes] = await Promise.all([
          supabase
            .from('products')
            .select('*, product_images(*), product_variants(*), categories(*), brands(*), stores(*)')
            .eq('category_id', prod.category_id)
            .neq('id', prod.id)
            .eq('is_published', true)
            .eq('approval_status', 'approved')
            .limit(4),
          supabase
            .from('reviews')
            .select('*, profiles(full_name)')
            .eq('product_id', prod.id)
            .order('created_at', { ascending: false }),
        ]);
        if (relRes.data) setRelated(relRes.data as Product[]);
        if (revRes.data) setReviews(revRes.data);
      }
      setLoading(false);
    }
    loadProduct();
  }, [slug, dispatch]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <div className="h-96 animate-pulse rounded-2xl bg-[#E9E3D8]" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-3xl font-bold text-[#123C3A]">Product Not Found</h1>
        <Link to="/shop" className="btn-primary mt-5">Back to Shop</Link>
      </div>
    );
  }

  const images = (product.product_images ?? []).sort((a, b) => a.display_order - b.display_order);
  const currentImg =
    images[activeImage]?.image_url ??
    'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=900&q=80';

  const variants = product.product_variants ?? [];
  const sizes = Array.from(new Set(variants.map((v) => v.size)));
  const colors = Array.from(
    new Map(variants.map((v) => [v.color_name, { name: v.color_name, hex: v.color_hex }])).values()
  );

  const activeVariant = variants.find(
    (v) => v.size === selectedSize && v.color_name === selectedColor
  );
  const stockQty = activeVariant?.stock_qty ?? 0;
  const activePrice = activeVariant?.price_override ?? product.sale_price ?? product.price;
  const discount = getDiscountPercent(product.price, product.sale_price);
  const isWishlisted = wishlistIds.includes(product.id);

  const handleAddToCart = async (buyNow = false) => {
    if (variants.length > 0 && stockQty < quantity) {
      dispatch(addToast({ title: 'Selected variant is out of stock', type: 'error' }));
      return;
    }
    await dispatch(
      persistCartItem({
        userId: user?.id,
        item: {
          product_id: product.id,
          variant_id: activeVariant?.id ?? null,
          quantity,
          selected_size: selectedSize || 'One Size',
          selected_color: selectedColor || 'Classic',
          product,
        },
      })
    );
    if (buyNow) {
      navigate('/checkout');
    } else {
      dispatch(addToast({ title: `Added "${product.name}" to your bag`, type: 'success' }));
    }
  };

  const handlePinCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pinCode.trim())) {
      setPinMessage('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    const metro = ['4', '1', '5', '6'].includes(pinCode[0]);
    setPinMessage(
      metro
        ? `Express & Standard delivery available to ${pinCode}. Estimated arrival in 2–4 business days.`
        : `Standard courier delivery available to ${pinCode}. Estimated arrival in 4–6 business days.`
    );
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ title: 'Sign in to leave a review', type: 'info' }));
      return;
    }
    setSubmittingReview(true);
    const { data, error } = await supabase
      .from('reviews')
      .upsert({
        product_id: product.id,
        customer_id: user.id,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      }, { onConflict: 'product_id,customer_id' })
      .select('*, profiles(full_name)')
      .single();
    setSubmittingReview(false);
    if (error) {
      dispatch(addToast({ title: error.message, type: 'error' }));
    } else if (data) {
      setReviews((prev) => [data, ...prev.filter((r) => r.id !== data.id)]);
      setReviewTitle('');
      setReviewComment('');
      dispatch(addToast({ title: 'Thank you for your review!', type: 'success' }));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-2 text-xs text-[#758B83]">
        <Link to="/" className="hover:text-[#123C3A]">Home</Link>
        <span>/</span>
        {product.categories && (
          <>
            <Link to={`/shop?category=${product.categories.slug}`} className="hover:text-[#123C3A]">
              {product.categories.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="font-medium text-[#202B2A]">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Image Gallery with Zoom */}
        <div className="lg:col-span-6 space-y-4">
          <div
            onClick={() => setZoomed(!zoomed)}
            className="relative aspect-[3/4] cursor-zoom-in overflow-hidden rounded-2xl border border-[#E9E3D8] bg-white"
          >
            <img
              src={currentImg}
              alt={product.name}
              className={`h-full w-full object-cover transition duration-500 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'hover:scale-105'
              }`}
            />
            {discount > 0 && (
              <span className="absolute left-4 top-4 rounded-full bg-[#B95D50] px-3 py-1 text-xs font-bold text-white">
                Save {discount}%
              </span>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImage(i)}
                  className={`h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                    i === activeImage ? 'border-[#123C3A]' : 'border-[#E9E3D8]'
                  }`}
                >
                  <img src={img.image_url} alt={img.alt_text ?? product.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#D5A56D]">
                {product.brands?.name ?? 'Curated Atelier'}
              </span>
              {product.stores && (
                <Link
                  to={`/shop?vendor=${product.vendor_id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123C3A] hover:underline"
                >
                  <StoreIcon className="h-3.5 w-3.5" /> Sold by {product.stores.name}
                </Link>
              )}
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#202B2A] sm:text-4xl">
              {product.name}
            </h1>
            <div className="mt-2 flex items-center gap-3 text-sm">
              <span className="flex items-center gap-1 font-semibold text-[#202B2A]">
                <Star className="h-4 w-4 fill-[#D5A56D] text-[#D5A56D]" />
                {Number(product.rating_avg || 0).toFixed(1)}
              </span>
              <span className="text-[#758B83]">({reviews.length || product.review_count} reviews)</span>
              <span className="text-[#758B83]">• SKU: {activeVariant?.sku ?? product.sku}</span>
            </div>
          </div>

          <div className="flex items-baseline gap-3 border-y border-[#E9E3D8] py-4">
            <span className="text-3xl font-bold text-[#123C3A]">{formatINR(activePrice)}</span>
            {discount > 0 && (
              <>
                <span className="text-lg text-[#758B83] line-through">{formatINR(product.price)}</span>
                <span className="rounded-md bg-[#B95D50]/10 px-2 py-0.5 text-xs font-bold text-[#B95D50]">
                  {discount}% OFF
                </span>
              </>
            )}
          </div>

          <p className="text-sm leading-relaxed text-[#202B2A]/90">{product.description}</p>

          {/* Colour Selector */}
          {colors.length > 0 && (
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">
                Colour: <strong className="text-[#202B2A]">{selectedColor}</strong>
              </span>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {colors.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => setSelectedColor(c.name)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                      selectedColor === c.name
                        ? 'border-[#123C3A] bg-[#123C3A]/5 text-[#123C3A]'
                        : 'border-[#E9E3D8] bg-white'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selector */}
          {sizes.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#758B83]">
                  Select Size
                </span>
                <button
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#123C3A] hover:underline"
                >
                  <Ruler className="h-3.5 w-3.5" /> Size Guide
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {sizes.map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setSelectedSize(sz)}
                    className={`min-w-[48px] rounded-lg border px-3.5 py-2 text-sm font-semibold ${
                      selectedSize === sz
                        ? 'border-[#123C3A] bg-[#123C3A] text-white'
                        : 'border-[#E9E3D8] bg-white text-[#202B2A] hover:border-[#123C3A]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Stock Status & Quantity */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center rounded-lg border border-[#E9E3D8] bg-white">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="px-3.5 py-2 text-base font-bold text-[#202B2A]"
              >
                -
              </button>
              <span className="px-4 text-sm font-semibold">{quantity}</span>
              <button
                onClick={() => setQuantity(Math.min(Math.max(1, stockQty), quantity + 1))}
                className="px-3.5 py-2 text-base font-bold text-[#202B2A]"
              >
                +
              </button>
            </div>
            <span className={`text-xs font-semibold ${stockQty > 0 ? 'text-[#123C3A]' : 'text-[#B95D50]'}`}>
              {stockQty > 5
                ? `In Stock (${stockQty} available)`
                : stockQty > 0
                  ? `Only ${stockQty} left in stock`
                  : 'Out of Stock'}
            </span>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap gap-3">
            <button onClick={() => handleAddToCart(false)} className="btn-primary flex-1 py-3">
              <ShoppingBag className="h-4 w-4" /> Add to Bag
            </button>
            <button onClick={() => handleAddToCart(true)} className="btn-secondary flex-1 py-3">
              <Zap className="h-4 w-4" /> Buy Now
            </button>
            <button
              onClick={() => {
                if (!user) {
                  dispatch(addToast({ title: 'Sign in to save to wishlist', type: 'info' }));
                  return;
                }
                dispatch(toggleWishlistItem({ userId: user.id, productId: product.id }));
              }}
              className="btn-outline px-4 py-3"
              aria-label="Wishlist"
            >
              <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-[#B95D50] text-[#B95D50]' : ''}`} />
            </button>
          </div>

          {/* PIN Code Delivery Checker */}
          <form onSubmit={handlePinCheck} className="card-surface p-4">
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#202B2A]">
              <MapPin className="h-4 w-4 text-[#123C3A]" /> Check Delivery Availability
            </label>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="Enter 6-digit PIN (e.g. 400001)"
                className="input-field py-2"
              />
              <button type="submit" className="btn-outline shrink-0">Check</button>
            </div>
            {pinMessage && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#123C3A]">
                <Check className="h-3.5 w-3.5" /> {pinMessage}
              </p>
            )}
          </form>

          {/* Specifications */}
          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <div className="card-surface p-5">
              <h3 className="font-display text-xl font-bold text-[#123C3A]">Specifications</h3>
              <dl className="mt-3 divide-y divide-[#E9E3D8] text-sm">
                {Object.entries(product.specifications).map(([key, val]) => (
                  <div key={key} className="flex justify-between py-2">
                    <dt className="text-[#758B83]">{key.replace(/_/g, ' ')}</dt>
                    <dd className="font-medium text-[#202B2A]">{String(val)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="mt-16 border-t border-[#E9E3D8] pt-10">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-bold text-[#123C3A]">Write a Review</h2>
            <form onSubmit={handleReviewSubmit} className="card-surface mt-4 space-y-4 p-5">
              <div>
                <label className="text-xs font-semibold uppercase text-[#758B83]">Rating</label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="input-field mt-1"
                >
                  <option value={5}>5 ★ — Exceptional</option>
                  <option value={4}>4 ★ — Very Good</option>
                  <option value={3}>3 ★ — Good</option>
                  <option value={2}>2 ★ — Fair</option>
                  <option value={1}>1 ★ — Poor</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-[#758B83]">Title</label>
                <input
                  type="text"
                  required
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Summary of your experience"
                  className="input-field mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-[#758B83]">Review</label>
                <textarea
                  required
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share fit, fabric, and craftsmanship notes..."
                  className="input-field mt-1"
                />
              </div>
              <button type="submit" disabled={submittingReview} className="btn-primary w-full">
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#123C3A]">
              Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#758B83]">No reviews yet. Be the first to review this piece.</p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="card-surface p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#202B2A]">
                      {r.profiles?.full_name || 'Verified Shopper'}
                    </span>
                    <span className="flex items-center gap-1 text-xs font-bold text-[#123C3A]">
                      <Star className="h-3.5 w-3.5 fill-[#D5A56D] text-[#D5A56D]" /> {r.rating}/5
                    </span>
                  </div>
                  {r.title && <p className="mt-1 font-medium text-sm text-[#202B2A]">{r.title}</p>}
                  <p className="mt-1 text-sm text-[#758B83]">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-[#E9E3D8] pt-10">
          <h2 className="font-display text-3xl font-bold text-[#123C3A]">You May Also Like</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card-surface w-full max-w-lg p-6">
            <div className="flex items-center justify-between border-b border-[#E9E3D8] pb-3">
              <h3 className="font-display text-2xl font-bold text-[#123C3A]">Atelier Size Guide (Inches)</h3>
              <button onClick={() => setSizeGuideOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="bg-[#F7F4ED] text-xs uppercase text-[#758B83]">
                <tr>
                  <th className="p-2.5">Size</th>
                  <th className="p-2.5">Bust / Chest</th>
                  <th className="p-2.5">Waist</th>
                  <th className="p-2.5">Hip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E3D8]">
                {[
                  ['XS', '32"', '26"', '35"'],
                  ['S', '34"', '28"', '37"'],
                  ['M', '36"', '30"', '39"'],
                  ['L', '38"', '32"', '41"'],
                  ['XL', '40"', '34"', '43"'],
                ].map((row) => (
                  <tr key={row[0]}>
                    <td className="p-2.5 font-semibold">{row[0]}</td>
                    <td className="p-2.5">{row[1]}</td>
                    <td className="p-2.5">{row[2]}</td>
                    <td className="p-2.5">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
