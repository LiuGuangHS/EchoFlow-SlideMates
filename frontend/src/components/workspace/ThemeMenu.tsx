import * as Menu from '@radix-ui/react-dropdown-menu';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type Theme } from '@/hooks/useTheme';
import { useT } from '@/hooks/useT';
import { cn } from '@/utils';

const labels = {
  zh: { theme: '主题模式', light: '浅色', dark: '深色', system: '跟随系统' },
  en: { theme: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
};
const choices = { light: Sun, dark: Moon, system: Monitor };

export function ThemeMenu({ className }: { className?: string }) {
  const { theme, setTheme, isDark } = useTheme();
  const t = useT(labels);
  const Icon = isDark ? Moon : Sun;

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        className={cn('control-square', className)}
        title={t('theme')}
        aria-label={t('theme')}
      >
        <Icon size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu-surface min-w-40" style={{ zIndex: 10001 }} align="end" sideOffset={8} collisionPadding={12}>
          <Menu.RadioGroup value={theme} onValueChange={value => setTheme(value as Theme)}>
            {Object.entries(choices).map(([mode, ModeIcon]) => (
              <Menu.RadioItem key={mode} value={mode} className="menu-option">
                <ModeIcon size={16} />
                {t(mode)}
                <Menu.ItemIndicator className="ml-auto"><Check size={15} /></Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
