import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, RectangleHorizontal, Sparkles } from 'lucide-react';
import { EditorHeader } from '@/components/editor/EditorHeader';
import { EditorProject, type EditorProjectProps } from '@/components/editor/EditorProject';
import { Button } from '@/components/shared/Button';
import { IconButton } from '@/components/shared/IconButton';
import { useToast } from '@/components/shared/Toast';
import { ProjectTemplateLibrary } from '@/components/template/ProjectTemplateLibrary';
import { UnifyProjectTemplates } from '@/components/template/SwitchToSingleModeDialog';
import { TemplateAssignment } from '@/components/template/TemplateAssignment';
import { TemplatePickerModal } from '@/components/template/TemplatePickerModal';
import { TemplateMatchProgress } from '@/components/template/TemplateMatchProgress';
import { templateSetupI18n } from '@/components/template/templateSetupI18n';
import { useProjectTemplates } from '@/components/template/useProjectTemplates';
import { ProgressBar } from '@/components/shared/ProgressBar';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Task } from '@/types';
import { DESKTOP_TITLEBAR_HEIGHT, isDesktop } from '@/utils';

export function TemplateSetupPage() {
  return <EditorProject editor={TemplateWorkspace} />;
}

function TemplateWorkspace({ projectId, currentProject }: EditorProjectProps) {
  const navigate = useNavigate();
  const t = useT(templateSetupI18n);
  const { show } = useToast();
  const unified = currentProject.template_mode === 'single';
  const templates = useProjectTemplates(unified ? undefined : projectId);
  const updatePageTemplate = useProjectStore(state => state.updatePageTemplate);
  const uploadTemplateAsset = useProjectStore(state => state.uploadTemplateAsset);
  const [pickerPageId, setPickerPageId] = useState<string>();
  const [matchTask, setMatchTask] = useState<Task>();
  const [matchingAll, setMatchingAll] = useState(false);
  const [matchingPages, setMatchingPages] = useState(new Set<string>());
  const [switchOpen, setSwitchOpen] = useState(false);
  const [hoveredAssetId, setHoveredAssetId] = useState<string | null>(null);
  if (unified) return <Navigate to={'/project/' + projectId + '/preview'} replace />;

  const { pages } = currentProject;
  const { assets, analyzing } = templates;
  const positions = new Map(assets.map((asset, index) => [asset.id, index]));
  const matchedCount = pages.filter(page => page.template_asset_id).length;
  const pickerPage = pages.find(page => (page.id || page.page_id) === pickerPageId);
  const hasCompleted = assets.some(asset => asset.analysis_status === 'completed');
  const blockReason = analyzing ? t('ts.waitForTemplates') : hasCompleted ? null : t('ts.needAnalyzedTemplate');
  const autoMatchBlockReason = !pages.length
    ? t('ts.waitForPages')
    : pages.some(page => !page.description_content) ? t('ts.waitForDescriptions') : blockReason;
  const isCurrent = () => useProjectStore.getState().currentProject?.id === projectId;

  async function match(pageId?: string) {
    const { autoMatchAll, autoMatchPage, pollTemplateTask, syncProject } = useProjectStore.getState();
    if (pageId) {
      setMatchingPages(previous => new Set(previous).add(pageId));
    } else {
      setMatchingAll(true);
      setMatchTask(undefined);
    }
    try {
      const taskId = pageId
        ? await autoMatchPage(projectId, pageId)
        : await autoMatchAll(projectId, { overwrite_existing: false, preserve_non_empty: true });
      await pollTemplateTask(taskId, projectId, pageId ? undefined : setMatchTask);
      if (!isCurrent()) return;
      await syncProject(projectId);
      if (pageId && isCurrent()) show({ message: t('ts.pageMatchDone'), type: 'success' });
    } catch {
      if (!pageId) setMatchTask(previous => previous?.status === 'FAILED' ? previous : undefined);
      if (isCurrent()) show({ message: t('ts.matchFailed'), type: 'error' });
    } finally {
      if (pageId) {
        setMatchingPages(previous => {
          const next = new Set(previous);
          next.delete(pageId);
          return next;
        });
      } else {
        setMatchingAll(false);
      }
    }
  }

  async function saveStyle(pageId: string, text: string) {
    await updatePageTemplate(projectId, pageId, {
      template_style_text: text.trim() || null, selection_source: 'manual',
    });
    if (isCurrent()) show({ message: t('ts.saved'), type: 'success' });
  }

  return (
    <div className="flex flex-col" style={{ height: `calc(100dvh - ${isDesktop ? DESKTOP_TITLEBAR_HEIGHT : 0}px)` }}>
      <EditorHeader project={currentProject} step="template" onBack={() => navigate('/project/' + projectId + '/detail')}>
        <IconButton
          icon={<RectangleHorizontal size={18} />} label={t('ts.toSingle')} tooltipSide="bottom"
          onClick={() => setSwitchOpen(true)}
        />
        <Button
          variant="secondary" className="h-9 gap-2 px-2.5 text-[13px]"
          loading={matchingAll} disabled={!!autoMatchBlockReason || matchingPages.size > 0}
          title={autoMatchBlockReason || t('ts.autoMatchAll')}
          aria-label={[t('ts.autoMatchAll'), autoMatchBlockReason].filter(Boolean).join(' · ')}
          onClick={() => match()}
        >
          {!matchingAll && <Sparkles size={16} />}
          <span className="hidden sm:inline">{t(matchingAll ? 'ts.matching' : 'ts.autoMatchAll')}</span>
        </Button>
        <Button onClick={() => navigate('/project/' + projectId + '/preview')} className="h-9 gap-2 px-3 text-[13px]">
          {t('ts.next')}<ArrowRight size={16} className="hidden min-[375px]:block" />
        </Button>
      </EditorHeader>
      <main className="mx-auto w-full max-w-[1520px] flex-1 overflow-y-auto p-4 sm:p-6 lg:min-h-0 lg:overflow-hidden">
        <div className="grid items-start gap-5 lg:h-full lg:grid-cols-[minmax(415px,42%)_minmax(0,1fr)]">
          <ProjectTemplateLibrary
            projectId={projectId} pages={pages} templates={templates} highlightedId={hoveredAssetId}
          />
          <section className="min-w-0 space-y-4 lg:max-h-full lg:overflow-y-auto lg:pb-5">
            <div className="sticky top-0 z-10 flex min-h-12 flex-wrap items-center justify-between gap-4 bg-canvas pb-2">
              <h2 className="section-title">{t('ts.pages')}</h2>
              {pages.length > 0 && (
                <div className="flex items-center gap-3 text-[13px] text-foreground-secondary">
                  {t('ts.matchedOfTotal', { matched: matchedCount, total: pages.length })}
                  <ProgressBar
                    label={t('ts.matchedOfTotal', { matched: matchedCount, total: pages.length })}
                    value={matchedCount} max={pages.length} className="w-24"
                  />
                </div>
              )}
            </div>
            {autoMatchBlockReason && (
              <p role="status" data-testid="auto-match-readiness" className="rounded-lg bg-action-tint px-4 py-3 text-sm text-action">
                {autoMatchBlockReason}
              </p>
            )}
            {matchTask && <TemplateMatchProgress task={matchTask} />}
            <div className="studio-panel divide-y divide-border-secondary overflow-hidden">
              {!pages.length && <p className="p-10 text-center text-sm text-foreground-secondary">{t('ts.emptyPages')}</p>}
              {pages.map((page, index) => {
                const id = page.id || page.page_id;
                const assetIndex = positions.get(page.template_asset_id || '') ?? -1;
                return (
                  <TemplateAssignment
                    key={id} page={page} index={index}
                    asset={assets[assetIndex]} assetIndex={assetIndex}
                    onHighlight={setHoveredAssetId}
                    blocked={page.description_content ? blockReason : t('ts.noDescHint')}
                    batchMatching={matchingAll} matching={matchingPages.has(id)}
                    onPick={() => setPickerPageId(id)} onMatch={() => match(id)}
                    onSave={text => saveStyle(id, text)}
                  />
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {pickerPageId && pickerPage && (
        <TemplatePickerModal
          isOpen assets={assets} currentAssetId={pickerPage.template_asset_id}
          onClose={() => setPickerPageId(undefined)}
          onSelect={assetId => updatePageTemplate(projectId, pickerPageId, {
            template_asset_id: assetId, selection_source: 'manual',
          })}
          onUpload={file => uploadTemplateAsset(projectId, file)}
        />
      )}
      {switchOpen && <UnifyProjectTemplates projectId={projectId} onClose={() => setSwitchOpen(false)} />}
    </div>
  );
}

export default TemplateSetupPage;
