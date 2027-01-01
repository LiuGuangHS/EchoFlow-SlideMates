import { lazy, Suspense, type ReactNode } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { Download, FileText, Settings as SettingsIcon } from 'lucide-react';
import { useMediaQuery } from 'usehooks-ts';
import type { ProjectSettings } from '@/components/preview/useProjectSettings';
import { ProjectExportOptions } from '@/components/settings/ProjectExportOptions';
import { ProjectOptions } from '@/components/settings/ProjectOptions';
import { projectSettingsI18n } from '@/components/settings/projectSettingsI18n';
import { useT } from '@/hooks/useT';
import { Modal } from './Modal';

const Settings = lazy(() => import('@/pages/Settings').then(module => ({ default: module.Settings })));
const tabs = [
  { id: 'project', icon: FileText, key: 'projectConfig' },
  { id: 'export', icon: Download, key: 'exportConfig' },
  { id: 'global', icon: SettingsIcon, key: 'globalConfig' },
];

interface ProjectSettingsModalProps {
  settings: ProjectSettings;
  onClose: () => void;
  sourceContent: string;
}

function SettingsPanel({ id, title, description, children }: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Tabs.Content value={id} className="min-h-0 min-w-0 flex-1 scroll-pb-20 overflow-y-auto px-1 md:pr-4">
      <div className="mb-5">
        <h3 className="mb-1 text-lg font-semibold">{title}</h3>
        <p className="text-sm text-foreground-secondary">{description}</p>
      </div>
      {children}
    </Tabs.Content>
  );
}

export function ProjectSettingsModal({ settings, onClose, sourceContent }: ProjectSettingsModalProps) {
  const t = useT(projectSettingsI18n);
  const vertical = useMediaQuery('(min-width: 768px)');
  return (
    <Modal isOpen onClose={onClose} title={t('projectSettings.title')} size="wide">
      <Tabs.Root
        defaultValue="project" orientation={vertical ? 'vertical' : 'horizontal'}
        className="flex max-h-[calc(100dvh-12rem)] min-h-0 flex-col gap-4 md:flex-row md:gap-8"
      >
        <Tabs.List className="grid shrink-0 grid-cols-3 gap-1 md:flex md:w-48 md:flex-col" aria-label={t('projectSettings.title')}>
          {tabs.map(({ id, key, icon: Icon }) => (
            <Tabs.Trigger
              key={id} value={id}
              className="control min-h-11 flex-col gap-1 px-1 text-center text-xs leading-tight data-[state=active]:bg-action-tint data-[state=active]:text-action sm:text-sm md:flex-row md:justify-start md:gap-2.5 md:px-4"
            >
              <Icon size={18} />
              {t('projectSettings.' + key)}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <SettingsPanel id="project" title={t('projectSettings.projectConfigTitle')} description={t('projectSettings.projectConfigDesc')}>
          <ProjectOptions settings={settings} sourceContent={sourceContent} />
        </SettingsPanel>
        <SettingsPanel id="export" title={t('projectSettings.editablePptxExport')} description={t('projectSettings.editablePptxExportDesc')}>
          <ProjectExportOptions settings={settings} />
        </SettingsPanel>
        <SettingsPanel id="global" title={t('projectSettings.globalConfigTitle')} description={t('projectSettings.globalConfigDesc')}>
          <Suspense fallback={t('common.loading')}><Settings /></Suspense>
        </SettingsPanel>
      </Tabs.Root>
    </Modal>
  );
}
