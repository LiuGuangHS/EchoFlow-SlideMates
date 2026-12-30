import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@/hooks/useTheme";
import { useTranslation } from "react-i18next";
import logoUrl from "@/assets/logo.png";
import { Sparkles, FolderOpen, ImagePlus, Search, Settings as SettingsIcon, HelpCircle, Globe, Sun, Moon, Monitor, ArrowUp } from "lucide-react";
import { Card, GithubRepoCard } from "@/components/shared";
import { useT } from "@/hooks/useT";
import { settingsI18n } from "./settingsI18n";
const SCROLL_SHOW_THRESHOLD = 300;

export const SettingsPageFrame: React.FC<{
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}> = ({ children, title, subtitle }) => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const { theme, isDark, setTheme } = useTheme();
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLElement>(null);
  const t = useT(settingsI18n);
  const [showTop, setShowTop] = useState(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);

  const navItems = [
    { key: 'new', icon: <Sparkles size={16} />, label: t('home.tabs.idea'), active: false, onClick: () => navigate('/') },
    { key: 'history', icon: <FolderOpen size={16} />, label: t('nav.history'), active: false, onClick: () => navigate('/history') },
    { key: 'material', icon: <ImagePlus size={16} />, label: t('nav.materialGenerate'), active: false, onClick: () => navigate('/materials/generate') },
    { key: 'center', icon: <Search size={16} />, label: t('nav.materialCenter'), active: false, onClick: () => navigate('/materials/center') },
    { key: 'settings', icon: <SettingsIcon size={16} />, label: t('nav.settings'), active: true, onClick: () => {} },
    { key: 'help', icon: <HelpCircle size={16} />, label: t('nav.help'), active: false, onClick: () => navigate('/?action=help') },
  ];

  return (
    <div className="h-screen overflow-hidden bg-[#dfe3ee] dark:bg-background-primary p-3 md:p-5">
      <div className="flex h-full overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-50 via-indigo-50/50 to-violet-50/40 dark:from-background-primary dark:via-background-primary dark:to-background-secondary shadow-[0_24px_80px_rgba(40,45,80,0.16)] ring-1 ring-white/70 dark:ring-border-primary">
      <aside className="hidden md:flex flex-col w-56 shrink-0 bg-white/72 dark:bg-background-secondary/90 border-r border-white/70 dark:border-border-primary backdrop-blur-2xl">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-gray-100 dark:border-border-primary shrink-0">
          <img src={logoUrl} alt="logo" className="h-9 w-9 rounded-2xl object-contain" />
          <span className="text-base font-black leading-tight bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent tracking-tight">
            EchoFlow SlideMates
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <button
              key={item.key}
              onClick={item.onClick}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-[15px] font-semibold transition-all ${
                item.active
                  ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-[0_10px_24px_rgba(79,70,229,0.28)]'
                  : 'text-gray-500 dark:text-foreground-secondary hover:bg-white/80 dark:hover:bg-background-hover hover:text-gray-900 hover:shadow-sm'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="px-3 pb-4 border-t border-gray-100 dark:border-border-primary pt-3 space-y-1">
          <button
            onClick={() => i18n.changeLanguage(i18n.language?.startsWith('zh') ? 'en' : 'zh')}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-800 dark:text-foreground-tertiary dark:hover:bg-background-hover transition-colors"
          >
            <Globe size={16} />
            <span>{i18n.language?.startsWith('zh') ? 'English' : '中文'}</span>
          </button>
          <div className="relative" ref={themeMenuRef}>
            <button
              onClick={() => setIsThemeMenuOpen(!isThemeMenuOpen)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-500 hover:bg-gray-50 hover:text-gray-800 dark:text-foreground-tertiary dark:hover:bg-background-hover transition-colors"
            >
              {theme === 'system' ? <Monitor size={16} /> : isDark ? <Moon size={16} /> : <Sun size={16} />}
              <span>{t('settings.theme.label')}</span>
            </button>
            {isThemeMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsThemeMenuOpen(false)} />
                <div className="absolute left-0 bottom-full mb-1 z-50 bg-white dark:bg-background-elevated border border-gray-100 dark:border-border-primary rounded-xl shadow-lg py-1 min-w-[130px]">
                  {[
                    { mode: 'light' as const, icon: <Sun size={13} />, label: t('settings.theme.light') },
                    { mode: 'dark' as const, icon: <Moon size={13} />, label: t('settings.theme.dark') },
                    { mode: 'system' as const, icon: <Monitor size={13} />, label: t('settings.theme.system') },
                  ].map(({ mode, icon, label }) => (
                    <button
                      key={mode}
                      onClick={() => { setTheme(mode); setIsThemeMenuOpen(false); }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-indigo-50 dark:hover:bg-background-hover transition-colors ${theme === mode ? 'text-indigo-600 font-semibold' : 'text-gray-600 dark:text-foreground-secondary'}`}
                    >
                      {icon}<span>{label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="px-1 pt-1"><GithubRepoCard /></div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="h-14 border-b border-indigo-100/70 dark:border-border-primary bg-white/80 dark:bg-background-secondary/90 backdrop-blur-xl flex items-center justify-between px-4 md:px-6 shrink-0">
          <div className="flex items-center gap-2.5">
            <button className="md:hidden" onClick={() => navigate('/')} aria-label={t('nav.backToHome')}>
              <img src={logoUrl} alt="" className="h-7 w-7 rounded-xl object-contain" />
            </button>
            <span className="text-sm font-semibold text-gray-800 dark:text-foreground-primary">{title || t('settings.title')}</span>
          </div>
          <div className="hidden md:block"><GithubRepoCard /></div>
        </div>

        <main ref={scrollRef} onScroll={event => setShowTop(event.currentTarget.scrollTop > SCROLL_SHOW_THRESHOLD)} className="flex-1 overflow-y-auto">
          <div className="max-w-[1500px] mx-auto px-6 lg:px-12 py-8">
            <Card className="relative overflow-hidden p-5 md:p-6 bg-white/85 dark:bg-background-elevated/90 border-indigo-100/80 dark:border-border-primary shadow-[0_24px_60px_rgba(40,45,80,0.10)] rounded-[2rem] backdrop-blur-sm before:content-[''] before:absolute before:inset-x-0 before:top-0 before:h-32 before:bg-gradient-to-r before:from-indigo-100/60 before:via-violet-100/50 before:to-transparent before:pointer-events-none">
              <div className="relative space-y-6">
                <div className="pb-6 border-b border-indigo-100 dark:border-border-primary rounded-[1.75rem] bg-white/70 dark:bg-background-secondary/70 p-5 shadow-sm">
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-foreground-primary">{title || t('settings.title')}</h1>
                  <p className="text-sm text-gray-500 dark:text-foreground-tertiary mt-1">
                    {subtitle || t('settings.subtitle')}
                  </p>
                </div>

                {children}
              </div>
            </Card>
          </div>
        </main>
      </div>

      {showTop && (
        <button
          data-testid="back-to-top-button"
          aria-label="Back to top"
          title="Back to top"
          onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 p-3 rounded-full bg-banana-500 text-white shadow-lg hover:bg-banana-600 transition-all z-50"
        >
          <ArrowUp size={20} />
        </button>
      )}
      </div>
    </div>
  );
};
