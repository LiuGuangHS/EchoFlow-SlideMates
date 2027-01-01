import { useEffect, useRef, useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { useEventListener, useTimeout } from 'usehooks-ts';

const IDLE_DELAY = 2500;

export function usePresentationFullscreen(onClose: () => void) {
  const player = useRef<HTMLDivElement>(null);
  const documentRef = useRef(document);
  const [fullscreen, setFullscreen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [idle, setIdle] = useState(false);
  const hide = useDebouncedCallback(() => setIdle(true), IDLE_DELAY);

  useTimeout(() => setFailed(false), failed ? 2500 : null);
  useEventListener('fullscreenchange', () => {
    setFullscreen(document.fullscreenElement === player.current);
  }, documentRef);

  useEffect(() => {
    setIdle(false);
    if (fullscreen) hide();
    return hide.cancel;
  }, [fullscreen, hide]);

  function wake() {
    if (!fullscreen) return;
    setIdle(false);
    hide();
  }

  async function toggle() {
    const element = player.current;
    if (pending || !element) return;
    setPending(true);
    setFailed(false);
    try {
      if (document.fullscreenElement === element) {
        await document.exitFullscreen();
      } else {
        await element.requestFullscreen();
        // The user can close the dialog while the browser decides the request.
        if (!element.isConnected && document.fullscreenElement === element) await document.exitFullscreen();
      }
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  async function close() {
    // Browsers may reset focus on fullscreen exit. Let Dialog restore it afterwards.
    if (player.current && document.fullscreenElement === player.current) {
      await document.exitFullscreen().catch(() => {});
    }
    onClose();
  }

  return { player, fullscreen, pending, failed, hidden: fullscreen && idle, wake, toggle, close };
}
