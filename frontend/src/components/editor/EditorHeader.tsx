import type { ReactNode } from 'react';
import { ArrowLeft, Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import logo from '@/assets/logo.png';
import { useT } from '@/hooks/useT';
import type { Project } from '@/types';
import { cn } from '@/utils';
import { getProjectTitle } from '@/utils/projectUtils';

const labels = {
  zh: { outline: '大纲', detail: '逐页描述', template: '模板配置', preview: '预览与导出', home: '主页', workflow: '制作进度' },
  en: { outline: 'Outline', detail: 'Descriptions', template: 'Template Setup', preview: 'Preview & Export', home: 'Home', workflow: 'Workflow' },
};

type Step = 'outline' | 'detail' | 'template' | 'preview';
interface EditorHeaderProps {
  project: Project;
  step: Step;
  onBack: () => void;
  onHome?: () => void;
  backDisabled?: boolean;
  backLabel?: string;
  children: ReactNode;
}

export function EditorHeader({ project, step, onBack, onHome, backLabel, backDisabled, children }: EditorHeaderProps) {
  const t = useT(labels);
  const title = getProjectTitle(project);
  const steps: Step[] = project.template_mode === 'multi' || step === 'template'
    ? ['outline', 'detail', 'template', 'preview'] : ['outline', 'detail', 'preview'];
  const currentIndex = steps.indexOf(step);
  return (
    <header className="relative z-20 flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-background-secondary px-3 py-2 sm:gap-4 sm:px-5 lg:min-h-[64px] lg:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          disabled={backDisabled}
          className="control-square h-9 w-9"
          title={backLabel || t('common.back')}
          aria-label={backLabel || t('common.back')}
        >
          <ArrowLeft size={19} />
        </button>
        <Link
          to="/" className="hidden shrink-0 rounded-lg sm:block" title={t('home')} aria-label={t('home')}
          onClick={event => {
            if (!onHome || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
            event.preventDefault();
            onHome();
          }}
        >
          <img src={logo} alt="" className="size-8" />
        </Link>
        <span className="min-w-0 truncate text-sm font-semibold tracking-tight sm:text-base" title={title}>{title}</span>
      </div>
      <ol className="hidden shrink-0 items-center gap-1 xl:flex 2xl:gap-2" aria-label={t('workflow')}>
        {steps.map((name, index) => (
          <li
            key={name}
            aria-current={step === name ? 'step' : undefined}
            className={cn('flex items-center gap-1 text-[13px] 2xl:gap-2 2xl:text-sm', index <= currentIndex ? 'text-foreground-secondary' : 'text-foreground-tertiary')}
          >
            {index > 0 && <ChevronRight size={15} className="text-border-hover" aria-hidden="true" />}
            <span className={cn('inline-flex items-center gap-1 rounded-lg px-1.5 py-1.5 2xl:px-2.5',
              step === name && 'bg-action-tint font-semibold text-action')}>
              {index < currentIndex && <Check className="text-action" size={15} />}
              {t(name)}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2 xl:flex-1">
        {children}
      </div>
    </header>
  );
}
