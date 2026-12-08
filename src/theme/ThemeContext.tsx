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
  goldCta: string;
  goldCtaText: string;
  authority: string;
  verified: string;
  trustBlue: string;
  danger: string;
  amber: string;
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
  text: '#111827',
  textSecondary: '#334155',
  textMuted: '#64748B',
  headerBg: '#FFFFFF',
  headerText: '#111827',
  headerBorder: '#E2E8F0',
  bottomBarBg: '#FFFFFF',
  inputBg: '#FFFFFF',
  inputBorder: '#CBD5E1',
  primary: '#2563EB',
  accent: '#EAB308',
  success: '#16A34A',
  goldCta: '#EAB308',
  goldCtaText: '#111827',
  authority: '#111827',
  verified: '#16A34A',
  trustBlue: '#2563EB',
  danger: '#DC2626',
  amber: '#D97706',
  warningBg: '#FFFBEB',
  warningText: '#D97706',
};

const DARK_COLORS: SetuThemeColors = {
  mode: 'dark',
  isDark: true,
  bg: '#0F172A',
  surface: '#1E293B',
  surfaceAlt: '#334155',
  surfaceMuted: '#475569',
  cardBorder: '#334155',
  text: '#F8FAFC',
  textSecondary: '#E2E8F0',
  textMuted: '#94A3B8',
  headerBg: '#0F172A',
  headerText: '#F8FAFC',
  headerBorder: '#1E293B',
  bottomBarBg: '#0F172A',
  inputBg: '#1E293B',
  inputBorder: '#475569',
  primary: '#3B82F6',
  accent: '#FACC15',
  success: '#22C55E',
  goldCta: '#FACC15',
  goldCtaText: '#0F172A',
  authority: '#0F172A',
  verified: '#22C55E',
  trustBlue: '#3B82F6',
  danger: '#EF4444',
  amber: '#F59E0B',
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
    @keyframes setuPulseDot {
      0%, 100% { transform: scale(1); opacity: 0.95; }
      50% { transform: scale(1.35); opacity: 0.55; }
    }
    html, body, #root {
      overscroll-behavior-y: auto;
      scroll-behavior: smooth;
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
      background-color: #0F172A;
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
