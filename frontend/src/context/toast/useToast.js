import { createContext, useContext } from 'react';

export const ToastActionsContext = createContext(null);
export const ToastStateContext = createContext(null);

export function useToast() {
  const context = useContext(ToastActionsContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}

export function useOptionalToast() {
  return useContext(ToastActionsContext);
}

export function useToastState() {
  const context = useContext(ToastStateContext);
  if (!context) {
    throw new Error('useToastState must be used within ToastProvider');
  }
  return context;
}
