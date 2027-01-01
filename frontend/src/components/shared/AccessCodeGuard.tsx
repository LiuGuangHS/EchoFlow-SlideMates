import { useState, useEffect, type ReactNode } from 'react';
import { checkAccessCode, verifyAccessCode } from '@/api/endpoints';
import { useT } from '@/hooks/useT';
import { Loader2, RefreshCw } from 'lucide-react';
import logo from '@/assets/logo.png';
import { Button } from './Button';
import { Input } from './Input';

const STORAGE_KEY = 'banana-access-code';

const translations = {
  zh: {
    title: '请输入访问口令',
    placeholder: '输入口令',
    submit: '确认',
    error: '口令错误，请重试',
    networkError: '网络错误，请稍后重试',
    connectError: '无法连接到后端服务',
    connectHint: '请检查后端服务是否正常运行',
    retry: '重试',
  },
  en: {
    title: 'Enter Access Code',
    placeholder: 'Enter code',
    submit: 'Submit',
    error: 'Invalid code, please try again',
    networkError: 'Network error, please try later',
    connectError: 'Cannot connect to backend service',
    connectHint: 'Please check if the backend service is running',
    retry: 'Retry',
  },
};

export function AccessCodeGuard({ children }: { children: ReactNode }) {
  const t = useT(translations);
  const [status, setStatus] = useState<'loading' | 'prompt' | 'pass' | 'connectError'>('loading');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const checkAccess = async () => {
    setStatus('loading');
    try {
      const res = await checkAccessCode();
      if (!res.data) throw new Error('Missing access settings');
      if (!res.data.enabled) { setStatus('pass'); return; }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const v = await verifyAccessCode(saved);
        if (v.data?.valid) { setStatus('pass'); return; }
        localStorage.removeItem(STORAGE_KEY);
      }
      setStatus('prompt');
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      setStatus('connectError');
    }
  };

  useEffect(() => { checkAccess(); }, []);

  const handleSubmit = async () => {
    if (!code.trim() || verifying) return;
    setVerifying(true);
    setError('');
    try {
      const res = await verifyAccessCode(code.trim());
      if (res.data?.valid) {
        localStorage.setItem(STORAGE_KEY, code.trim());
        setStatus('pass');
      } else {
        setError(t('error'));
      }
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      setError(status === 403 ? t('error') : t('networkError'));
    } finally {
      setVerifying(false);
    }
  };

  if (status === 'pass') return <>{children}</>;
  if (status === 'loading') return <div className="grid min-h-dvh place-items-center text-action"><Loader2 size={24} className="animate-spin" /></div>;

  return (
    <main className="canvas-grid grid min-h-dvh place-items-center p-5">
      <section className="studio-panel w-full max-w-[380px] p-7 shadow-panel">
        <div className="mb-7 flex items-center justify-center gap-2 text-lg font-bold tracking-tight">
          <img src={logo} width={36} height={36} alt="" />EchoFlow SlideMates
        </div>
        {status === 'connectError' ? (
          <div className="text-center">
            <h1 className="font-semibold">{t('connectError')}</h1>
            <p className="mb-6 mt-2 text-sm text-foreground-secondary">{t('connectHint')}</p>
            <Button className="w-full" icon={<RefreshCw size={16} />} onClick={checkAccess}>{t('retry')}</Button>
          </div>
        ) : (
          <form onSubmit={event => { event.preventDefault(); void handleSubmit(); }} className="space-y-4">
            <Input
              type="password" autoComplete="current-password" label={t('title')}
              placeholder={t('placeholder')} value={code} onChange={event => setCode(event.target.value)}
              error={error} autoFocus
            />
            <Button type="submit" className="w-full" loading={verifying} disabled={!code.trim()}>{t('submit')}</Button>
          </form>
        )}
      </section>
    </main>
  );
}
