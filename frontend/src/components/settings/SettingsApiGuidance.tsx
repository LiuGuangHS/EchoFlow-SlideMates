import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, HelpCircle } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { useToast } from '@/components/shared/Toast';
import { useT } from '@/hooks/useT';
import { publicAssetPath } from '@/utils';
import { getVolcengineUrl } from './providerConfig';
import { settingsI18n } from './settingsI18n';

const ECHOFLOW_API_URL = 'https://api.echoflow.cn/';
const VOLCENGINE_APIKEY_URL = 'https://ai.volcengine.com/console/apikey';

function GuideLink({ href, children, copyable }: { href: string; children: ReactNode; copyable?: boolean }) {
  const t = useT(settingsI18n);
  const { show } = useToast();

  async function copy() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(href);
      } else {
        const field = document.createElement('textarea');
        field.value = href;
        field.className = 'sr-only';
        document.body.appendChild(field);
        field.select();
        try {
          if (!document.execCommand('copy')) throw new Error('Copy failed');
        } finally {
          field.remove();
        }
      }
      show({ message: t('settings.apiKeyHelp.copied'), type: 'success' });
    } catch {
      show({ message: t('settings.apiKeyHelp.copyFailed'), type: 'error' });
    }
  }

  return (
    <>
      <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-action underline-offset-2 hover:underline">
        {children}
      </a>
      {copyable && (
        <button type="button" onClick={copy} className="control ml-1 h-6 px-1.5 text-xs text-action">
          <Copy size={12} />{t('settings.apiKeyHelp.copyLink')}
        </button>
      )}
    </>
  );
}

function KeyGuide({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <p className="flex items-center gap-1.5 font-medium text-foreground">
        <HelpCircle size={15} className="shrink-0 text-action" />{title}
      </p>
      <ol className="mt-1 list-decimal space-y-1 pl-5 marker:text-foreground-tertiary">{children}</ol>
    </div>
  );
}

export function SettingsApiGuidance({ provider, onApply }: { provider: string; onApply: () => void }) {
  const t = useT(settingsI18n);
  const { i18n } = useTranslation();
  const zh = i18n.language.startsWith('zh');
  const agentPlan = provider === 'volcengine';
  const panel = 'rounded-xl bg-background-tertiary p-4 text-sm leading-relaxed text-foreground-secondary';

  if (!agentPlan && provider !== 'doubao') {
    const [before, after] = t('settings.apiKeyHelp.step1', { link: '{{link}}' }).split('{{link}}');
    return (
      <div className={panel}>
        <p>
          {t('settings.apiKeyTip.before')}
          <GuideLink href={ECHOFLOW_API_URL}>{t('settings.apiKeyTip.linkLabel')}</GuideLink>
          {t('settings.apiKeyTip.after')}
        </p>
        <p className="mt-1">{t('settings.apiKeyContactTip')}</p>
        <KeyGuide title={t('settings.apiKeyHelp.title')}>
          <li>
            {before}<GuideLink href={ECHOFLOW_API_URL} copyable>{t('settings.apiKeyHelp.linkLabel')}</GuideLink>{after}
          </li>
          <li>
            {t('settings.apiKeyHelp.step2Before')}
            <GuideLink href="https://api.echoflow.cn/console/topup">{t('settings.apiKeyHelp.step2Wallet')}</GuideLink>
            {t('settings.apiKeyHelp.step2After')}
          </li>
          <li>{t('settings.apiKeyHelp.step3')}</li>
          <li>{t('settings.apiKeyHelp.step4')}</li>
        </KeyGuide>
      </div>
    );
  }

  const promo = agentPlan ? 'settings.volcenginePromo' : 'settings.doubaoVolcenginePromo';
  const guide = agentPlan ? 'settings.volcengineKeyHelp' : 'settings.doubaoKeyHelp';
  const url = getVolcengineUrl(zh);
  return (
    <div data-testid="volcengine-campaign-promo" className={panel}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0">
          <img
            src={publicAssetPath(zh ? '/volcengine/huoshan.png' : '/volcengine/byteplus.png')}
            alt={zh ? '火山引擎' : 'BytePlus'} className="h-9 w-auto max-w-[160px] object-contain"
          />
        </a>
        <p className="font-medium text-foreground">{t(promo + '.title')}</p>
      </div>
      <p className="mt-2">{t(promo + '.body')} <GuideLink href={url}>{t(promo + '.cta')}</GuideLink></p>
      <KeyGuide title={t(guide + '.title')}>
        <li>{t(guide + '.step1')} <GuideLink href={url} copyable>{t(promo + '.guideLink')}</GuideLink></li>
        <li>{t(guide + '.step2')}</li>
        <li>
          {t(guide + '.step3')}{' '}
          {agentPlan && <GuideLink href={VOLCENGINE_APIKEY_URL} copyable>{t(guide + '.apikeyConsoleLabel')}</GuideLink>}
        </li>
        <li>{t(guide + '.step4')}</li>
      </KeyGuide>
      <Button variant="secondary" size="sm" className="mt-4" onClick={onApply}>{t(promo + '.applyModels')}</Button>
    </div>
  );
}
