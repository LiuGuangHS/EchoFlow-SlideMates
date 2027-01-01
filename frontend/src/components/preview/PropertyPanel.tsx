import { useState, type ReactNode } from 'react';
import { useDrag } from '@use-gesture/react';
import { useMediaQuery } from 'usehooks-ts';
import * as Dialog from '@radix-ui/react-dialog';
import { PanelRightOpen } from 'lucide-react';
import { cn } from '@/utils';
import { useT } from '@/hooks/useT';
import { drawerI18n } from './propertiesI18n';
import { clampWidth, DESKTOP_PREVIEW, DRAWER_DEFAULT_WIDTH, DRAWER_MAX_WIDTH, DRAWER_MIN_WIDTH } from './usePreviewLayout';

export interface PanelControls {
  isOpen: boolean;
  width: number;
  onWidthChange: (width: number) => void;
  onClose: () => void;
}

export function OpenProperties({ onOpen }: { onOpen: () => void }) {
  const t = useT(drawerI18n);
  return (
    <button
      type="button" data-testid="toggle-page-properties" id="open-page-properties"
      onClick={onOpen} aria-label={t('props.open')} title={t('props.open')}
      className="mx-3 mt-3 inline-flex h-9 shrink-0 items-center gap-1.5 self-end rounded-lg border border-border bg-background-secondary px-2.5 text-xs font-medium text-foreground-secondary shadow-sm hover:text-action"
    >
      <PanelRightOpen size={16} /><span>{t('props.title')}</span>
    </button>
  );
}

export function PropertyPanel({
  children, width, onWidthChange, onClose, isOpen,
}: PanelControls & { children: ReactNode }) {
  const t = useT(drawerI18n);
  const [isDragging, setIsDragging] = useState(false);
  const useOverlay = !useMediaQuery(DESKTOP_PREVIEW);

  const bindResize = useDrag(({ active, xy: [x] }) => {
    setIsDragging(active);
    if (active) onWidthChange(clampWidth(window.innerWidth - x, window.innerWidth));
  }, { axis: 'x', pointer: { keys: false }, threshold: 1 });

  const handleResizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 48 : 16;
    const widths: Record<string, number> = {
      ArrowLeft: width + step,
      ArrowRight: width - step,
      Home: DRAWER_MAX_WIDTH,
      End: DRAWER_MIN_WIDTH,
    };
    if (widths[event.key] === undefined) return;
    event.preventDefault();
    onWidthChange(clampWidth(widths[event.key], window.innerWidth));
  };

  const panel = (
    <aside
      data-testid="page-properties-drawer"
      aria-label={t('props.title')} aria-hidden={!isOpen}
      style={{ width: isOpen ? width : 0 }}
      className={cn(
        'fixed inset-y-0 right-0 z-40 flex max-w-[90vw] shrink-0 flex-col overflow-hidden border-border bg-background-secondary shadow-xl outline-none',
        'lg:relative lg:z-auto lg:min-h-0 lg:max-w-none lg:shadow-none',
        !isDragging && 'transition-[width] duration-200 ease-out',
        isOpen ? 'lg:border-l' : 'pointer-events-none'
      )}
    >
      {isOpen && (
        <>
          <div
            data-testid="drawer-resize-handle" role="separator" aria-orientation="vertical"
            aria-label={t('props.resize')} aria-valuenow={width} aria-valuemin={DRAWER_MIN_WIDTH}
            aria-valuemax={clampWidth(DRAWER_MAX_WIDTH, window.innerWidth)}
            tabIndex={0}
            {...bindResize()}
            onDoubleClick={() => onWidthChange(clampWidth(DRAWER_DEFAULT_WIDTH, window.innerWidth))}
            onKeyDown={handleResizeKeyDown}
            className="absolute inset-y-0 left-0 z-10 hidden w-1.5 cursor-col-resize touch-none border-l-2 border-transparent hover:border-accent focus-visible:border-accent lg:block"
          />
          {useOverlay && <Dialog.Title className="sr-only">{t('props.title')}</Dialog.Title>}
          {children}
        </>
      )}
    </aside>
  );

  if (useOverlay && isOpen) {
    return (
      <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px]" />
          <Dialog.Content
            asChild aria-describedby={undefined}
            onOpenAutoFocus={event => {
              event.preventDefault();
              document.getElementById('close-page-properties')?.focus();
            }}
            onCloseAutoFocus={event => {
              event.preventDefault();
              document.getElementById('open-page-properties')?.focus();
            }}
          >
            {panel}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return panel;
}
