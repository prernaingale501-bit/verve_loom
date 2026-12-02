import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Profile, Vendor, Store } from '@/types/database';

interface AuthState {
  user: { id: string; email: string } | null;
  profile: Profile | null;
  vendor: Vendor | null;
  store: Store | null;
  loading: boolean;
  initialized: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  profile: null,
  vendor: null,
  store: null,
  loading: false,
  initialized: false,
  error: null,
};

function loadDemoSession() {
  try {
    const raw = localStorage.getItem('vl_demo_session');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const fetchSessionAndProfile = createAsyncThunk(
  'auth/fetchSessionAndProfile',
  async (_, { rejectWithValue }) => {
    if (!isSupabaseConfigured) {
      const demo = loadDemoSession();
      return demo ?? { user: null, profile: null, vendor: null, store: null };
    }
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!session?.user) {
        return { user: null, profile: null, vendor: null, store: null };
      }

      const { data: profile, error: pErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      if (pErr) throw pErr;

      let vendor: Vendor | null = null;
      let store: Store | null = null;

      if (profile?.role === 'vendor') {
        const { data: vData } = await supabase
          .from('vendors')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle();
        vendor = vData ?? null;
        if (vendor) {
          const { data: sData } = await supabase
            .from('stores')
            .select('*')
            .eq('vendor_id', vendor.id)
            .maybeSingle();
          store = sData ?? null;
        }
      }

      return {
        user: { id: session.user.id, email: session.user.email ?? '' },
        profile: profile as Profile,
        vendor,
        store,
      };
    } catch (err: any) {
      return rejectWithValue(err.message ?? 'Failed to restore session');
    }
  }
);

export const signOutUser = createAsyncThunk('auth/signOutUser', async () => {
  if (isSupabaseConfigured) {
    await supabase.auth.signOut();
  } else {
    localStorage.removeItem('vl_demo_session');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    setProfile(state, action: PayloadAction<Profile | null>) {
      state.profile = action.payload;
    },
    setStore(state, action: PayloadAction<Store | null>) {
      state.store = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSessionAndProfile.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchSessionAndProfile.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.profile = action.payload.profile;
        state.vendor = action.payload.vendor;
        state.store = action.payload.store;
        state.loading = false;
        state.initialized = true;
        state.error = null;
      })
      .addCase(fetchSessionAndProfile.rejected, (state, action) => {
        state.loading = false;
        state.initialized = true;
        state.error = action.payload as string;
      })
      .addCase(signOutUser.fulfilled, (state) => {
        state.user = null;
        state.profile = null;
        state.vendor = null;
        state.store = null;
      });
  },
});

export const { setAuthError, setProfile, setStore } = authSlice.actions;
export default authSlice.reducer;
