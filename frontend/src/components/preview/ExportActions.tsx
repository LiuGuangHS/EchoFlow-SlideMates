import { Download } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import { previewI18n } from './previewI18n';

interface ExportActionsProps {
  disabled?: boolean;
  loading?: boolean;
  onClose: () => void;
  onExport: () => void;
}

export function ExportActions({ disabled, loading, onClose, onExport }: ExportActionsProps) {
  const t = useT(previewI18n);
  return (
    <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-border-secondary pt-4">
      <Button type="button" variant="ghost" disabled={loading} onClick={onClose}>{t('common.cancel')}</Button>
      <Button type="button" icon={<Download size={16} />} loading={loading} disabled={disabled} onClick={onExport}>
        {t('preview.pptxStartExport')}
      </Button>
    </div>
  );
}
