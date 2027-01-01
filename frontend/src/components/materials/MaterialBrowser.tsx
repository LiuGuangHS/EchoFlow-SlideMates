import { Checkbox } from '@/components/shared/Checkbox';
import { useState } from 'react';
import { AlertCircle, Download, ImageIcon, Sparkles, Upload } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { downloadMaterialsZip, type Material } from '@/api/endpoints';
import { Button } from '@/components/shared/Button';
import { LibraryToolbar, sortLibrary, type LibraryOrder } from '@/components/shared/LibraryToolbar';
import { Modal } from '@/components/shared/Modal';
import { useFileDialog } from '@/components/shared/useFileDialog';
import { useToast } from '@/components/shared/Toast';
import { MaterialGeneratorModal } from '@/components/shared/MaterialGeneratorModal';
import { useLibrarySelection } from '@/hooks/useLibrarySelection';
import { useT } from '@/hooks/useT';
import { downloadFile } from '@/utils';
import { MaterialGrid, materialName } from './MaterialGrid';
import { useMaterialLibrary } from './useMaterialLibrary';

const copy = {
  zh: {
    count: '共 {{count}} 个素材', selected: '已选 {{count}} 个', maximum: '最多只能选择 {{count}} 个素材',
    empty: '暂无素材', hint: '上传图片或在素材生成中创建第一张图。', generate: '生成素材',
    loadError: '加载素材失败', downloadError: '下载素材失败', downloaded: '下载成功',
    saveTemplate: '同时保存到我的模板库',
  },
  en: {
    count: '{{count}} materials', selected: '{{count}} selected', maximum: 'Select up to {{count}} materials',
    empty: 'No materials', hint: 'Upload an image or create one with the material generator.', generate: 'Generate Material',
    loadError: 'Failed to load materials', downloadError: 'Download failed', downloaded: 'Download complete',
    saveTemplate: 'Also save to my template library',
  },
};

export interface PickerOptions {
  projectId?: string;
  multiple?: boolean;
  maxSelection?: number;
  showSaveAsTemplateOption?: boolean;
  onSelect: (materials: Material[], saveAsTemplate?: boolean) => void;
  onClose: () => void;
}

export function MaterialBrowser({ embedded = false, picker }: { embedded?: boolean; picker?: PickerOptions }) {
  const t = useT(copy);
  const { show } = useToast();
  const [filter, setFilter] = useState('all');
  const [order, setOrder] = useState<LibraryOrder>('newest');
  const selection = useLibrarySelection<Material>({
    multiple: !picker || !!picker.multiple, maxSelection: picker?.maxSelection,
    onLimit: count => show({ message: t('maximum', { count }), type: 'info' }),
  });
  const [preview, setPreview] = useState<Material | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [generate, setGenerate] = useState(false);
  const [saveTemplate, setSaveTemplate] = useState(true);
  const library = useMaterialLibrary(filter);
  const { items, error, isLoading, isValidating, reload, upload, uploading, remove, deleting } = library;
  const fileDialog = useFileDialog({ disabled: uploading, onFiles: ([file]) => upload(file) });
  const chosen = picker ? selection.chosen(items) : items.filter(item => selection.selected.has(item.id));
  const allSelected = items.length > 0 && chosen.length === items.length;
  const projectId = picker?.projectId;

  async function download() {
    setDownloading(true);
    try {
      if (chosen.length === 1) {
        const response = await fetch(getImageUrl(chosen[0].url));
        if (!response.ok) throw new Error(t('downloadError'));
        downloadFile(await response.blob(), chosen[0].filename || 'material.png');
      } else {
        await downloadMaterialsZip(chosen.map(item => item.id));
      }
      show({ message: t('downloaded'), type: 'success' });
    } catch {
      show({ message: t('downloadError'), type: 'error' });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-4">
      <LibraryToolbar
        kind="materials" projectId={projectId} filter={filter} order={order} onOrder={picker ? undefined : setOrder}
        refreshing={isValidating} onRefresh={() => reload()}
        onFilter={value => {
          setFilter(value);
          if (!picker?.multiple) selection.clear();
        }}
      >
        <div className="ml-auto flex gap-2">
          {projectId && (
            <Button variant="secondary" icon={<Sparkles size={16} />} onClick={() => setGenerate(true)}>
              {t('generate')}
            </Button>
          )}
          <Button icon={<Upload size={16} />} onClick={fileDialog.open} loading={uploading}>
            {t(uploading ? 'common.uploading' : 'common.upload')}
          </Button>
          {fileDialog.input}
        </div>
      </LibraryToolbar>

      {(chosen.length > 0 || items.length > 0) && (
        <div className="flex min-h-9 flex-wrap items-center gap-3 text-sm text-foreground-secondary">
          <span>{chosen.length ? t('selected', { count: chosen.length }) : t('count', { count: items.length })}</span>
          {!picker && (
            <button type="button" className="control h-8 px-2" onClick={() => {
              if (allSelected) selection.clear();
              else selection.setAll(items.map(item => [item.id, item]));
            }}>
              {t(allSelected ? 'common.deselectAll' : 'common.selectAll')}
            </button>
          )}
          {chosen.length > 0 && (
            <button type="button" className="control h-8 px-2" onClick={selection.clear}>
              {t('common.clearSelection')}
            </button>
          )}
          {!picker && chosen.length > 0 && (
            <Button variant="secondary" size="sm" className="ml-auto" loading={downloading} onClick={download} icon={<Download size={15} />}>
              {t('common.download')} ({chosen.length})
            </Button>
          )}
        </div>
      )}

      {error ? (
        <div role="alert" className="flex flex-col items-center gap-4 py-20">
          <AlertCircle size={30} className="text-foreground-tertiary" />
          <span>{t('loadError')}</span>
          <Button variant="secondary" onClick={() => reload()}>{t('common.retry')}</Button>
        </div>
      ) : isLoading ? (
        <div role="status" className="py-20 text-center text-sm text-foreground-tertiary">{t('common.loading')}</div>
      ) : items.length === 0 ? (
        <div className="grid place-items-center gap-2 rounded-xl border border-dashed border-border-hover py-20 text-center">
          <ImageIcon className="mb-2 text-foreground-tertiary" size={38} strokeWidth={1.5} />
          <h2 className="text-lg font-semibold">{t('empty')}</h2>
          <p className="px-3 text-sm text-foreground-secondary">{t('hint')}</p>
        </div>
      ) : (
        <MaterialGrid
          items={picker ? items : sortLibrary(items, order, materialName)}
          selected={selection.selected}
          deleting={deleting}
          onToggle={selection.toggle}
          onDelete={async item => {
            if (await remove(item)) selection.remove(item.id);
          }}
          onPreview={setPreview}
          embedded={embedded}
        />
      )}

      {picker && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
          {picker.showSaveAsTemplateOption && (
            <label className="mr-auto flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox checked={saveTemplate} onChange={event => setSaveTemplate(event.target.checked)} />
              {t('saveTemplate')}
            </label>
          )}
          <Button variant="ghost" onClick={picker.onClose}>{t('common.cancel')}</Button>
          <Button
            disabled={!chosen.length || !!error || !!deleting.size}
            onClick={() => {
              picker.onSelect(chosen, picker.showSaveAsTemplateOption ? saveTemplate : undefined);
              picker.onClose();
            }}
          >
            {t('common.confirm')} ({chosen.length})
          </Button>
        </div>
      )}
      <Modal isOpen={!!preview} onClose={() => setPreview(null)} title={preview ? materialName(preview) : ''} size="wide">
        {preview && <img src={getImageUrl(preview.url)} alt={materialName(preview)} className="mx-auto max-h-[72vh] object-contain" />}
      </Modal>
      {projectId && (
        <MaterialGeneratorModal projectId={projectId} isOpen={generate} onClose={() => {
          setGenerate(false);
          reload();
        }} />
      )}
    </div>
  );
}
