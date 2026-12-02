import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'error' | 'info';
}

interface UiState {
  toasts: ToastMessage[];
  recentlyViewedIds: string[];
  compareIds: string[];
}

function loadArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

const initialState: UiState = {
  toasts: [],
  recentlyViewedIds: loadArray('vl_recently_viewed'),
  compareIds: loadArray('vl_compare_ids'),
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    addToast(state, action: PayloadAction<Omit<ToastMessage, 'id'>>) {
      state.toasts.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...action.payload,
      });
    },
    removeToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    recordRecentlyViewed(state, action: PayloadAction<string>) {
      const next = [
        action.payload,
        ...state.recentlyViewedIds.filter((id) => id !== action.payload),
      ].slice(0, 10);
      state.recentlyViewedIds = next;
      localStorage.setItem('vl_recently_viewed', JSON.stringify(next));
    },
    toggleCompareProduct(state, action: PayloadAction<string>) {
      const exists = state.compareIds.includes(action.payload);
      const next = exists
        ? state.compareIds.filter((id) => id !== action.payload)
        : [...state.compareIds, action.payload].slice(0, 4);
      state.compareIds = next;
      localStorage.setItem('vl_compare_ids', JSON.stringify(next));
    },
    clearCompare(state) {
      state.compareIds = [];
      localStorage.setItem('vl_compare_ids', '[]');
    },
  },
});

export const {
  addToast,
  removeToast,
  recordRecentlyViewed,
  toggleCompareProduct,
  clearCompare,
} = uiSlice.actions;
export default uiSlice.reducer;
