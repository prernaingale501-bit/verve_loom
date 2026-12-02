import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Heart, ShoppingBag, Star, GitCompare } from 'lucide-react';
import type { Product } from '@/types/database';
import { formatINR, getDiscountPercent } from '@/lib/format';
import { RootState, AppDispatch } from '@/store';
import { persistCartItem } from '@/store/slices/cartSlice';
import { toggleWishlistItem } from '@/store/slices/wishlistSlice';
import { addToast, toggleCompareProduct } from '@/store/slices/uiSlice';

interface ProductCardProps {
  product: Product;
  viewMode?: 'grid' | 'list';
}

export function ProductCard({ product, viewMode = 'grid' }: ProductCardProps) {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((s: RootState) => s.auth.user);
  const wishlistIds = useSelector((s: RootState) => s.wishlist.productIds);
  const compareIds = useSelector((s: RootState) => s.ui.compareIds);

  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const primaryImg =
    product.product_images?.find((i) => i.is_primary)?.image_url ??
    product.product_images?.[0]?.image_url ??
    'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=800&q=80';

  const discount = getDiscountPercent(product.price, product.sale_price);
  const activePrice = product.sale_price ?? product.price;
  const firstVariant = product.product_variants?.[0];
  const totalStock = (product.product_variants ?? []).reduce(
    (sum, v) => sum + (v.is_active ? v.stock_qty : 0),
    0
  );

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (totalStock <= 0 && (product.product_variants?.length ?? 0) > 0) {
      dispatch(addToast({ title: 'This item is currently out of stock', type: 'error' }));
      return;
    }
    await dispatch(
      persistCartItem({
        userId: user?.id,
        item: {
          product_id: product.id,
          variant_id: firstVariant?.id ?? null,
          quantity: 1,
          selected_size: firstVariant?.size ?? 'One Size',
          selected_color: firstVariant?.color_name ?? 'Classic',
          product,
        },
      })
    );
    dispatch(addToast({ title: `Added "${product.name}" to your bag`, type: 'success' }));
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) {
      dispatch(addToast({ title: 'Please sign in to save items to your wishlist', type: 'info' }));
      return;
    }
    await dispatch(toggleWishlistItem({ userId: user.id, productId: product.id }));
    dispatch(
      addToast({
        title: isWishlisted ? 'Removed from wishlist' : 'Saved to wishlist',
        type: 'success',
      })
    );
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    dispatch(toggleCompareProduct(product.id));
    dispatch(
      addToast({
        title: isCompared ? 'Removed from comparison' : 'Added to comparison (max 4)',
        type: 'info',
      })
    );
  };

  if (viewMode === 'list') {
    return (
      <div className="card-surface flex flex-col sm:flex-row overflow-hidden transition hover:shadow-md">
        <Link to={`/product/${product.slug}`} className="relative sm:w-56 shrink-0 bg-[#E9E3D8]/40">
          <img
            src={primaryImg}
            alt={product.name}
            className="h-60 sm:h-full w-full object-cover"
          />
          {discount > 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-[#B95D50] px-2.5 py-0.5 text-xs font-semibold text-white">
              -{discount}%
            </span>
          )}
        </Link>
        <div className="flex flex-1 flex-col justify-between p-5">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-[#758B83]">
              <span className="uppercase tracking-wider font-medium">
                {product.brands?.name ?? product.stores?.name ?? 'Atelier'}
              </span>
              <span className="flex items-center gap-1 text-[#202B2A] font-medium">
                <Star className="h-3.5 w-3.5 fill-[#D5A56D] text-[#D5A56D]" />
                {Number(product.rating_avg || 0).toFixed(1)} ({product.review_count})
              </span>
            </div>
            <Link
              to={`/product/${product.slug}`}
              className="mt-1.5 block font-display text-xl font-semibold text-[#202B2A] hover:text-[#123C3A]"
            >
              {product.name}
            </Link>
            <p className="mt-2 line-clamp-2 text-sm text-[#758B83]">{product.description}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E9E3D8]">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-[#123C3A]">{formatINR(activePrice)}</span>
              {discount > 0 && (
                <span className="text-sm text-[#758B83] line-through">{formatINR(product.price)}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleWishlist} className="btn-outline px-3 py-2" title="Wishlist">
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#B95D50] text-[#B95D50]' : ''}`} />
              </button>
              <button onClick={handleCompare} className="btn-outline px-3 py-2" title="Compare">
                <GitCompare className={`h-4 w-4 ${isCompared ? 'text-[#123C3A]' : ''}`} />
              </button>
              <button onClick={handleQuickAdd} className="btn-primary py-2">
                <ShoppingBag className="h-4 w-4" /> Add to Bag
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group card-surface flex flex-col overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/product/${product.slug}`} className="relative aspect-[3/4] overflow-hidden bg-[#E9E3D8]/40">
        <img
          src={primaryImg}
          alt={product.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {discount > 0 && (
            <span className="rounded-full bg-[#B95D50] px-2.5 py-0.5 text-xs font-semibold text-white">
              -{discount}%
            </span>
          )}
          {product.is_new_arrival && discount === 0 && (
            <span className="rounded-full bg-[#123C3A] px-2.5 py-0.5 text-xs font-semibold text-white">
              New
            </span>
          )}
        </div>
        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button
            onClick={handleWishlist}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#202B2A] shadow-sm transition hover:bg-white"
            aria-label="Toggle wishlist"
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#B95D50] text-[#B95D50]' : ''}`} />
          </button>
          <button
            onClick={handleCompare}
            className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm transition hover:bg-white ${
              isCompared ? 'text-[#123C3A] ring-2 ring-[#123C3A]' : 'text-[#202B2A]'
            }`}
            aria-label="Compare product"
          >
            <GitCompare className="h-4 w-4" />
          </button>
        </div>
        <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            onClick={handleQuickAdd}
            className="w-full rounded-lg bg-[#123C3A]/95 py-2.5 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur-sm transition hover:bg-[#123C3A]"
          >
            Quick Add to Bag
          </button>
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#758B83]">
            <span className="truncate uppercase tracking-wider font-medium">
              {product.brands?.name ?? product.stores?.name ?? 'Atelier'}
            </span>
            <span className="flex items-center gap-1 shrink-0 text-[#202B2A]">
              <Star className="h-3 w-3 fill-[#D5A56D] text-[#D5A56D]" />
              {Number(product.rating_avg || 0).toFixed(1)}
            </span>
          </div>
          <Link
            to={`/product/${product.slug}`}
            className="mt-1 block line-clamp-1 font-medium text-[#202B2A] hover:text-[#123C3A]"
          >
            {product.name}
          </Link>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-base font-bold text-[#123C3A]">{formatINR(activePrice)}</span>
          {discount > 0 && (
            <span className="text-xs text-[#758B83] line-through">{formatINR(product.price)}</span>
          )}
        </div>
      </div>
    </div>
  );
}
