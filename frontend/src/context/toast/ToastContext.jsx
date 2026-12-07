import { createContext, useContext, useState } from 'react';
import { ToastList } from '@/context/toast/ToastList';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const addToast = ({ title, message, type = 'info', duration = 3500 }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, title, message, type }]);
    if (duration > 0) {
      setTimeout(() => removeToast(id), duration);
    }
  };

  const toast = {
    success: (message, title = 'Berhasil') => addToast({ title, message, type: 'success' }),
    error: (message, title = 'Terjadi Kesalahan') =>
      addToast({ title, message, type: 'error', duration: 5000 }),
    info: (message, title = 'Informasi') => addToast({ title, message, type: 'info' }),
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <ToastList toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context.toast;
}
