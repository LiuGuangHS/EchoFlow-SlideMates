import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import * as Collapsible from '@radix-ui/react-collapsible';
import { ChevronDown } from 'lucide-react';
import { Input } from '@/components/shared/Input';
import { Checkbox } from '@/components/shared/Checkbox';
import { HelpTip } from '@/components/shared/HelpTip';
import { Modal } from '@/components/shared/Modal';
import { useT } from '@/hooks/useT';
import type { NarrationConfig } from '@/types';
import { ExportActions } from './ExportActions';
import { previewI18n } from './previewI18n';
import type { ExportRequest } from './useSlideExport';
import { VideoVoiceFields, useVideoVoice, type VoiceSettings } from './VideoVoiceFields';

export type { VoiceSettings } from './VideoVoiceFields';

const NARRATION_PERSONA_OPTIONS = [
  { value: 'charismatic keynote speaker', zh: '演讲家', en: 'Keynote speaker' },
  { value: 'knowledgeable and patient university professor', zh: '大学教授', en: 'University professor' },
  { value: 'confident corporate executive', zh: '企业高管', en: 'Corporate executive' },
  { value: 'engaging online content creator', zh: '自媒体讲述者', en: 'Content creator' },
];

const NARRATION_AUDIENCE_OPTIONS = [
  { value: 'the general public with no technical background', zh: '普通大众', en: 'General public' },
  { value: 'industry experts and seasoned professionals', zh: '行业专家', en: 'Industry experts' },
  { value: 'potential investors and venture capitalists', zh: '投资人和 VC', en: 'Investors and VCs' },
  { value: 'internal team members and employees', zh: '内部团队成员', en: 'Internal team' },
];

const NARRATION_TONE_OPTIONS = [
  { value: 'inspiring, passionate, and persuasive', zh: '激情说服型', en: 'Inspiring and persuasive' },
  { value: 'analytical, data-driven, and highly professional', zh: '理性数据流', en: 'Analytical and professional' },
  { value: 'storytelling-focused, emotional, and captivating', zh: '故事沉浸型', en: 'Storytelling and emotional' },
  { value: 'conversational, witty, and approachable', zh: '轻松聊天型', en: 'Conversational and witty' },
];

const DEFAULT_VIDEO_NARRATION_CONFIG: NarrationConfig = {
  speaker_persona: 'knowledgeable and patient university professor',
  target_audience: 'the general public with no technical background',
  speech_tone: 'analytical, data-driven, and highly professional',
  presentation_topic: '',
  min_words: 100,
  max_words: 200,
};

const narrationFields = [
  { key: 'speaker_persona', label: 'preview.videoNarrationPersona', options: NARRATION_PERSONA_OPTIONS },
  { key: 'target_audience', label: 'preview.videoNarrationAudience', options: NARRATION_AUDIENCE_OPTIONS },
  { key: 'speech_tone', label: 'preview.videoNarrationTone', options: NARRATION_TONE_OPTIONS },
] as const;

interface VideoExportDialogProps {
  settings: VoiceSettings | null;
  topic: string;
  missingImages: number;
  onClose: () => void;
  onExport: (request: ExportRequest) => void;
}

export function VideoExportDialog({ settings, topic, missingImages, onClose, onExport }: VideoExportDialogProps) {
  const t = useT(previewI18n);
  const { i18n } = useTranslation();
  const voice = useVideoVoice(settings);
  const location = useLocation();
  const navigate = useNavigate();
  const en = i18n.language.startsWith('en');
  const [advanced, setAdvanced] = useState(false);
  const [narration, setNarration] = useState({ ...DEFAULT_VIDEO_NARRATION_CONFIG, presentation_topic: topic });
  const [animated, setAnimated] = useState(false);
  const [includeMissing, setIncludeMissing] = useState(false);
  useEffect(() => {
    setIncludeMissing(false);
  }, [settings]);

  function submit() {
    onExport({
      type: 'video',
      options: {
        enableKenBurns: animated,
        includeNoImagePages: includeMissing,
        ...voice.selection,
        generateNarration: true,
        presentationTopic: narration.presentation_topic,
        narrationConfig: narration,
      },
    });
  }

  const invalidLength = narration.min_words < 30 || narration.min_words > narration.max_words || narration.max_words > 300;

  return (
    <Modal isOpen={!!settings} size="lg" title={t('preview.videoExportTitle')} onClose={onClose}>
      <div className="space-y-5 text-sm">
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="mb-3 text-base font-semibold">{t('preview.videoNarrationPresetTitle')}</legend>
          {narrationFields.map(({ key, label, options }) => (
            <label key={key} className="min-w-0 space-y-1.5">
              <span className="block text-[13px] text-foreground-secondary">{t(label)}</span>
              <select
                className="field w-full" value={narration[key]}
                onChange={event => setNarration({ ...narration, [key]: event.target.value })}
              >
                {options.map(item => <option key={item.value} value={item.value}>{en ? item.en : item.zh}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
        <VideoVoiceFields {...voice.fields} />

        <Collapsible.Root open={advanced} onOpenChange={setAdvanced} className="rounded-xl bg-background-tertiary">
          <Collapsible.Trigger className="group flex w-full items-center justify-between gap-3 p-3 font-medium">
            {t(advanced ? 'preview.videoNarrationCollapse' : 'preview.videoNarrationAdvanced')}
            <ChevronDown size={16} className="group-data-[state=open]:rotate-180" />
          </Collapsible.Trigger>
          <Collapsible.Content className="space-y-3 p-3 pt-0">
            <Input
              label={t('preview.videoNarrationTopic')} value={narration.presentation_topic}
              placeholder={t('preview.videoNarrationTopicPlaceholder')}
              onChange={event => setNarration({ ...narration, presentation_topic: event.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              {(['min_words', 'max_words'] as const).map(key => (
                <Input
                  key={key} type="number" min={30} max={300} value={narration[key] || ''}
                  label={t(key === 'min_words' ? 'preview.videoNarrationMinWords' : 'preview.videoNarrationMaxWords')}
                  onChange={event => setNarration({ ...narration, [key]: Number(event.target.value) })}
                />
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox checked={voice.elevenLabs} onChange={event => voice.setElevenLabs(event.target.checked)} />
              {t('preview.videoUseElevenLabs')}
            </label>
            {voice.elevenLabs && !settings?.configured && (
              <div className="text-sm text-warning">
                {t('preview.videoElevenLabsNoKey')}
                <button
                  type="button" className="ml-1 text-action underline"
                  onClick={() => navigate('/settings', { state: { from: location.pathname } })}
                >
                  {t('preview.videoElevenLabsGoSettings')}
                </button>
              </div>
            )}
          </Collapsible.Content>
        </Collapsible.Root>
        {invalidLength && <p role="alert" className="text-error">{en ? 'Choose an ordered range from 30 to 300 words.' : '单页字数请设在 30 至 300 之间，最少字数需小于或等于最多字数。'}</p>}
        <div className="space-y-2">
          <div className="flex items-center">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox checked={animated} onChange={event => setAnimated(event.target.checked)} />
              {t('preview.videoEnableKenBurns')}
            </label>
            <HelpTip label={t('preview.videoEnableKenBurns')}>{t('preview.videoKenBurnsTip')}</HelpTip>
          </div>
          <label className="flex cursor-pointer items-center gap-2">
            <Checkbox checked={includeMissing} onChange={event => setIncludeMissing(event.target.checked)} />
            {t('preview.videoIncludeNoImage')}
          </label>
          {missingImages > 0 && <p className="text-xs leading-relaxed text-warning">{t('preview.videoMissingImagesWarning', { count: missingImages })}</p>}
        </div>
      </div>
      <ExportActions
        onClose={onClose} onExport={submit}
        disabled={invalidLength || (missingImages > 0 && !includeMissing) || !voice.selection.voice}
      />
    </Modal>
  );
}
