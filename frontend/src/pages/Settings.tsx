import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { Save, RotateCcw, FileText } from 'lucide-react';
import { getSettings, resetSettings, updateSettings } from '@/api/endpoints';
import { DataStorageSettings } from '@/components/settings/DataStorageSettings';
import { ModelSettings } from '@/components/settings/ModelSettings';
import { ProviderSettings } from '@/components/settings/ProviderSettings';
import { SettingsAbout } from '@/components/settings/SettingsAbout';
import { SettingsField } from '@/components/settings/SettingsField';
import { SettingsAdvanced, SettingsSection, SettingsActions } from '@/components/settings/SettingsLayout';
import { SettingsOAuth } from '@/components/settings/SettingsOAuth';
import { SettingsPageFrame } from '@/components/settings/SettingsPageFrame';
import { SettingsServices } from '@/components/settings/SettingsServices';
import { applyRecommendedModels, isProviderField, updateSettingsField } from '@/components/settings/providerConfig';
import {
  clearSavedSecrets, formDataFromSettings, getAllProviderSources, initialFormData, settingsPayload, type SettingsForm,
} from '@/components/settings/settingsForm';
import { settingsI18n } from '@/components/settings/settingsI18n';
import { getSettingsSections, type FieldConfig, type SectionConfig } from '@/components/settings/settingsSections';
import { useSettingsOAuth } from '@/components/settings/useSettingsOAuth';
import { Button, Loading, Modal, useToast, useConfirm } from '@/components/shared';
import { useT } from '@/hooks/useT';
import type { Settings as SettingsType } from '@/types';
import { isDesktop } from '@/utils';

export { SettingsAbout };

export function Settings({ standalone = false }: { standalone?: boolean }) {
  const t = useT(settingsI18n);
  const { i18n } = useTranslation();
  const { show } = useToast();
  const { confirm, ConfirmDialog } = useConfirm();
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const settingsSections = getSettingsSections(t);
  const auth = useSettingsOAuth(updateConnection);

  function updateConnection(connected: boolean, accountId: string | null) {
    setSettings(prev => prev && {
      ...prev, openai_oauth_connected: connected, openai_oauth_account_id: accountId,
    });
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getSettings().then(({ data }) => {
      if (cancelled || !data) return;
      setSettings(data);
      setFormData(formDataFromSettings(data));
    }).catch(error => {
      if (!cancelled) console.error('Failed to load settings', error);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [retry]);

  useEffect(() => {
    if (settings) {
      try {
        sessionStorage.setItem('banana-settings', JSON.stringify(settings));
      } catch (error) {
        console.warn('Failed to persist settings in sessionStorage:', error);
      }
    }
  }, [settings]);

  async function save(reset = false) {
    if (isSaving) return;
    setIsSaving(true);
    try {
      const { data } = await (reset ? resetSettings() : updateSettings(settingsPayload(formData)));
      if (!data) throw new Error(t('settings.messages.unknownError'));
      setSettings(data);
      if (reset) {
        setFormData(formDataFromSettings(data));
        show({ message: t('settings.messages.resetSuccess'), type: 'success' });
      } else {
        setFormData(current => clearSavedSecrets(current, formData));
        show({ message: t('settings.messages.saveSuccess'), type: 'success' });
        show({ message: t('settings.messages.testServiceTip'), type: 'info' });
      }
    } catch (error) {
      const reason = isAxiosError(error) && error.response?.data?.error?.message;
      const detail = reason || (error instanceof Error && error.message) || t('settings.messages.unknownError');
      const message = reset ? t('settings.messages.resetFailed') : t('settings.messages.saveFailed');
      show({ message: message + ' · ' + detail, type: 'error' });
    } finally {
      setIsSaving(false);
    }
  }

  function handleReset() {
    confirm(t('settings.messages.resetConfirm'), () => save(true), {
      title: t('settings.messages.resetTitle'),
      confirmText: t('settings.messages.resetConfirmBtn'),
      cancelText: t('settings.messages.resetCancelBtn'),
      variant: 'warning',
    });
  }

  function handleFieldChange(key: keyof SettingsForm, value: string | number | boolean) {
    const apply = () => setFormData(prev => updateSettingsField(prev, key, value));
    if (value === 'codex' && isProviderField(key) && !settings?.openai_oauth_connected) {
      auth.askForLogin(apply);
      return;
    }
    apply();
  }

  const renderField = (field: FieldConfig) => <SettingsField
    key={field.key} field={field} value={formData[field.key] as string | number | boolean}
    placeholder={field.sensitiveField && settings && field.lengthKey && (settings[field.lengthKey] as number) > 0
      ? t('settings.fields.apiKeySet', { length: settings[field.lengthKey] as number }) : field.placeholder || ''}
    isDisabled={(field.key === 'text_thinking_budget' && !formData.enable_text_reasoning)
      || (field.key === 'image_thinking_budget' && !formData.enable_image_reasoning)}
    onChange={value => handleFieldChange(field.key, value)} t={t}
  />;

  function changeVendorKey(vendor: string, value: string) {
    setFormData(previous => ({
      ...previous,
      lazyllm_api_keys: { ...previous.lazyllm_api_keys, [vendor]: value },
    }));
  }

  const renderSection = (section: SectionConfig) => (
    <SettingsSection
      key={section.id}
      id={section.id}
      title={t('settings.sections.' + section.id)}
      icon={section.icon}
      nested={section.advanced}
    >
      {section.fields.map(renderField)}
    </SettingsSection>
  );

  if (loading) {
    return <div className="flex justify-center py-12"><Loading message={t('common.loading')} /></div>;
  }
  if (!settings) {
    return (
      <div className="grid justify-items-center gap-4 py-12">
        {standalone && <h1 className="text-2xl font-semibold">{t('settings.title')}</h1>}
        <p role="alert" className="text-sm text-foreground-secondary">{t('settings.messages.loadFailed')}</p>
        <Button onClick={() => setRetry(value => value + 1)}>{t('common.retry')}</Button>
      </div>
    );
  }

  const providerProps = {
    settings, formData, providers: getAllProviderSources(i18n.language.startsWith('zh')),
    onChange: handleFieldChange, onVendorKey: changeVendorKey,
  };
  const account = <SettingsOAuth settings={settings} auth={auth} />;
  const content = (
    <>
      {ConfirmDialog}
      <Modal isOpen={auth.dialogOpen} title={t('settings.openaiOAuth.title')} onClose={auth.close}>
        {account}
      </Modal>
      <div className="space-y-5">
        <ProviderSettings {...providerProps} onApply={() => setFormData(applyRecommendedModels)} />
        <SettingsSection id="modelConfig" title={t('settings.sections.modelConfig')} icon={<FileText size={20} />}>
          <ModelSettings {...providerProps} />
        </SettingsSection>
        {settingsSections.filter(section => !section.advanced).map(renderSection)}
        <SettingsAdvanced open={advancedOpen} onToggle={setAdvancedOpen} label={t('settings.sections.advancedSettings')}>
          {isDesktop && <DataStorageSettings />}
          {!auth.dialogOpen && account}
          {settingsSections.filter(section => section.advanced).map(renderSection)}
        </SettingsAdvanced>
        <SettingsServices formData={formData} onDisconnect={() => updateConnection(false, null)} />
        <SettingsAbout t={t} />
        <SettingsActions>
          <Button variant="secondary" icon={<RotateCcw size={18} />} onClick={handleReset} disabled={isSaving}>
            {t('settings.actions.resetToDefault')}
          </Button>
          <Button icon={<Save size={18} />} onClick={() => save()} loading={isSaving}>
            {isSaving ? t('settings.actions.saving') : t('settings.actions.save')}
          </Button>
        </SettingsActions>
      </div>
    </>
  );
  if (!standalone) return content;
  return <SettingsPageFrame openAdvanced={() => setAdvancedOpen(true)}>{content}</SettingsPageFrame>;
}

export const SettingsPage = () => <Settings standalone />;
