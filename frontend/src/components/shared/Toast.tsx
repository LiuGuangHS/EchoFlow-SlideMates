import { Toaster, toast } from 'sonner';
import { useTranslation } from 'react-i18next';

interface ToastOptions {
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
}

export type ToastHandler = (options: Required<Pick<ToastOptions, 'message' | 'type'>>) => void;

function show({ message, type = 'info', duration = type === 'error' ? 5000 : 3000 }: ToastOptions) {
  toast[type](message, { id: `${type}:${message}`, duration: duration > 0 ? duration : Infinity });
}

export const useToast = () => ({ show });

export function ToastContainer({ theme }: { theme: 'light' | 'dark' }) {
  const { t } = useTranslation();
  return (
    <Toaster
      theme={theme}
      position="top-right"
      offset={{ top: 76, right: 20 }}
      mobileOffset={{ top: 64, right: 16, left: 16 }}
      visibleToasts={5}
      closeButton
      toastOptions={{ closeButtonAriaLabel: t('common.close'), classNames: { title: 'text-sm' } }}
    />
  );
}
