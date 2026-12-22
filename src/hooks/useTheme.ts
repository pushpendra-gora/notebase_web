import { useCallback, useEffect, useState } from 'react';

export type ThemeId =
  | 'studio'
  | 'ocean'
  | 'emerald'
  | 'sunset'
  | 'royal'
  | 'rose'
  | 'amber'
  | 'midnight';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  swatch: string;
  dotColor: string;
  accentHex: number;
  faceHex: number;
  sideHex: number;
  coilHex: number;
  isDark: boolean;
}

export const THEME_OPTIONS: readonly ThemeOption[] = [
  {
    id: 'studio',
    label: 'Studio',
    swatch: '#4F46E5',
    dotColor: '#4F46E5',
    accentHex: 0xe0e7ff,
    faceHex: 0x05070c,
    sideHex: 0x131b2b,
    coilHex: 0x111827,
    isDark: false,
  },
  {
    id: 'ocean',
    label: 'Ocean',
    swatch: '#0284C7',
    dotColor: '#0EA5E9',
    accentHex: 0x38bdf8,
    faceHex: 0x082f49,
    sideHex: 0x0284c7,
    coilHex: 0x0369a1,
    isDark: false,
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#059669',
    dotColor: '#10B981',
    accentHex: 0x34d399,
    faceHex: 0x052e22,
    sideHex: 0x059669,
    coilHex: 0x047857,
    isDark: false,
  },
  {
    id: 'sunset',
    label: 'Sunset',
    swatch: '#EA580C',
    dotColor: '#F97316',
    accentHex: 0xfb923c,
    faceHex: 0x431407,
    sideHex: 0xea580c,
    coilHex: 0xc2410c,
    isDark: false,
  },
  {
    id: 'royal',
    label: 'Royal',
    swatch: '#7C3AED',
    dotColor: '#A855F7',
    accentHex: 0xc084fc,
    faceHex: 0x2e1065,
    sideHex: 0x7c3aed,
    coilHex: 0x6d28d9,
    isDark: false,
  },
  {
    id: 'rose',
    label: 'Crimson',
    swatch: '#E11D48',
    dotColor: '#F43F5E',
    accentHex: 0xfb7185,
    faceHex: 0x4c0519,
    sideHex: 0xe11d48,
    coilHex: 0xbe123c,
    isDark: false,
  },
  {
    id: 'amber',
    label: 'Amber',
    swatch: '#D97706',
    dotColor: '#F59E0B',
    accentHex: 0xfbbf24,
    faceHex: 0x451a03,
    sideHex: 0xd97706,
    coilHex: 0xb45309,
    isDark: false,
  },
  {
    id: 'midnight',
    label: 'Midnight',
    swatch: '#0F172A',
    dotColor: '#818CF8',
    accentHex: 0x818cf8,
    faceHex: 0xf8fafc,
    sideHex: 0x94a3b8,
    coilHex: 0xcbd5e1,
    isDark: true,
  },
] as const;

const STORAGE_KEY = 'notebase-theme';

export function isValidTheme(value: string | null | undefined): value is ThemeId {
  return THEME_OPTIONS.some((t) => t.id === value);
}

export function getThemeOption(id: ThemeId): ThemeOption {
  return THEME_OPTIONS.find((t) => t.id === id) ?? THEME_OPTIONS[0];
}

export function getActiveTheme(): ThemeId {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (isValidTheme(attr)) return attr;
  }
  try {
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (isValidTheme(stored)) return stored;
  } catch {
    // Ignore storage access errors
  }
  return 'studio';
}

function applyThemeToDom(theme: ThemeId) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  const opt = getThemeOption(theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', opt.isDark ? '#070B14' : opt.swatch);
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent<ThemeId>('notebase-theme-change', { detail: theme }));
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeId>(() => getActiveTheme());

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((prev) => {
      const idx = THEME_OPTIONS.findIndex((t) => t.id === prev);
      const next = THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length];
      return next.id;
    });
  }, []);

  return {
    theme,
    setTheme,
    cycleTheme,
    currentTheme: getThemeOption(theme),
  };
}
