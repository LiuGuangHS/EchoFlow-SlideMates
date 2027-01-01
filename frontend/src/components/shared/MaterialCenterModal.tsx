import { MaterialBrowser } from '@/components/materials/MaterialBrowser';
import { useT } from '@/hooks/useT';
import { Modal } from './Modal';

const labels = { zh: { title: '素材中心' }, en: { title: 'Material Center' } };

interface MaterialCenterModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  embedded?: boolean;
}

export function MaterialCenterModal({ isOpen = true, onClose, embedded = false }: MaterialCenterModalProps) {
  const t = useT(labels);
  if (embedded) return <MaterialBrowser embedded />;
  return (
    <Modal isOpen={isOpen} onClose={() => onClose?.()} title={t('title')} size="xl">
      <MaterialBrowser />
    </Modal>
  );
}
