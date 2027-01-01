import { useRef, type ReactNode, type RefObject } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { cn, DESKTOP_TITLEBAR_HEIGHT, isDesktop } from '@/utils';

const widths = {
  sm: 'max-w-[400px]',
  md: 'max-w-[500px]',
  lg: 'max-w-[680px]',
  xl: 'max-w-[860px]',
  wide: 'max-w-[1120px]',
  full: 'max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-3rem)]',
};

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: keyof typeof widths;
  showCloseButton?: boolean;
  headerActions?: ReactNode;
  initialFocus?: RefObject<HTMLElement>;
}

export function Modal({
  isOpen, onClose, title, children, size = 'md', showCloseButton = true, headerActions, initialFocus,
}: ModalProps) {
  const { t } = useTranslation();
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="dialog-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[3px] sm:p-6"
          style={{ top: isDesktop ? DESKTOP_TITLEBAR_HEIGHT : 0 }}
        >
          <Dialog.Content
            aria-describedby={undefined}
            aria-modal="true"
            className={cn(
              'dialog-panel relative flex max-h-full w-full flex-col overflow-hidden rounded-panel bg-background-secondary shadow-2xl focus:outline-none',
              widths[size]
            )}
            onOpenAutoFocus={event => {
              // Most dialogs are opened from a toolbar outside the Dialog tree.
              opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              if (initialFocus?.current) {
                event.preventDefault();
                initialFocus.current.focus({ preventScroll: true });
              }
            }}
            onCloseAutoFocus={event => {
              event.preventDefault();
              opener.current?.focus({ preventScroll: true });
            }}
            onClick={event => event.stopPropagation()}
          >
            <div className={cn(
              'flex shrink-0 items-center gap-2',
              title ? 'border-b border-border-secondary px-4 py-3 sm:px-6 sm:py-4' : 'absolute right-3 top-3 z-20'
            )}>
              <Dialog.Title className={title ? 'mr-auto min-w-0 line-clamp-2 break-words text-base font-semibold sm:text-lg' : 'sr-only'}>
                {title || 'EchoFlow SlideMates'}
              </Dialog.Title>
              {headerActions}
              {showCloseButton && (
                <Dialog.Close aria-label={t('common.close')} className="control-square">
                  <X size={18} />
                </Dialog.Close>
              )}
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
              {children}
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
