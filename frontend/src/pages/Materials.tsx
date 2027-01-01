import { ImagePlus, ImageIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MaterialCenterModal, MaterialGeneratorModal } from '@/components/shared';
import { PageShell } from '@/components/workspace/PageShell';
import { useT } from '@/hooks/useT';

const copy = {
  zh: { generate: '素材生成', center: '素材中心', open: '打开素材中心', create: '生成新素材' },
  en: { generate: 'Generate Material', center: 'Material Center', open: 'Open material center', create: 'Generate new material' },
};

export function MaterialsPage({ mode }: { mode: 'generate' | 'center' }) {
  const t = useT(copy);
  const generate = mode === 'generate';
  return (
    <PageShell
      title={t(mode)}
      className="max-w-[1320px]"
      actions={(
        <Link to={generate ? '/materials/center' : '/materials/generate'} className="control h-10 px-3 text-action">
          {generate ? <ImageIcon size={17} /> : <ImagePlus size={17} />}
          {t(generate ? 'open' : 'create')}
        </Link>
      )}
    >
      {generate ? <MaterialGeneratorModal projectId={null} embedded /> : <MaterialCenterModal embedded />}
    </PageShell>
  );
}
