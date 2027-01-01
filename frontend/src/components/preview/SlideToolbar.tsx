import * as Popover from '@radix-ui/react-popover';
import { useTranslation } from 'react-i18next';
import { Check, Edit2, History, Play, RefreshCw } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import type { ImageVersion } from '@/types';
import { cn } from '@/utils';
import { QualityControlToggle, type QualityControlProps } from './QualityControlToggle';
import { SlideNavigation, type SlidePosition } from './SlideNavigation';
import { previewI18n } from './previewI18n';

interface HistoryProps {
  versions: ImageVersion[];
  onVersion: (versionId: string) => void;
}

function VersionHistory({ versions, onVersion }: HistoryProps) {
  const { i18n } = useTranslation();
  const t = useT(previewI18n);
  const label = t('preview.historyVersions');
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="control h-9 gap-1 px-2" aria-label={label} title={label}>
          <History size={17} />
          <span className="preview-tool-label">{label}</span>
          <span className="text-xs tabular-nums text-foreground-tertiary">{versions.length}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="menu-surface w-60" side="top" align="center" sideOffset={12} collisionPadding={12}
          data-testid="version-history-menu"
        >
          {versions.map(version => (
            <Popover.Close
              key={version.version_id} className={cn('menu-option', version.is_current && 'text-action')}
              onClick={() => onVersion(version.version_id)}
            >
              <span className="flex flex-1 flex-col gap-0.5">
                {t('preview.version')} {version.version_number}
                {version.created_at && (
                  <time dateTime={version.created_at} className="text-xs text-foreground-tertiary">
                    {new Date(version.created_at).toLocaleString(i18n.language, {
                      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                    })}
                  </time>
                )}
              </span>
              {version.is_current && <><Check size={15} />{t('preview.current')}</>}
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

interface SlideToolbarProps extends HistoryProps, SlidePosition {
  onPlay: () => void;
  onEdit: () => void;
  onGenerate: () => void;
  generating: boolean;
  quality?: QualityControlProps;
}

export function SlideToolbar({
  index, total, onChange, onPlay, onEdit, onGenerate, generating, versions, onVersion, quality,
}: SlideToolbarProps) {
  const t = useT(previewI18n);
  const generateLabel = t(generating ? 'preview.regenerating' : 'preview.regenerate');
  return (
    <div
      className={cn(
        'items-center justify-center gap-x-2 gap-y-1.5 whitespace-nowrap border-border bg-background-secondary',
        quality
          ? 'preview-dock flex flex-wrap border-t px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:hidden'
          : 'preview-floating mx-auto hidden w-fit max-w-full flex-wrap rounded-2xl border p-1.5 shadow-panel lg:flex'
      )}
      data-testid={quality ? 'preview-docked-toolbar' : 'preview-floating-toolbar'}
    >
      <div className="flex items-center gap-0.5">
        <SlideNavigation index={index} total={total} onChange={onChange} className="control-square h-9 w-9" />
        <button
          type="button" data-play-trigger onClick={onPlay}
          title={t('preview.play')} aria-label={t('preview.play')}
          className="control h-9 px-2 text-action hover:bg-action-tint"
        >
          <Play size={16} fill="currentColor" />
          <span className="preview-tool-label">{t('preview.play')}</span>
        </button>
      </div>
      {quality ? (
        <QualityControlToggle {...quality} compact />
      ) : <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" />}
      <div className="preview-actions flex items-center gap-1">
        {versions.length > 1 && <VersionHistory key={index} versions={versions} onVersion={onVersion} />}
        <button
          type="button" className="control h-9 px-2" disabled={generating}
          onClick={onGenerate} title={generateLabel} aria-label={generateLabel}
        >
          <RefreshCw size={16} className={cn(generating && 'animate-spin')} />
          <span className="preview-tool-label">{generateLabel}</span>
        </button>
        <Button onClick={onEdit} size="sm" className="h-9" aria-label={t('common.edit')} icon={<Edit2 size={15} />}>
          <span className="preview-edit-label">{t('common.edit')}</span>
        </Button>
      </div>
    </div>
  );
}
