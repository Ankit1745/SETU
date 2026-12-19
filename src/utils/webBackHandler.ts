/**
 * webBackHandler.ts — SETU Mobile Back Button & Full Refresh State Restorer
 * ==============================================================================
 * Why users were kicked out on Mobile Back & Refresh before:
 * 1) Chrome/Android History Intervention ignores history.pushState called inside
 *    useEffect without a real user tap. We solve this by hooking a passive global
 *    pointer/touch/key gesture listener to anchor our app root (#/home) ONLY on real
 *    user interaction + pushing real hash entries on clicks.
 * 2) Modals & sub-screens (Partner Onboarding steps, Admin tabs, Customer Filters,
 *    AI Chat drafts, Auth screen) weren't persisted cleanly across refresh.
 *
 * Now:
 * - Mobile Back closes the topmost modal / steps back inside wizards / switches
 *   dashboard tabs / returns from portals to Home -> NEVER kicks user out!
 * - Page Refresh restores exact screen, portal, tab, opened modal, wizard step & draft!
 */

import { Platform, BackHandler as RNBackHandler } from 'react-native';
import { showAppToast } from './appAlert';

export type BackHandlerFn = () => boolean;

interface BackStackItem {
  id: string;
  handler: BackHandlerFn;
  hashTag?: string;
}

const _stack: BackStackItem[] = [];
let _isInitialized = false;
let _lastBackTime = 0;
let _baseAnchored = false;
let _lastFocusedElement: any = null;

function syncModalDomSideEffects() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  try {
    if (_stack.length > 0) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflowX = 'clip';
    } else {
      document.body.style.overflow = '';
      if (_lastFocusedElement && typeof _lastFocusedElement.focus === 'function' && _lastFocusedElement.isConnected) {
        const el = _lastFocusedElement;
        _lastFocusedElement = null;
        setTimeout(() => {
          try {
            // FE-24: preventScroll avoids vertical viewport jump when closing modals like Cart/Notifications
            el.focus({ preventScroll: true });
          } catch {}
        }, 0);
      } else {
        _lastFocusedElement = null;
      }
    }
  } catch {
    // ignore DOM side-effect errors
  }
}

function formatHash(tag?: string): string {
  if (!tag) return '#/home';
  const clean = tag.replace(/^#\/?/, '');
  return `#/${clean}`;
}

export function hashMatchesTag(currentHash: string, tag: string): boolean {
  const cur = formatHash(currentHash || '#/home').toLowerCase().split('?')[0];
  const target = formatHash(tag).toLowerCase().split('?')[0];
  return cur === target || cur.startsWith(`${target}/`);
}

export function syncHashRoute(tag: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const targetHash = formatHash(tag);
    if (window.location.hash !== targetHash) {
      window.history.replaceState(
        { setuAppRoot: true, hash: targetHash },
        '',
        getCurrentCleanHref(targetHash)
      );
    }
  } catch {
    // ignore
  }
}

function getCurrentCleanHref(hashStr: string): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.pathname}${window.location.search || ''}${hashStr}`;
}

/**
 * Anchors a real user-activated root history entry so Android/iOS Chrome Back
 * button never skips past the app onto the browser exit/tab screen.
 */
function ensureUserGestureAnchor() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const curState = window.history.state;
    if (curState && (curState.setuAppRoot || curState.setuModal)) {
      _baseAnchored = true;
      return;
    }
    const existingHash = window.location.hash && window.location.hash !== '#'
      ? formatHash(window.location.hash)
      : '#/home';
    // Replace current entry as sentinel, push Home root, and push restored modal hash when applicable
    window.history.replaceState({ setuSentinel: true }, '', getCurrentCleanHref('#/root'));
    if (existingHash !== '#/home' && existingHash !== '#/root') {
      window.history.pushState({ setuAppRoot: true, hash: '#/home' }, '', getCurrentCleanHref('#/home'));
      window.history.pushState({ setuModal: 'restored', hash: existingHash }, '', getCurrentCleanHref(existingHash));
    } else {
      window.history.pushState({ setuAppRoot: true, hash: '#/home' }, '', getCurrentCleanHref('#/home'));
    }
    _baseAnchored = true;
  } catch {
    // ignore private mode restrictions
  }
}

/**
 * Register a LIFO back handler when opening a modal, sub-screen, or portal.
 */
export function pushBackHandler(id: string, handler: BackHandlerFn, hashTag?: string): () => void {
  const wasEmpty = _stack.length === 0;
  const existingIdx = _stack.findIndex((item) => item.id === id);
  if (existingIdx !== -1) _stack.splice(existingIdx, 1);

  if (wasEmpty && Platform.OS === 'web' && typeof document !== 'undefined') {
    _lastFocusedElement = document.activeElement || null;
  }

  _stack.push({ id, handler, hashTag });
  syncModalDomSideEffects();

  if (Platform.OS === 'web' && typeof window !== 'undefined' && hashTag) {
    try {
      const targetHash = formatHash(hashTag);
      const currentHash = window.location.hash || '';
      if (currentHash !== targetHash) {
        if (!_baseAnchored) ensureUserGestureAnchor();
        window.history.pushState({ setuModal: id, hash: targetHash }, '', getCurrentCleanHref(targetHash));
      }
    } catch {
      // ignore
    }
  }

  return () => {
    removeBackHandler(id);
  };
}

/**
 * Remove a back handler when modal is dismissed via UI button (X / Cancel / Save).
 */
export function removeBackHandler(id: string): void {
  const idx = _stack.findIndex((item) => item.id === id);
  if (idx !== -1) {
    const item = _stack[idx];
    _stack.splice(idx, 1);
    syncModalDomSideEffects();
    if (Platform.OS === 'web' && typeof window !== 'undefined' && item.hashTag) {
      try {
        const curHash = window.location.hash || '';
        if (item.hashTag && hashMatchesTag(curHash, item.hashTag)) {
          // Determine the top remaining stack hash or default to #/home
          const prevItem = _stack[_stack.length - 1];
          const fallbackHash = prevItem?.hashTag ? formatHash(prevItem.hashTag) : '#/home';
          window.history.replaceState(
            { setuAppRoot: true, hash: fallbackHash },
            '',
            getCurrentCleanHref(fallbackHash)
          );
        }
      } catch {
        // ignore
      }
    }
  }
}

/**
 * Handles hardware / browser back press in strict LIFO order.
 */
export function processBackButton(fromPopState = false): boolean {
  while (_stack.length > 0) {
    const topItem = _stack.pop()!;
    try {
      const handled = topItem.handler();
      if (handled) {
        syncModalDomSideEffects();
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          try {
            const nextTop = _stack[_stack.length - 1];
            const destHash = nextTop?.hashTag ? formatHash(nextTop.hashTag) : '#/home';
            if (window.location.hash !== destHash) {
              window.history.replaceState(
                { setuAppRoot: true, hash: destHash },
                '',
                getCurrentCleanHref(destHash)
              );
            }
          } catch {}
        }
        return true;
      }
    } catch {
      // skip faulty handler
    }
  }

  // At root Home screen: show double-back exit guard ONLY inside native app or installed standalone PWA
  const isStandaloneWeb =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    Boolean(
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        (window.navigator as any)?.standalone
    );

  if (Platform.OS === 'web' && !isStandaloneWeb) {
    return false;
  }

  const now = Date.now();
  if (!fromPopState && now - _lastBackTime < 2200) {
    return false;
  }
  if (fromPopState && now - _lastBackTime < 2200) {
    // Allow genuine double-back exit
    return false;
  }

  _lastBackTime = now;
  showAppToast(
    'SETU',
    'Press back again within 2 seconds to exit.',
    'info'
  );

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.history.pushState({ setuAppRoot: true, hash: '#/home' }, '', getCurrentCleanHref('#/home'));
    } catch {}
  }

  return true;
}

/**
 * Initialize universal Back Button & Gesture Anchor once on App mount.
 */
export function initWebBackHandler(): () => void {
  if (_isInitialized) return () => {};
  _isInitialized = true;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const onFirstUserGesture = () => {
      ensureUserGestureAnchor();
    };
    let lastEscTime = 0;
    const onKeyDown = (e: KeyboardEvent) => {
      onFirstUserGesture();
      if (e.key === 'Escape' && _stack.length > 0) {
        const nowEsc = Date.now();
        if (nowEsc - lastEscTime < 120) return;
        lastEscTime = nowEsc;
        e.preventDefault();
        processBackButton(false);
      }
    };
    window.addEventListener('pointerdown', onFirstUserGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onFirstUserGesture, { capture: true, passive: true });
    document.addEventListener('keydown', onKeyDown, { capture: true });

    const onPopState = (e: PopStateEvent) => {
      const st = (e && e.state) || {};
      const curHash = (window.location.hash || '').toLowerCase();
      const isRouteHash = Boolean(
        curHash &&
        curHash !== '#' &&
        curHash !== '#/' &&
        curHash !== '#/home' &&
        curHash !== '#/root'
      );
      const matchesTopStack = _stack.some(
        (item) => item.hashTag && hashMatchesTag(curHash, item.hashTag)
      );
      if (!st.setuSentinel && !st.setuAppRoot && !st.setuModal && isRouteHash && !matchesTopStack) {
        return;
      }
      processBackButton(true);
    };
    window.addEventListener('popstate', onPopState);

    const rnSub = RNBackHandler.addEventListener('hardwareBackPress', () => {
      return processBackButton(false);
    });

    return () => {
      window.removeEventListener('pointerdown', onFirstUserGesture, true);
      window.removeEventListener('touchstart', onFirstUserGesture, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('popstate', onPopState);
      rnSub.remove();
      _isInitialized = false;
      _baseAnchored = false;
    };
  }

  const rnSub = RNBackHandler.addEventListener('hardwareBackPress', () => {
    return processBackButton(false);
  });

  return () => {
    rnSub.remove();
    _isInitialized = false;
  };
}

// -----------------------------------------------------------------------------
// SCREEN & FORM STATE PERSISTENCE ACROSS PAGE REFRESH (sessionStorage + hash)
// -----------------------------------------------------------------------------

export interface ScreenState {
  currentRole: 'CUSTOMER' | 'CONTRACTOR' | 'VENDOR' | 'ADMIN';
  bottomTab: 'home' | 'quick' | 'estimator' | 'jobs' | 'post_job' | 'partner' | 'bookings' | 'profile';
  isGuestBrowsing: boolean;
  activeModal?: '' | 'quick' | 'estimator' | 'ai-video' | 'partner' | 'onboarding' | 'profile' | 'location' | 'notifications' | 'cart' | 'jobs' | 'post_job' | 'rates' | 'bookings' | 'category';
  partnerRegistrationType?: 'CONTRACTOR' | 'VENDOR';
  partnerTier?: 'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR' | 'SUPPLIER';
  adminTab?: 'OVERVIEW' | 'OPERATIONS' | 'SYSTEM_APIS' | 'DIRECTORY' | 'HERO_AI';
  selectedMainCategory?: string;
  activeHash?: string;
}

const SETU_SCREEN_KEY = 'setu_saved_screen_state_v2';

export function saveScreenState(state: Partial<ScreenState>): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const existing = restoreScreenState() || {};
    const merged = { ...existing, ...state };
    window.sessionStorage.setItem(SETU_SCREEN_KEY, JSON.stringify(merged));
  } catch {}
}

export function restoreScreenState(): ScreenState | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(SETU_SCREEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearScreenState(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(SETU_SCREEN_KEY);
    window.sessionStorage.removeItem('setu_partner_reg_draft_v1');
    window.sessionStorage.removeItem('setu_ai_chat_draft_v1');
  } catch {}
}
