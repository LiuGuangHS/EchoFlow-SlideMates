import { getImageUrl } from '@/api/client';
import { listUserTemplates, type UserTemplate } from '@/api/endpoints';
import { publicAssetPath } from '@/utils';

export const presetTemplates = [
  { id: '4', image: 'strategy.webp', zh: '商务建筑', en: 'Business Strategy' },
  { id: '5', image: 'nature.webp', zh: '清新自然', en: 'Into Nature' },
  { id: '6', image: 'future.webp', zh: '未来科技', en: 'Future Tech' },
  { id: '7', image: 'spark.webp', zh: '创意手绘', en: 'Ideas Lab' },
  { id: '1', image: 'template_y.png', zh: '复古卷轴', en: 'Retro Scroll' },
  { id: '2', image: 'template_vector_illustration.png', zh: '矢量插画', en: 'Vector Illustration' },
  { id: '3', image: 'template_glass.png', zh: '拟物玻璃', en: 'Glass Effect' },
].map(template => ({
  ...template,
  preview: publicAssetPath(`/templates/${template.image}`),
  thumb: publicAssetPath(`/templates/${template.image.replace(/\.[^.]+$/, '-thumb.webp')}`),
}));

export type TemplateChoice =
  | { kind: 'preset'; id: string }
  | { kind: 'saved'; template: UserTemplate }
  | { kind: 'file'; file: File };

export async function loadUserTemplates() {
  const response = await listUserTemplates();
  if (!response.data?.templates) throw new Error('Missing template list');
  return response.data.templates;
}

async function fetchImageFile(url: string, filename: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load template image (${response.status})`);
  const blob = await response.blob();
  const contentType = response.headers.get('content-type') || blob.type;
  if (contentType && !contentType.toLowerCase().startsWith('image/')) {
    throw new Error(`Template response is not an image (${contentType})`);
  }
  if (!blob.size) throw new Error('Template image is empty');
  return new File([blob], filename, { type: blob.type || contentType || 'image/png' });
}

export async function getTemplateFile(templateId: string, userTemplates: UserTemplate[]): Promise<File | null> {
  try {
    const preset = presetTemplates.find(template => template.id === templateId);
    if (preset) return await fetchImageFile(preset.preview, preset.image);

    // A template uploaded from a different picker may not be in this snapshot yet.
    const findById = (template: UserTemplate) => template.template_id === templateId;
    const saved = userTemplates.find(findById) ?? (await loadUserTemplates()).find(findById);
    if (!saved) return null;
    return await fetchImageFile(getImageUrl(saved.template_image_url), 'template.png');
  } catch (error) {
    console.error('Failed to load template:', error);
    return null;
  }
}

export function resolveTemplateFile(choice: TemplateChoice) {
  if (choice.kind === 'file') return choice.file;
  if (choice.kind === 'saved') return getTemplateFile(choice.template.template_id, [choice.template]);
  return getTemplateFile(choice.id, []);
}
