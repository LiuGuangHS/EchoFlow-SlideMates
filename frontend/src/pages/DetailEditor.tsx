import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Layers, Settings2, Sparkles } from 'lucide-react';
import { isAxiosError } from 'axios';
import { refineDescriptions } from '@/api/endpoints';
import { DescriptionSettings } from '@/components/editor/DescriptionSettings';
import { EditorFileMenu } from '@/components/editor/EditorFileMenu';
import { EditorHeader } from '@/components/editor/EditorHeader';
import { EditorLayout, EditorSection, EmptyPages } from '@/components/editor/EditorLayout';
import { EditorProject, type EditorProjectProps } from '@/components/editor/EditorProject';
import { ReferenceFileList } from '@/components/shared/ReferenceFileList';
import { ProjectText, useProjectText } from '@/components/editor/ProjectText';
import { useDescriptionSettings } from '@/components/editor/useDescriptionSettings';
import { useRenovationTask } from '@/components/editor/useRenovationTask';
import { DescriptionCard } from '@/components/preview/DescriptionCard';
import { Button, useToast, useConfirm } from '@/components/shared';
import { ProgressBar } from '@/components/shared/ProgressBar';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Page } from '@/types';
import { getDescriptionText } from '@/utils/projectUtils';

const labels = {
  zh: {
    title: '编辑页面描述', generateImages: '生成图片', batch: '批量生成描述',
    complete: '{{count}} / {{total}} 页已完成', empty: '还没有页面', hint: '请先返回大纲编辑页添加页面', back: '返回大纲编辑',
    multi: '转为每页独立模板', template: '前往模板配置', switchFailed: '切换模板模式失败',
    refine: '让 AI 修改描述，例如「压缩每页文字，突出关键指标」',
    processing: '正在解析页面内容…', missing: '还有 {{count}} 页缺少描述，请先完成所有页面的描述',
    settings: '描述设置', requirements: '描述生成要求', placeholder: '例如：每页描述控制在 100 字以内，多使用数据和案例。',
    generated: '生成成功', failed: '生成失败', confirmTitle: '确认重新生成',
    overwrite: '部分页面已有描述，重新生成将覆盖，确定继续吗？',
    overwritePage: '该页面已有描述，重新生成将覆盖现有内容，确定继续吗？',
    parseTitle: '重新解析此页', parseAgain: '将重新解析原 PPT 对应页，覆盖本页已有的大纲和描述。确定继续吗？',
    refined: '页面描述修改成功', refineFailed: '修改失败，请稍后重试',
  },
  en: {
    title: 'Edit Descriptions', generateImages: 'Generate Images', batch: 'Batch Generate Descriptions',
    complete: '{{count}} / {{total}} pages completed', empty: 'No pages yet', hint: 'Add pages in the outline editor first.', back: 'Back to Outline',
    multi: 'Switch to per-page templates', template: 'Go to template setup', switchFailed: 'Failed to switch template mode',
    refine: 'Ask AI to edit descriptions, e.g. “Shorten the text and highlight key metrics.”',
    processing: 'Parsing page content…', missing: 'Pages with missing descriptions: {{count}}',
    settings: 'Description Settings', requirements: 'Generation Requirements', placeholder: 'Use up to 100 words per page, with data and examples.',
    generated: 'Generated successfully', failed: 'Generation failed', confirmTitle: 'Confirm Regeneration',
    overwrite: 'Some pages already have descriptions. Regenerating will overwrite them. Continue?',
    overwritePage: 'This page already has a description. Regenerating will overwrite it. Continue?',
    parseTitle: 'Re-parse This Page', parseAgain: 'This will re-parse the original slide and replace this page’s outline and description. Continue?',
    refined: 'Descriptions updated', refineFailed: 'Could not update descriptions. Please try again.',
  },
};

export function DetailEditor() {
  return <EditorProject editor={DescriptionWorkspace} refreshDescriptions />;
}

function DescriptionWorkspace({ currentProject, projectId, fromHistory }: EditorProjectProps) {
  const navigate = useNavigate();
  const t = useT(labels);
  const { syncProject, saveAllPages, updatePageLocal, generateDescriptions, generatePageDescription, regenerateRenovationPage, switchTemplateMode, isGeneratingDescriptions } = useProjectStore();
  const { show } = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const [refining, setRefining] = useState(false);
  const [switching, setSwitching] = useState(false);
  const { processing, completed, total } = useRenovationTask(projectId);
  const requirements = useProjectText(projectId, 'description_requirements', currentProject.description_requirements || '');
  const settings = useDescriptionSettings();
  const multi = currentProject.template_mode === 'multi';
  const { pages } = currentProject;
  const ready = pages.filter(page => page.description_content && page.status !== 'GENERATING_DESCRIPTION').length;
  const path = '/project/' + projectId + '/';
  const busy = processing || switching;

  async function flush() {
    const results = await Promise.all([requirements.flush(), settings.flush(), saveAllPages(projectId)]);
    return results.every(Boolean) && useProjectStore.getState().currentProject?.id === projectId;
  }

  async function goTo(url: string) {
    if (await flush()) navigate(url);
  }

  function generateAll() {
    const run = async () => {
      if (await flush()) {
        // The store surfaces generation failures through the workspace toast.
        await generateDescriptions(settings.detail).catch(() => undefined);
      }
    };
    if (ready) {
      confirm(t('overwrite'), run, { title: t('confirmTitle'), variant: 'warning' });
    } else {
      void run();
    }
  }

  function regenerate(page: Page) {
    const renovating = currentProject.creation_type === 'ppt_renovation';
    const pageId = page.id || page.page_id;
    const run = async () => {
      if (!await flush()) return;
      try {
        if (renovating) await regenerateRenovationPage(pageId);
        else await generatePageDescription(pageId, settings.detail);
        show({ message: t('generated'), type: 'success' });
      } catch (error) {
        show({ message: error instanceof Error ? error.message : t('failed'), type: 'error' });
      }
    };
    if (renovating || page.description_content) {
      confirm(t(renovating ? 'parseAgain' : 'overwritePage'), run, {
        title: t(renovating ? 'parseTitle' : 'confirmTitle'), variant: 'warning',
      });
    } else {
      void run();
    }
  }

  // Description cards memoize their text. A click still uses the latest generation options.
  const regenerateRef = useRef(regenerate);
  regenerateRef.current = regenerate;

  async function switchToMulti() {
    if (switching || !await flush()) return;
    setSwitching(true);
    try {
      await switchTemplateMode(projectId, { mode: 'multi' });
      if (useProjectStore.getState().currentProject?.id === projectId) navigate(path + 'template-setup');
    } catch {
      if (useProjectStore.getState().currentProject?.id === projectId) show({ message: t('switchFailed'), type: 'error' });
    } finally {
      setSwitching(false);
    }
  }

  async function refine(instruction: string, history: string[]) {
    try {
      if (!await flush()) return;
      const response = await refineDescriptions(projectId, instruction, history);
      if (useProjectStore.getState().currentProject?.id !== projectId) return;
      await syncProject(projectId);
      show({ message: response.data?.message || t('refined'), type: 'success' });
    } catch (error) {
      const message = isAxiosError(error) && error.response?.data?.error?.message;
      show({ message: message || t('refineFailed'), type: 'error' });
      throw error;
    }
  }

  const visiblePages: Page[] = processing && !pages.length
    ? Array.from({ length: total || 6 }, (_, index) => ({
      page_id: 'skeleton-' + index, order_index: index, outline_content: null, status: 'GENERATING_DESCRIPTION' as const,
    }))
    : pages;
  return (
    <>
      <EditorLayout
        header={(
          <EditorHeader
            project={currentProject} step="detail" backDisabled={busy}
            onBack={() => goTo(fromHistory ? '/history' : path + 'outline')} onHome={() => goTo('/')}
          >
            <Button
              variant="ghost" disabled={busy} onClick={() => goTo(path + 'outline')}
              icon={<ArrowLeft size={15} />} className="hidden h-9 px-2.5 text-[13px] sm:inline-flex"
            >
              {t('common.previous')}
            </Button>
            {!multi && (
              <Button
                variant="ghost" disabled={busy} loading={switching} onClick={switchToMulti}
                title={t('multi')} aria-label={t('multi')} className="h-9 gap-2 px-2 text-[13px]"
              >
                <Layers size={16} /><span className="hidden lg:inline xl:hidden 2xl:inline">{t('multi')}</span>
              </Button>
            )}
            <Button
              disabled={!pages.length || ready < pages.length || busy || isGeneratingDescriptions}
              title={ready < pages.length && !processing ? t('missing', { count: pages.length - ready }) : undefined}
              onClick={() => goTo(path + (multi ? 'template-setup' : 'preview'))}
              className="h-9 gap-2 px-3 text-[13px]"
            >
              {t(multi ? 'template' : 'generateImages')}<ArrowRight size={16} />
            </Button>
          </EditorHeader>
        )}
        sidebar={(
          <EditorSection
            title={t('settings')} icon={Settings2} testId="desc-requirements-toggle"
            defaultOpen={Boolean(requirements.value)}
          >
            <DescriptionSettings settings={settings} />
            <div className="space-y-2">
              <h3 className="text-sm font-medium">{t('requirements')}</h3>
              <ProjectText field={requirements} placeholder={t('placeholder')} preset="description" />
            </div>
          </EditorSection>
        )}
        pages={pages}
        title={t('title')}
        count={t('complete', { count: ready, total: pages.length })}
        actions={processing ? (
          <div className="flex items-center gap-3 text-sm text-action" role="status">
            {t('processing')}{total > 0 && <span>{completed}/{total}</span>}
            <ProgressBar label={t('processing')} max={total || undefined} value={total ? completed : undefined} className="w-24" />
          </div>
        ) : (
          <>
            <EditorFileMenu project={currentProject} step="detail" />
            <Button
              icon={<Sparkles size={16} />} loading={isGeneratingDescriptions} disabled={!pages.length}
              className="h-9 px-3 text-[13px]" onClick={generateAll}
            >
              {t('batch')}
            </Button>
          </>
        )}
        refine={{ placeholder: t('refine'), onSubmit: refine, onStatusChange: setRefining, disabled: processing || isGeneratingDescriptions }}
      >
        <ReferenceFileList projectId={projectId} />
        {!visiblePages.length && (
          <EmptyPages title={t('empty')} hint={t('hint')}>
            <Button onClick={() => goTo(path + 'outline')}>{t('back')}</Button>
          </EmptyPages>
        )}
        {visiblePages.map((page, index) => {
          const id = page.id || page.page_id;
          const generating = processing && !getDescriptionText(page.description_content).trim();
          return (
            <div key={id} id={'slide-' + index} className="scroll-mt-36 lg:scroll-mt-24">
              <DescriptionCard
                page={generating ? { ...page, status: 'GENERATING_DESCRIPTION' } : page}
                index={index} projectId={projectId}
                extraFieldNames={settings.active} imagePromptFields={settings.imageFields}
                onUpdate={data => updatePageLocal(id, data, projectId)}
                onRegenerate={() => regenerateRef.current(page)}
                isAiRefining={refining}
              />
            </div>
          );
        })}
      </EditorLayout>
      {ConfirmDialog}
    </>
  );
}
