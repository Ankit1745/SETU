import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { Platform } from 'react-native';

export type ThemeMode = 'light' | 'dark';

export interface SetuThemeColors {
  mode: ThemeMode;
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceMuted: string;
  cardBorder: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  headerBg: string;
  headerText: string;
  headerBorder: string;
  bottomBarBg: string;
  inputBg: string;
  inputBorder: string;
  primary: string;
  accent: string;
  success: string;
  warningBg: string;
  warningText: string;
}

const LIGHT_COLORS: SetuThemeColors = {
  mode: 'light',
  isDark: false,
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  surfaceMuted: '#E2E8F0',
  cardBorder: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#64748B',
  headerBg: '#FFFFFF',
  headerText: '#0F172A',
  headerBorder: '#E2E8F0',
  bottomBarBg: '#FFFFFF',
  inputBg: '#FFFFFF',
  inputBorder: '#CBD5E1',
  primary: '#2563EB',
  accent: '#EA580C',
  success: '#059669',
  warningBg: '#FFFBEB',
  warningText: '#B45309',
};

const DARK_COLORS: SetuThemeColors = {
  mode: 'dark',
  isDark: true,
  bg: '#090E1A',
  surface: '#111827',
  surfaceAlt: '#1E293B',
  surfaceMuted: '#334155',
  cardBorder: '#1F2937',
  text: '#F8FAFC',
  textSecondary: '#E2E8F0',
  textMuted: '#94A3B8',
  headerBg: '#0F172A',
  headerText: '#F8FAFC',
  headerBorder: '#1E293B',
  bottomBarBg: '#0F172A',
  inputBg: '#1E293B',
  inputBorder: '#334155',
  primary: '#3B82F6',
  accent: '#F97316',
  success: '#10B981',
  warningBg: '#451A03',
  warningText: '#FCD34D',
};

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: SetuThemeColors;
  toggleTheme: () => void;
  setTheme: (next: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  isDark: false,
  colors: LIGHT_COLORS,
  toggleTheme: () => {},
  setTheme: () => {},
});

const STORAGE_KEY = 'setu_theme_mode';

function injectWebAnimationStyles() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById('setu-ui-animations')) return;
  const style = document.createElement('style');
  style.id = 'setu-ui-animations';
  style.textContent = `
    @keyframes setuFadeSlideUp {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes setuPulseRing {
      0% { transform: scale(0.95); opacity: 0.9; }
      70% { transform: scale(1.18); opacity: 0.3; }
      100% { transform: scale(0.95); opacity: 0.9; }
    }
    * {
      -webkit-tap-highlight-color: transparent;
    }
    button, [role="button"] {
      transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease, box-shadow 0.2s ease, background-color 0.2s ease;
    }
    button:active, [role="button"]:active {
      transform: scale(0.985);
    }
    body.setu-dark {
      background-color: #090E1A;
      color: #F8FAFC;
    }
    body.setu-light {
      background-color: #F8FAFC;
      color: #0F172A;
    }
  `;
  document.head.appendChild(style);
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<ThemeMode>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === 'dark' || saved === 'light') return saved;
      }
    } catch {}
    return 'light';
  });

  useEffect(() => {
    injectWebAnimationStyles();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, mode);
      }
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.body.classList.remove('setu-light', 'setu-dark');
        document.body.classList.add(mode === 'dark' ? 'setu-dark' : 'setu-light');
      }
    } catch {}
  }, [mode]);

  const value = useMemo<ThemeContextValue>(() => {
    const colors = mode === 'dark' ? DARK_COLORS : LIGHT_COLORS;
    return {
      mode,
      isDark: mode === 'dark',
      colors,
      toggleTheme: () => setMode((prev) => (prev === 'dark' ? 'light' : 'dark')),
      setTheme: (next) => setMode(next),
    };
  }, [mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
