import { Link } from 'react-router-dom';
import { Minus, RefreshCw, Square, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useT } from '@/hooks/useT';
import { DESKTOP_TITLEBAR_HEIGHT, isDesktop } from '@/utils';
import logoUrl from '@/assets/logo.png';
import { ThemeMenu } from '../workspace/ThemeMenu';
import { LanguageButton, WorkspaceActions, WorkspaceNav } from '../workspace/WorkspaceNav';

const labels = {
  zh: { refresh: '刷新', minimize: '最小化', maximize: '最大化', close: '关闭' },
  en: { refresh: 'Refresh', minimize: 'Minimize', maximize: 'Maximize', close: 'Close' },
};

interface DesktopControls {
  getPlatform(): string;
  zoomIn(): void;
  zoomOut(): void;
  minimizeWindow(): void;
  maximizeWindow(): void;
  closeWindow(): void;
}

export function DesktopTitleBar() {
  const t = useT(labels);
  if (!isDesktop) return null;

  const { electronAPI } = window as Window & typeof globalThis & { electronAPI: DesktopControls };
  const isMac = electronAPI.getPlatform() === 'darwin';

  return (
    <header
      id="desktop-titlebar"
      style={{ height: DESKTOP_TITLEBAR_HEIGHT, paddingLeft: isMac ? 92 : 14 }}
      className="fixed inset-x-0 top-0 z-[9999] flex select-none items-center border-b border-border bg-background-secondary [-webkit-app-region:drag]"
    >
      <Link to="/" className="flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight [-webkit-app-region:no-drag]">
        <img src={logoUrl} alt="" className="size-6" />
        <span className="hidden md:inline">EchoFlow SlideMates</span>
      </Link>
      <div className="min-w-6 flex-1" />
      <div className="flex items-center pr-2 [-webkit-app-region:no-drag]">
        <WorkspaceNav mode="desktop" />
        <span className="mx-2 h-4 w-px bg-border" />
        <button className="control-square size-8" onClick={() => window.location.reload()} title={t('refresh')}>
          <RefreshCw size={14} />
        </button>
        <button className="control-square size-8" onClick={() => electronAPI.zoomOut()} title="Ctrl+-">
          <ZoomOut size={15} />
        </button>
        <button className="control-square size-8" onClick={() => electronAPI.zoomIn()} title="Ctrl+=">
          <ZoomIn size={15} />
        </button>
        <span className="mx-2 h-4 w-px bg-border" />
        <LanguageButton />
        <ThemeMenu />
        <WorkspaceActions desktop />
      </div>
      {!isMac && (
        <div className="flex h-full items-center [-webkit-app-region:no-drag]">
          <button className="control h-full w-10 rounded-none" onClick={() => electronAPI.minimizeWindow()} title={t('minimize')}>
            <Minus size={14} />
          </button>
          <button className="control h-full w-10 rounded-none" onClick={() => electronAPI.maximizeWindow()} title={t('maximize')}>
            <Square size={12} />
          </button>
          <button className="control h-full w-10 rounded-none hover:bg-red-600 hover:text-white" onClick={() => electronAPI.closeWindow()} title={t('close')}>
            <X size={15} />
          </button>
        </div>
      )}
    </header>
  );
}
