import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  FolderOpen, Globe2, HelpCircle, ImagePlus, ImageIcon, LayoutGrid, Settings,
} from 'lucide-react';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';

const HelpModal = lazy(() => import('@/components/shared/HelpModal').then(module => ({ default: module.HelpModal })));

const copy = {
  zh: {
    home: '创作台', history: '历史项目', generate: '素材生成', library: '素材中心',
    help: '帮助', settings: '设置', menu: '导航菜单', language: '切换到英文',
  },
  en: {
    home: 'Create', history: 'History', generate: 'Generate Material', library: 'Material Center',
    help: 'Help', settings: 'Settings', menu: 'Navigation', language: 'Switch to Chinese',
  },
};

const routes = [
  { to: '/', icon: LayoutGrid, key: 'home' },
  { to: '/history', icon: FolderOpen, key: 'history' },
  { to: '/materials/generate', icon: ImagePlus, key: 'generate' },
  { to: '/materials/center', icon: ImageIcon, key: 'library' },
];

const layout = {
  web: 'hidden h-full items-center gap-1 lg:flex 2xl:gap-4',
  menu: 'grid gap-1',
  desktop: 'flex items-center gap-0.5',
};

export function WorkspaceNav({ mode, onNavigate }: {
  mode: keyof typeof layout;
  onNavigate?: () => void;
}) {
  const t = useT(copy);
  const desktop = mode === 'desktop';

  return (
    <nav aria-label={t('menu')} className={layout[mode]}>
      {routes.map(({ to, icon: Icon, key }) => (
        <NavLink
          end
          key={to}
          to={to}
          title={t(key)}
          onClick={onNavigate}
          className={({ isActive }) => cn(
            'flex items-center rounded-lg font-medium transition-colors',
            desktop ? 'gap-1.5 px-2 py-2 text-xs' : 'gap-2 px-3 py-2.5 text-sm lg:px-2 xl:px-3',
            isActive ? 'bg-action-tint text-action' : 'text-foreground-secondary hover:bg-background-hover hover:text-foreground'
          )}
        >
          <Icon size={desktop ? 15 : 17} strokeWidth={1.9} className={mode === 'web' ? 'hidden xl:block' : undefined} />
          <span className={desktop ? 'sr-only lg:not-sr-only' : undefined}>{t(key)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export function LanguageButton() {
  const { i18n } = useTranslation();
  const t = useT(copy);
  const zh = i18n.language?.startsWith('zh');
  return (
    <button
      type="button"
      title={t('language')}
      aria-label={t('language')}
      className="control h-9 px-2"
      onClick={() => i18n.changeLanguage(zh ? 'en' : 'zh')}
    >
      <Globe2 size={17} />
      <span className="text-xs font-semibold">{zh ? 'EN' : '中文'}</span>
    </button>
  );
}

export function WorkspaceActions({ desktop = false }: { desktop?: boolean }) {
  const t = useT(copy);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [helpOpen, setHelpOpen] = useState(false);
  const settingsActive = pathname === '/settings';

  useEffect(() => {
    if (params.get('action') !== 'help') return;
    setHelpOpen(true);
    const next = new URLSearchParams(params);
    next.delete('action');
    setParams(next, { replace: true });
  }, [params, setParams]);

  return (
    <>
      <button type="button" className="control-square" aria-label={t('help')} title={t('help')} onClick={() => setHelpOpen(true)}>
        <HelpCircle size={desktop ? 16 : 19} />
      </button>
      <button
        type="button"
        className={cn('control-square', desktop && 'lg:w-auto lg:px-2 lg:text-xs', settingsActive && 'bg-action-tint text-action')}
        title={t('settings')}
        aria-label={t('settings')}
        aria-current={settingsActive ? 'page' : undefined}
        onClick={() => !settingsActive && navigate('/settings', { state: { from: pathname } })}
      >
        <Settings size={desktop ? 16 : 19} />
        {desktop && <span className="hidden lg:inline">{t('settings')}</span>}
      </button>
      {helpOpen && (
        <Suspense fallback={null}>
          <HelpModal isOpen onClose={() => setHelpOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
