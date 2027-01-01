import { useState } from 'react';
import { useTimeout } from 'usehooks-ts';
import { isAxiosError } from 'axios';
import { Activity, Lightbulb } from 'lucide-react';
import useSWR from 'swr';
import useSWRMutation from 'swr/mutation';
import * as api from '@/api/endpoints';
import { Button } from '@/components/shared/Button';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { SettingsSection, SettingsRow } from './SettingsLayout';
import type { SettingsForm } from './settingsForm';
import { settingsI18n } from './settingsI18n';

const services = {
  baiduOcr: 'testBaiduOcr',
  textModel: 'testTextModel',
  captionModel: 'testCaptionModel',
  baiduInpaint: 'testBaiduInpaint',
  imageModel: 'testImageModel',
  mineruPdf: 'testMineruPdf',
} as const;

const overrideFields = [
  'api_key', 'api_base_url', 'ai_provider_format', 'text_model', 'image_model', 'image_caption_model',
  'mineru_api_base', 'mineru_token', 'baidu_api_key', 'image_resolution', 'image_quality',
  'text_api_key', 'text_api_base_url', 'image_api_key', 'image_api_base_url',
  'image_caption_api_key', 'image_caption_api_base_url', 'openai_image_api_protocol',
  'enable_text_reasoning', 'text_max_output_tokens', 'text_thinking_budget',
  'enable_image_reasoning', 'image_thinking_budget',
] satisfies (keyof api.TestSettingsOverride)[];

function testOverrides(form: SettingsForm): api.TestSettingsOverride {
  const fields = overrideFields.filter(key => form[key] !== '').map(key => [key, form[key]]);
  // Empty model sources explicitly request the global provider even if an override was saved.
  return {
    ...Object.fromEntries(fields),
    text_model_source: form.text_model_source,
    image_model_source: form.image_model_source,
    image_caption_model_source: form.image_caption_model_source,
  };
}

type Service = keyof typeof services;
type TestStatus = NonNullable<Awaited<ReturnType<typeof api.getTestStatus>>['data']>;
type Feedback = { type: 'success' | 'error'; message: string; detail?: string };
interface ServiceProps {
  formData: SettingsForm;
  onDisconnect: () => void;
}

function resultDetail(result: TestStatus['result'], t: ReturnType<typeof useT>) {
  if (!result) return '';
  const key = 'settings.serviceTest.results.';
  if (result.recognized_text) return t(key + 'recognizedText', { text: result.recognized_text });
  if (result.reply) return t(key + 'modelReply', { reply: result.reply });
  if (result.caption) return t(key + 'captionDesc', { caption: result.caption });
  if (result.image_size) return t(key + 'imageSize', { width: result.image_size[0], height: result.image_size[1] });
  if (result.content_preview) return t(key + 'parsePreview', { preview: result.content_preview });
  return result.message || '';
}

function ServiceTest({ service, formData, onDisconnect }: ServiceProps & { service: Service }) {
  const t = useT(settingsI18n);
  const { show } = useToast();
  const [taskId, setTaskId] = useState<string>();
  const [feedback, setFeedback] = useState<Feedback>();
  const failure = t('settings.serviceTest.testFailed');
  const timeout = t('settings.serviceTest.testTimeout');

  function fail(error: unknown) {
    const reason = isAxiosError(error) ? error.response?.data?.error?.message : undefined;
    const message = reason || (error instanceof Error && error.message) || failure;
    setTaskId(undefined);
    setFeedback({ type: 'error', message });
    show({ type: 'error', message: message === failure ? message : failure + ' · ' + message });
  }

  const { trigger, isMutating } = useSWRMutation(['start-service-test', service], async () => {
    const { data } = await api[services[service]](testOverrides(formData));
    if (!data?.task_id) throw new Error(failure);
    return data.task_id;
  }, { onSuccess: setTaskId, onError: fail, throwOnError: false });

  useSWR(taskId ? ['service-test', taskId] : null, async ([, id]) => {
    const { data } = await api.getTestStatus(id);
    if (!data) throw new Error(failure);
    return data;
  }, {
    refreshInterval: 2000, revalidateOnMount: false, revalidateOnFocus: false, shouldRetryOnError: false,
    onError: fail,
    onSuccess(data) {
      if (data.status === 'FAILED') {
        if (data.openai_oauth_disconnected) onDisconnect();
        fail(new Error(data.error || failure));
      } else if (data.status === 'COMPLETED') {
        const message = data.message || t('settings.messages.testSuccess');
        setTaskId(undefined);
        setFeedback({ type: 'success', message, detail: resultDetail(data.result, t) });
        show({ type: 'success', message });
      }
    },
  });

  useTimeout(() => {
    setTaskId(undefined);
    setFeedback({ type: 'error', message: timeout });
    show({ type: 'error', message: timeout });
  }, taskId ? 600_000 : null);

  const busy = isMutating || !!taskId;
  const label = 'settings.serviceTest.tests.' + service;
  return (
    <SettingsRow
      title={t(label + '.title')} description={t(label + '.description')}
      action={
        <Button size="sm" variant="secondary" loading={busy} onClick={() => {
          setFeedback(undefined);
          void trigger();
        }}>
          {busy ? t('settings.serviceTest.testing') : t('settings.serviceTest.startTest')}
        </Button>
      }
    >
      {feedback && (
        <p role="status" className={feedback.type === 'success'
          ? 'break-words text-sm text-emerald-700 dark:text-emerald-300'
          : 'break-words text-sm text-rose-700 dark:text-rose-300'}>
          {feedback.message}{feedback.detail && '｜' + feedback.detail}
        </p>
      )}
    </SettingsRow>
  );
}

export function SettingsServices(props: ServiceProps) {
  const t = useT(settingsI18n);
  return (
    <SettingsSection
      id="serviceTest" title={t('settings.serviceTest.title')}
      description={t('settings.serviceTest.description')} icon={<Activity size={20} />}
    >
      <p className="flex items-start gap-2 rounded-lg bg-background-tertiary p-3 text-sm text-foreground-secondary">
        <Lightbulb size={16} className="mt-0.5 shrink-0 text-action" />
        {t('settings.serviceTest.tip')}
      </p>
      <div>
        {(Object.keys(services) as Service[]).map(service => (
          <ServiceTest key={service} service={service} {...props} />
        ))}
      </div>
    </SettingsSection>
  );
}
