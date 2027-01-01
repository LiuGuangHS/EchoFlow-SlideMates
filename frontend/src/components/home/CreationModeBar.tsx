import * as Popover from '@radix-ui/react-popover';
import { AlignLeft, FileText, Lightbulb, RefreshCw, Sparkles } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';
import { creationModes, type CreationMode } from './useCreationDraft';

const labels = {
  zh: {
    modes: '创建方式', idea: '一句话生成', outline: '从大纲生成', description: '从描述生成', ppt_renovation: 'PPT 翻新',
    short: { idea: '一句话', outline: '大纲', description: '逐页描述', ppt_renovation: '翻新' },
    free: '自由输入', report: '日常汇报', example: '格式示例',
    outlineExample: '第一页：人工智能的起源\n- 达特茅斯会议\n- 早期研究者的愿景\n\n第二页：机器学习的发展\n- 从规则驱动到数据驱动\n- 经典算法介绍',
    descriptionExample: '第一页：人工智能的起源\n用左文右图的布局，左侧是时间线，右侧放一幅早期计算机插画。\n\n第二页：机器学习的发展\n深蓝色背景，中央是算法对比图，底部列出三个关键里程碑。',
  },
  en: {
    modes: 'Creation mode', idea: 'From Idea', outline: 'From Outline', description: 'From Description', ppt_renovation: 'PPT Renovation',
    short: { idea: 'Idea', outline: 'Outline', description: 'Details', ppt_renovation: 'Renovate' },
    free: 'Free input', report: 'Report builder', example: 'Example',
    outlineExample: 'Slide 1: The origins of AI\n- The Dartmouth conference\n- Early research goals\n\nSlide 2: The rise of machine learning\n- From rules to data\n- Classic algorithms',
    descriptionExample: 'Slide 1: The origins of AI\nPlace a timeline on the left and an illustration of an early computer on the right.\n\nSlide 2: The rise of machine learning\nUse a dark blue background, with a comparison chart above three milestones.',
  },
};

const icons = { idea: Sparkles, outline: FileText, description: AlignLeft, ppt_renovation: RefreshCw };

interface CreationModeBarProps {
  mode: CreationMode;
  onChange: (mode: CreationMode) => void;
  reportMode: boolean;
  setReportMode: (report: boolean) => void;
  disabled: boolean;
}

export function CreationModeBar({ mode, onChange, reportMode, setReportMode, disabled }: CreationModeBarProps) {
  const t = useT(labels);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 border-b border-border-secondary">
      <div className="grid w-full grid-cols-4 sm:flex sm:w-auto sm:gap-5 lg:gap-7" role="group" aria-label={t('modes')}>
        {creationModes.map(key => {
          const Icon = icons[key];
          const active = key === mode;
          return (
            <button
              type="button"
              key={key}
              className={cn(
                'relative flex h-[66px] flex-col items-center justify-center gap-1 text-[13px] font-medium transition-colors sm:h-[60px] sm:flex-row sm:gap-2 sm:text-sm lg:text-[15px]',
                active ? 'font-semibold text-action after:absolute after:inset-x-1 after:bottom-0 after:h-[3px] after:rounded-t after:bg-accent sm:after:inset-x-0' : 'text-foreground-secondary hover:text-action'
              )}
              disabled={disabled}
              aria-label={t(key)}
              aria-pressed={active}
              onClick={() => onChange(key)}
            >
              <Icon size={18} />
              <span className="hidden sm:inline">{t(key)}</span>
              <span className="sm:hidden">{t('short.' + key)}</span>
            </button>
          );
        })}
      </div>
      {mode === 'idea' && (
        <div className="my-2 flex items-center rounded-lg bg-background-tertiary p-[3px]">
          {[false, true].map(report => (
            <button
              key={String(report)}
              type="button"
              disabled={disabled}
              aria-pressed={reportMode === report}
              onClick={() => setReportMode(report)}
              className={cn(
                'no-min-touch-target h-7 rounded-md px-3 text-[13px] font-medium transition-colors',
                reportMode === report ? 'bg-background-elevated text-action shadow-sm' : 'text-foreground-secondary hover:text-foreground'
              )}
            >
              {t(report ? 'report' : 'free')}
            </button>
          ))}
        </div>
      )}
      {(mode === 'outline' || mode === 'description') && (
        <Popover.Root>
          <Popover.Trigger className="control my-1 h-9 px-2 text-action">
            <Lightbulb size={16} />
            {t('example')}
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className="menu-surface w-80 max-w-[90vw] whitespace-pre-line p-4 text-sm leading-6 text-foreground-secondary"
              aria-label={t('example')} sideOffset={6} align="end" collisionPadding={12}
            >
              {t(mode + 'Example')}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}
