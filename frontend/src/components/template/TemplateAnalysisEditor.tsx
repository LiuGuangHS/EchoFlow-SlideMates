import React, { useState } from 'react';
import { RefreshCw, Save, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import { Input } from '@/components/shared/Input';
import { Textarea } from '@/components/shared/Textarea';
import type { TemplateAsset, TemplateAnalysis, TemplateRegion } from '@/types';

const i18n = {
  zh: {
    tae: {
      role: '模板角色',
      layout: '布局结构',
      capacity: '内容容量',
      textRegions: '文本区域',
      imageRegions: '图片区域',
      density: '视觉密度',
      keywords: '风格关键词',
      palette: '配色',
      notes: '备注',
      low: '低',
      medium: '中',
      high: '高',
      save: '保存',
      saving: '保存中…',
      reanalyze: '重新解析',
      failedHint: '解析失败，可重新解析或手动填写',
      regionName: '名称',
      regionPosition: '位置',
      regionSize: '尺寸',
      addRegion: '添加区域',
      remove: '删除',
      commaHint: '逗号分隔',
    },
  },
  en: {
    tae: {
      role: 'Template role',
      layout: 'Layout structure',
      capacity: 'Content capacity',
      textRegions: 'Text regions',
      imageRegions: 'Image regions',
      density: 'Visual density',
      keywords: 'Style keywords',
      palette: 'Color palette',
      notes: 'Notes',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      save: 'Save',
      saving: 'Saving…',
      reanalyze: 'Re-analyze',
      failedHint: 'Analysis failed, re-analyze or fill in manually',
      regionName: 'Name',
      regionPosition: 'Position',
      regionSize: 'Size',
      addRegion: 'Add region',
      remove: 'Remove',
      commaHint: 'comma separated',
    },
  },
};

const emptyAnalysis: TemplateAnalysis = {
  template_role: '',
  layout_structure: '',
  content_capacity: 'medium',
  text_regions: [],
  image_regions: [],
  visual_density: 'medium',
  style_keywords: [],
  color_palette: [],
  notes: '',
};

// Merge with defaults so a partial analysis_json (e.g. an LLM response missing
// text_regions/image_regions) can't leave array fields undefined and crash the
// render via draft[field].map().
const withDefaults = (a?: TemplateAnalysis | null): TemplateAnalysis => ({
  ...emptyAnalysis,
  ...(a ?? {}),
  text_regions: a?.text_regions ?? [],
  image_regions: a?.image_regions ?? [],
});

export interface TemplateAnalysisEditorProps {
  asset: TemplateAsset;
  onSave: (analysis: TemplateAnalysis, notes: string) => Promise<void> | void;
  onReanalyze: () => Promise<void> | void;
}

export const TemplateAnalysisEditor: React.FC<TemplateAnalysisEditorProps> = ({
  asset,
  onSave,
  onReanalyze,
}) => {
  const t = useT(i18n);
  const failed = asset.analysis_status === 'failed';
  const [draft, setDraft] = useState<TemplateAnalysis>(withDefaults(asset.analysis_json));
  const [notes, setNotes] = useState<string>(asset.analysis_notes ?? '');
  // Keep keywords/palette as raw text while editing so trailing commas and
  // in-progress entries aren't stripped on every keystroke; parse on save.
  const [keywordsText, setKeywordsText] = useState<string>(
    (asset.analysis_json?.style_keywords ?? []).join(', ')
  );
  const [paletteText, setPaletteText] = useState<string>(
    (asset.analysis_json?.color_palette ?? []).join(', ')
  );
  const [saving, setSaving] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);

  // Re-sync local editor state only when a different asset is selected or this
  // asset's analysis status actually changes (e.g. a re-analyze completes).
  // Depending on analysis_json/notes object refs would re-fire on every
  // background poll of *other* templates and clobber the user's unsaved edits.
  React.useEffect(() => {
    const next = withDefaults(asset.analysis_json);
    setDraft(next);
    setNotes(asset.analysis_notes ?? '');
    setKeywordsText((next.style_keywords ?? []).join(', '));
    setPaletteText((next.color_palette ?? []).join(', '));
  }, [asset.id, asset.analysis_status]);

  const levelOptions: TemplateAnalysis['content_capacity'][] = ['low', 'medium', 'high'];

  const updateField = <K extends keyof TemplateAnalysis>(key: K, value: TemplateAnalysis[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const updateRegion = (
    field: 'text_regions' | 'image_regions',
    idx: number,
    key: keyof TemplateRegion,
    value: string
  ) =>
    setDraft((prev) => {
      const next = [...prev[field]];
      next[idx] = { ...next[idx], [key]: value };
      return { ...prev, [field]: next };
    });

  const addRegion = (field: 'text_regions' | 'image_regions') =>
    setDraft((prev) => ({
      ...prev,
      [field]: [...prev[field], { name: '', position: '', size: '' }],
    }));

  const removeRegion = (field: 'text_regions' | 'image_regions', idx: number) =>
    setDraft((prev) => ({ ...prev, [field]: prev[field].filter((_, i) => i !== idx) }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const finalDraft: TemplateAnalysis = {
        ...draft,
        style_keywords: keywordsText.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
        color_palette: paletteText.split(/[,，]/).map((s) => s.trim()).filter(Boolean),
      };
      await onSave(finalDraft, notes);
    } finally {
      setSaving(false);
    }
  };

  const handleReanalyze = async () => {
    setReanalyzing(true);
    try {
      await onReanalyze();
    } finally {
      setReanalyzing(false);
    }
  };

  const analyzing = reanalyzing || asset.analysis_status === 'pending' || asset.analysis_status === 'processing';
  const regionFields = [
    ['name', 'tae.regionName'], ['position', 'tae.regionPosition'], ['size', 'tae.regionSize'],
  ] as const;

  return (
    <div className="space-y-4 p-1">
      {failed && (
        <div className="flex items-center gap-2 text-sm text-error">
          <AlertTriangle size={16} /><span>{t('tae.failedHint')}</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          label={t('tae.role')} value={draft.template_role}
          onChange={event => updateField('template_role', event.target.value)}
        />
        <Input
          label={t('tae.layout')} value={draft.layout_structure}
          onChange={event => updateField('layout_structure', event.target.value)}
        />
        {(['content_capacity', 'visual_density'] as const).map(field => (
          <label key={field} className="space-y-2 text-sm font-medium text-foreground-secondary">
            <span>{t(field === 'content_capacity' ? 'tae.capacity' : 'tae.density')}</span>
            <select
              className="field block h-10 w-full" value={draft[field]}
              onChange={event => updateField(field, event.target.value as TemplateAnalysis[typeof field])}
            >
              {levelOptions.map(level => <option key={level} value={level}>{t('tae.' + level)}</option>)}
            </select>
          </label>
        ))}
      </div>
      {(['text_regions', 'image_regions'] as const).map(field => (
        <fieldset key={field} className="min-w-0 space-y-2 border-t border-border-secondary">
          <legend className="pr-3 text-sm font-medium text-foreground-secondary">
            {t(field === 'text_regions' ? 'tae.textRegions' : 'tae.imageRegions')}
          </legend>
          {draft[field].map((region, index) => (
            <div key={index} className="grid grid-cols-[repeat(3,minmax(0,1fr))_auto] items-center gap-2">
              {regionFields.map(([key, label]) => (
                <input
                  key={key} className="field w-full px-2 text-xs" placeholder={t(label)} aria-label={t(label)}
                  value={region[key]} onChange={event => updateRegion(field, index, key, event.target.value)}
                />
              ))}
              <button type="button" className="text-xs text-error" onClick={() => removeRegion(field, index)}>
                {t('tae.remove')}
              </button>
            </div>
          ))}
          <button type="button" className="min-h-8 text-sm text-action hover:underline" onClick={() => addRegion(field)}>
            + {t('tae.addRegion')}
          </button>
        </fieldset>
      ))}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          label={t('tae.keywords') + ' (' + t('tae.commaHint') + ')'}
          value={keywordsText} onChange={event => setKeywordsText(event.target.value)}
        />
        <Input
          label={t('tae.palette') + ' (' + t('tae.commaHint') + ')'}
          value={paletteText} onChange={event => setPaletteText(event.target.value)}
        />
      </div>
      <Textarea
        label={t('tae.notes')} className="min-h-16" rows={2}
        value={notes} onChange={event => setNotes(event.target.value)}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="secondary" size="sm" icon={<RefreshCw size={14} />}
          loading={analyzing} disabled={saving} onClick={handleReanalyze}
        >
          {t('tae.reanalyze')}
        </Button>
        <Button size="sm" icon={<Save size={14} />} loading={saving} onClick={handleSave}>
          {t(saving ? 'tae.saving' : 'tae.save')}
        </Button>
      </div>
    </div>
  );
};

export default TemplateAnalysisEditor;
