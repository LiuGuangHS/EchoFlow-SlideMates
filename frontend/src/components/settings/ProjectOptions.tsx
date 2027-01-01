import type { ProjectSettings } from '@/components/preview/useProjectSettings';
import { AspectRatioOptions } from '@/components/shared/AspectRatioPicker';
import { Button } from '@/components/shared/Button';
import { HelpTip } from '@/components/shared/HelpTip';
import { Textarea } from '@/components/shared/Textarea';
import { TextStyleSelector } from '@/components/shared/TextStyleSelector';
import { useT } from '@/hooks/useT';
import { SettingNote, SettingsRow } from './SettingsLayout';
import { projectSettingsI18n } from './projectSettingsI18n';

interface ProjectOptionsProps {
  settings: ProjectSettings;
  sourceContent: string;
}

export function ProjectOptions({ settings, sourceContent }: ProjectOptionsProps) {
  const t = useT(projectSettingsI18n);
  const { ratio, requirements, style, hasImages, saving, change } = settings;
  const saveButton = { variant: 'secondary', size: 'sm', disabled: !!saving } as const;

  return (
    <>
      <SettingsRow
        title={(
          <span className="flex items-center gap-2">
            {t('projectSettings.aspectRatio')}
            <HelpTip label={t('projectSettings.aspectRatioHelp')}>{t('projectSettings.aspectRatioHelp')}</HelpTip>
          </span>
        )}
        description={t(hasImages ? 'projectSettings.aspectRatioLocked' : 'projectSettings.aspectRatioDesc')}
        action={!hasImages && (
          <Button {...saveButton} onClick={settings.saveRatio} loading={saving === 'aspectRatioSaved'}>
            {t('common.save')}
          </Button>
        )}
      >
        <AspectRatioOptions value={ratio} disabled={hasImages} onChange={value => change({ image_aspect_ratio: value })} />
      </SettingsRow>
      <SettingsRow
        title={t('projectSettings.extraRequirements')} description={t('projectSettings.extraRequirementsDesc')}
        action={(
          <Button {...saveButton} onClick={settings.saveRequirements} loading={saving === 'extraRequirementsSaved'}>
            {t('projectSettings.saveExtraRequirements')}
          </Button>
        )}
      >
        <Textarea
          aria-label={t('projectSettings.extraRequirements')}
          value={requirements} onChange={event => change({ extra_requirements: event.target.value })}
          placeholder={t('projectSettings.extraRequirementsPlaceholder')} rows={4} className="text-sm"
        />
      </SettingsRow>
      <SettingsRow
        title={t('projectSettings.styleDescription')} description={t('projectSettings.styleDescriptionDesc')}
        action={(
          <Button {...saveButton} onClick={() => settings.saveStyle()} loading={saving === 'styleDescSaved'}>
            {t('projectSettings.saveStyleDescription')}
          </Button>
        )}
      >
        <TextStyleSelector value={style} onChange={value => change({ template_style: value })} sourceContent={sourceContent} />
        <SettingNote>{t('projectSettings.styleTip')}</SettingNote>
      </SettingsRow>
    </>
  );
}
