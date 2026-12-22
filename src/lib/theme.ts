import { SystemSettings, DisplayMode, AccentColor } from '../types';
import { DEFAULT_SETTINGS } from '../data/mockData';

export type ResolvedTheme = 'dark' | 'light';

const SETTINGS_STORAGE_KEY = 'immmt_db_v1_settings';

export function resolveDisplayTheme(displayMode: DisplayMode = 'dark'): ResolvedTheme {
  if (displayMode === 'light') return 'light';
  if (displayMode === 'dark') return 'dark';
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'dark';
    }
  }
  return 'dark';
}

export function applyThemeSettings(settings?: Partial<SystemSettings> | null): ResolvedTheme {
  const merged: SystemSettings = {
    ...DEFAULT_SETTINGS,
    ...(settings || {})
  };

  const resolvedTheme = resolveDisplayTheme(merged.displayMode);
  const accent: AccentColor =
    merged.accentColor === 'cyan' ||
    merged.accentColor === 'green' ||
    merged.accentColor === 'purple' ||
    merged.accentColor === 'gold'
      ? merged.accentColor
      : 'gold';

  const scale = Number(merged.typographyScale) || 100;
  const clampedScale = Math.max(85, Math.min(125, scale));

  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);
    root.setAttribute('data-display-mode', merged.displayMode || 'dark');
    root.setAttribute('data-accent', accent);
    root.setAttribute('data-contrast', merged.highContrast ? 'high' : 'normal');
    root.setAttribute('data-compact', merged.compactCards ? 'true' : 'false');
    root.style.colorScheme = resolvedTheme;
    root.style.fontSize = `${clampedScale}%`;

    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }

  return resolvedTheme;
}

export function initThemeFromStorage(): ResolvedTheme {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SystemSettings>;
        return applyThemeSettings(parsed);
      }
    }
  } catch {
    // Fallback to default settings
  }
  return applyThemeSettings(DEFAULT_SETTINGS);
}

export interface ThemeChartPalette {
  resolvedTheme: ResolvedTheme;
  gridColor: string;
  axisColor: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  accentPrimary: string;
  accentSecondary: string;
}

export function getThemeChartPalette(settings?: Partial<SystemSettings> | null): ThemeChartPalette {
  const resolvedTheme = resolveDisplayTheme(settings?.displayMode || 'dark');
  const accent = settings?.accentColor || 'gold';

  const accentMap: Record<AccentColor, { dark: string; light: string; secDark: string; secLight: string }> = {
    gold: { dark: '#ffc640', light: '#d97706', secDark: '#2fd9f4', secLight: '#0284c7' },
    cyan: { dark: '#2fd9f4', light: '#0284c7', secDark: '#ffc640', secLight: '#d97706' },
    green: { dark: '#34d399', light: '#059669', secDark: '#2fd9f4', secLight: '#0284c7' },
    purple: { dark: '#a78bfa', light: '#7c3aed', secDark: '#2fd9f4', secLight: '#0284c7' }
  };

  const entry = accentMap[accent] || accentMap.gold;

  if (resolvedTheme === 'light') {
    return {
      resolvedTheme,
      gridColor: '#cbd5e1',
      axisColor: '#475569',
      tooltipBg: '#ffffff',
      tooltipBorder: '#cbd5e1',
      tooltipText: '#0f172a',
      accentPrimary: entry.light,
      accentSecondary: entry.secLight
    };
  }

  return {
    resolvedTheme,
    gridColor: '#1c2b3c',
    axisColor: '#c6c6cd',
    tooltipBg: '#051424',
    tooltipBorder: '#273647',
    tooltipText: '#d4e4fa',
    accentPrimary: entry.dark,
    accentSecondary: entry.secDark
  };
}
