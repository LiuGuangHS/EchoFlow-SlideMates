import * as Collapsible from '@radix-ui/react-collapsible';
import { Link2 } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';
import { useT } from '@/hooks/useT';
import type { Settings } from '@/types';
import { settingsI18n } from './settingsI18n';
import type { useSettingsOAuth } from './useSettingsOAuth';

export function SettingsOAuth({ settings, auth }: {
  settings: Settings | null;
  auth: ReturnType<typeof useSettingsOAuth>;
}) {
  const t = useT(settingsI18n);
  const connected = settings?.openai_oauth_connected;
  const account = settings?.openai_oauth_account_id;
  return (
    <div className="space-y-3 text-sm text-foreground-secondary">
      {!auth.dialogOpen && (
        <h2 className="section-title flex items-center gap-2.5 text-foreground">
          <Link2 size={20} className="text-action" />{t('settings.openaiOAuth.title')}
        </h2>
      )}
      <p>{t('settings.openaiOAuth.description')}</p>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-background-tertiary p-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`size-2 shrink-0 rounded-full ${connected ? 'bg-emerald-500' : 'bg-foreground-tertiary'}`} />
          <span className="shrink-0 font-medium text-foreground">
            {connected ? t('settings.openaiOAuth.connected') : t('settings.openaiOAuth.disconnected')}
          </span>
          {connected && account && <span className="break-all">{account}</span>}
        </div>
        {connected ? (
          <Button size="sm" variant="secondary" loading={auth.disconnecting} onClick={auth.disconnect}>
            {auth.disconnecting ? t('settings.openaiOAuth.disconnecting') : t('settings.openaiOAuth.disconnectBtn')}
          </Button>
        ) : (
          <Button size="sm" loading={auth.connecting} disabled={auth.submitting} onClick={auth.login}>
            {auth.connecting ? t('settings.openaiOAuth.connecting') : t('settings.openaiOAuth.loginBtn')}
          </Button>
        )}
      </div>
      <p className="text-[13px]">{t('settings.openaiOAuth.hint')}</p>
      {!connected && (
        <Collapsible.Root open={auth.manualOpen} onOpenChange={auth.setManualOpen}>
          <Collapsible.Trigger className="text-[13px] font-medium text-action hover:underline">
            {t('settings.openaiOAuth.manualCallbackLabel')}
          </Collapsible.Trigger>
          <Collapsible.Content className="mt-3 space-y-2">
            <p className="text-[13px]">{t('settings.openaiOAuth.manualCallbackHint')}</p>
            <form className="flex items-center gap-2" onSubmit={event => {
              event.preventDefault();
              void auth.submitCallback();
            }}>
              <Input
                type="text" className="h-9 text-[13px]" autoComplete="off" spellCheck={false}
                aria-label={t('settings.openaiOAuth.manualCallbackPlaceholder')}
                placeholder={t('settings.openaiOAuth.manualCallbackPlaceholder')}
                value={auth.callbackUrl} onChange={event => auth.setCallbackUrl(event.target.value)}
              />
              <Button type="submit" size="sm" loading={auth.submitting} disabled={!auth.callbackUrl.trim()}>
                {t('settings.openaiOAuth.manualCallbackSubmit')}
              </Button>
            </form>
          </Collapsible.Content>
        </Collapsible.Root>
      )}
    </div>
  );
}
