import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { CartItem, Product } from '@/types/database';

interface CartState {
  items: CartItem[];
  couponCode: string | null;
  discountAmount: number;
  loading: boolean;
}

const LOCAL_CART_KEY = 'vl_guest_cart';

function loadGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items: CartItem[]) {
  try {
    localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

const initialState: CartState = {
  items: loadGuestCart(),
  couponCode: null,
  discountAmount: 0,
  loading: false,
};

export const syncCartFromSupabase = createAsyncThunk(
  'cart/syncFromSupabase',
  async (userId: string) => {
    if (!isSupabaseConfigured) {
      return { items: loadGuestCart(), couponCode: null };
    }
    let { data: cart } = await supabase
      .from('carts')
      .select('id, coupon_code')
      .eq('user_id', userId)
      .maybeSingle();

    if (!cart) {
      const { data: created } = await supabase
        .from('carts')
        .insert({ user_id: userId })
        .select('id, coupon_code')
        .single();
      cart = created;
    }

    if (!cart) return { items: [] as CartItem[], couponCode: null };

    // Merge guest cart items if any
    const guestItems = loadGuestCart();
    if (guestItems.length > 0) {
      for (const gi of guestItems) {
        await supabase.from('cart_items').upsert(
          {
            cart_id: cart.id,
            product_id: gi.product_id,
            variant_id: gi.variant_id,
            quantity: gi.quantity,
            selected_size: gi.selected_size,
            selected_color: gi.selected_color,
          },
          { onConflict: 'cart_id,product_id,selected_size,selected_color' }
        );
      }
      saveGuestCart([]);
    }

    const { data: rows } = await supabase
      .from('cart_items')
      .select(`
        id, product_id, variant_id, quantity, selected_size, selected_color,
        products(*, product_images(*), product_variants(*), stores(id, name, slug), categories(id, name, slug), brands(id, name))
      `)
      .eq('cart_id', cart.id);

    const items: CartItem[] = (rows ?? [])
      .filter((r: any) => r.products)
      .map((r: any) => ({
        id: r.id,
        product_id: r.product_id,
        variant_id: r.variant_id,
        quantity: r.quantity,
        selected_size: r.selected_size,
        selected_color: r.selected_color,
        product: r.products as Product,
      }));

    return { items, couponCode: cart.coupon_code ?? null };
  }
);

export const persistCartItem = createAsyncThunk(
  'cart/persistCartItem',
  async (
    payload: {
      userId?: string;
      item: CartItem;
    },
    { dispatch }
  ) => {
    if (!payload.userId) {
      dispatch(addCartItemLocal(payload.item));
      return;
    }

    let { data: cart } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', payload.userId)
      .maybeSingle();

    if (!cart) {
      const { data: created } = await supabase
        .from('carts')
        .insert({ user_id: payload.userId })
        .select('id')
        .single();
      cart = created;
    }

    if (cart) {
      await supabase.from('cart_items').upsert(
        {
          cart_id: cart.id,
          product_id: payload.item.product_id,
          variant_id: payload.item.variant_id,
          quantity: payload.item.quantity,
          selected_size: payload.item.selected_size,
          selected_color: payload.item.selected_color,
        },
        { onConflict: 'cart_id,product_id,selected_size,selected_color' }
      );
      await dispatch(syncCartFromSupabase(payload.userId));
    }
  }
);

export const updateCartItemRemote = createAsyncThunk(
  'cart/updateCartItemRemote',
  async (
    payload: {
      userId?: string;
      product_id: string;
      selected_size: string;
      selected_color: string;
      quantity?: number;
      new_size?: string;
      new_color?: string;
    },
    { dispatch }
  ) => {
    if (!payload.userId) {
      dispatch(updateCartItemLocal(payload));
      return;
    }
    const { data: cart } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', payload.userId)
      .maybeSingle();
    if (!cart) return;

    if (payload.quantity !== undefined && payload.quantity <= 0) {
      await supabase
        .from('cart_items')
        .delete()
        .eq('cart_id', cart.id)
        .eq('product_id', payload.product_id)
        .eq('selected_size', payload.selected_size)
        .eq('selected_color', payload.selected_color);
    } else {
      await supabase
        .from('cart_items')
        .update({
          ...(payload.quantity !== undefined ? { quantity: payload.quantity } : {}),
          ...(payload.new_size ? { selected_size: payload.new_size } : {}),
          ...(payload.new_color ? { selected_color: payload.new_color } : {}),
        })
        .eq('cart_id', cart.id)
        .eq('product_id', payload.product_id)
        .eq('selected_size', payload.selected_size)
        .eq('selected_color', payload.selected_color);
    }
    await dispatch(syncCartFromSupabase(payload.userId));
  }
);

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addCartItemLocal(state, action: PayloadAction<CartItem>) {
      const idx = state.items.findIndex(
        (i) =>
          i.product_id === action.payload.product_id &&
          i.selected_size === action.payload.selected_size &&
          i.selected_color === action.payload.selected_color
      );
      if (idx >= 0) {
        state.items[idx].quantity += action.payload.quantity;
      } else {
        state.items.push(action.payload);
      }
      saveGuestCart(state.items);
    },
    updateCartItemLocal(
      state,
      action: PayloadAction<{
        product_id: string;
        selected_size: string;
        selected_color: string;
        quantity?: number;
        new_size?: string;
        new_color?: string;
      }>
    ) {
      const idx = state.items.findIndex(
        (i) =>
          i.product_id === action.payload.product_id &&
          i.selected_size === action.payload.selected_size &&
          i.selected_color === action.payload.selected_color
      );
      if (idx < 0) return;
      if (action.payload.quantity !== undefined && action.payload.quantity <= 0) {
        state.items.splice(idx, 1);
      } else {
        if (action.payload.quantity !== undefined) state.items[idx].quantity = action.payload.quantity;
        if (action.payload.new_size) state.items[idx].selected_size = action.payload.new_size;
        if (action.payload.new_color) state.items[idx].selected_color = action.payload.new_color;
      }
      saveGuestCart(state.items);
    },
    applyCouponState(
      state,
      action: PayloadAction<{ code: string | null; discountAmount: number }>
    ) {
      state.couponCode = action.payload.code;
      state.discountAmount = action.payload.discountAmount;
    },
    clearCartState(state) {
      state.items = [];
      state.couponCode = null;
      state.discountAmount = 0;
      saveGuestCart([]);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(syncCartFromSupabase.pending, (state) => {
        state.loading = true;
      })
      .addCase(syncCartFromSupabase.fulfilled, (state, action) => {
        state.items = action.payload.items;
        state.couponCode = action.payload.couponCode;
        state.loading = false;
      })
      .addCase(syncCartFromSupabase.rejected, (state) => {
        state.loading = false;
      });
  },
});

export const {
  addCartItemLocal,
  updateCartItemLocal,
  applyCouponState,
  clearCartState,
} = cartSlice.actions;
export default cartSlice.reducer;
