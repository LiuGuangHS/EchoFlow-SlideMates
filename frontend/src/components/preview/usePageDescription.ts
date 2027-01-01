import { useEffect, useRef, useState } from 'react';
import type { ChangeDescription } from '@/components/editor/DescriptionFields';
import type { Page } from '@/types';
import { hasPendingImage, persistedMarkdown } from '@/utils/markdownImages';
import { buildDescriptionContent, readDescription, type DescriptionDraft } from '@/utils/projectUtils';

function isUploading(value: DescriptionDraft) {
  return hasPendingImage(value.text) || Object.values(value.fields).some(hasPendingImage);
}

function forStorage(value: DescriptionDraft) {
  if (!isUploading(value)) return buildDescriptionContent(value);
  return buildDescriptionContent({
    text: persistedMarkdown(value.text),
    fields: Object.fromEntries(Object.entries(value.fields).map(([name, text]) => [name, persistedMarkdown(text)])),
  });
}

export function usePageDescription(
  page: Page | undefined,
  saving: boolean,
  onUpdate: (pageId: string, data: Partial<Page>) => void,
) {
  const pageId = page?.id || page?.page_id;
  const [focused, setFocused] = useState<string>();
  const [drafts, setDrafts] = useState(new Map<string, DescriptionDraft>());
  // Several upload completions can arrive in the same render, even after a page switch.
  const latest = useRef(drafts);

  useEffect(() => setFocused(undefined), [pageId]);

  useEffect(() => {
    if (saving) return;
    const remaining = new Map(latest.current);
    for (const [id, value] of remaining) {
      if (id !== focused && !isUploading(value)) remaining.delete(id);
    }
    if (remaining.size !== latest.current.size) {
      latest.current = remaining;
      setDrafts(remaining);
    }
  }, [saving, focused, pageId]);

  const value = (pageId && drafts.get(pageId)) || readDescription(page?.description_content);
  const onChange: ChangeDescription = update => {
    if (!pageId) return;
    const next = update(latest.current.get(pageId) ?? value);
    latest.current = new Map(latest.current).set(pageId, next);
    setDrafts(latest.current);
    onUpdate(pageId, { description_content: forStorage(next) });
  };

  return {
    value, onChange,
    onFocus: () => setFocused(pageId),
    onBlur: () => setFocused(undefined),
  };
}
