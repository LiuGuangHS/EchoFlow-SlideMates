import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FolderOpen, Globe, HelpCircle, ImagePlus, Monitor, Moon, Search, Settings, Sparkles, Sun } from 'lucide-react';
import { GithubRepoCard, MaterialCenterModal, MaterialGeneratorModal } from '@/components/shared';
import { useT } from '@/hooks/useT';
import { useTheme } from '@/hooks/useTheme';
import logoUrl from '@/assets/logo.png';

type MaterialsPageMode = 'generate' | 'center';

const materialsI18n = {
  zh: {
    nav: {
      materialGenerate: '素材生成', materialCenter: '素材中心',
      history: '历史项目', settings: '设置', help: '帮助'
    },
    home: { tabs: { idea: '一句话生成' } },
    settings: { theme: { label: '主题模式', light: '浅色', dark: '深色', system: '跟随系统' } },
    materials: {
      generateTitle: '素材生成',
      generateSubtitle: '在工作区中生成、编辑和处理素材图片',
      centerTitle: '素材中心',
      centerSubtitle: '查看、上传、下载和管理素材库',
    },
  },
  en: {
    nav: {
      materialGenerate: 'Generate Material', materialCenter: 'Material Center',
      history: 'History', settings: 'Settings', help: 'Help'
    },
    home: { tabs: { idea: 'One-click PPT' } },
    settings: { theme: { label: 'Theme', light: 'Light', dark: 'Dark', system: 'System' } },
    materials: {
      generateTitle: 'Generate Material',
      generateSubtitle: 'Generate, edit, and process material images in the workspace',
      centerTitle: 'Material Center',
      centerSubtitle: 'View, upload, download, and manage your material library',
    },
  },
};

interface MaterialsPageProps {
  mode: MaterialsPageMode;
}

export const MaterialsPage: React.FC<MaterialsPageProps> = ({ mode }) => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const t = useT(materialsI18n);
  const { theme, isDark, setTheme } = useTheme();
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);

  const navItems = [
    { key: 'new', icon: <Sparkles size={16} />, label: t('home.tabs.idea'), active: false, onClick: () => navigate('/') },
    { key: 'history', icon: <FolderOpen size={16} />, label: t('nav.history'), active: false, onClick: () => navigate('/history') },
    { key: 'material', icon: <ImagePlus size={16} />, label: t('nav.materialGenerate'), active: mode === 'generate', onClick: () => navigate('/materials/generate') },
    { key: 'center', icon: <Search size={16} />, label: t('nav.materialCenter'), active: mode === 'center', onClick: () => navigate('/materials/center') },
    { key: 'settings', icon: <Settings size={16} />, label: t('nav.settings'), active: false, onClick: () => navigate('/settings') },
    { key: 'help', icon: <HelpCircle size={16} />, label: t('nav.help'), active: false, onClick: () => navigate('/?action=help') },
  ];

  const title = mode === 'generate' ? t('materials.generateTitle') : t('materials.centerTitle');
  const subtitle = mode === 'generate' ? t('materials.generateSubtitle') : t('materials.centerSubtitle');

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
            <img src={logoUrl} alt="logo" className="h-7 w-7 rounded-xl object-contain md:hidden" />
            <span className="text-sm font-semibold text-gray-800 dark:text-foreground-primary">{title}</span>
          </div>
          <div className="hidden md:block"><GithubRepoCard /></div>
        </div>

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[1500px] mx-auto px-6 lg:px-12 py-8">
            <div className="mb-6 md:mb-8 rounded-[2rem] bg-white/80 dark:bg-background-secondary/80 border border-white/80 dark:border-border-primary p-6 shadow-[0_18px_48px_rgba(40,45,80,0.10)] backdrop-blur-sm">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-foreground-primary mb-1 md:mb-2">{title}</h1>
              <p className="text-sm md:text-base text-gray-600 dark:text-foreground-tertiary">{subtitle}</p>
            </div>
            {mode === 'generate' ? (
              <MaterialGeneratorModal projectId={null} embedded />
            ) : (
              <MaterialCenterModal embedded />
            )}
          </div>
        </main>
      </div>
      </div>
    </div>
  );
};
