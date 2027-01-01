import { RefreshCw } from 'lucide-react';
import { cn } from '@/utils';

export type ReportFields = {
  topic: string; purpose: string; audience: string; style: string;
  pages: string; points: string; requirements: string;
};
export const emptyReport: ReportFields = {
  topic: '', purpose: '', audience: '', style: '', pages: '', points: '', requirements: '',
};
const labels = {
  zh: { topic: '主题（必填）', purpose: '用途', audience: '目标受众', style: '视觉风格', pages: '预计页数', points: '内容要点', requirements: '补充要求' },
  en: { topic: 'Topic (required)', purpose: 'Purpose', audience: 'Audience', style: 'Visual style', pages: 'Expected slides', points: 'Key points', requirements: 'Additional requirements' },
};
const presets = {
  zh: [
    ['周报/月报', '汇报本期工作进展', '团队成员', '简洁清晰', '8'],
    ['项目汇报', '汇报项目阶段成果', '项目相关方', '专业简洁', '10'],
    ['产品介绍', '介绍产品及其价值', '潜在用户', '清晰直观', '10'],
    ['培训课件', '讲解知识与实践方法', '培训学员', '易读易懂', '15'],
    ['自定义', '', '', '', ''],
  ],
  en: [
    ['Weekly / monthly report', 'Report progress this period', 'Team members', 'Clear and concise', '8'],
    ['Project update', 'Present project milestones', 'Project stakeholders', 'Professional and concise', '10'],
    ['Product introduction', 'Introduce the product and its value', 'Potential users', 'Clear and visual', '10'],
    ['Training', 'Explain concepts and practical methods', 'Learners', 'Easy to follow', '15'],
    ['Custom', '', '', '', ''],
  ],
};
export function buildReportPrompt(fields: ReportFields, zh: boolean): string {
  const names = labels[zh ? 'zh' : 'en'];
  return (Object.keys(fields) as (keyof ReportFields)[])
    .filter(key => fields[key].trim())
    .map(key => `${names[key]}: ${fields[key].trim()}`).join('\n');
}
export function applyReportPreset(fields: ReportFields, index: number, zh: boolean): ReportFields {
  const [, purpose, audience, style, pages] = presets[zh ? 'zh' : 'en'][index];
  return { ...fields, purpose: fields.purpose || purpose, audience: fields.audience || audience,
    style: fields.style || style, pages: fields.pages || pages };
}

const shortFields = ['purpose', 'audience', 'style'] as const;
const longFields = ['points', 'requirements'] as const;

interface ReportFormProps {
  fields: ReportFields;
  onChange: (fields: ReportFields) => void;
  onRebuild: () => void;
  zh: boolean;
  disabled: boolean;
  manuallyEdited: boolean;
}

export function ReportForm({ fields, onChange, onRebuild, zh, disabled, manuallyEdited }: ReportFormProps) {
  const language = zh ? 'zh' : 'en';
  const names = labels[language];
  const fieldClass = 'flex min-w-0 flex-col gap-1.5 text-[13px] font-medium text-foreground-secondary';
  const update = (field: keyof ReportFields, value: string) => onChange({ ...fields, [field]: value });

  return (
    <fieldset disabled={disabled} className="min-w-0 pt-4 sm:pt-5" data-testid="report-form">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-6 sm:gap-y-4">
        <label className={cn(fieldClass, 'col-span-2 sm:col-span-3')}>
          {names.topic}
          <input
            className="field w-full" type="text" required value={fields.topic}
            onChange={event => update('topic', event.target.value)}
            placeholder={zh ? '例如，第四季度项目复盘' : 'For example, Q4 project review'}
          />
        </label>
        <label className={cn(fieldClass, 'sm:col-span-2')}>
          {zh ? '场景预设' : 'Scenario'}
          <select
            className="field h-10 w-full px-2 sm:px-3" defaultValue=""
            onChange={event => onChange(applyReportPreset(fields, Number(event.target.value), zh))}
          >
            <option value="" disabled>{zh ? '选择场景' : 'Choose a scenario'}</option>
            {presets[language].map(([name], index) => <option key={name} value={index}>{name}</option>)}
          </select>
        </label>
        <label className={fieldClass}>
          {names.pages}
          <input
            type="number" className="field h-10 w-full" value={fields.pages} min={1}
            onChange={event => update('pages', event.target.value)}
          />
        </label>
        {shortFields.map(key => (
          <label key={key} className={cn(fieldClass, 'sm:col-span-2', key === 'style' && 'col-span-2')}>
            {names[key]}
            <input type="text" value={fields[key]} className="field w-full" onChange={event => update(key, event.target.value)} />
          </label>
        ))}
        {longFields.map(key => (
          <label key={key} className={cn(fieldClass, 'col-span-2 sm:col-span-3')}>
            {names[key]}
            <textarea className="field w-full resize-y" rows={2} value={fields[key]} onChange={event => update(key, event.target.value)} />
          </label>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-secondary pt-3">
        <span className="font-semibold">{zh ? '生成要求' : 'Prompt'}</span>
        {!fields.topic.trim() && (
          <span className="text-xs text-foreground-tertiary">{zh ? '请填写主题后继续' : 'Enter a topic to continue'}</span>
        )}
        {manuallyEdited && (
          <>
            <span className="text-xs text-foreground-secondary">{zh ? '已手动编辑，表单修改需要重新应用' : 'Manually edited. Reapply to use updated fields.'}</span>
            <button type="button" className="control ml-auto h-8 gap-1.5 px-2 text-[13px] text-action" onClick={onRebuild}>
              <RefreshCw size={14} />{zh ? '重新应用表单' : 'Reapply fields'}
            </button>
          </>
        )}
      </div>
    </fieldset>
  );
}
