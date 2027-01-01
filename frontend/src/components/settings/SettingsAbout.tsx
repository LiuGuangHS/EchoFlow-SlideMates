import { useEffect, useState, type FC } from 'react';
import useSWRMutation from 'swr/mutation';
import { ArrowUp, Info, RefreshCw, CheckCircle } from 'lucide-react';
import { checkForUpdates, type UpdateCheckInfo } from '@/api/endpoints';
import { Button } from '@/components/shared/Button';
import { Skeleton } from '@/components/shared/Loading';
import { Modal } from '@/components/shared/Modal';
import { ReleaseNotes } from '@/components/shared/ReleaseNotes';
import { availableUpdate, useDesktopUpdates } from '@/hooks/useDesktopUpdates';
import { Toggle } from '@/components/shared/Toggle';
import type { DesktopAutoUpdateSettings, DesktopUpdateCheckResult, DesktopUpdateElectronApi } from '@/types/desktopUpdate';
import { repositoryUrl } from '@/hooks/useGithubStats';
import { isDesktop } from '@/utils';
import { appVersion } from '@/utils/appVersion';
import { SettingsSection } from './SettingsLayout';

type SettingsTranslator = (key: string, values?: Record<string, string>) => string;

interface UpdateResultView {
  status: 'up_to_date' | 'update_available' | 'downloading' | 'update_downloaded' | 'unknown';
  updateAvailable: boolean;
  version: string;
  downloadUrl?: string;
  canAutoUpdate?: boolean;
  progress?: number;
  notes?: string;
}

function getLatestVersion(info: UpdateCheckInfo): string {
  const sha = info.latest?.sha;
  if (sha) {
    return sha.length > 7 ? sha.slice(0, 7) : sha;
  }
  return info.latest?.tag || '';
}

function toUpdateResultView(info: UpdateCheckInfo): UpdateResultView {
  return {
    status: info.status,
    updateAvailable: info.update_available,
    version: getLatestVersion(info),
  };
}

function toDesktopUpdateResultView(info: DesktopUpdateCheckResult): UpdateResultView {
  const update = availableUpdate(info);
  if (!update) {
    return {
      status: info.status === 'up_to_date' ? 'up_to_date' : 'unknown',
      updateAvailable: false,
      version: info.latestVersion,
    };
  }
  const { status } = info;
  return {
    status: status === 'downloading' || status === 'update_downloaded' ? status : 'update_available',
    updateAvailable: true,
    version: update.version,
    downloadUrl: update.url,
    canAutoUpdate: info.canAutoUpdate,
    progress: info.progress?.percent,
    notes: update.notes,
  };
}

function formatUpdateMessage(t: SettingsTranslator, info: UpdateResultView): string {
  if (info.status === 'up_to_date') return t('settings.about.upToDate');
  if (info.status === 'update_available') return t('settings.about.updateAvailable', { version: info.version });
  if (info.status === 'downloading') {
    return t('settings.about.updateDownloading', {
      version: info.version,
      progress: String(Math.round(info.progress || 0)),
    });
  }
  if (info.status === 'update_downloaded') return t('settings.about.updateReady', { version: info.version });
  return t('settings.about.unknown');
}

function AutomaticUpdates({ api, t }: { api?: DesktopUpdateElectronApi; t: SettingsTranslator }) {
  const [settings, setSettings] = useState<DesktopAutoUpdateSettings>();
  const { trigger, isMutating, error } = useSWRMutation(
    'desktop-automatic-updates',
    async (_, { arg }: { arg: 'load' | boolean }) => {
      if (arg === 'load') return await api?.getAutoUpdateSettings?.() ?? { automaticUpdatesEnabled: true };
      if (!api?.setAutomaticUpdatesEnabled) throw new Error(t('settings.about.automaticUpdatesSaveFailed'));
      return api.setAutomaticUpdatesEnabled(arg);
    },
    {
      revalidate: false, throwOnError: false,
      onSuccess: result => setSettings(previous => ({ ...previous, ...result })),
    },
  );

  useEffect(() => { void trigger('load'); }, [trigger]);

  if (!settings && !error) return <Skeleton className="mb-4 h-[74px] rounded-xl" />;
  const name = settings?.canAutoUpdate === false ? 'automaticUpdateChecks' : 'automaticUpdates';
  const label = t('settings.about.' + name);

  return (
    <div className="mb-4 flex items-center justify-between gap-4 rounded-xl border border-border bg-background-tertiary px-4 py-3">
      <div className="min-w-0">
        <div className="font-medium">{label}</div>
        <p className="mt-0.5 text-sm text-foreground-secondary">{t('settings.about.' + name + 'Desc')}</p>
        {error && (
          <p role="alert" className="mt-1 text-sm text-error">
            {t('settings.about.automaticUpdatesSaveFailed')} {error.message}
          </p>
        )}
      </div>
      <Toggle
        checked={settings?.automaticUpdatesEnabled ?? true} aria-label={label}
        disabled={isMutating || !api?.setAutomaticUpdatesEnabled}
        onCheckedChange={enabled => void trigger(enabled)}
      />
    </div>
  );
}

export const SettingsAbout: FC<{ t: SettingsTranslator }> = ({ t }) => {
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateActionPending, setUpdateActionPending] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateResultView | null>(null);
  const [updateError, setUpdateError] = useState('');
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const { api: desktopUpdateApi, run } = useDesktopUpdates('manual', state => {
    setUpdateInfo(toDesktopUpdateResultView(state));
  });

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateError('');
    try {
      if (isDesktop) {
        const response = await desktopUpdateApi!.checkForUpdates();
        setUpdateInfo(toDesktopUpdateResultView(response));
      } else {
        const response = await checkForUpdates();
        setUpdateInfo(response.data ? toUpdateResultView(response.data) : null);
      }
      setUpdateDialogOpen(true);
    } catch (error: any) {
      setUpdateInfo(null);
      setUpdateError(error?.response?.data?.error?.message || error?.message || t('settings.about.failed'));
      setUpdateDialogOpen(true);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleDesktopUpdateAction = async () => {
    if (!desktopUpdateApi || !updateInfo || updateActionPending) return;
    setUpdateActionPending(true);
    setUpdateError('');
    try {
      await run(updateInfo);
    } catch (error: any) {
      setUpdateError(error?.message || t('settings.about.failed'));
    } finally {
      setUpdateActionPending(false);
    }
  };

  async function showChangelog() {
    if (!updateInfo?.downloadUrl) return;
    try {
      await desktopUpdateApi?.openExternal(updateInfo.downloadUrl);
    } catch (error) {
      setUpdateError(error instanceof Error ? error.message : t('settings.about.failed'));
    }
  }

  const showSuccessCheck = updateInfo?.status === 'up_to_date';

  return (
    <>
      <SettingsSection id="about" title={t('settings.sections.about')} icon={<Info size={20} />}>
        {isDesktop && <AutomaticUpdates api={desktopUpdateApi} t={t} />}
        <div className="flex flex-col gap-3 text-sm text-foreground-secondary sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div title={appVersion.detail} aria-label={`${t('settings.about.version')} ${appVersion.detail}`}>
              {t('settings.about.version')}: {appVersion.display}
            </div>
            <a
              href={repositoryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-action hover:underline"
            >
              {t('settings.about.source')}
            </a>
            {updateInfo && (
              <div className={updateInfo.updateAvailable ? 'text-orange-600 dark:text-orange-400' : 'text-foreground-secondary'}>
                <div>{formatUpdateMessage(t, updateInfo)}</div>
              </div>
            )}
            {updateError && (
              <div className="text-red-600 dark:text-red-400">
                {t('settings.about.failed')}: {updateError}
              </div>
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={16} className={checkingUpdate ? 'animate-spin' : ''} />}
            onClick={handleCheckUpdate}
            loading={checkingUpdate}
          >
            {checkingUpdate ? t('settings.about.checking') : t('settings.about.checkUpdate')}
          </Button>
        </div>
      </SettingsSection>

      <Modal isOpen={updateDialogOpen} onClose={() => setUpdateDialogOpen(false)} title={t('settings.about.resultTitle')}>
        <div className="space-y-4">
          {updateInfo && (
            <div className="space-y-2 text-sm text-foreground-secondary">
              <div className="flex flex-col items-center gap-3 py-2 text-center">
                {showSuccessCheck && (
                  <CheckCircle
                    size={44}
                    data-testid="update-success-icon"
                    className="text-green-600 dark:text-green-400"
                    aria-hidden="true"
                  />
                )}
                {updateInfo.updateAvailable && (
                  <ArrowUp
                    size={44}
                    data-testid="update-available-icon"
                    className="text-orange-600 dark:text-orange-400"
                    aria-hidden="true"
                  />
                )}
                <p className={updateInfo.updateAvailable
                  ? 'text-xl font-semibold text-orange-600 dark:text-orange-400'
                  : 'text-xl font-semibold text-foreground'
                }>
                  {formatUpdateMessage(t, updateInfo)}
                </p>
              </div>
              {updateInfo.updateAvailable && (
                <ReleaseNotes
                  notes={updateInfo.notes} title={t('settings.about.summary')} changelogLabel={t('settings.about.changelog')}
                  onChangelog={updateInfo.downloadUrl ? showChangelog : undefined}
                />
              )}
            </div>
          )}
          {updateError && (
            <p className="text-sm text-red-600 dark:text-red-400">
              {t('settings.about.failed')}: {updateError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            {isDesktop && updateInfo?.updateAvailable && updateInfo.status !== 'downloading' && (
              <Button
                size="sm"
                onClick={handleDesktopUpdateAction}
                loading={updateActionPending}
              >
                {updateInfo.status === 'update_downloaded'
                  ? t('settings.about.restart')
                  : updateInfo.canAutoUpdate
                    ? t('settings.about.download')
                    : t('settings.about.fallbackDownload')}
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => setUpdateDialogOpen(false)}>
              {updateInfo?.updateAvailable ? t('settings.about.later') : t('settings.about.close')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
