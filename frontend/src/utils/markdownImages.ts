export interface MarkdownImage {
  alt: string;
  url: string;
  raw: string;
}

type Segment = string | MarkdownImage;

const imagePattern = /!\[((?:\\.|[^\]\\])*)\]\(([^)]+)\)/g;

export function parseMarkdownSegments(text: string): Segment[] {
  const segments: Segment[] = [];
  let start = 0;
  for (const match of text.matchAll(imagePattern)) {
    const [raw, alt, url] = match;
    const index = match.index!;
    if (index > start) segments.push(text.slice(start, index));
    segments.push({ raw, url, alt: alt.replace(/\\([\\[\]()])/g, '$1') || 'image' });
    start = index + raw.length;
  }
  if (start < text.length) segments.push(text.slice(start));
  return segments;
}

export function imageName({ alt, url }: MarkdownImage) {
  if (alt && alt !== 'image') return alt;
  const filename = url.split('/').pop() || 'image';
  try {
    return decodeURIComponent(filename.replace(/_\d{10,}\./, '.'));
  } catch {
    return filename;
  }
}

export function getMarkdownImages(text: string): MarkdownImage[] {
  return parseMarkdownSegments(text).filter((part): part is MarkdownImage => typeof part !== 'string');
}

export function removeMarkdownImage(text: string, index: number) {
  let position = 0;
  return text.replace(imagePattern, raw => position++ === index ? '' : raw)
    .replace(/\n{3,}/g, '\n\n').trim();
}

/** Object URLs and caption-loading markers only belong to a live editor. */
export function persistedMarkdown(text: string) {
  if (!hasPendingImage(text)) return text;
  return text.replace(imagePattern, (raw: string, alt: string, url: string) => {
    if (url.startsWith('uploading:blob:')) return '';
    if (url.startsWith('resolving:')) return '![' + alt + '](' + url.slice('resolving:'.length) + ')';
    return raw;
  });
}

export function hasPendingImage(text: string) {
  if (!text.includes('](uploading:blob:') && !text.includes('](resolving:')) return false;
  return getMarkdownImages(text).some(({ url }) => url.startsWith('uploading:blob:') || url.startsWith('resolving:'));
}
