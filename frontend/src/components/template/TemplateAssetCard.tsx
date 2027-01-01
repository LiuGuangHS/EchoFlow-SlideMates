import { useState } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown, RefreshCw, Trash2 } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { IconButton } from '@/components/shared/IconButton';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { TemplateAsset } from '@/types';
import { cn } from '@/utils';
import { TemplateAnalysisEditor } from './TemplateAnalysisEditor';
import { TemplateStatus } from './TemplateGallery';
import { templateSetupI18n } from './templateSetupI18n';

interface AssetCardProps {
  asset: TemplateAsset;
  projectId: string;
  index: number;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  highlighted: boolean;
  usage: number;
  onDelete: () => void;
}

export function TemplateAssetCard({
  asset, projectId, index, expanded, onExpand, highlighted, usage, onDelete,
}: AssetCardProps) {
  const t = useT(templateSetupI18n);
  const { show } = useToast();
  const update = useProjectStore(state => state.updateTemplateAsset);
  const [requesting, setRequesting] = useState(false);
  const analyzing = requesting || asset.analysis_status === 'pending' || asset.analysis_status === 'processing';
  const isCurrent = () => useProjectStore.getState().currentProject?.id === projectId;

  async function reanalyze() {
    if (analyzing) return;
    setRequesting(true);
    try {
      await useProjectStore.getState().reanalyzeTemplateAsset(projectId, asset.id);
    } catch {
      if (isCurrent()) show({ message: t('ts.analyzeFailed'), type: 'error' });
    } finally {
      setRequesting(false);
    }
  }

  async function saveLabel(input: HTMLInputElement) {
    const value = input.value.trim();
    if (value === (asset.user_label || '')) return;
    try {
      await update(projectId, asset.id, { user_label: value || null });
    } catch {
      if (input.value.trim() === value) input.value = asset.user_label || '';
      if (isCurrent()) show({ message: t('ts.saveFailed'), type: 'error' });
    }
  }

  return (
    <Collapsible.Root
      open={expanded}
      onOpenChange={onExpand}
      className={cn(
        'min-w-0 overflow-hidden rounded-xl border bg-background-secondary transition-shadow',
        asset.analysis_status === 'failed' ? 'border-red-400' : 'border-border',
        highlighted && 'ring-2 ring-accent',
        expanded && 'sm:col-span-2'
      )}
    >
      <div className="relative aspect-video overflow-hidden bg-background-tertiary">
        <img src={getImageUrl(asset.thumb_url || asset.image_url)} alt={asset.user_label || asset.id} className="size-full object-contain" />
        <div className="absolute inset-x-2 top-2 flex justify-between gap-2 text-[11px] font-medium text-white">
          <span className="rounded-md bg-slate-950/75 px-1.5 py-0.5">#{index + 1}</span>
          <TemplateStatus status={asset.analysis_status} />
        </div>
        {usage > 0 && (
          <span className="absolute bottom-2 left-2 rounded-md bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white">
            {t(usage === 1 ? 'ts.usedByPage' : 'ts.usedByPages', { count: usage })}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center px-2 py-1.5">
        <input
          aria-label={t('ts.labelPlaceholder')}
          placeholder={t('ts.labelPlaceholder')}
          className="h-8 min-w-20 flex-1 rounded-md bg-transparent px-1.5 text-xs hover:bg-background-tertiary"
          defaultValue={asset.user_label || ''}
          onBlur={event => saveLabel(event.currentTarget)}
          onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
        />
        <div className="ml-auto flex items-center">
          <Collapsible.Trigger
            className="control-square size-8 data-[state=open]:rotate-180 data-[state=open]:text-action"
            aria-label={t(expanded ? 'ts.collapse' : 'ts.expand')}
            title={t(expanded ? 'ts.collapse' : 'ts.expand')}
          >
            <ChevronDown size={16} />
          </Collapsible.Trigger>
          <IconButton size="sm" icon={<RefreshCw size={14} />} label={t('ts.reanalyze')} disabled={analyzing} onClick={reanalyze} />
          <IconButton size="sm" variant="danger" icon={<Trash2 size={14} />} label={t('ts.delete')} onClick={onDelete} />
        </div>
      </div>
      <Collapsible.Content className="border-t border-border-secondary p-3">
        <TemplateAnalysisEditor
          asset={asset}
          onSave={async (analysis, notes) => {
            try {
              await update(projectId, asset.id, { analysis_json: analysis, analysis_notes: notes });
              if (isCurrent()) show({ message: t('ts.saved'), type: 'success' });
            } catch {
              if (isCurrent()) show({ message: t('ts.saveFailed'), type: 'error' });
            }
          }}
          onReanalyze={reanalyze}
        />
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
