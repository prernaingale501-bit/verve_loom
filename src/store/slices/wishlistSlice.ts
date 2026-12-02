import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface WishlistState {
  productIds: string[];
  loading: boolean;
}

const initialState: WishlistState = {
  productIds: [],
  loading: false,
};

export const fetchWishlist = createAsyncThunk(
  'wishlist/fetchWishlist',
  async (userId: string) => {
    if (!isSupabaseConfigured) {
      try {
        return JSON.parse(localStorage.getItem('vl_demo_wishlist') ?? '[]');
      } catch {
        return [];
      }
    }
    const { data } = await supabase
      .from('wishlists')
      .select('product_id')
      .eq('user_id', userId);
    return (data ?? []).map((r) => r.product_id as string);
  }
);

export const toggleWishlistItem = createAsyncThunk(
  'wishlist/toggle',
  async ({ userId, productId }: { userId: string; productId: string }, { getState }) => {
    const state = getState() as { wishlist: WishlistState };
    const exists = state.wishlist.productIds.includes(productId);
    if (!isSupabaseConfigured) {
      const next = exists
        ? state.wishlist.productIds.filter((id) => id !== productId)
        : [...state.wishlist.productIds, productId];
      localStorage.setItem('vl_demo_wishlist', JSON.stringify(next));
      return { productId, added: !exists };
    }
    if (exists) {
      await supabase
        .from('wishlists')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', productId);
      return { productId, added: false };
    } else {
      await supabase.from('wishlists').insert({ user_id: userId, product_id: productId });
      return { productId, added: true };
    }
  }
);

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState,
  reducers: {
    clearWishlist(state) {
      state.productIds = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWishlist.fulfilled, (state, action) => {
        state.productIds = action.payload;
      })
      .addCase(toggleWishlistItem.fulfilled, (state, action) => {
        if (action.payload.added) {
          if (!state.productIds.includes(action.payload.productId)) {
            state.productIds.push(action.payload.productId);
          }
        } else {
          state.productIds = state.productIds.filter((id) => id !== action.payload.productId);
        }
      });
  },
});

export const { clearWishlist } = wishlistSlice.actions;
export default wishlistSlice.reducer;
