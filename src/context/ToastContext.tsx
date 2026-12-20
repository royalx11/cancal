import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastItem, ToastKind } from '../types';

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
      const duration = kind === 'error' ? 4500 : 3000;
      window.setTimeout(() => {
        dismiss(id);
      }, duration);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 left-1/2 z-[140] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2 lg:bottom-6"
      >
        {toasts.map((toast) => {
          const styles =
            toast.kind === 'error'
              ? 'border-red-500/40 bg-[#2a0c1d]/95 text-red-100'
              : toast.kind === 'success'
              ? 'border-emerald-500/40 bg-[#0d261d]/95 text-emerald-100'
              : 'border-plum-border bg-plum-light/95 text-ink';
          const Icon =
            toast.kind === 'error'
              ? AlertCircle
              : toast.kind === 'success'
              ? CheckCircle2
              : Info;
          const iconColor =
            toast.kind === 'error'
              ? 'text-red-400'
              : toast.kind === 'success'
              ? 'text-emerald-400'
              : 'text-gold';

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm shadow-2xl backdrop-blur-md transition-all duration-200 ${styles}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="shrink-0 rounded-md p-0.5 opacity-70 transition-opacity hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
