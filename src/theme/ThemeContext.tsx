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
  goldCtaHover: string;
  goldCtaText: string;
  authority: string;
  verified: string;
  trustBlue: string;
  danger: string;
  amber: string;
  warningBg: string;
  warningText: string;
  glassBg: string;
  glassBorder: string;
}

const LIGHT_COLORS: SetuThemeColors = {
  mode: 'light',
  isDark: false,
  bg: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF1F7',
  surfaceMuted: '#E2E8F0',
  cardBorder: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#334155',
  textMuted: '#475569',
  headerBg: 'rgba(255, 255, 255, 0.84)',
  headerText: '#0F172A',
  headerBorder: 'rgba(226, 232, 240, 0.9)',
  bottomBarBg: 'rgba(255, 255, 255, 0.88)',
  inputBg: '#F8FAFC',
  inputBorder: '#CBD5E1',
  primary: '#2563EB',
  accent: '#EAB308',
  success: '#16A34A',
  goldCta: '#EAB308',
  goldCtaHover: '#CA8A04',
  goldCtaText: '#111827',
  authority: '#0F172A',
  verified: '#16A34A',
  trustBlue: '#2563EB',
  danger: '#DC2626',
  amber: '#D97706',
  warningBg: '#FFFBEB',
  warningText: '#D97706',
  glassBg: 'rgba(255, 255, 255, 0.82)',
  glassBorder: 'rgba(226, 232, 240, 0.92)',
};

const DARK_COLORS: SetuThemeColors = {
  mode: 'dark',
  isDark: true,
  bg: '#0B1120',
  surface: '#151F32',
  surfaceAlt: '#1E293B',
  surfaceMuted: '#334155',
  cardBorder: 'rgba(148, 163, 184, 0.16)',
  text: '#F1F5F9',
  textSecondary: '#E2E8F0',
  textMuted: '#94A3B8',
  headerBg: 'rgba(11, 17, 32, 0.86)',
  headerText: '#F1F5F9',
  headerBorder: 'rgba(148, 163, 184, 0.14)',
  bottomBarBg: 'rgba(11, 17, 32, 0.9)',
  inputBg: '#1E293B',
  inputBorder: 'rgba(148, 163, 184, 0.24)',
  primary: '#60A5FA',
  accent: '#FACC15',
  success: '#22C55E',
  goldCta: '#FACC15',
  goldCtaHover: '#EAB308',
  goldCtaText: '#0F172A',
  authority: '#0B1120',
  verified: '#22C55E',
  trustBlue: '#60A5FA',
  danger: '#EF4444',
  amber: '#F59E0B',
  warningBg: '#451A03',
  warningText: '#FCD34D',
  glassBg: 'rgba(21, 31, 50, 0.84)',
  glassBorder: 'rgba(148, 163, 184, 0.18)',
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
  const existing = document.getElementById('setu-ui-animations');
  if (existing) existing.remove();
  const style = document.createElement('style');
  style.id = 'setu-ui-animations';
  style.textContent = `
    :root, body.setu-light {
      --bg-canvas: #F4F6F9;
      --bg-card: #FFFFFF;
      --bg-elevated: #EDF1F7;
      --text-primary: #0F172A;
      --text-muted: #475569;
      --border-subtle: #E2E8F0;
      --shadow-3d-card: 0 4px 20px -4px rgba(15, 23, 42, 0.08), 0 1px 3px rgba(15, 23, 42, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.9);
      --shadow-3d-hover: 0 14px 30px -6px rgba(15, 23, 42, 0.14), 0 4px 10px rgba(15, 23, 42, 0.06);
    }
    body.setu-dark {
      --bg-canvas: #0B1120;
      --bg-card: #151F32;
      --bg-elevated: #1E293B;
      --text-primary: #F1F5F9;
      --text-muted: #94A3B8;
      --border-subtle: rgba(148, 163, 184, 0.16);
      --shadow-3d-card: 0 8px 24px -4px rgba(2, 6, 23, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      --shadow-3d-hover: 0 16px 34px -6px rgba(2, 6, 23, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }
    @keyframes setuFadeSlideUp {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes setuPulseRing {
      0% { transform: scale(0.95); opacity: 0.9; }
      70% { transform: scale(1.22); opacity: 0.25; }
      100% { transform: scale(0.95); opacity: 0.9; }
    }
    @keyframes setuRadarPing {
      0% { transform: scale(1); opacity: 0.85; }
      75%, 100% { transform: scale(2.25); opacity: 0; }
    }
    @keyframes setuPulseDot {
      0%, 100% { transform: scale(1); opacity: 0.95; }
      50% { transform: scale(1.32); opacity: 0.58; }
    }
    @keyframes setuSparkleFloat {
      0%, 100% { transform: translateY(0) scale(1) rotate(0deg); }
      50% { transform: translateY(-2.5px) scale(1.1) rotate(8deg); }
    }
    @keyframes setuBoltPulse {
      0%, 100% { transform: scale(1); filter: drop-shadow(0 0 0 rgba(250, 204, 21, 0)); }
      50% { transform: scale(1.14); filter: drop-shadow(0 0 6px rgba(250, 204, 21, 0.55)); }
    }
    @keyframes setuPopIn {
      0% { transform: scale(0.4); opacity: 0.2; }
      65% { transform: scale(1.16); opacity: 1; }
      100% { transform: scale(1); opacity: 1; }
    }
    @keyframes setuShimmerSweep {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    html, body, #root {
      overscroll-behavior-y: auto;
      scroll-behavior: smooth;
      background-color: var(--bg-canvas);
      color: var(--text-primary);
      transition: background-color 0.3s ease, color 0.3s ease;
    }
    * {
      -webkit-tap-highlight-color: transparent;
    }
    button, [role="button"] {
      transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease, box-shadow 0.25s ease, background-color 0.25s ease, border-color 0.25s ease;
    }
    button:active, [role="button"]:active {
      transform: scale(0.975);
    }
    [data-setu-card="3d"] {
      box-shadow: var(--shadow-3d-card) !important;
      transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease, border-color 0.25s ease, background-color 0.3s ease !important;
      will-change: transform;
    }
    @media (hover: hover) {
      [data-setu-card="3d"]:hover {
        transform: translateY(-4px);
        box-shadow: var(--shadow-3d-hover) !important;
      }
      [data-setu-cta="3d"]:hover {
        filter: brightness(0.96);
        transform: translateY(-1px);
      }
    }
    [data-setu-cta="3d"] {
      transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.16s ease, filter 0.16s ease !important;
    }
    [data-setu-cta="3d"]:active {
      transform: translateY(2px) scale(0.97) !important;
    }
    [data-setu-snap="x"] {
      scroll-snap-type: x mandatory;
      -webkit-overflow-scrolling: touch;
    }
    .setu-shimmer-box {
      background: linear-gradient(90deg, var(--bg-elevated) 25%, var(--border-subtle) 50%, var(--bg-elevated) 75%);
      background-size: 200% 100%;
      animation: setuShimmerSweep 1.35s ease-in-out infinite;
    }
    body.setu-dark {
      background-color: #0B1120;
      color: #F1F5F9;
    }
    body.setu-light {
      background-color: #F4F6F9;
      color: #0F172A;
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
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
  }, []);

  useEffect(() => {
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

export function web3DCardProps(): Record<string, any> {
  return Platform.OS === 'web' ? { dataSet: { setuCard: '3d' } } : {};
}

export function web3DCtaProps(): Record<string, any> {
  return Platform.OS === 'web' ? { dataSet: { setuCta: '3d' } } : {};
}

export function webSnapScrollProps(): Record<string, any> {
  return Platform.OS === 'web' ? { dataSet: { setuSnap: 'x' } } : {};
}
