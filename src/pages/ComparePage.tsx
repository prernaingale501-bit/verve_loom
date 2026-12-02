import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { X, ShoppingBag } from 'lucide-react';
import { RootState, AppDispatch } from '@/store';
import { supabase } from '@/lib/supabase';
import type { Product } from '@/types/database';
import { formatINR } from '@/lib/format';
import { toggleCompareProduct, clearCompare, addToast } from '@/store/slices/uiSlice';
import { persistCartItem } from '@/store/slices/cartSlice';

export function ComparePage() {
  const dispatch = useDispatch<AppDispatch>();
  const compareIds = useSelector((s: RootState) => s.ui.compareIds);
  const user = useSelector((s: RootState) => s.auth.user);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    if (!compareIds.length) {
      setProducts([]);
      return;
    }
    supabase
      .from('products')
      .select('*, product_images(*), product_variants(*), categories(*), brands(*), stores(*)')
      .in('id', compareIds)
      .then(({ data }) => {
        if (data) setProducts(data as Product[]);
      });
  }, [compareIds]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between border-b border-[#E9E3D8] pb-4">
        <h1 className="font-display text-3xl font-bold text-[#123C3A]">Compare Pieces</h1>
        {products.length > 0 && (
          <button onClick={() => dispatch(clearCompare())} className="btn-outline text-xs">
            Clear All
          </button>
        )}
      </div>

      {products.length === 0 ? (
        <div className="card-surface mt-8 p-12 text-center">
          <p className="text-sm text-[#758B83]">No products selected for comparison.</p>
          <Link to="/shop" className="btn-primary mt-4">Browse Catalog</Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse rounded-xl border border-[#E9E3D8] bg-white text-sm">
            <thead>
              <tr className="border-b border-[#E9E3D8] bg-[#F7F4ED]">
                <th className="p-4 text-left font-semibold text-[#758B83]">Attribute</th>
                {products.map((p) => (
                  <th key={p.id} className="p-4 text-left">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/product/${p.slug}`} className="font-display text-lg font-bold text-[#123C3A]">
                        {p.name}
                      </Link>
                      <button
                        onClick={() => dispatch(toggleCompareProduct(p.id))}
                        className="text-[#758B83] hover:text-[#B95D50]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9E3D8]">
              <tr>
                <td className="p-4 font-semibold text-[#758B83]">Price</td>
                {products.map((p) => (
                  <td key={p.id} className="p-4 font-bold text-[#123C3A]">
                    {formatINR(p.sale_price ?? p.price)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#758B83]">Brand</td>
                {products.map((p) => (
                  <td key={p.id} className="p-4">{p.brands?.name ?? '—'}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#758B83]">Atelier / Vendor</td>
                {products.map((p) => (
                  <td key={p.id} className="p-4">{p.stores?.name ?? '—'}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#758B83]">Rating</td>
                {products.map((p) => (
                  <td key={p.id} className="p-4">★ {Number(p.rating_avg || 0).toFixed(1)} ({p.review_count})</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-[#758B83]">Action</td>
                {products.map((p) => (
                  <td key={p.id} className="p-4">
                    <button
                      onClick={() => {
                        const v = p.product_variants?.[0];
                        dispatch(
                          persistCartItem({
                            userId: user?.id,
                            item: {
                              product_id: p.id,
                              variant_id: v?.id ?? null,
                              quantity: 1,
                              selected_size: v?.size ?? 'One Size',
                              selected_color: v?.color_name ?? 'Classic',
                              product: p,
                            },
                          })
                        );
                        dispatch(addToast({ title: `Added ${p.name} to bag`, type: 'success' }));
                      }}
                      className="btn-primary py-2 text-xs"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" /> Add to Bag
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
