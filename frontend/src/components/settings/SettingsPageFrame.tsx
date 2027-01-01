import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useEventListener } from 'usehooks-ts';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUp } from 'lucide-react';
import { PageShell } from '@/components/workspace/PageShell';
import { useT } from '@/hooks/useT';
import { settingsI18n } from './settingsI18n';

const sections = ['apiConfig', 'modelConfig', 'mineruConfig', 'imageConfig', 'outputLanguage', 'baiduOcr', 'elevenlabs', 'advancedSettings', 'serviceTest', 'about'];

function currentSection() {
  if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) {
    return 'about';
  }
  const reached = sections.filter(key => {
    const heading = document.getElementById('settings-' + key);
    return heading && heading.getBoundingClientRect().top <= 145;
  });
  return reached[reached.length - 1] || sections[0];
}

function SettingsNavigation({ active, openAdvanced }: { active: string; openAdvanced: () => void }) {
  const t = useT(settingsI18n);
  const current = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const link = current.current;
    const nav = link?.parentElement;
    if (!link || !nav || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
  }, [active]);

  return (
    <nav aria-label={t('settings.title')} className="sticky top-[55px] z-10 -mx-4 flex gap-1 overflow-x-auto bg-canvas px-4 py-2 sm:top-[68px] sm:mx-0 sm:px-0 lg:top-24 lg:block lg:space-y-1 lg:self-start lg:py-0">
      {sections.map(key => (
        <a
          key={key}
          ref={key === active ? current : undefined}
          href={'#settings-' + key}
          className="control h-10 shrink-0 justify-start whitespace-nowrap lg:whitespace-normal lg:text-left px-3 aria-[current=location]:bg-action-tint aria-[current=location]:text-action lg:w-full"
          aria-current={key === active ? 'location' : undefined}
          onClick={event => {
            event.preventDefault();
            if (key === 'advancedSettings') openAdvanced();
            document.getElementById('settings-' + key)?.scrollIntoView({ block: 'start' });
          }}
        >
          {t('settings.sections.' + key)}
        </a>
      ))}
    </nav>
  );
}

export function SettingsPageFrame({ children, openAdvanced }: { children: ReactNode; openAdvanced: () => void }) {
  const t = useT(settingsI18n);
  const navigate = useNavigate();
  const { state } = useLocation();
  const [showTop, setShowTop] = useState(() => window.scrollY > 300);
  const [active, setActive] = useState(sections[0]);

  function updatePosition() {
    setActive(currentSection());
    setShowTop(window.scrollY > 300);
  }

  useEffect(updatePosition, []);
  useEventListener('scroll', updatePosition, undefined, { passive: true });

  return (
    <PageShell
      title={t('settings.title')}
      actions={(
        <button type="button" className="control h-9 px-3" onClick={() => state?.from ? navigate(-1) : navigate('/')}>
          <ArrowLeft size={16} />
          {state?.from && state.from !== '/' ? t('common.back') : t('nav.backToHome')}
        </button>
      )}
    >
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[235px_minmax(0,1fr)] lg:gap-9">
        <SettingsNavigation active={active} openAdvanced={openAdvanced} />
        <div className="min-w-0">{children}</div>
      </div>
      {showTop && (
        <button
          type="button"
          data-testid="back-to-top-button"
          aria-label={t('settings.backToTop')}
          title={t('settings.backToTop')}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="control-square fixed bottom-36 right-3 z-20 size-10 rounded-full border border-border bg-background-elevated text-action shadow-md sm:right-6"
        >
          <ArrowUp size={18} />
        </button>
      )}
    </PageShell>
  );
}
