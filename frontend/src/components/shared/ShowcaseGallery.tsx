import { useRef, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { useHover, useInterval, useMediaQuery } from 'usehooks-ts';
import { SHOWCASES, type productGuide } from '@/config/productGuide';

interface ShowcaseGalleryProps {
  labels: typeof productGuide.zh.gallery;
  autoPlay?: boolean;
}

function ShowcaseImage({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <a className="control px-3 py-2" href={src} target="_blank" rel="noopener noreferrer">
        {title}<ExternalLink size={14} />
      </a>
    );
  }

  return (
    <img
      src={src} alt={title} onError={() => setFailed(true)}
      className="absolute inset-0 size-full object-contain motion-safe:animate-fade-in motion-safe:[animation-duration:250ms]"
    />
  );
}

export function ShowcaseGallery({ labels, autoPlay = false }: ShowcaseGalleryProps) {
  const root = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const hovered = useHover(root);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const rotating = autoPlay && !reducedMotion && !hovered && !focused;
  const total = SHOWCASES.length;

  function next() {
    setIndex(current => (current + 1) % total);
  }

  useInterval(next, rotating ? 5000 : null);

  return (
    <Tabs.Root
      ref={root} value={String(index)} onValueChange={value => setIndex(Number(value))}
      onFocusCapture={() => setFocused(true)} onBlurCapture={() => setFocused(false)}
    >
      {SHOWCASES.map(({ key, img }, i) => (
        <Tabs.Content
          key={key} value={String(i)}
          className="relative aspect-video overflow-hidden rounded-xl bg-background-tertiary data-[state=active]:grid data-[state=active]:place-items-center"
        >
          <ShowcaseImage src={img} title={labels.cases[key]} />
        </Tabs.Content>
      ))}
      <div className="my-3 flex items-center justify-between gap-3">
        <button
          type="button" className="control-square" aria-label={labels.previous}
          onClick={() => setIndex(current => (current + total - 1) % total)}
        >
          <ChevronLeft size={18} />
        </button>
        <span className="text-balance text-center text-sm font-medium" aria-live={rotating ? 'off' : 'polite'}>
          {labels.cases[SHOWCASES[index].key]}{' '}
          <span className="whitespace-nowrap text-foreground-secondary">· {index + 1} / {total}</span>
        </span>
        <button type="button" className="control-square" aria-label={labels.next} onClick={next}>
          <ChevronRight size={18} />
        </button>
      </div>
      <Tabs.List aria-label={labels.title} className="flex flex-wrap justify-center gap-2">
        {SHOWCASES.map(({ key }, i) => (
          <Tabs.Trigger
            key={key} value={String(i)}
            className="control min-h-8 px-2 text-xs data-[state=active]:bg-action-tint data-[state=active]:text-action"
          >
            {labels.cases[key]}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs.Root>
  );
}
