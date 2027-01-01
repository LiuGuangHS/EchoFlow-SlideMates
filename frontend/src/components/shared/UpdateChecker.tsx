import { useState } from 'react';
import { Download, RefreshCw, Rocket } from 'lucide-react';
import { availableUpdate, useDesktopUpdates } from '@/hooks/useDesktopUpdates';
import { useT } from '@/hooks/useT';
import { DESKTOP_TITLEBAR_HEIGHT } from '@/utils';
import type { DesktopUpdateCheckResult } from '@/types/desktopUpdate';
import { Button } from './Button';
import { Modal } from './Modal';
import { ProgressBar } from './ProgressBar';
import { ReleaseNotes } from './ReleaseNotes';

const updateI18n = {
  zh: {
    title: '发现新版本',
    versionAvailable: 'EchoFlow SlideMates v{{version}} 已发布',
    summary: '本次更新',
    changelog: '查看完整更新日志',
    updateNow: '立即更新',
    openDownload: '前往下载',
    later: '稍后更新',
    downloading: '正在下载更新',
    downloadProgress: '已下载 {{progress}}%',
    ready: '更新已下载完成',
    readyDescription: '重启 EchoFlow SlideMates 即可完成安装。',
    restart: '重启并更新',
    restartLater: '稍后重启',
    failed: '更新失败，请重试',
  },
  en: {
    title: 'New version available',
    versionAvailable: 'EchoFlow SlideMates v{{version}} is available',
    summary: "What's new",
    changelog: 'View full changelog',
    updateNow: 'Update now',
    openDownload: 'Open download page',
    later: 'Update later',
    downloading: 'Downloading update',
    downloadProgress: '{{progress}}% downloaded',
    ready: 'Update downloaded',
    readyDescription: 'Restart EchoFlow SlideMates to finish installing the update.',
    restart: 'Restart to update',
    restartLater: 'Restart later',
    failed: 'Update failed. Try again.',
  },
};

export function UpdateChecker() {
  const [updateState, setUpdateState] = useState<DesktopUpdateCheckResult | null>(null);
  const [deferredVersion, setDeferredVersion] = useState<string | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');
  const t = useT(updateI18n);

  const { api, run } = useDesktopUpdates('automatic', setUpdateState);
  const update = availableUpdate(updateState);
  if (!update) return null;

  const isOpen = updateState?.checkSource === 'automatic' && deferredVersion !== update.version;
  const isDownloading = updateState?.status === 'downloading';
  const isDownloaded = updateState?.status === 'update_downloaded';
  const progress = Math.max(0, Math.min(100, updateState?.progress?.percent || 0));

  const handleLater = () => {
    setDeferredVersion(update.version);
    setActionError('');
  };

  const handleChangelog = async () => {
    try {
      await api?.openExternal(update.url);
    } catch {
      setActionError(t('failed'));
    }
  };

  const handlePrimaryAction = async () => {
    if (actionPending || !updateState) return;
    setActionPending(true);
    setActionError('');
    try {
      const result = await run({ ...updateState, downloadUrl: update.url });
      if (result === 'external') setDeferredVersion(update.version);
    } catch {
      setActionError(t('failed'));
    } finally {
      setActionPending(false);
    }
  };

  const primaryLabel = isDownloaded
    ? t('restart')
    : updateState?.canAutoUpdate
      ? t('updateNow')
      : t('openDownload');

  return (
    <Modal isOpen={isOpen} onClose={handleLater} title={t('title')} size="md">
      <div className="space-y-5">
        <div className="flex items-start gap-4 rounded-2xl bg-action-tint p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-action text-white shadow-sm">
            <Rocket size={22} aria-hidden="true" />
          </div>
          <div className="min-w-0 pt-0.5">
            <p className="text-base font-semibold text-foreground">
              {isDownloaded ? t('ready') : t('versionAvailable', { version: update.version })}
            </p>
            {isDownloaded && (
              <p className="mt-1 text-sm text-foreground-secondary">
                {t('readyDescription')}
              </p>
            )}
          </div>
        </div>

        <ReleaseNotes
          notes={update.notes} title={t('summary')} changelogLabel={t('changelog')} onChangelog={handleChangelog}
        />

        {isDownloading && (
          <div className="space-y-2" aria-live="polite">
            <div className="flex items-center justify-between text-sm text-foreground-secondary">
              <span>{t('downloading')}</span>
              <span>{t('downloadProgress', { progress: String(Math.round(progress)) })}</span>
            </div>
            <ProgressBar label={t('downloading')} value={progress} />
          </div>
        )}

        {actionError && <p className="text-sm font-medium text-red-600 dark:text-red-400">{actionError}</p>}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" size="sm" onClick={handleLater}>
            {isDownloaded ? t('restartLater') : t('later')}
          </Button>
          {!isDownloading && (
            <Button
              size="sm"
              onClick={handlePrimaryAction}
              loading={actionPending}
              icon={isDownloaded ? <RefreshCw size={16} /> : <Download size={16} />}
            >
              {primaryLabel}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function getDesktopTopInset(): number {
  return DESKTOP_TITLEBAR_HEIGHT;
}
