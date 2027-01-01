import { useLayoutEffect } from 'react';
import { useMediaQuery } from 'usehooks-ts';
import { create } from 'zustand';

export type Theme = 'light' | 'dark' | 'system';
const THEME_KEY = 'echoflowai-ppt-theme';

function storedTheme(): Theme {
  const value = localStorage.getItem(THEME_KEY) ?? localStorage.getItem('banana-slides-theme');
  return value === 'light' || value === 'dark' ? value : 'system';
}

const usePreference = create<{ theme: Theme; setTheme: (theme: Theme) => void }>((set) => ({
  theme: storedTheme(),
  setTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
    set({ theme });
  },
}));

export function useTheme() {
  const { theme, setTheme } = usePreference();
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const isDark = theme === 'system' ? prefersDark : theme === 'dark';
  const effectiveTheme = isDark ? 'dark' : 'light';

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  return { theme, setTheme, effectiveTheme, isDark } as const;
}
