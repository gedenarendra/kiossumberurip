import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const removeToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, message, type = 'info', duration = 3500 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      if (duration > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const toast = useMemo(
    () => ({
      success: (message, title = 'Berhasil') => addToast({ title, message, type: 'success' }),
      error: (message, title = 'Terjadi Kesalahan') =>
        addToast({ title, message, type: 'error', duration: 5000 }),
      warning: (message, title = 'Peringatan') =>
        addToast({ title, message, type: 'warning', duration: 4000 }),
      info: (message, title = 'Informasi') => addToast({ title, message, type: 'info' }),
    }),
    [addToast]
  );

  const value = useMemo(
    () => ({ toast, toasts, removeToast }),
    [toast, toasts, removeToast]
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context.toast;
}

export function useOptionalToast() {
  return useContext(ToastContext)?.toast ?? null;
}

export function useToastState() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToastState must be used within ToastProvider');
  }
  return { toasts: context.toasts, removeToast: context.removeToast };
}
