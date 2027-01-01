import { Key } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';
import { useT } from '@/hooks/useT';
import { VendorKeyInput, type ModelProps } from './ModelSettings';
import { SettingsApiGuidance } from './SettingsApiGuidance';
import { SettingsHint } from './SettingsField';
import { SettingsSection } from './SettingsLayout';
import { SettingsProviderPicker } from './SettingsProviderPicker';
import { VOLCENGINE_AGENTPLANS_BASE_URL } from './providerConfig';
import { API_KEY_PROVIDERS, isLazyllmVendor } from './settingsForm';
import { settingsI18n } from './settingsI18n';

export function ProviderSettings({ formData, providers, settings, onChange, onVendorKey, onApply }: ModelProps & {
  onApply: () => void;
}) {
  const t = useT(settingsI18n);
  const provider = formData.ai_provider_format;
  const [gemini, openai, volcengine, ...others] = providers;
  const warnEndpoint = provider === 'volcengine' && formData.api_base_url
    && formData.api_base_url !== VOLCENGINE_AGENTPLANS_BASE_URL;
  return (
    <SettingsSection
      id="apiConfig" title={t('settings.sections.apiConfig')} description={t('settings.sections.apiConfigDesc')}
      icon={<Key size={20} />} testId="global-api-config-section"
    >
      <div>
        <SettingsProviderPicker
          providers={[gemini, volcengine, openai, ...others]} value={provider}
          onChange={value => onChange('ai_provider_format', value)}
        />
        <SettingsHint>{t('settings.fields.aiProviderFormatDesc')}</SettingsHint>
        {provider === 'sensenova' && (
          <p data-testid="sensenova-global-image-hint" className="mt-1 text-xs text-amber-700 dark:text-amber-300">
            {t('settings.fields.sensenovaImageHint')}
          </p>
        )}
      </div>
      {API_KEY_PROVIDERS.has(provider) && (
        <div className="grid gap-4 border-l-2 border-accent-300 pl-3 sm:grid-cols-2">
          <div>
            <Input
              label={t('settings.fields.apiBaseUrl')} type="text"
              placeholder={t('settings.fields.apiBaseUrlPlaceholder')} value={formData.api_base_url}
              onChange={event => onChange('api_base_url', event.target.value)}
            />
            <SettingsHint>{t('settings.fields.apiBaseUrlDesc')}</SettingsHint>
          </div>
          <div>
            <Input
              label={t('settings.fields.apiKey')} type="password" value={formData.api_key}
              placeholder={settings?.api_key_length
                ? t('settings.fields.apiKeySet', { length: settings.api_key_length })
                : t('settings.fields.apiKeyPlaceholder')}
              onChange={event => onChange('api_key', event.target.value)}
            />
            <SettingsHint>{t('settings.fields.apiKeyDesc')}</SettingsHint>
          </div>
          {warnEndpoint && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950/40 sm:col-span-2">
              <p className="min-w-40 flex-1 text-xs text-amber-800 dark:text-amber-200">{t('settings.fields.volcengineBaseUrlHint')}</p>
              <Button size="sm" variant="secondary" onClick={() => onChange('api_base_url', VOLCENGINE_AGENTPLANS_BASE_URL)}>
                {t('settings.fields.volcengineBaseUrlReset')}
              </Button>
            </div>
          )}
        </div>
      )}
      {isLazyllmVendor(provider) && (
        <VendorKeyInput vendor={provider} formData={formData} settings={settings} onVendorKey={onVendorKey} />
      )}
      <SettingsApiGuidance provider={provider} onApply={onApply} />
    </SettingsSection>
  );
}
