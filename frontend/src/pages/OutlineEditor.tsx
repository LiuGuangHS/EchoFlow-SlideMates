import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FileText, Plus, RefreshCw, Save, Settings2, Sparkles } from 'lucide-react';
import { isAxiosError } from 'axios';
import { refineOutline } from '@/api/endpoints';
import { EditorHeader } from '@/components/editor/EditorHeader';
import { EditorLayout, EditorSection, EmptyPages } from '@/components/editor/EditorLayout';
import { EditorFileMenu } from '@/components/editor/EditorFileMenu';
import { EditorProject, type EditorProjectProps } from '@/components/editor/EditorProject';
import { ReferenceFileList } from '@/components/shared/ReferenceFileList';
import { ProjectText, useProjectText } from '@/components/editor/ProjectText';
import { OutlineList } from '@/components/outline/OutlineList';
import { Button, Loading, useConfirm, useToast } from '@/components/shared';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';

const labels = {
  zh: {
    title: '编辑大纲', count: '共 {{count}} 页', addPage: '添加页面', generating: '生成中…',
    noPages: '还没有页面', blankHint: '添加第一页，或导入已有的 Markdown 大纲。', hint: '添加页面，或根据已有内容生成大纲。',
    parse: '解析大纲', generate: '自动生成大纲', reparse: '重新解析大纲', regenerate: '重新生成大纲',
    refine: '让 AI 修改大纲，例如「合并前两页，增加一页案例」',
    input: { idea: 'PPT 构想', outline: '原始大纲', descriptions: '页面描述', ppt_renovation: '原始 PPT 内容' },
    placeholder: { idea: '输入你的 PPT 构想…', outline: '输入大纲内容…', descriptions: '输入页面描述…', ppt_renovation: '已从 PDF 中提取内容' },
    settings: '大纲生成要求', requirements: '例如：限制在 10 页以内，每页最多 3 个要点。',
    incomplete: '大纲生成可能不完整，请检查后重试', failed: '生成大纲失败',
    confirm: '重新生成将更新所有页面标题。已有的描述和图片会按位置保留，但如果新大纲页数减少，多出的页面及其内容将被删除。确定继续吗？',
    regenerateTitle: '确认重新生成', lockPageCount: '锁定页面数量（不允许减少，用空白页填补）',
    refined: '大纲修改成功', refineFailed: '修改失败，请稍后重试', saved: '保存成功',
  },
  en: {
    title: 'Edit Outline', count: '{{count}} pages', addPage: 'Add Page', generating: 'Generating…',
    noPages: 'No pages yet', blankHint: 'Add your first page or import a Markdown outline.', hint: 'Add a page or generate an outline from your source.',
    parse: 'Parse Outline', generate: 'Auto Generate Outline', reparse: 'Re-parse Outline', regenerate: 'Regenerate Outline',
    refine: 'Ask AI to edit your outline, e.g. “Merge the first two slides and add a case study.”',
    input: { idea: 'PPT Idea', outline: 'Original Outline', descriptions: 'Page Descriptions', ppt_renovation: 'Original PPT Content' },
    placeholder: { idea: 'Enter your PPT idea…', outline: 'Enter outline content…', descriptions: 'Enter page descriptions…', ppt_renovation: 'Content extracted from PDF' },
    settings: 'Outline Generation Requirements', requirements: 'For example, use up to 10 slides and 3 bullets per slide.',
    incomplete: 'Outline generation may be incomplete. Review it and try again.', failed: 'Failed to generate outline',
    confirm: 'Regenerating will update all page titles. Existing descriptions and images are kept by position. If the new outline is shorter, extra pages and their contents will be deleted. Continue?',
    regenerateTitle: 'Confirm Regeneration', lockPageCount: 'Lock page count (fill missing pages with blanks)',
    refined: 'Outline updated', refineFailed: 'Could not update the outline. Please try again.', saved: 'Changes saved',
  },
};

export function OutlineEditor() {
  return <EditorProject editor={OutlineWorkspace} />;
}

function OutlineWorkspace({ currentProject, projectId, fromHistory }: EditorProjectProps) {
  const navigate = useNavigate();
  const t = useT(labels);
  const { confirm, ConfirmDialog } = useConfirm();
  const { show } = useToast();
  const {
    syncProject, saveAllPages, addNewPage, generateOutlineStream, isGlobalLoading,
    outlineStreamingProjectIds, outlinePreviewPages,
  } = useProjectStore();
  const [refining, setRefining] = useState(false);
  const [saving, setSaving] = useState(false);
  const streaming = outlineStreamingProjectIds.includes(projectId);
  const started = useRef(streaming);
  const { creation_type: type = 'idea' } = currentProject;
  const pages = outlinePreviewPages?.map(page => ({
    page_id: 'streaming-' + page.index, order_index: page.index,
    outline_content: { title: page.title, points: page.points }, part: page.part, status: 'DRAFT' as const,
  })) ?? currentProject.pages;
  const blank = type === 'blank';
  const field = type === 'outline' || type === 'ppt_renovation'
    ? 'outline_text' : type === 'descriptions' ? 'description_text' : 'idea_prompt';
  const source = useProjectText(projectId, field, currentProject[field] || currentProject.idea_prompt || '');
  const requirements = useProjectText(projectId, 'outline_requirements', currentProject.outline_requirements || '');

  async function flush() {
    const results = await Promise.all([source.flush(), requirements.flush(), saveAllPages(projectId)]);
    return results.every(Boolean) && useProjectStore.getState().currentProject?.id === projectId;
  }

  async function generate(lockPageCount?: boolean) {
    try {
      if (!await flush()) return;
      const result = await generateOutlineStream(lockPageCount);
      const project = useProjectStore.getState().currentProject;
      if (result?.active && (!result.complete || !project?.pages.length)) {
        show({ message: t('incomplete'), type: 'warning' });
      }
    } catch (error) {
      const message = error instanceof Error && error.message;
      show({ message: message || t('failed'), type: 'error' });
    }
  }

  useEffect(() => {
    if (started.current || pages.length || streaming || !['idea', 'outline', 'descriptions'].includes(type)) return;
    started.current = true;
    void generate();
  }, [pages.length, streaming, type]);

  function requestGeneration() {
    if (!pages.length) {
      void generate();
      return;
    }
    confirm(t('confirm'), generate, {
      title: t('regenerateTitle'), variant: 'warning',
      checkboxLabel: t('lockPageCount'), checkboxDefaultChecked: false,
    });
  }

  async function refine(instruction: string, history: string[]) {
    try {
      if (!await flush()) return;
      const response = await refineOutline(projectId, instruction, history);
      if (useProjectStore.getState().currentProject?.id !== projectId) return;
      await syncProject(projectId);
      show({ message: response.data?.message || t('refined'), type: 'success' });
    } catch (error) {
      const message = isAxiosError(error) && error.response?.data?.error?.message;
      show({ message: message || t('refineFailed'), type: 'error' });
      throw error;
    }
  }

  async function save() {
    setSaving(true);
    try {
      if (!await flush()) return;
      show({ message: t('saved'), type: 'success' });
    } finally {
      setSaving(false);
    }
  }

  async function goTo(path: string) {
    if (await flush()) navigate(path);
  }

  const generateLabel = type === 'outline' ? (pages.length ? 'reparse' : 'parse') : (pages.length ? 'regenerate' : 'generate');
  if (isGlobalLoading && !streaming) return <Loading fullscreen />;

  return (
    <>
      <EditorLayout
        header={(
          <EditorHeader project={currentProject} step="outline" onBack={() => goTo(fromHistory ? '/history' : '/')} onHome={() => goTo('/')}>
            <Button variant="ghost" onClick={save} loading={saving} icon={<Save size={16} />} className="h-9 px-2.5 text-[13px]">
              {t('common.save')}
            </Button>
            <Button disabled={streaming} onClick={() => goTo('/project/' + projectId + '/detail')} className="h-9 gap-2 px-3 text-[13px]">
              {t('common.next')}<ArrowRight size={16} />
            </Button>
          </EditorHeader>
        )}
        sidebar={(
          <>
            {!blank && (
              <EditorSection
                title={t('input.' + type)} icon={type === 'idea' ? Sparkles : FileText}
                defaultOpen={!pages.length || window.matchMedia('(min-width: 768px)').matches}
              >
                <ProjectText field={source} placeholder={t('placeholder.' + type)} />
                <ReferenceFileList projectId={projectId} />
              </EditorSection>
            )}
            <EditorSection
              title={t('settings')} icon={Settings2}
              defaultOpen={Boolean(requirements.value)} testId="outline-requirements-toggle"
            >
              <ProjectText field={requirements} placeholder={t('requirements')} preset="outline" />
            </EditorSection>
          </>
        )}
        pages={pages}
        title={t('title')}
        count={t('count', { count: pages.length })}
        actions={(
          <>
            {!blank && (
              <Button variant="secondary" onClick={requestGeneration} loading={streaming}
                icon={<RefreshCw size={15} />} className="h-9 px-2.5 text-[13px]">
                {t(streaming ? 'generating' : generateLabel)}
              </Button>
            )}
            {!streaming && <EditorFileMenu project={currentProject} step="outline" />}
            <Button disabled={streaming} icon={<Plus size={16} />} onClick={() => addNewPage()} className="h-9 px-2.5 text-[13px]">
              {t('addPage')}
            </Button>
          </>
        )}
        refine={{ placeholder: t('refine'), onSubmit: refine, onStatusChange: setRefining, disabled: streaming }}
      >
        {!pages.length && !streaming
          ? <EmptyPages title={t('noPages')} hint={t(blank ? 'blankHint' : 'hint')} />
          : <OutlineList pages={pages} streaming={streaming} refining={refining} projectId={projectId} />}
      </EditorLayout>
      {ConfirmDialog}
    </>
  );
}
