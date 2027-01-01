import { useLocalStorage, useMediaQuery, useWindowSize } from 'usehooks-ts';

export const DESKTOP_PREVIEW = '(min-width: 1024px)';
export const DRAWER_MIN_WIDTH = 300;
export const DRAWER_MAX_WIDTH = 640;
export const DRAWER_DEFAULT_WIDTH = 380;
const WIDTH_STORAGE_KEY = 'previewDrawer.width';
// Reserve space for both the filmstrip and the canvas.
const RESERVED_WIDTH = 800;

export function clampWidth(width: number, viewportWidth: number) {
  const max = Math.min(DRAWER_MAX_WIDTH, Math.max(DRAWER_MIN_WIDTH, viewportWidth - RESERVED_WIDTH));
  return Math.round(Math.min(max, Math.max(DRAWER_MIN_WIDTH, width)));
}

export function readStoredDrawerWidth(value = localStorage.getItem(WIDTH_STORAGE_KEY)) {
  const stored = Number(value);
  return Number.isFinite(stored) && stored > 0 ? stored : DRAWER_DEFAULT_WIDTH;
}

export function usePreviewDrawer() {
  const desktop = useMediaQuery(DESKTOP_PREVIEW);
  const { width: viewportWidth } = useWindowSize({ debounceDelay: 100 });
  const [open, setOpen] = useLocalStorage<boolean | null>('previewDrawer.open', null, {
    deserializer: value => value === 'true',
  });
  const [preferredWidth, onWidthChange] = useLocalStorage(WIDTH_STORAGE_KEY, DRAWER_DEFAULT_WIDTH, {
    deserializer: readStoredDrawerWidth,
  });

  // Narrowing the window must preserve the user's preferred desktop width.
  return {
    isOpen: open ?? desktop,
    width: clampWidth(preferredWidth, viewportWidth),
    onWidthChange,
    onOpen: () => setOpen(true),
    onClose: () => setOpen(false),
  };
}
