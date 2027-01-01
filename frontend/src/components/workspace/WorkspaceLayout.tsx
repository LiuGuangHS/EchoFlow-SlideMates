import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Popover from '@radix-ui/react-popover';
import { Menu } from 'lucide-react';
import { GithubRepoCard } from '@/components/shared/GithubRepoCard';
import { cn, isDesktop } from '@/utils';
import logo from '@/assets/logo.png';
import { ThemeMenu } from './ThemeMenu';
import { LanguageButton, WorkspaceActions, WorkspaceNav } from './WorkspaceNav';

function WorkspaceHeader() {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuLabel = i18n.language?.startsWith('zh') ? '导航菜单' : 'Navigation';

  return (
    <header className={cn('sticky top-0 z-30 bg-background-secondary', pathname !== '/' && 'border-b border-border')}>
      <div className="mx-auto flex h-14 max-w-[1720px] items-center justify-between gap-2 px-4 sm:h-[68px] sm:px-7 lg:px-9">
        <Link to="/" className="inline-flex shrink-0 items-center gap-2 text-[19px] font-bold tracking-[-0.035em] sm:text-[21px]">
          <img src={logo} alt="" width={36} height={36} className="size-8 sm:size-9" />
          <span><span className="hidden sm:inline lg:hidden xl:inline">EchoFlow </span>SlideMates</span>
        </Link>
        <WorkspaceNav mode="web" />
        <div className="flex items-center gap-1">
          <div className="hidden items-center gap-1 sm:flex">
            <GithubRepoCard />
            <LanguageButton />
            <ThemeMenu />
            <span className="mx-1 h-5 w-px bg-border" />
          </div>
          <WorkspaceActions />
          <Popover.Root open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <Popover.Trigger className="control-square lg:hidden" aria-label={menuLabel}>
              <Menu size={20} />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content className="menu-surface w-56" aria-label={menuLabel} align="end" collisionPadding={12} sideOffset={8}>
                <WorkspaceNav mode="menu" onNavigate={() => setMobileNavOpen(false)} />
                <div className="mt-1 flex items-center justify-between border-t border-border px-2 pt-1 sm:hidden">
                  <GithubRepoCard />
                  <LanguageButton />
                  <ThemeMenu />
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </div>
    </header>
  );
}

export function WorkspaceLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      {!isDesktop && <WorkspaceHeader />}
      <Outlet />
    </>
  );
}
