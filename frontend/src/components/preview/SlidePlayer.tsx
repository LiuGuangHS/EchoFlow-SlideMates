import { useEventListener } from 'usehooks-ts';
import * as Dialog from '@radix-ui/react-dialog';
import { Maximize2, Minimize2, Play, X } from 'lucide-react';
import { getImageUrl } from '@/api/client';
import { useT } from '@/hooks/useT';
import type { Page } from '@/types';
import { cn } from '@/utils';
import { previewI18n } from './previewI18n';
import { SlideNavigation, type SlidePosition } from './SlideNavigation';
import { SlidePlaceholder } from './SlidePlaceholder';
import { usePresentationFullscreen } from './usePresentationFullscreen';

interface SlidePlayerProps extends SlidePosition {
  page: Page;
  generating: boolean;
  aspectRatio: string;
  onClose: () => void;
}

const control = 'flex size-8 items-center justify-center rounded-full transition hover:bg-white/15 hover:text-white disabled:pointer-events-none disabled:opacity-30';

function focusPlayButton(event: Event) {
  event.preventDefault();
  // The visible toolbar may have changed when crossing the desktop breakpoint.
  const triggers = document.querySelectorAll<HTMLElement>('[data-play-trigger]');
  Array.from(triggers).find(button => button.getClientRects().length)?.focus({ preventScroll: true });
}

export function SlidePlayer({ page, index, total, onChange, aspectRatio, generating, onClose }: SlidePlayerProps) {
  const t = useT(previewI18n);
  const { player, fullscreen, pending, failed, hidden, wake, toggle, close } = usePresentationFullscreen(onClose);
  const toggleLabel = t(fullscreen ? 'preview.exitFullscreen' : 'preview.fullscreen');
  const exitLabel = t('preview.exitPlayer');

  // A navigation button loses focus when it becomes disabled at the end of the deck.
  useEventListener('keydown', event => {
    wake();
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = index + (event.key === 'ArrowRight' ? 1 : -1);
    if (next >= 0 && next < total) onChange(next);
  });

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) void close(); }}>
      <Dialog.Portal>
        <Dialog.Content
          ref={player} data-testid="slide-player" aria-modal="true" aria-describedby={undefined}
          className="fixed inset-0 z-[100] flex select-none flex-col bg-black text-white/80 outline-none"
          onPointerMove={wake} onPointerDown={wake}
          onCloseAutoFocus={focusPlayButton}
          onEscapeKeyDown={event => {
            if (document.fullscreenElement === player.current) event.preventDefault();
          }}
        >
          <header
            data-testid="player-header"
            className={cn('flex shrink-0 items-center justify-between px-4 py-3 md:px-6', fullscreen && 'hidden')}
          >
            <Dialog.Title className="flex items-center gap-2 text-sm">
              <Play size={14} />{t('preview.playing')}
            </Dialog.Title>
            <Dialog.Close data-testid="player-exit" aria-label={exitLabel} title={exitLabel} className={cn(control, 'size-9')}>
              <X size={18} />
            </Dialog.Close>
          </header>
          {failed && (
            <div
              data-testid="player-fullscreen-error" role="alert"
              className="absolute left-1/2 top-16 z-10 -translate-x-1/2 rounded-full bg-white/15 px-4 py-2 text-sm text-white backdrop-blur"
            >
              {t('preview.fullscreenUnavailable')}
            </div>
          )}

          <div className={cn('flex min-h-0 flex-1 items-center justify-center [container-type:size]', !fullscreen && 'px-4 py-6 md:px-8')}>
            <div
              className={cn('relative w-full overflow-hidden', fullscreen ? 'h-full' : 'rounded-lg shadow-2xl')}
              style={fullscreen ? undefined : { aspectRatio, maxWidth: 'calc(100cqh * ' + aspectRatio + ')' }}
              data-testid="player-slide-stage"
            >
              {page.generated_image_path ? (
                <img
                  src={getImageUrl(page.generated_image_path, page.updated_at)}
                  alt={'Slide ' + (index + 1)} draggable={false}
                  className={cn('size-full select-none', fullscreen ? 'object-cover' : 'object-contain')}
                />
              ) : (
                <SlidePlaceholder queued={page.status === 'QUEUED'} generating={generating} />
              )}
              <div className="absolute inset-0 flex">
                <button
                  type="button" tabIndex={-1} aria-label={t('preview.prevPage')}
                  className="h-full w-1/3 cursor-w-resize" disabled={index === 0} onClick={() => onChange(index - 1)}
                />
                <button
                  type="button" tabIndex={-1} aria-label={t('preview.nextPage')}
                  className="h-full flex-1 cursor-e-resize" disabled={index + 1 >= total} onClick={() => onChange(index + 1)}
                />
              </div>
            </div>
          </div>

          <footer className={cn(
            'flex shrink-0 items-center justify-center px-4 pb-4 pt-2 transition-[opacity,visibility] duration-300',
            fullscreen && 'absolute inset-x-0 bottom-0 z-10',
            hidden && 'invisible opacity-0'
          )}>
            <div data-testid="player-toolbar" className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-1.5 shadow-lg backdrop-blur">
              <SlideNavigation index={index} total={total} onChange={onChange} className={control} />
              <span className="mx-1 h-4 w-px bg-white/20" />
              {fullscreen && (
                <Dialog.Close data-testid="player-exit-fs" aria-label={exitLabel} title={exitLabel} className={control}>
                  <X size={16} />
                </Dialog.Close>
              )}
              <button
                type="button" data-testid="player-fullscreen-toggle" onClick={toggle} aria-disabled={pending}
                aria-label={toggleLabel} title={toggleLabel} className={cn(control, 'aria-disabled:opacity-40')}
              >
                {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
            </div>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
