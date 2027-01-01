import { useState } from 'react';
import { LayoutTemplate, Sparkles } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { Button } from '@/components/shared/Button';
import { useToast } from '@/components/shared/Toast';
import { Textarea } from '@/components/shared/Textarea';
import { TemplatePickerModal } from '@/components/template/TemplatePickerModal';
import { useT } from '@/hooks/useT';
import type { Page, TemplateAsset } from '@/types';
import { drawerI18n } from './propertiesI18n';

type TemplatePatch = Pick<Page, 'template_asset_id' | 'template_style_text'>;

export interface PageTemplateProps {
  templateAssets?: TemplateAsset[];
  onUpdatePageTemplate?: (pageId: string, patch: TemplatePatch) => Promise<void>;
  onUploadTemplateAsset?: (file: File) => Promise<TemplateAsset>;
  onOpenTemplateSetup: () => void;
}

interface PageTemplateFieldsProps extends PageTemplateProps {
  page: Page;
  onChangeStyle: (value: string) => void;
}

const sourceLabels = { auto: 'templateAuto', manual: 'templateManual', batch_apply: 'templateBatch' };

export function PageTemplateFields({
  page, templateAssets, onUpdatePageTemplate, onOpenTemplateSetup, onUploadTemplateAsset, onChangeStyle,
}: PageTemplateFieldsProps) {
  const t = useT(drawerI18n);
  const { show } = useToast();
  const [picking, setPicking] = useState(false);
  const pageId = page.id || page.page_id;
  const asset = templateAssets?.find(item => item.id === page.template_asset_id);
  const source = page.template_selection_source;
  async function changeAsset(assetId: string | null) {
    if (!onUpdatePageTemplate) return;
    await onUpdatePageTemplate(pageId, { template_asset_id: assetId });
    show({ message: t('props.templateChanged'), type: 'success' });
  }

  return (
    <section className="space-y-3 border-t border-border-secondary pt-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <LayoutTemplate size={16} />{t('props.section.template')}
      </h3>
      <div className="flex items-center gap-3">
        {asset ? (
          <img src={getImageUrl(asset.thumb_url || asset.image_url)} alt="" className="h-10 w-16 rounded-md border border-border object-cover" />
        ) : (
          <span className="grid h-10 w-16 place-items-center rounded-md bg-background-tertiary text-foreground-tertiary">
            <LayoutTemplate size={18} />
          </span>
        )}
        <div className="min-w-0 flex-1 text-[13px]">
          <p className="truncate">{asset ? asset.user_label || t('props.templateLabel') : t('props.templateNone')}</p>
          {asset && source && (
            <span className="flex items-center gap-1 text-xs text-foreground-tertiary">
              {source === 'auto' && <Sparkles size={12} />}
              {t('props.' + sourceLabels[source])}
            </span>
          )}
        </div>
        <Button variant="secondary" size="sm" data-testid="drawer-change-template" onClick={() => setPicking(true)}>
          {t('props.templateChange')}
        </Button>
      </div>
      <Textarea
        data-testid="drawer-template-style-input"
        label={t('props.templateStyle')} placeholder={t('props.templateStylePlaceholder')}
        value={page.template_style_text ?? ''} rows={3} className="min-h-20"
        onChange={event => onChangeStyle(event.target.value)}
      />
      <Button variant="ghost" size="sm" className="w-full text-action" onClick={onOpenTemplateSetup}>
        {t('props.templateSetup')}
      </Button>
      {picking && (
        <TemplatePickerModal
          isOpen onClose={() => setPicking(false)} assets={templateAssets ?? []}
          currentAssetId={page.template_asset_id} onUpload={onUploadTemplateAsset}
          onSelect={changeAsset}
        />
      )}
    </section>
  );
}
