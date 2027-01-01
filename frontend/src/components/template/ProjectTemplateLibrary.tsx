import { useState } from 'react';
import { LayoutTemplate, RefreshCw } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/ConfirmDialog';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Page, TemplateAsset } from '@/types';
import { TemplateAssetCard } from './TemplateAssetCard';
import { TemplateUploadButton } from './TemplateGallery';
import { templateSetupI18n } from './templateSetupI18n';
import type { useProjectTemplates } from './useProjectTemplates';
import { useTemplatePdf } from './useTemplatePdf';

interface LibraryProps {
  projectId: string;
  pages: Page[];
  templates: ReturnType<typeof useProjectTemplates>;
  highlightedId: string | null;
}

interface IndexedAsset {
  asset: TemplateAsset;
  index: number;
}

function groupTemplates(assets: TemplateAsset[]) {
  const pdfs = new Map<string, IndexedAsset[]>();
  const uploads: IndexedAsset[] = [];
  assets.forEach((asset, index) => {
    if (asset.source === 'pdf_split' && asset.source_pdf_id) {
      const group = pdfs.get(asset.source_pdf_id) || [];
      group.push({ asset, index });
      pdfs.set(asset.source_pdf_id, group);
    } else {
      uploads.push({ asset, index });
    }
  });
  return { pdfs, uploads };
}

export function ProjectTemplateLibrary({ projectId, pages, templates, highlightedId }: LibraryProps) {
  const t = useT(templateSetupI18n);
  const { show } = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const retained = useProjectStore(state => state.retainedTemplatePdfs);
  const pdf = useTemplatePdf(projectId);
  const { assets, isLoading, error, retry } = templates;
  const { pdfs, uploads } = groupTemplates(assets);
  const retainedIds = new Set(retained.map(item => item.source_pdf_id));
  const usage = new Map<string, number>();
  for (const page of pages) {
    const id = page.template_asset_id;
    if (id) usage.set(id, (usage.get(id) || 0) + 1);
  }
  const isCurrent = () => useProjectStore.getState().currentProject?.id === projectId;

  async function uploadImage(file: File) {
    setUploading(true);
    try {
      await useProjectStore.getState().uploadTemplateAsset(projectId, file);
    } catch {
      if (isCurrent()) show({ message: t('ts.uploadFailed'), type: 'error' });
    } finally {
      setUploading(false);
    }
  }

  function remove(assetId: string) {
    confirm(t('ts.confirmDelete'), async () => {
      const { deleteTemplateAsset, syncProject } = useProjectStore.getState();
      try {
        const cleared = await deleteTemplateAsset(projectId, assetId);
        if (!isCurrent()) return;
        await syncProject(projectId);
        if (isCurrent()) show({ message: t('ts.deletedCleared', { count: cleared.length }), type: 'success' });
      } catch {
        if (isCurrent()) show({ message: t('ts.deleteFailed'), type: 'error' });
      }
    }, { title: t('ts.confirmDeleteTitle'), variant: 'warning' });
  }

  function resplitButton(id: string) {
    return (
      <Button
        variant="secondary" size="sm" icon={<RefreshCw size={14} />}
        loading={pdf.retryId === id} disabled={pdf.processing}
        onClick={() => pdf.split(id)}
      >
        {t('ts.resplit')}
      </Button>
    );
  }

  function grid(group: IndexedAsset[]) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {group.map(({ asset, index }) => (
          <TemplateAssetCard
            key={asset.id}
            asset={asset} projectId={projectId} index={index}
            expanded={expandedId === asset.id}
            onExpand={open => setExpandedId(open ? asset.id : null)}
            usage={usage.get(asset.id) || 0} highlighted={highlightedId === asset.id}
            onDelete={() => remove(asset.id)}
          />
        ))}
      </div>
    );
  }

  return (
    <section className="min-w-0 space-y-4 lg:max-h-full lg:overflow-y-auto lg:px-1 lg:pb-5">
      <div className="sticky top-0 z-10 flex min-h-12 flex-wrap items-center justify-between gap-2 bg-canvas pb-2">
        <h2 className="section-title">
          {t('ts.library')}
          {assets.length > 0 && <span className="ml-2 text-sm font-medium text-foreground-tertiary">{assets.length}</span>}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <TemplateUploadButton onFile={uploadImage} loading={uploading}>
            {t(uploading ? 'ts.uploading' : 'ts.uploadImage')}
          </TemplateUploadButton>
          <TemplateUploadButton pdf onFile={pdf.split} loading={pdf.processing && !pdf.retryId} disabled={pdf.processing}>
            {t(pdf.processing && !pdf.retryId ? 'ts.pdfProcessing' : 'ts.uploadPdf')}
          </TemplateUploadButton>
        </div>
      </div>
      {error && (
        <div role="alert" className="studio-panel flex items-center justify-between gap-3 p-4 text-sm text-error">
          {t('ts.loadFailed')}
          <Button size="sm" variant="secondary" onClick={retry}>{t('common.retry')}</Button>
        </div>
      )}
      {pdf.notice && retainedIds.has(pdf.notice.sourcePdfId) && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {pdf.notice.failed ? t('ts.resplitPartial', { failed: pdf.notice.failed }) : t('ts.resplitHint')}
          {resplitButton(pdf.notice.sourcePdfId)}
        </div>
      )}
      {[...retainedIds].filter(id => !pdfs.has(id) && id !== pdf.notice?.sourcePdfId).map(id => (
        <div key={id} className="studio-panel flex items-center gap-2 p-4">
          <div className="mr-auto min-w-0">
            <p className="text-sm font-medium">{t('ts.retainedPdf')}</p>
            <p className="truncate text-xs text-foreground-tertiary">{id}</p>
          </div>
          {resplitButton(id)}
        </div>
      ))}
      {!assets.length && !retained.length && !error && (
        <div className="studio-panel canvas-grid flex min-h-[240px] flex-col items-center justify-center gap-3 border-dashed p-6 text-center sm:min-h-[360px]">
          <LayoutTemplate size={34} strokeWidth={1.5} className="text-action" />
          <h3 className="font-semibold">{t(isLoading ? 'ts.loading' : 'ts.emptyLibrary')}</h3>
          {!isLoading && <p className="max-w-xs text-sm leading-relaxed text-foreground-secondary">{t('ts.emptyLibraryHint')}</p>}
        </div>
      )}
      {[...pdfs].map(([id, group]) => (
        <div key={id} className="space-y-3">
          {retainedIds.has(id) && id !== pdf.notice?.sourcePdfId && (
            <div className="flex items-center justify-between gap-2 text-sm text-foreground-secondary">
              {t('ts.pdfGroup', { count: group.length })}
              {resplitButton(id)}
            </div>
          )}
          {grid(group)}
        </div>
      ))}
      {uploads.length > 0 && grid(uploads)}
      {ConfirmDialog}
    </section>
  );
}
