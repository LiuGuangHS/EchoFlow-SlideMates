import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '@/api/endpoints';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { isDesktop } from '@/utils';
import { startOpenAIOAuthMonitor } from '@/utils/openaiOAuthMonitor';
import { settingsI18n } from './settingsI18n';

export function useSettingsOAuth(onStatus: (connected: boolean, accountId: string | null) => void) {
  const t = useT(settingsI18n);
  const { show } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const selection = useRef<() => void>();
  const popup = useRef<Window | null>(null);
  const stopMonitor = useRef<() => void>();
  const attempt = useRef(0);

  const stop = useCallback(() => {
    attempt.current++;
    stopMonitor.current?.();
    stopMonitor.current = undefined;
    popup.current?.close();
    popup.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  function askForLogin(applySelection: () => void) {
    selection.current = applySelection;
    setDialogOpen(true);
  }

  function close() {
    stop();
    selection.current = undefined;
    setConnecting(false);
    setSubmitting(false);
    setCallbackUrl('');
    setManualOpen(false);
    setDialogOpen(false);
  }

  function connected(accountId: string | null) {
    selection.current?.();
    close();
    onStatus(true, accountId);
    show({ message: t('settings.openaiOAuth.manualCallbackSuccess'), type: 'success' });
  }

  function failed(message: string) {
    stop();
    setConnecting(false);
    setSubmitting(false);
    show({ message, type: 'error' });
  }

  async function login() {
    stop();
    const id = attempt.current;
    setConnecting(true);
    // The browser needs user activation to open a popup. Electron opens the returned URL externally.
    const open = (url: string) => window.open(url, 'openai-oauth', 'width=600,height=700');
    const reserved = isDesktop ? null : open('about:blank');
    if (!isDesktop && (!reserved || reserved.closed)) return failed(t('settings.openaiOAuth.popupBlocked'));
    popup.current = reserved;

    try {
      const response = await api.getOpenAIOAuthUrl();
      if (attempt.current !== id) return;
      if (!response.success || !response.data?.auth_url) return failed(t('settings.openaiOAuth.connectFailed'));
      if (response.data.callback_server_available === false) {
        setManualOpen(true);
        show({ message: t('settings.openaiOAuth.callbackPortBusy'), type: 'warning' });
      }
      if (reserved?.closed) return failed(t('settings.openaiOAuth.popupBlocked'));
      if (reserved) reserved.location.href = response.data.auth_url;
      else open(response.data.auth_url);
      stopMonitor.current = startOpenAIOAuthMonitor({
        desktop: isDesktop,
        popup: reserved,
        getStatus: async () => {
          const status = await api.getOpenAIOAuthStatus();
          return status.success && status.data ? status.data : null;
        },
        onConnected: status => connected(status.account_id || null),
        onFailure: (reason, message) => failed(reason === 'timeout'
          ? t('settings.openaiOAuth.connectTimeout')
          : message || t('settings.openaiOAuth.connectFailed')),
      }).stop;
    } catch {
      if (attempt.current === id) failed(t('settings.openaiOAuth.connectFailed'));
    }
  }

  async function disconnect() {
    setDisconnecting(true);
    try {
      const response = await api.disconnectOpenAIOAuth();
      if (!response.success) throw new Error();
      onStatus(false, null);
      show({ message: t('settings.openaiOAuth.disconnectSuccess'), type: 'success' });
    } catch {
      show({ message: t('settings.openaiOAuth.disconnectFailed'), type: 'error' });
    } finally {
      setDisconnecting(false);
    }
  }

  async function submitCallback() {
    const url = callbackUrl.trim();
    if (!url || submitting) return;
    const id = attempt.current;
    setSubmitting(true);
    try {
      const response = await api.submitOAuthManualCallback(url);
      if (attempt.current !== id) return;
      if (!response.success) throw new Error();
      connected(response.data?.account_id || null);
    } catch {
      if (attempt.current !== id) return;
      setSubmitting(false);
      show({ message: t('settings.openaiOAuth.connectFailed'), type: 'error' });
    }
  }

  return {
    dialogOpen, askForLogin, close, connecting, login, disconnecting, disconnect,
    manualOpen, setManualOpen, callbackUrl, setCallbackUrl, submitting, submitCallback,
  };
}
