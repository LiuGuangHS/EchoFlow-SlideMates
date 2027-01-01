import { useState } from 'react';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { ChevronDown, Download, FileText, Upload } from 'lucide-react';
import { addPages } from '@/api/endpoints';
import { Button } from '@/components/shared/Button';
import { ImportMarkdownModal } from '@/components/shared/ImportMarkdownModal';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { useProjectStore } from '@/store/useProjectStore';
import type { Project } from '@/types';
import { exportProjectToMarkdown, parseMarkdownPages } from '@/utils/projectUtils';

const labels = {
  zh: {
    menu: '导入/导出', outline: '导出大纲', detail: '导出描述', full: '导出大纲和描述',
    import: '导入', title: '导入 Markdown', description: '导入的页面会追加到当前项目末尾。',
    paste: '粘贴内容', placeholder: '在这里粘贴大纲或页面描述的 Markdown…',
    upload: '上传文件', uploadHint: '点击选择文件，或拖拽 Markdown 文件到这里', formats: '支持 .md、.markdown、.txt',
    preview: '将追加 {{count}} 页到当前项目', invalid: '未识别到可导入页面，请确认包含 `## 第 N 页: 标题` 或 `## Page N: Title`',
    confirm: '导入到项目', empty: '请先粘贴内容或上传文件', readFailed: '读取文件失败，请重试',
    unsupported: '只能导入 .md、.markdown 或 .txt 文件', exportSuccess: '导出成功', importSuccess: '导入成功',
    failed: '导入失败，请检查文件格式',
  },
  en: {
    menu: 'Import/Export', outline: 'Export Outline', detail: 'Export Descriptions', full: 'Export Outline & Descriptions',
    import: 'Import', title: 'Import Markdown', description: 'Imported pages will be appended to the current project.',
    paste: 'Paste Content', placeholder: 'Paste your outline or slide descriptions in Markdown…',
    upload: 'Upload File', uploadHint: 'Click to choose a file, or drag a Markdown file here', formats: 'Supports .md, .markdown and .txt',
    preview: '{{count}} page(s) will be appended to this project', invalid: 'No importable pages detected. Use `## Page N: Title` or `## 第 N 页: 标题`.',
    confirm: 'Import into Project', empty: 'Paste content or upload a file first', readFailed: 'Failed to read the file. Please try again.',
    unsupported: 'Only .md, .markdown and .txt files can be imported', exportSuccess: 'Export successful', importSuccess: 'Import successful',
    failed: 'Import failed. Check the file format.',
  },
};

function countPages(markdown: string) {
  return parseMarkdownPages(markdown).length;
}

export function EditorFileMenu({ project, step }: { project: Project; step: 'outline' | 'detail' }) {
  const [importing, setImporting] = useState(false);
  const syncProject = useProjectStore(state => state.syncProject);
  const t = useT(labels);
  const { show } = useToast();
  const canExport = step === 'outline' ? project.pages.length > 0 : project.pages.some(page => page.description_content);
  const exports = step === 'detail' ? ['detail', 'full'] : ['outline'];

  async function importPages(markdown: string) {
    const pages = parseMarkdownPages(markdown);
    const firstIndex = project.pages.reduce((max, page) => Math.max(max, (page.order_index ?? 0) + 1), 0);
    try {
      if (!pages.length) throw new Error('Empty Markdown');
      await addPages(project.project_id, pages.map(({ title, points, text, part, extra_fields }, index) => ({
        outline_content: { title, points },
        description_content: text ? { text, extra_fields } : undefined,
        part,
        order_index: firstIndex + index,
      })));
      await syncProject(project.project_id);
      show({ message: t('importSuccess'), type: 'success' });
    } catch (error) {
      show({ message: t('failed'), type: 'error' });
      throw error;
    }
  }

  return (
    <>
      <Menu.Root>
        <Menu.Trigger asChild>
          <Button variant="secondary" className="h-9 px-2.5 text-[13px]" icon={<FileText size={16} />}>
            {t('menu')}<ChevronDown size={14} className="ml-1" />
          </Button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="end" className="menu-surface min-w-44" sideOffset={6} collisionPadding={12}>
            {exports.map(mode => (
              <Menu.Item
                key={mode}
                className="menu-option data-[disabled]:cursor-default data-[disabled]:opacity-50"
                disabled={!canExport}
                onSelect={() => {
                  exportProjectToMarkdown(project, { outline: mode !== 'detail', description: mode !== 'outline' });
                  show({ message: t('exportSuccess'), type: 'success' });
                }}
              >
                <Download size={16} />{t(mode)}
              </Menu.Item>
            ))}
            <Menu.Separator className="my-1 h-px bg-border-secondary" />
            <Menu.Item className="menu-option" onSelect={() => setImporting(true)}>
              <Upload size={16} />{t('import')}
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
      <ImportMarkdownModal
        isOpen={importing}
        onClose={() => setImporting(false)}
        onImport={importPages}
        title={t('title')}
        description={t('description')}
        pasteLabel={t('paste')}
        pastePlaceholder={t('placeholder')}
        uploadLabel={t('upload')}
        uploadHint={t('uploadHint')}
        uploadFormatsHint={t('formats')}
        getPreviewCount={countPages}
        previewReadyLabel={count => t('preview', { count })}
        previewEmptyLabel={t('invalid')}
        importButtonLabel={t('confirm')}
        cancelButtonLabel={t('common.cancel')}
        emptyError={t('empty')}
        readFileError={t('readFailed')}
        invalidFileTypeError={t('unsupported')}
      />
    </>
  );
}
