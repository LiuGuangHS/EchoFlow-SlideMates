import { useCallback, useState } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { Modal } from './Modal';

const labels = {
  zh: { title: '确认操作', confirm: '确定' },
  en: { title: 'Confirm action', confirm: 'Confirm' },
};

interface ConfirmOptions {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
  checkboxLabel?: string;
  checkboxDefaultChecked?: boolean;
}

interface Confirmation extends ConfirmOptions {
  message: string;
  onConfirm: (checkboxValue?: boolean) => void;
}

interface ConfirmDialogProps extends Confirmation {
  isOpen: boolean;
  onClose: () => void;
}

const iconColors = { danger: 'text-error', warning: 'text-warning', info: 'text-action' };

export function ConfirmDialog({
  isOpen, onClose, onConfirm, title, message, confirmText, cancelText,
  variant = 'warning', checkboxLabel, checkboxDefaultChecked = false,
}: ConfirmDialogProps) {
  const t = useT(labels);
  const [checked, setChecked] = useState(checkboxDefaultChecked);
  const Icon = variant === 'info' ? Info : AlertTriangle;

  function accept() {
    onConfirm(checkboxLabel ? checked : undefined);
    onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title || t('title')} size="sm">
      <div className="flex items-start gap-3">
        <Icon size={20} className={'mt-0.5 shrink-0 ' + iconColors[variant]} />
        <p className="min-w-0 whitespace-pre-line break-words text-sm leading-6 text-foreground-secondary">{message}</p>
      </div>
      {checkboxLabel && (
        <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-foreground-secondary">
          <Checkbox checked={checked} onChange={event => setChecked(event.target.checked)} />
          {checkboxLabel}
        </label>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>{cancelText || t('common.cancel')}</Button>
        <Button type="button" variant={variant === 'danger' ? 'danger' : 'primary'} onClick={accept}>
          {confirmText || t('confirm')}
        </Button>
      </div>
    </Modal>
  );
}

export function useConfirm() {
  const [config, setConfig] = useState<Confirmation | null>(null);
  const confirm = useCallback((message: string, onConfirm: Confirmation['onConfirm'], options?: ConfirmOptions) => {
    setConfig({ message, onConfirm, ...options });
  }, []);
  return {
    confirm,
    ConfirmDialog: config && <ConfirmDialog {...config} isOpen onClose={() => setConfig(null)} />,
  };
}
