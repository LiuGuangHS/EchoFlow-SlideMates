import { Sparkles } from 'lucide-react';
import type { ProjectSettings } from '@/components/preview/useProjectSettings';
import { Button } from '@/components/shared/Button';
import { CheckboxOption } from '@/components/shared/Checkbox';
import { RadioOptions } from '@/components/shared/RadioOption';
import { useT } from '@/hooks/useT';
import type { ExportExtractorMethod, ExportInpaintMethod } from '@/types';
import { SettingNote, SettingsActions } from './SettingsLayout';
import { projectSettingsI18n } from './projectSettingsI18n';

export function ProjectExportOptions({ settings }: { settings: ProjectSettings }) {
  const t = useT(projectSettingsI18n);
  const { exportOptions, change, saveExport, saving } = settings;
  const aiBadge = (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-action">
      <Sparkles size={13} />{t('projectSettings.usesAiModel')}
    </span>
  );

  return (
    <div className="space-y-6">
      <RadioOptions<ExportExtractorMethod>
        name="extractorMethod"
        label={t('projectSettings.extractorMethod')} description={t('projectSettings.extractorMethodDesc')}
        value={exportOptions.export_extractor_method} onChange={value => change({ export_extractor_method: value })}
        options={[
          { value: 'hybrid', label: t('projectSettings.extractorHybrid'), description: t('projectSettings.extractorHybridDesc') },
          { value: 'mineru', label: t('projectSettings.extractorMineru'), description: t('projectSettings.extractorMineruDesc') },
        ]}
      />
      <section className="space-y-3">
        <RadioOptions<ExportInpaintMethod>
          name="inpaintMethod"
          label={t('projectSettings.backgroundMethod')} description={t('projectSettings.backgroundMethodDesc')}
          value={exportOptions.export_inpaint_method} onChange={value => change({ export_inpaint_method: value })}
          options={[
            {
              value: 'hybrid', label: t('projectSettings.backgroundHybrid'),
              description: t('projectSettings.backgroundHybridDesc'), badge: aiBadge,
            },
            {
              value: 'generative', label: t('projectSettings.backgroundGenerative'),
              description: t('projectSettings.backgroundGenerativeDesc'), badge: aiBadge,
            },
            { value: 'baidu', label: t('projectSettings.backgroundBaidu'), description: t('projectSettings.backgroundBaiduDesc') },
          ]}
        />
        <SettingNote warning>{t('projectSettings.costTip')}</SettingNote>
      </section>
      <section className="space-y-3 border-t border-border-secondary pt-5">
        <CheckboxOption
          label={t('projectSettings.iconSubjectExtraction')} description={t('projectSettings.iconSubjectExtractionDesc')}
          checked={exportOptions.enable_icon_subject_extraction}
          onCheckedChange={checked => change({ enable_icon_subject_extraction: checked })}
        />
        <SettingNote>{t('projectSettings.iconSubjectExtractionTip')}</SettingNote>
      </section>
      <section className="space-y-3 border-t border-border-secondary pt-5">
        <h4 className="font-semibold">{t('projectSettings.errorHandling')}</h4>
        <CheckboxOption
          label={t('projectSettings.allowPartialResult')} description={t('projectSettings.allowPartialResultDesc')}
          checked={exportOptions.export_allow_partial} onCheckedChange={checked => change({ export_allow_partial: checked })}
        />
        {exportOptions.export_allow_partial && <SettingNote warning>{t('projectSettings.allowPartialResultWarning')}</SettingNote>}
      </section>
      <SettingsActions>
        <Button type="button" onClick={saveExport} disabled={!!saving} loading={saving === 'exportSettingsSaved'}>
          {t('projectSettings.saveExportSettings')}
        </Button>
      </SettingsActions>
    </div>
  );
}
