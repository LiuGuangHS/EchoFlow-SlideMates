import type { OutputLanguage } from '@/api/endpoints';
import type { Settings as SettingsType } from '@/types';

// LazyLLM 支持的厂商列表
export const LAZYLLM_SOURCES = [
  { value: 'qwen', label: 'Qwen (通义千问)' },
  { value: 'doubao', label: 'Doubao (火山引擎)' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'glm', label: 'GLM (智谱)' },
  { value: 'siliconflow', label: 'SiliconFlow' },
  { value: 'sensenova', label: 'SenseNova (商汤)' },
  { value: 'minimax', label: 'MiniMax' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'kimi', label: 'Kimi' },
  { value: 'ppio', label: 'PPIO (派欧云)' },
  { value: 'aiping', label: 'AIPing (爱拼)' },
];

// 所有可用的提供商选项（Gemini/OpenAI/Codex + LazyLLM 厂商）
export const getAllProviderSources = (isZh: boolean) => [
  { value: 'gemini', label: 'Gemini' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'volcengine', label: isZh ? '火山 Agent Plan' : 'Volcengine Agent Plan' },
  { value: 'doubao', label: isZh ? 'Doubao（豆包）' : 'Doubao / ModelArk' },
  { value: 'codex', label: 'Codex (OpenAI OAuth)' },
  ...LAZYLLM_SOURCES.filter(s => !['openai', 'doubao', 'ppio', 'aiping'].includes(s.value)), // avoid duplicate or non-partner providers
];

// 需要 API Key + Base URL 的提供商（非 LazyLLM 厂商）
export const API_KEY_PROVIDERS = new Set(['gemini', 'openai', 'volcengine']);

// LazyLLM 厂商名集合
const LAZYLLM_VENDOR_SET = new Set(LAZYLLM_SOURCES.map(s => s.value));

// LazyLLM 0.7.x vendors that actually register an image-generation (text2image)
// supplier; image-model source options are filtered to this set so a selection
// cannot point at a vendor without image capability.
const IMAGE_CAPABLE_LAZYLLM_SOURCES = new Set([
  'qwen', 'doubao', 'siliconflow', 'aiping', 'glm', 'minimax',
]);

// Whether a source value can appear in the image-model source dropdown:
// real OpenAI provider plus LazyLLM vendors that register a text2image
// supplier. Non-LazyLLM sources (gemini/volcengine/codex) always pass.
export const isImageModelSourceSelectable = (value: string) =>
  value === 'openai'
  || !LAZYLLM_VENDOR_SET.has(value)
  || IMAGE_CAPABLE_LAZYLLM_SOURCES.has(value);

// 初始表单数据
export const initialFormData = {
  ai_provider_format: 'gemini' as string,
  api_base_url: '',
  api_key: '',
  text_model: '',
  image_model: '',
  image_caption_model: '',
  mineru_api_base: '',
  mineru_token: '',
  image_resolution: '2K',
  image_quality: 'auto',
  enable_image_quality_control: false,
  max_description_workers: 5,
  max_image_workers: 8,
  output_language: 'zh' as OutputLanguage,
  // 推理模式配置（分别控制文本和图像）
  enable_text_reasoning: false,
  text_max_output_tokens: 32768,
  text_thinking_budget: 1024,
  enable_image_reasoning: false,
  image_thinking_budget: 1024,
  baidu_api_key: '',
  // LazyLLM 配置
  text_model_source: '',
  image_model_source: '',
  image_caption_model_source: '',
  lazyllm_api_keys: {} as Record<string, string>,
  // Per-model API credentials (for gemini/openai per-model overrides)
  text_api_key: '',
  text_api_base_url: '',
  image_api_key: '',
  image_api_base_url: '',
  image_caption_api_key: '',
  image_caption_api_base_url: '',
  openai_image_api_protocol: 'auto',
  // ElevenLabs TTS
  elevenlabs_api_key: '',
};

export type SettingsForm = typeof initialFormData;

export const isLazyllmVendor = (vendor: string) =>
  LAZYLLM_VENDOR_SET.has(vendor) && vendor !== 'openai';

// When backend returns "lazyllm", infer specific vendor from configured keys
const resolveLazyllmVendor = (format: string, keysInfo?: Record<string, number>): string => {
  if (format !== 'lazyllm') return format;
  if (keysInfo) {
    const vendor = LAZYLLM_SOURCES.find(s => isLazyllmVendor(s.value) && keysInfo[s.value]);
    if (vendor) return vendor.value;
  }
  return LAZYLLM_SOURCES.find(s => isLazyllmVendor(s.value))?.value || 'deepseek';
};

export const formDataFromSettings = (data: SettingsType): typeof initialFormData => {
  const providerFormat = resolveLazyllmVendor(data.ai_provider_format || 'gemini', data.lazyllm_api_keys_info).toLowerCase();
  const textModelSource = (data.text_model_source || '').toLowerCase();
  const imageModelSource = (data.image_model_source || '').toLowerCase();
  const imageCaptionModelSource = (data.image_caption_model_source || '').toLowerCase();

  return {
    ai_provider_format: providerFormat,
    api_base_url: data.api_base_url || '',
    api_key: '',
    image_resolution: data.image_resolution || '2K',
    image_quality: data.image_quality || 'auto',
    enable_image_quality_control: data.enable_image_quality_control ?? false,
    max_description_workers: data.max_description_workers || 5,
    max_image_workers: data.max_image_workers || 8,
    text_model: data.text_model || '',
    image_model: data.image_model || '',
    mineru_api_base: data.mineru_api_base || '',
    mineru_token: '',
    image_caption_model: data.image_caption_model || '',
    output_language: data.output_language || 'zh',
    enable_text_reasoning: data.enable_text_reasoning || false,
    text_max_output_tokens: data.text_max_output_tokens ?? 32768,
    text_thinking_budget: data.text_thinking_budget || 1024,
    enable_image_reasoning: data.enable_image_reasoning || false,
    image_thinking_budget: data.image_thinking_budget || 1024,
    baidu_api_key: '',
    text_model_source: textModelSource,
    image_model_source: imageModelSource,
    image_caption_model_source: imageCaptionModelSource,
    lazyllm_api_keys: {},
    text_api_key: '',
    text_api_base_url: data.text_api_base_url || '',
    image_api_key: '',
    image_api_base_url: data.image_api_base_url || '',
    image_caption_api_key: '',
    image_caption_api_base_url: data.image_caption_api_base_url || '',
    openai_image_api_protocol: data.openai_image_api_protocol || 'auto',
    elevenlabs_api_key: '',
  };
};

const secretFields = [
  'api_key', 'mineru_token', 'baidu_api_key', 'elevenlabs_api_key',
  'text_api_key', 'image_api_key', 'image_caption_api_key',
] as const;

export function settingsPayload(form: SettingsForm): Partial<SettingsForm> {
  const payload: Partial<SettingsForm> = { ...form };
  for (const key of secretFields) {
    if (!form[key]) delete payload[key];
  }
  const vendorKeys = Object.entries(form.lazyllm_api_keys).filter(([, value]) => value);
  if (vendorKeys.length) payload.lazyllm_api_keys = Object.fromEntries(vendorKeys);
  else delete payload.lazyllm_api_keys;
  return payload;
}

export function clearSavedSecrets(current: SettingsForm, submitted: SettingsForm) {
  // Keep edits made during a slow save.
  const next = { ...current };
  for (const key of secretFields) {
    if (current[key] === submitted[key]) next[key] = '';
  }
  next.lazyllm_api_keys = Object.fromEntries(
    Object.entries(current.lazyllm_api_keys).filter(([vendor, value]) => submitted.lazyllm_api_keys[vendor] !== value)
  );
  return next;
}
