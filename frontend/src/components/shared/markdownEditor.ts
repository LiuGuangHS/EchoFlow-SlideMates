import { getImageUrl } from '@/api/client';
import { isUploadingUrl } from '@/hooks/useImagePaste';
import { imageName, parseMarkdownSegments, type MarkdownImage } from '@/utils/markdownImages';

export interface ChipLabels {
  edit: string;
  uploading: string;
}

const selectedClass = 'md-chip-selected';

export function serializeDOM(container: HTMLElement | DocumentFragment): string {
  let value = '';
  for (const node of Array.from(container.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      value += node.textContent?.replace(/\u200B/g, '') || '';
    } else if (node instanceof HTMLElement) {
      if (node.tagName === 'BR') value += '\n';
      else if (node.dataset.markdown) value += node.dataset.markdown;
      else {
        if (node.tagName === 'DIV' && node !== container.firstChild) value += '\n';
        value += serializeDOM(node);
      }
    }
  }
  return value;
}

export function setChip(chip: HTMLElement, image: MarkdownImage, labels: ChipLabels) {
  const uploading = isUploadingUrl(image.url);
  Object.assign(chip.dataset, { markdown: image.raw, alt: image.alt, url: image.url });
  chip.title = uploading ? labels.uploading : labels.edit;
  chip.contentEditable = 'false';
  chip.className = 'md-chip';
  const thumbnail = document.createElement(uploading ? 'span' : 'img');
  if (thumbnail instanceof HTMLImageElement) {
    thumbnail.alt = '';
    thumbnail.draggable = false;
    thumbnail.className = 'size-4 shrink-0 rounded-sm object-cover';
    thumbnail.onerror = () => { thumbnail.hidden = true; };
    thumbnail.src = getImageUrl(image.url);
  } else {
    thumbnail.className = 'size-3 shrink-0 animate-spin rounded-full border-2 border-action border-t-transparent';
  }
  const name = document.createElement('span');
  name.className = 'max-w-[150px] truncate';
  name.textContent = imageName(image);
  chip.replaceChildren(thumbnail, name);
}

// Initial content, pasted Markdown and files inserted at the caret share the same representation.
export function editorContent(segments: (string | MarkdownImage)[], labels: ChipLabels) {
  const fragment = document.createDocumentFragment();
  for (const segment of segments) {
    if (typeof segment === 'string') {
      segment.split('\n').forEach((line, index) => {
        if (index) fragment.append(document.createElement('br'));
        if (line) fragment.append(line);
      });
    } else {
      const chip = document.createElement('span');
      setChip(chip, segment, labels);
      fragment.append(chip);
    }
  }
  return fragment;
}

// Caption and upload completions only replace chip contents so the caret survives.
export function syncEditor(editor: HTMLElement, previous: string | undefined, value: string, labels: ChipLabels) {
  const next = parseMarkdownSegments(value);
  const before = previous === undefined ? [] : parseMarkdownSegments(previous);
  const sameText = previous !== undefined && before.length === next.length && next.every((segment, index) =>
    typeof segment === 'string' ? before[index] === segment : typeof before[index] !== 'string'
  );
  if (sameText) {
    const images = next.filter((segment): segment is MarkdownImage => typeof segment !== 'string');
    const chips = editor.querySelectorAll<HTMLElement>('.md-chip');
    if (chips.length === images.length) {
      chips.forEach((chip, index) => {
        if (chip.dataset.markdown !== images[index].raw) setChip(chip, images[index], labels);
      });
      return;
    }
  }
  editor.replaceChildren(editorContent(next, labels));
}

export function clearChipSelection(editor: HTMLElement) {
  editor.querySelector('.' + selectedClass)?.classList.remove(selectedClass);
}

// Two-step deletion lets the user see which image will be removed.
export function handleChipDelete(editor: HTMLElement, backwards: boolean, onChange: () => void) {
  const selected = editor.querySelector('.' + selectedClass);
  if (selected) {
    selected.remove();
    onChange();
    return true;
  }
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.rangeCount) return false;
  const { startContainer: node, startOffset: offset } = selection.getRangeAt(0);
  let candidate: ChildNode | null;
  if (node.nodeType === Node.TEXT_NODE) {
    if (offset !== (backwards ? 0 : node.textContent?.length)) return false;
    candidate = backwards ? node.previousSibling : node.nextSibling;
  } else {
    candidate = node.childNodes[backwards ? offset - 1 : offset];
  }
  if (!(candidate instanceof HTMLElement) || !candidate.dataset.markdown || !editor.contains(candidate)) return false;
  candidate.classList.add(selectedClass);
  return true;
}
