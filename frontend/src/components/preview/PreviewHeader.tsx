import * as Popover from '@radix-ui/react-popover';
import { ChevronDown, Home, ImagePlus, LayoutTemplate, MoreHorizontal, RefreshCw, Settings, StepBack } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { EditorHeader } from '@/components/editor/EditorHeader';
import { useT } from '@/hooks/useT';
import type { Project } from '@/types';
import { cn } from '@/utils';
import { PreviewExport } from './PreviewExport';
import { previewI18n } from './previewI18n';

interface PreviewHeaderProps {
  project: Project;
  selection?: Set<string>;
  refreshing: boolean;
  onNavigate: (path: string) => void;
  onSettings: () => void;
  onMaterial: () => void;
  onRefresh: () => void;
  onTemplate: () => void;
  onSwitchMode: () => void;
}

export function PreviewHeader({
  project, selection, refreshing, onNavigate, onSettings, onMaterial, onRefresh, onTemplate, onSwitchMode,
}: PreviewHeaderProps) {
  const t = useT(previewI18n);
  const location = useLocation();
  const multi = project.template_mode === 'multi';
  const projectPath = '/project/' + (project.id || project.project_id);
  const previous = () => onNavigate(projectPath + '/detail');
  const actions = [
    { icon: Settings, label: t('preview.projectSettings'), onClick: onSettings },
    { icon: ImagePlus, label: t('nav.materialGenerate'), onClick: onMaterial },
    { icon: RefreshCw, label: t('preview.refresh'), onClick: onRefresh, loading: refreshing },
  ];

  const templateActions = (
    <>
      <Popover.Close className="menu-option" onClick={multi ? () => onNavigate(projectPath + '/template-setup') : onTemplate}>
        {t(multi ? 'preview.templateSetup' : 'preview.changeTemplate')}
      </Popover.Close>
      <Popover.Close className="menu-option" onClick={onSwitchMode}>
        {t(multi ? 'preview.switchToSingle' : 'preview.switchToMulti')}
      </Popover.Close>
    </>
  );

  return (
    <EditorHeader
      project={project} step="preview"
      onBack={location.state?.from === 'history' ? () => onNavigate('/history') : previous}
      onHome={() => onNavigate('/')}
    >
      <button
        type="button" className="control h-9 w-9 md:w-auto md:px-2" data-testid="preview-previous-step"
        aria-label={t('common.previous')} title={t('common.previous')} onClick={previous}
      >
        <StepBack size={17} />
        <span className="hidden md:inline">{t('common.previous')}</span>
      </button>
      <div className="hidden items-center gap-1 md:flex">
        {actions.map(({ icon: Icon, label, onClick, loading }) => (
          <button
            key={label} type="button" className="control-square" disabled={loading}
            title={label} aria-label={label} onClick={onClick}
          >
            <Icon size={17} className={cn(loading && 'animate-spin')} />
          </button>
        ))}
      </div>
      <Popover.Root>
        <Popover.Trigger asChild>
          <button
            type="button" className="control hidden h-9 px-2 md:inline-flex"
            data-testid="template-menu" aria-label={t('preview.templateMenu')} title={t('preview.templateMenu')}
          >
            <LayoutTemplate size={17} />
            <span>{t('preview.templateMenu')}</span>
            <ChevronDown size={14} />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="end" className="menu-surface min-w-48" sideOffset={8} collisionPadding={12}>
            {templateActions}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Popover.Root>
        <Popover.Trigger asChild>
          <button type="button" className="control-square h-9 w-9 md:hidden" aria-label={t('nav.more')}>
            <MoreHorizontal size={18} />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="menu-surface min-w-48" sideOffset={8} collisionPadding={12}>
            {templateActions}
            <div className="my-1 border-t border-border-secondary" />
            {actions.map(({ icon: Icon, label, onClick, loading }) => (
              <Popover.Close key={label} className="menu-option" onClick={onClick} disabled={loading}>
                <Icon size={16} />{label}
              </Popover.Close>
            ))}
            <Popover.Close className="menu-option" onClick={() => onNavigate('/')}>
              <Home size={16} />{t('nav.home')}
            </Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <span className="hidden h-5 w-px bg-border lg:block" />
      <PreviewExport project={project} selection={selection} />
    </EditorHeader>
  );
}
