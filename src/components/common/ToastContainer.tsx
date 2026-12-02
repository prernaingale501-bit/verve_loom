import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { RootState } from '@/store';
import { removeToast } from '@/store/slices/uiSlice';

export function ToastContainer() {
  const toasts = useSelector((s: RootState) => s.ui.toasts);
  const dispatch = useDispatch();

  useEffect(() => {
    if (!toasts.length) return;
    const timers = toasts.map((t) =>
      setTimeout(() => dispatch(removeToast(t.id)), 4000)
    );
    return () => timers.forEach(clearTimeout);
  }, [toasts, dispatch]);

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm ${
            t.type === 'success'
              ? 'border-[#123C3A]/20 bg-[#123C3A] text-white'
              : t.type === 'error'
                ? 'border-[#B95D50] bg-[#B95D50] text-white'
                : 'border-[#D5A56D]/40 bg-white text-[#202B2A]'
          }`}
        >
          {t.type === 'success' && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#D5A56D]" />}
          {t.type === 'error' && <AlertCircle className="h-5 w-5 shrink-0 text-white" />}
          {t.type === 'info' && <Info className="h-5 w-5 shrink-0 text-[#123C3A]" />}
          <p className="flex-1 text-sm font-medium leading-snug">{t.title}</p>
          <button
            onClick={() => dispatch(removeToast(t.id))}
            className="opacity-70 hover:opacity-100"
            aria-label="Close notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
