import { Platform } from 'react-native';

export type SetuAppVariant = 'all' | 'customer' | 'partner';

function readEnvVariant(): SetuAppVariant | null {
  try {
    const raw = (process.env as Record<string, string | undefined>)?.EXPO_PUBLIC_APP_VARIANT;
    const normalized = String(raw || '').trim().toLowerCase();
    if (normalized === 'customer' || normalized === 'partner' || normalized === 'all') {
      return normalized;
    }
  } catch {
    // ignore missing process.env
  }
  return null;
}

export function detectAppVariant(): SetuAppVariant {
  const envVariant = readEnvVariant();
  if (envVariant === 'customer' || envVariant === 'partner') {
    return envVariant;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const searchParams = new URLSearchParams(window.location?.search || '');
      const appParam = String(searchParams.get('app') || '').trim().toLowerCase();
      if (appParam === 'partner') return 'partner';
      if (appParam === 'customer') return 'customer';

      const host = String(window.location?.hostname || '').toLowerCase();
      if (host.startsWith('partner.')) return 'partner';

      const path = String(window.location?.pathname || '').toLowerCase();
      if (path === '/partner-app' || path.startsWith('/partner-app/')) return 'partner';
    } catch {
      // ignore URL parsing issues
    }
  }

  // Native default is 'customer' unless explicitly bundled as 'partner'; Web default is 'all'
  return Platform.OS === 'web' ? 'all' : 'customer';
}

export function syncWebAppVariantUrl(nextVariant: SetuAppVariant): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (nextVariant === 'partner') {
      url.searchParams.set('app', 'partner');
      url.hash = '#/partner-home';
    } else if (nextVariant === 'customer') {
      url.searchParams.set('app', 'customer');
      url.hash = '#/home';
    } else {
      url.searchParams.delete('app');
      url.hash = '#/home';
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // ignore history API errors
  }
}
