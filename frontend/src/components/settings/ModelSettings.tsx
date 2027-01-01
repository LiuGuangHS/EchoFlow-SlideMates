import { Input } from '@/components/shared/Input';
import { useT } from '@/hooks/useT';
import type { Settings } from '@/types';
import { SettingsHint, SettingsSelect } from './SettingsField';
import {
  API_KEY_PROVIDERS, LAZYLLM_SOURCES, isImageModelSourceSelectable, isLazyllmVendor,
  type SettingsForm, type getAllProviderSources,
} from './settingsForm';
import { settingsI18n } from './settingsI18n';

type ModelKind = 'text' | 'image' | 'image_caption';

const modelNames = {
  text: 'textModel',
  image: 'imageModel',
  image_caption: 'imageCaptionModel',
};

interface VendorProps {
  settings: Settings | null;
  formData: SettingsForm;
  onVendorKey: (vendor: string, value: string) => void;
}

export function VendorKeyInput({ vendor, settings, formData, onVendorKey }: VendorProps & { vendor: string }) {
  const t = useT(settingsI18n);
  const label = LAZYLLM_SOURCES.find(source => source.value === vendor)?.label || vendor.toUpperCase();
  const length = settings?.lazyllm_api_keys_info?.[vendor] || 0;
  return (
    <div className="border-l-2 border-accent-300 pl-3">
      <Input
        type="password" value={formData.lazyllm_api_keys[vendor] || ''}
        label={t('settings.fields.vendorApiKey', { vendor: label })}
        placeholder={length > 0
          ? t('settings.fields.vendorApiKeySet', { length })
          : t('settings.fields.vendorApiKeyPlaceholder', { vendor: label })}
        onChange={event => onVendorKey(vendor, event.target.value)}
      />
      <SettingsHint>{t('settings.fields.vendorApiKeyDesc')}</SettingsHint>
    </div>
  );
}

export interface ModelProps extends VendorProps {
  providers: ReturnType<typeof getAllProviderSources>;
  onChange: (key: keyof SettingsForm, value: string) => void;
}

function ImageOptions({ formData, onChange }: Pick<ModelProps, 'formData' | 'onChange'>) {
  const t = useT(settingsI18n);
  const provider = formData.image_model_source || formData.ai_provider_format;
  const supportsProtocol = provider === 'openai' || provider === 'volcengine';
  const supportsQuality = (supportsProtocol || provider === 'codex') && /^(gpt-image|chatgpt-image)/i.test(formData.image_model);
  if (!supportsProtocol && !supportsQuality) return null;
  return (
    <div className="grid gap-4 border-l-2 border-accent-300 pl-3 sm:grid-cols-2">
      {supportsProtocol && (
        <SettingsSelect
          label={t('settings.fields.imageApiProtocol')} description={t('settings.fields.imageApiProtocolDesc')}
          data-testid="openai-image-api-protocol-select" value={formData.openai_image_api_protocol}
          onChange={event => onChange('openai_image_api_protocol', event.target.value)}
        >
          <option value="auto">{t('settings.fields.imageApiProtocolAuto')}</option>
          <option value="images">{t('settings.fields.imageApiProtocolImages')}</option>
          <option value="chat">{t('settings.fields.imageApiProtocolChat')}</option>
        </SettingsSelect>
      )}
      {supportsQuality && (
        <SettingsSelect
          label={t('settings.fields.imageQuality')} description={t('settings.fields.imageQualityDesc')}
          data-testid="openai-image-quality-select" value={formData.image_quality}
          onChange={event => onChange('image_quality', event.target.value)}
        >
          {['Auto', 'Low', 'Medium', 'High', 'Xhigh', 'Max'].map(quality => (
            <option key={quality} value={quality.toLowerCase()}>{t('settings.fields.imageQuality' + quality)}</option>
          ))}
        </SettingsSelect>
      )}
    </div>
  );
}

function ModelFields({ kind, settings, formData, providers, onChange, onVendorKey }: ModelProps & { kind: ModelKind }) {
  const t = useT(settingsI18n);
  const label = 'settings.fields.' + modelNames[kind];
  const modelKey = `${kind}_model` as const;
  const sourceKey = `${kind}_model_source` as const;
  const baseKey = `${kind}_api_base_url` as const;
  const apiKey = `${kind}_api_key` as const;
  const length = settings?.[`${kind}_api_key_length`] || 0;
  const source = formData[sourceKey];
  const image = kind === 'image';
  const options = image ? providers.filter(option => isImageModelSourceSelectable(option.value)) : providers;
  // Keep a saved source visible even after it loses image generation support.
  const unavailable = image && source && !options.some(option => option.value === source);

  return (
    <div role="group" aria-label={t(label)} className="grid min-w-0 gap-4 border-b border-border-secondary pb-5 last:border-b-0 last:pb-0">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <Input
            type="text" label={t(label)} placeholder={t(label + 'Placeholder')} value={formData[modelKey]}
            onChange={event => onChange(modelKey, event.target.value)}
          />
          <SettingsHint>{t(label + 'Desc')}</SettingsHint>
        </div>
        <div className="min-w-0">
          <SettingsSelect
            label={t(label + 'Source')} description={t('settings.fields.modelProviderDesc')}
            data-testid={sourceKey + '-select'} value={source}
            onChange={event => onChange(sourceKey, event.target.value)}
          >
            <option value="">{t('settings.fields.modelProviderPlaceholder')}</option>
            {options.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}{option.value === 'codex' && !settings?.openai_oauth_connected ? ' (' + t('settings.openaiOAuth.disconnected') + ')' : ''}
              </option>
            ))}
            {unavailable && (
              <option value={source}>
                {LAZYLLM_SOURCES.find(option => option.value === source)?.label || source} ({t('settings.fields.imageSourceUnavailable')})
              </option>
            )}
          </SettingsSelect>
          {image && source === 'sensenova' && (
            <p data-testid="sensenova-image-model-hint" className="mt-1 text-xs text-amber-700 dark:text-amber-300">
              {t('settings.fields.sensenovaImageHint')}
            </p>
          )}
        </div>
      </div>
      {API_KEY_PROVIDERS.has(source) && (
        <div className="grid gap-4 border-l-2 border-accent-300 pl-3 sm:grid-cols-2">
          <Input
            type="text" label={t('settings.fields.perModelApiBaseUrl')} value={formData[baseKey]}
            placeholder={t('settings.fields.perModelApiBaseUrlPlaceholder')}
            onChange={event => onChange(baseKey, event.target.value)}
          />
          <div>
            <Input
              type="password" label={t('settings.fields.perModelApiKey')} value={formData[apiKey]}
              placeholder={length > 0
                ? t('settings.fields.perModelApiKeySet', { length })
                : t('settings.fields.perModelApiKeyPlaceholder')}
              onChange={event => onChange(apiKey, event.target.value)}
            />
            <SettingsHint>{t('settings.fields.perModelApiKeyDesc')}</SettingsHint>
          </div>
        </div>
      )}
      {image && <ImageOptions formData={formData} onChange={onChange} />}
      {isLazyllmVendor(source) && (
        <VendorKeyInput vendor={source} settings={settings} formData={formData} onVendorKey={onVendorKey} />
      )}
    </div>
  );
}

export function ModelSettings(props: ModelProps) {
  return (
    <>
      <ModelFields kind="text" {...props} />
      <ModelFields kind="image" {...props} />
      <ModelFields kind="image_caption" {...props} />
    </>
  );
}
