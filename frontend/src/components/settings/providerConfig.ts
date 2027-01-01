import type { SettingsForm } from './settingsForm';

const VOLCENGINE_AGENTPLANS_CN_URL = 'https://www.volcengine.com/activity/ai618?utm_campaign=hw&utm_content=hw&utm_medium=devrel_tool_web&utm_source=OWO&utm_term=echoflowai-ppt';
const VOLCENGINE_AGENTPLANS_EN_URL = 'https://www.byteplus.com/en/product/modelark?utm_campaign=hw&utm_content=echoflowai-ppt&utm_medium=devrel_tool_web&utm_source=OWO&utm_term=echoflowai-ppt';

export const getVolcengineUrl = (zh: boolean) => zh ? VOLCENGINE_AGENTPLANS_CN_URL : VOLCENGINE_AGENTPLANS_EN_URL;

// 火山 Agent Plans（OpenAI 兼容）: 专属 Base URL 与模型名
export const VOLCENGINE_AGENTPLANS_BASE_URL = 'https://ark.cn-beijing.volces.com/api/plan/v3';
const VOLCENGINE_AGENTPLANS_RECOMMENDED_MODELS = {
  text: 'doubao-seed-2.1-turbo',
  caption: 'doubao-seed-2.1-turbo',
  image: 'doubao-seedream-5.0-lite',
};
// 火山方舟（标准 ModelArk, LazyLLM Doubao 路径）: 使用端点 ID 格式
const VOLCENGINE_MODELARK_RECOMMENDED_MODELS = {
  text: 'doubao-seed-2-1-pro-260628',
  caption: 'doubao-seed-2-1-pro-260628',
  image: 'doubao-seedream-5-0-260128',
};

// 旧版保存在 OpenAI 兼容配置中的默认地址，仅在用户实际切换提供商时迁移。
const LEGACY_OPENAI_BASE_URL = 'https://api.apimart.ai/v1';
const KNOWN_DEFAULT_BASE_URLS = new Set([
  '',
  'https://api.inferera.com/v1',
  'https://api.openai.com/v1',
  LEGACY_OPENAI_BASE_URL,
  'https://api.inferera.com/gemini',
  'https://generativelanguage.googleapis.com',
  'https://ark.cn-beijing.volces.com/api/v3',
  'https://api.anthropic.com',
]);
// 离开 Agent Plans 时必须清空的火山默认端点（对 openai/gemini 等是过时值）
const VOLCENGINE_DEFAULT_BASE_URLS = new Set([
  'https://ark.cn-beijing.volces.com/api/plan/v3',
  'https://ark.cn-beijing.volces.com/api/v3',
]);

const providerBaseFields = {
  ai_provider_format: 'api_base_url',
  text_model_source: 'text_api_base_url',
  image_model_source: 'image_api_base_url',
  image_caption_model_source: 'image_caption_api_base_url',
} as const;

export type ProviderField = keyof typeof providerBaseFields;

export function isProviderField(key: keyof SettingsForm): key is ProviderField {
  return key in providerBaseFields;
}

export function updateSettingsField(form: SettingsForm, field: keyof SettingsForm, value: string | number | boolean) {
  if (form[field] === value) return form;
  const next = { ...form, [field]: value };
  if (!isProviderField(field)) return next;

  // 全局与逐模型端点遵循相同的切换规则。自定义代理地址始终按原值保留。
  const baseKey = providerBaseFields[field];
  const base = form[baseKey].trim().replace(/\/+$/, '');
  if (value === 'volcengine') {
    if (KNOWN_DEFAULT_BASE_URLS.has(base)) next[baseKey] = VOLCENGINE_AGENTPLANS_BASE_URL;
  } else if (VOLCENGINE_DEFAULT_BASE_URLS.has(base) || base === LEGACY_OPENAI_BASE_URL) {
    next[baseKey] = '';
  }
  return next;
}

export function applyRecommendedModels(form: SettingsForm): SettingsForm {
  const agentPlan = form.ai_provider_format === 'volcengine';
  const provider = agentPlan ? 'volcengine' : 'doubao';
  const models = agentPlan ? VOLCENGINE_AGENTPLANS_RECOMMENDED_MODELS : VOLCENGINE_MODELARK_RECOMMENDED_MODELS;

  // 单模型有独立地址时优先使用该地址，否则继承全局代理或服务端默认值。
  function endpoint(current: string, fallback: string) {
    return agentPlan && KNOWN_DEFAULT_BASE_URLS.has(current.trim().replace(/\/+$/, '')) ? fallback : current;
  }
  const globalEndpoint = endpoint(form.api_base_url, VOLCENGINE_AGENTPLANS_BASE_URL);
  return {
    ...form,
    text_model: models.text,
    image_caption_model: models.caption,
    image_model: models.image,
    text_model_source: provider,
    image_caption_model_source: provider,
    image_model_source: provider,
    api_base_url: globalEndpoint,
    text_api_base_url: endpoint(form.text_api_base_url, globalEndpoint),
    image_caption_api_base_url: endpoint(form.image_caption_api_base_url, globalEndpoint),
    image_api_base_url: endpoint(form.image_api_base_url, globalEndpoint),
    openai_image_api_protocol: 'images',
  };
}
