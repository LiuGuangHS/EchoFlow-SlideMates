import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalStorage } from 'usehooks-ts';
import useSWR from 'swr';
import { isAxiosError } from 'axios';
import { getElevenLabsVoices } from '@/api/endpoints';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { previewI18n } from './previewI18n';

const VIDEO_VOICE_OPTIONS = [
  { group: '中文', voices: [
    { id: 'zh-CN-XiaoxiaoNeural', label: '晓晓（女声）', lang: 'zh' },
    { id: 'zh-CN-YunxiNeural', label: '云希（男声）', lang: 'zh' },
    { id: 'zh-CN-YunjianNeural', label: '云健（男声）', lang: 'zh' },
    { id: 'zh-CN-XiaoyiNeural', label: '晓伊（女声）', lang: 'zh' },
  ]},
  { group: 'English', voices: [
    { id: 'en-US-JennyNeural', label: 'Jenny (Female)', lang: 'en' },
    { id: 'en-US-GuyNeural', label: 'Guy (Male)', lang: 'en' },
    { id: 'en-US-AriaNeural', label: 'Aria (Female)', lang: 'en' },
    { id: 'en-US-DavisNeural', label: 'Davis (Male)', lang: 'en' },
  ]},
  { group: '日本語', voices: [
    { id: 'ja-JP-NanamiNeural', label: 'Nanami（女声）', lang: 'ja' },
    { id: 'ja-JP-KeitaNeural', label: 'Keita（男声）', lang: 'ja' },
  ]},
];

export interface VoiceSettings {
  language: string;
  configured: boolean;
}

export function useVideoVoice(settings: VoiceSettings | null) {
  const t = useT(previewI18n);
  const { show } = useToast();
  const [voice, setVoice] = useState('zh-CN-XiaoxiaoNeural');
  const [speed, setSpeed] = useLocalStorage('videoSpeed', 1, {
    deserializer: raw => {
      const speed = Number(raw);
      return speed >= 0.7 && speed <= 1.2 ? speed : 1;
    },
  });
  const [elevenLabs, setElevenLabs] = useLocalStorage('elevenLabsEnabled', false, {
    deserializer: raw => raw === 'true',
  });
  const [voiceId, setVoiceId] = useLocalStorage('elevenLabsVoiceId', '', {
    // Voice IDs have always been stored as plain text.
    serializer: id => id, deserializer: raw => raw,
  });
  const targetLanguage = settings?.language.toLowerCase() || 'zh';
  useEffect(() => {
    if (settings && !settings.configured) setElevenLabs(false);
  }, [settings, setElevenLabs]);

  const { data: voices = [], isLoading: loadingVoices } = useSWR(
    elevenLabs && settings?.configured ? 'elevenlabs-voices' : null,
    async () => (await getElevenLabsVoices()).data?.voices || [],
    {
      shouldRetryOnError: false,
      revalidateOnFocus: false,
      onError(error) {
        const data = isAxiosError(error) ? error.response?.data : undefined;
        show({ type: 'error', message: data?.error?.message || data?.message || error.message || t('preview.videoVoicesLoadFailed') });
      },
    }
  );
  const matches = voices.filter(item => item.languages?.some(lang => lang.toLowerCase() === targetLanguage));
  const options = matches.length ? matches : voices;
  const chosenVoice = options.find(item => item.id === voiceId) || options[0];
  useEffect(() => {
    if (chosenVoice && chosenVoice.id !== voiceId) setVoiceId(chosenVoice.id);
  }, [chosenVoice, voiceId, setVoiceId]);

  const builtIn = VIDEO_VOICE_OPTIONS.flatMap(group => group.voices).find(item => item.id === voice);
  return {
    elevenLabs, setElevenLabs,
    fields: {
      voice, setVoice, chosenVoice, setVoiceId, elevenLabs, speed, setSpeed, options, loadingVoices,
      languageMismatch: voices.length > 0 && !matches.length,
    },
    selection: {
      voice: elevenLabs ? chosenVoice?.id : voice,
      language: elevenLabs ? targetLanguage : builtIn?.lang,
      speed,
    },
  };
}

export function VideoVoiceFields({
  voice, setVoice, chosenVoice, setVoiceId, elevenLabs, speed, setSpeed, options, loadingVoices, languageMismatch,
}: ReturnType<typeof useVideoVoice>['fields']) {
  const t = useT(previewI18n);
  const { i18n } = useTranslation();
  const en = i18n.language.startsWith('en');
  return (
    <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
      <label className="min-w-0">
        <span className="mb-1.5 block font-medium">{t('preview.videoVoiceLabel')}</span>
        {elevenLabs ? (
          <select
            className="field w-full" value={chosenVoice?.id || ''}
            onChange={event => setVoiceId(event.target.value)} disabled={loadingVoices || !options.length}
          >
            {loadingVoices && <option>{en ? 'Loading voices…' : '加载声音列表中…'}</option>}
            {!loadingVoices && !options.length && <option>{en ? 'No voices available' : '暂无可用声音'}</option>}
            {options.map(item => {
              const meta = [item.languages?.join(', '), item.accent].filter(Boolean).join(' · ');
              return <option key={item.id} value={item.id}>{meta ? item.name + ' (' + meta + ')' : item.name}</option>;
            })}
          </select>
        ) : (
          <select className="field w-full" value={voice} onChange={event => setVoice(event.target.value)}>
            {VIDEO_VOICE_OPTIONS.map(group => (
              <optgroup key={group.group} label={group.group}>
                {group.voices.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </optgroup>
            ))}
          </select>
        )}
        {elevenLabs && languageMismatch && (
          <span className="mt-1 block text-xs text-warning">
            {en ? 'No voices match the output language. Showing all voices.' : '没有匹配输出语言的音色，已显示全部音色。'}
          </span>
        )}
      </label>
      <label>
        <span className="flex items-center justify-between font-medium">
          {t('preview.videoSpeedLabel')}<span className="tabular-nums text-action">{speed.toFixed(2)}×</span>
        </span>
        <input
          type="range" min={0.7} max={1.2} step={0.05} value={speed} className="mt-2 block h-5 w-full"
          onChange={event => setSpeed(event.target.valueAsNumber)}
        />
        <span className="text-xs text-foreground-tertiary">{t('preview.videoSpeedHint')}</span>
      </label>
    </div>
  );
}
