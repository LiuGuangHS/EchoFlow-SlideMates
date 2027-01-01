import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useSWR from 'swr';
import { useBoolean } from 'usehooks-ts';
import { getImageUrl } from '@/api/client';
import { getPageImageVersions, setCurrentImageVersion } from '@/api/endpoints';
import { EditorProject, type EditorProjectProps } from '@/components/editor/EditorProject';
import { PagePropertiesDrawer } from '@/components/preview/PagePropertiesDrawer';
import { PreviewHeader } from '@/components/preview/PreviewHeader';
import { PreviewProjectDialogs, type PreviewDialog } from '@/components/preview/PreviewProjectDialogs';
import { SlideCanvas } from '@/components/preview/SlideCanvas';
import { SlideEditDialog } from '@/components/preview/SlideEditDialog';
import { SlideFilmstrip } from '@/components/preview/SlideFilmstrip';
import { SlidePlayer } from '@/components/preview/SlidePlayer';
import { previewI18n } from '@/components/preview/previewI18n';
import { usePreviewDrawer } from '@/components/preview/usePreviewLayout';
import { useSlideEdit } from '@/components/preview/useSlideEdit';
import { usePreviewPreferences, useSlideGeneration } from '@/components/preview/useSlideGeneration';
import { Loading } from '@/components/shared/Loading';
import { MaterialGeneratorModal } from '@/components/shared/MaterialGeneratorModal';
import { MaterialSelector } from '@/components/shared/MaterialSelector';
import { useToast } from '@/components/shared/Toast';
import { useProjectTemplates } from '@/components/template/useProjectTemplates';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import { useExportTasksStore } from '@/store/useExportTasksStore';
import type { Project } from '@/types';
import { DESKTOP_TITLEBAR_HEIGHT, isDesktop } from '@/utils';
import { isGeneratingImage } from '@/utils/projectUtils';

const progressKeys: Record<string, string> = {
  'Generating clean backgrounds': 'generatingBackgrounds',
  'Creating PDF': 'creatingPdf',
  'Parsing with MinerU': 'parsingContent',
  'Creating editable PPTX': 'creatingPptx',
  'Complete': 'complete',
};

export function SlidePreview() {
  return <EditorProject editor={PreviewProject} />;
}

function PreviewProject({ currentProject }: EditorProjectProps) {
  const t = useT(previewI18n);
  const loading = useProjectStore(state => state.isGlobalLoading);
  const progress = useProjectStore(state => state.taskProgress);
  const restoreActiveTasks = useExportTasksStore(state => state.restoreActiveTasks);

  useEffect(() => { restoreActiveTasks(); }, [restoreActiveTasks]);

  const step = progress && 'current_step' in progress && typeof progress.current_step === 'string' ? progress.current_step : '';
  const message = progressKeys[step] ? t('preview.messages.' + progressKeys[step]) : step || t('preview.messages.processing');
  return (
    <>
      <PreviewWorkspace project={currentProject} />
      {loading && <Loading fullscreen message={message} progress={progress || undefined} />}
    </>
  );
}

function PreviewWorkspace({ project }: { project: Project }) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const navigate = useNavigate();
  const projectId = project.id || project.project_id;
  const {
    syncProject, updatePageLocal, isSavingPages, pageSaveFailed, saveAllPages,
    switchTemplateMode, updatePageTemplate, uploadTemplateAsset,
  } = useProjectStore();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selected, setSelected] = useState<Set<string>>();
  const [dialog, setDialog] = useState<PreviewDialog>();
  const [refreshing, setRefreshing] = useState(false);
  const { pages } = project;
  const index = Math.min(selectedIndex, Math.max(0, pages.length - 1));
  const page = pages[index];
  const pageId = page?.id || page?.page_id;
  const selection = selected && new Set(pages.map(item => item.id || item.page_id).filter(id => selected.has(id)));
  const ratio = project.image_aspect_ratio || '16:9';
  const aspectRatio = /^[1-9]\d*:[1-9]\d*$/.test(ratio) ? ratio.replace(':', '/') : '16/9';
  const { onOpen, ...drawer } = usePreviewDrawer();
  const { value: playing, setTrue: play, setFalse: stop } = useBoolean();
  const edit = useSlideEdit(pageId);
  const { quality, extraFields, imageFields } = usePreviewPreferences();
  const generation = useSlideGeneration(project, selection);
  const generating = !!generation.generating[pageId] || isGeneratingImage(page);

  const { data: versions = [], mutate: reloadVersions } = useSWR(
    pageId ? ['slide-versions', projectId, pageId, page.generated_image_path, page.updated_at] : null,
    async () => (await getPageImageVersions(projectId, pageId)).data?.versions || [],
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );

  const { assets: templateAssets } = useProjectTemplates(project.template_mode === 'multi' ? projectId : undefined);

  async function goTo(path: string) {
    if (await saveAllPages(projectId) && useProjectStore.getState().currentProject?.id === projectId) navigate(path);
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([syncProject(projectId), reloadVersions()]);
      show({ message: t('slidePreview.refreshSuccess'), type: 'success' });
    } catch (error) {
      show({ message: error instanceof Error ? error.message : t('slidePreview.refreshFailed'), type: 'error' });
    } finally {
      setRefreshing(false);
    }
  }

  async function switchMode() {
    if (project.template_mode === 'multi') {
      setDialog('switch-single');
      return;
    }
    try {
      await switchTemplateMode(projectId, { mode: 'multi' });
      if (useProjectStore.getState().currentProject?.id !== projectId) return;
      show({ message: t('slidePreview.switchedToMulti'), type: 'success' });
    } catch (error) {
      const detail = error instanceof Error ? error.message : t('slidePreview.unknownError');
      show({ message: t('slidePreview.switchFailed', { error: detail }), type: 'error' });
    }
  }

  async function switchVersion(versionId: string) {
    if (!pageId) return;
    try {
      await setCurrentImageVersion(projectId, pageId, versionId);
      if (useProjectStore.getState().currentProject?.id !== projectId) return;
      await Promise.all([syncProject(projectId), reloadVersions()]);
      show({ message: t('slidePreview.versionSwitched'), type: 'success' });
    } catch (error) {
      const detail = error instanceof Error ? error.message : t('slidePreview.unknownError');
      show({ message: t('slidePreview.versionSwitchFailed', { error: detail }), type: 'error' });
    }
  }

  function editSlide(position: number) {
    const target = pages[position];
    if (!target) return;
    setSelectedIndex(position);
    edit.begin(target.id || target.page_id);
  }

  return (
    <div className="flex flex-col overflow-hidden" style={{ height: 'calc(100dvh - ' + (isDesktop ? DESKTOP_TITLEBAR_HEIGHT : 0) + 'px)' }}>
      <PreviewHeader
        project={project} selection={selection} onNavigate={goTo}
        onSettings={() => setDialog('settings')} onMaterial={() => setDialog('materials')}
        onTemplate={() => setDialog('template')} onSwitchMode={switchMode}
        refreshing={refreshing} onRefresh={refresh}
      />
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden xs:flex-row">
        <SlideFilmstrip
          pages={pages} index={index} aspectRatio={aspectRatio} quality={quality}
          onChange={setSelectedIndex} onEdit={editSlide} onGenerate={generation.generateAll}
          selection={selection} onSelection={setSelected}
        />
        <SlideCanvas
          page={page} index={index} total={pages.length} onChange={setSelectedIndex}
          aspectRatio={aspectRatio} generating={generating} quality={quality} edit={edit}
          versions={versions} onVersion={switchVersion} onPlay={play}
          onOpenProperties={drawer.isOpen ? undefined : onOpen}
          onReturn={() => goTo('/project/' + projectId + '/outline')}
          onEdit={() => editSlide(index)} onGenerate={() => generation.regenerate(pageId)}
        />
        <PagePropertiesDrawer
          {...drawer} page={page} projectId={projectId} pageIndex={index} pageCount={pages.length}
          versionCount={versions.length} templateMode={project.template_mode} templateAssets={templateAssets}
          extraFieldNames={extraFields} imagePromptFields={imageFields}
          isSaving={isSavingPages} saveFailed={pageSaveFailed} onRetry={() => saveAllPages(projectId)}
          onUpdate={(id, changes) => updatePageLocal(id, changes, projectId)}
          onUpdatePageTemplate={(id, patch) => updatePageTemplate(projectId, id, { ...patch, selection_source: 'manual' })}
          onUploadTemplateAsset={file => uploadTemplateAsset(projectId, file)}
          onOpenTemplateSetup={() => goTo('/project/' + projectId + '/template-setup')}
        />
      </div>

      {edit.modal && page && (
        <SlideEditDialog
          key={pageId} project={project} page={page} edit={edit} aspectRatio={aspectRatio} generating={generating}
          imageUrl={page.generated_image_path ? getImageUrl(page.generated_image_path, page.updated_at) : ''}
        />
      )}
      <PreviewProjectDialogs project={project} dialog={dialog} onClose={() => setDialog(undefined)} />
      <MaterialGeneratorModal projectId={projectId} isOpen={dialog === 'materials'} onClose={() => setDialog(undefined)} />
      <MaterialSelector projectId={projectId} multiple isOpen={edit.picking} onClose={() => edit.setPicking(false)} onSelect={edit.addMaterials} />
      {generation.resolutionDialog}
      {generation.batchDialog}
      {playing && page && (
        <SlidePlayer
          page={page} index={index} total={pages.length} onChange={setSelectedIndex}
          aspectRatio={aspectRatio} generating={generating} onClose={stop}
        />
      )}
    </div>
  );
}
