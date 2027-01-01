import { useEffect, useRef } from 'react';
import { useEventCallback, useTimeout } from 'usehooks-ts';
import type { DesktopUpdateCheckResult, DesktopUpdateElectronApi } from '@/types/desktopUpdate';
import { isDesktop } from '@/utils';

export function availableUpdate(state: DesktopUpdateCheckResult | null) {
  if (!state?.update) return null;
  return ['update_available', 'downloading', 'update_downloaded', 'error'].includes(state.status)
    ? state.update
    : null;
}

interface UpdateAction {
  status?: string;
  canAutoUpdate?: boolean;
  downloadUrl?: string;
}

export function useDesktopUpdates(
  source: 'manual' | 'automatic',
  onStatus: (state: DesktopUpdateCheckResult) => void,
) {
  const api = isDesktop ? (window as Window & { electronAPI?: DesktopUpdateElectronApi }).electronAPI : undefined;
  const receive = useEventCallback(onStatus);
  const automatic = source === 'automatic';

  // Ignore a snapshot if a live event has already superseded it.
  const revision = useRef(0);
  const readInitialStatus = useEventCallback(async () => {
    if (!api) return;
    const startedAt = revision.current;
    const result = await (api.getUpdateState ? api.getUpdateState() : api.checkForUpdates())
      .catch(() => undefined);
    if (result && startedAt === revision.current) receive(result);
  });

  useEffect(() => {
    if (!api) return;
    const unsubscribe = api.onUpdateStatus?.(state => {
      revision.current++;
      receive(state);
    });
    if (automatic && api.getUpdateState) void readInitialStatus();
    return () => {
      revision.current++;
      unsubscribe?.();
    };
  }, [api, automatic, receive, readInitialStatus]);

  // Older desktop bridges only expose the check command.
  useTimeout(readInitialStatus, automatic && api && !api.getUpdateState ? 5000 : null);

  async function run({ status, canAutoUpdate, downloadUrl }: UpdateAction) {
    if (!api || status === 'downloading') return;
    if (status === 'update_downloaded' && api.installUpdate) {
      const result = await api.installUpdate();
      if (!result.success) throw new Error(result.error || 'UPDATE_INSTALL_FAILED');
    } else if (canAutoUpdate && api.downloadUpdate) {
      receive(await api.downloadUpdate());
    } else if (downloadUrl) {
      await api.openExternal(downloadUrl);
      return 'external';
    }
  }

  return { api, run };
}
