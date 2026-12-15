import { useState, useEffect, useCallback } from 'react';
import { helperApi } from '../services/helperApi';

export type Theme = 'dark' | 'light';

function normalizeTheme(val: string | null | undefined): Theme {
  if (val === 'light' || val === 'creators') return 'light';
  return 'dark';
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem('insta_dl_theme');
      if (saved) return normalizeTheme(saved);
    } catch {}
    return 'dark';
  });

  // Synchronize with local helper daemon config
  useEffect(() => {
    let isMounted = true;
    helperApi.getConfig().then(cfg => {
      if (!isMounted || !cfg || !cfg.theme) return;
      const normalized = normalizeTheme(cfg.theme);
      try {
        const local = localStorage.getItem('insta_dl_theme');
        if (!local || normalizeTheme(local) !== normalized) {
          localStorage.setItem('insta_dl_theme', normalized);
          setThemeState(normalized);
        }
      } catch {
        setThemeState(normalized);
      }
    }).catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    const normalized = normalizeTheme(newTheme);
    setThemeState(normalized);
    try {
      localStorage.setItem('insta_dl_theme', normalized);
    } catch {}
    helperApi.updateConfig({ theme: normalized }).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('insta_dl_theme', theme);
    } catch {}

    document.documentElement.classList.remove('dark', 'light', 'creators', 'cyberpunk', 'sunset', 'oled', 'emerald');
    document.documentElement.classList.add(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setThemeState(prev => {
      const next: Theme = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('insta_dl_theme', next);
      } catch {}
      helperApi.updateConfig({ theme: next }).catch(() => {});
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
