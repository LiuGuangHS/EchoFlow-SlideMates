import { lazy, Suspense } from 'react';
import { getImageUrl } from '@/api/client';
import type { Material } from '@/api/endpoints';
import type { PickerOptions } from '@/components/materials/MaterialBrowser';
import { useT } from '@/hooks/useT';
import { Modal } from './Modal';

const MaterialBrowser = lazy(() => import('@/components/materials/MaterialBrowser').then(module => ({ default: module.MaterialBrowser })));

const labels = { zh: { title: '选择素材' }, en: { title: 'Select Material' } };

export function MaterialSelector({ isOpen, ...picker }: PickerOptions & { isOpen: boolean }) {
  const t = useT(labels);
  return (
    <Modal isOpen={isOpen} onClose={picker.onClose} title={t('title')} size="xl">
      <Suspense fallback={<p className="py-16 text-center text-sm text-foreground-secondary">{t('common.loading')}</p>}>
        <MaterialBrowser key={picker.projectId} picker={picker} />
      </Suspense>
    </Modal>
  );
}

export async function materialUrlToFile(material: Material, filename?: string): Promise<File> {
  const response = await fetch(getImageUrl(material.url));
  if (!response.ok) throw new Error(`Failed to load material (${response.status})`);
  const blob = await response.blob();
  if (!blob.size || blob.type.startsWith('text/')) throw new Error('Missing material image');
  return new File([blob], filename || material.filename, { type: blob.type || 'image/png' });
}
