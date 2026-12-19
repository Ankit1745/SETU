import React, { useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  View,
  StatusBar,
  Text,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { showAppAlert, showAppToast } from './src/utils/appAlert';
import { AppAlertHost } from './src/components/AppAlertHost';
import { NotificationCenterModal, SetuNotificationItem } from './src/components/NotificationCenterModal';
import { MyBookingsModal } from './src/components/MyBookingsModal';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Header } from './src/components/Header';
import { CustomerHome } from './src/screens/CustomerHome';
const ContractorDashboard = React.lazy(() =>
  import('./src/screens/ContractorDashboard').then((m) => ({ default: m.ContractorDashboard }))
);
const VendorDashboard = React.lazy(() =>
  import('./src/screens/VendorDashboard').then((m) => ({ default: m.VendorDashboard }))
);
const AdminDashboard = React.lazy(() =>
  import('./src/screens/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const PartnerRegistrationModal = React.lazy(() =>
  import('./src/components/PartnerRegistrationModal').then((m) => ({ default: m.PartnerRegistrationModal }))
);
const Setu3DVideoStudioModal = React.lazy(() =>
  import('./src/components/Setu3DVideoStudioModal').then((m) => ({ default: m.Setu3DVideoStudioModal }))
);
import { LocationPickerModal } from './src/components/LocationPickerModal';
import { WorkWithUsModal } from './src/components/WorkWithUsModal';
import { CustomerProfileModal } from './src/components/CustomerProfileModal';
import { AdminSecurityModal } from './src/components/AdminSecurityModal';
import { BottomNavBar, NavTabType } from './src/components/BottomNavBar';
import { AuthLandingScreen } from './src/components/AuthLandingScreen';
import { SetuIcon } from './src/components/SetuIcon';
import { ApiService } from './src/services/api';
import { triggerSetuBuzz } from './src/utils/soundHaptics';
import { setCategoryVisibilityConfig } from './src/utils/categoryConfigStore';
import {
  initWebBackHandler,
  pushBackHandler,
  hashMatchesTag,
  saveScreenState,
  restoreScreenState,
  clearScreenState,
} from './src/utils/webBackHandler';
import { Language, TRANSLATIONS, pickLang } from './src/i18n/translations';
import {
  INITIAL_CONTRACTORS,
  INITIAL_MATERIALS,
  INITIAL_JOB_REQUESTS,
  Contractor,
  MaterialItem,
  JobRequest,
  SupplierProfile,
} from './src/data/mockData';
import { COLORS } from './src/theme/colors';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { useResponsive } from './src/hooks/useResponsive';
import { detectAppVariant, syncWebAppVariantUrl, SetuAppVariant } from './src/config/appVariant';

export type UserRole = 'CUSTOMER' | 'CONTRACTOR' | 'VENDOR' | 'ADMIN';

const PENDING_BOOKING_DRAFT_KEY = 'setu_pending_booking_draft';

function safeWebGet(key: string): string | null {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Ignore storage access errors (Safari Private mode / SSR)
  }
  return null;
}

function safeWebSet(key: string, val: string): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, val);
    }
  } catch {
    // Ignore quota errors
  }
}

function safeWebRemove(key: string): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}

function safeSessionSet(key: string, val: string): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(key, val);
    }
  } catch {
    // Ignore
  }
}

function safeSessionRemove(key: string): void {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}

function decodeJwtPayload(token: string | null): any | null {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.replace(/^Bearer\s+/i, '').split('.');
    if (parts.length !== 3) return null;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const jsonStr =
      typeof atob === 'function'
        ? atob(b64 + pad)
        : typeof Buffer !== 'undefined'
        ? Buffer.from(b64 + pad, 'base64').toString('utf-8')
        : '';
    if (!jsonStr) return null;
    const payload = JSON.parse(jsonStr);
    if (payload?.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function AppContent() {
  const { isCompactPhone, isTabletOrDesktop, shellStyle } = useResponsive();
  const { isDark, toggleTheme, colors: themeColors } = useTheme();
  const [appVariant, setAppVariant] = useState<SetuAppVariant>(() => detectAppVariant());
  const [authInitialRole, setAuthInitialRole] = useState<'CUSTOMER' | 'KARIGAR' | 'CONTRACTOR' | 'VENDOR'>(() =>
    detectAppVariant() === 'partner' ? 'KARIGAR' : 'CUSTOMER'
  );
  const [currentUser, setCurrentUser] = useState<any>(() => {
    try {
      const savedToken = safeWebGet('setu_session_token');
      const tokenPayload = decodeJwtPayload(savedToken);
      const saved = safeWebGet('setu_current_user');
      if (saved && tokenPayload) return JSON.parse(saved);
    } catch {}
    return null;
  });

  const savedScreenState = React.useMemo(() => restoreScreenState(), []);
  const rawPathname =
    Platform.OS === 'web' && typeof window !== 'undefined' ? (window.location?.pathname || '').toLowerCase() : '';
  const cleanRoutePath = rawPathname.replace(/^\/+|\/+$/g, '');
  const rawHash = (Platform.OS === 'web' && typeof window !== 'undefined') ? (window.location?.hash || '').toLowerCase() : '';
  const initialHash =
    rawHash && rawHash !== '#' && rawHash !== '#/'
      ? rawHash
      : cleanRoutePath && cleanRoutePath !== 'home'
      ? `#/${cleanRoutePath.replace('post-job', 'post_job')}`
      : '';
  const hasExplicitRouteHash = Boolean(initialHash && initialHash !== '#' && initialHash !== '#/');

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    const savedToken = safeWebGet('setu_session_token');
    const payload = decodeJwtPayload(savedToken);
    return Boolean(payload && payload.role === 'ADMIN');
  });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    const initialVariant = detectAppVariant();
    const savedToken = safeWebGet('setu_session_token');
    const payload = decodeJwtPayload(savedToken);
    if (!payload) return savedScreenState?.currentRole || 'CUSTOMER';
    const savedRole = safeWebGet('setu_current_role') as UserRole | null;
    if (savedRole === 'ADMIN' && payload.role === 'ADMIN') return 'ADMIN';
    if (initialVariant === 'customer') return 'CUSTOMER';
    if (savedRole === 'CONTRACTOR' && (payload.role === 'CONTRACTOR' || payload.role === 'ADMIN')) return 'CONTRACTOR';
    if (savedRole === 'VENDOR' && (payload.role === 'VENDOR' || payload.role === 'ADMIN')) return 'VENDOR';
    return savedScreenState?.currentRole || 'CUSTOMER';
  });
  const [currentLocation, setCurrentLocation] = useState<string>(() => {
    return safeWebGet('setu_current_location') || 'एमपी नगर (ज़ोन-1), भोपाल • 462011';
  });
  const [showLocationPicker, setShowLocationPicker] = useState<boolean>(() => {
    if (hasExplicitRouteHash) return initialHash.includes('location');
    return savedScreenState?.activeModal === 'location';
  });
  const [showQuickModalDirectly, setShowQuickModalDirectly] = useState<boolean>(() => {
    if (hasExplicitRouteHash) return initialHash.includes('quick');
    return savedScreenState?.activeModal === 'quick';
  });
  const [showEstimatorDirectly, setShowEstimatorDirectly] = useState<boolean>(() => {
    if (hasExplicitRouteHash) {
      return hashMatchesTag(initialHash, 'ai') || initialHash.includes('estimator');
    }
    return savedScreenState?.activeModal === 'estimator';
  });
  const [show3DVideoStudio, setShow3DVideoStudio] = useState<boolean>(() => {
    if (hasExplicitRouteHash) {
      return hashMatchesTag(initialHash, 'ai-video');
    }
    return savedScreenState?.activeModal === 'ai-video';
  });
  const [studio3DPrefill, setStudio3DPrefill] = useState<{ photoBase64?: string; prompt?: string; sourceMode?: 'photo' | 'video_call' | 'size' } | null>(null);
  const handleOpen3DVideoStudio = (photoBase64?: string, prompt?: string, sourceMode?: 'photo' | 'video_call' | 'size') => {
    setStudio3DPrefill(photoBase64 || prompt || sourceMode ? { photoBase64, prompt, sourceMode } : null);
    setShow3DVideoStudio(true);
  };
  const [openPostJobSignal, setOpenPostJobSignal] = useState<{
    nonce: number;
    title?: string;
    description?: string;
    budget?: number;
    categoryId?: string;
  } | null>(null);
  const [showWorkWithUsModal, setShowWorkWithUsModal] = useState<boolean>(() => {
    if (hasExplicitRouteHash) return initialHash.includes('partner');
    return savedScreenState?.activeModal === 'partner';
  });
  const [showProfileModal, setShowProfileModal] = useState<boolean>(() => {
    if (hasExplicitRouteHash) return initialHash.includes('profile');
    return savedScreenState?.activeModal === 'profile';
  });
  const [showCartDirectly, setShowCartDirectly] = useState<boolean>(false);
  const [showPartnerRegistrationModal, setShowPartnerRegistrationModal] = useState<boolean>(() => {
    if (hasExplicitRouteHash) return initialHash.includes('onboarding') || initialHash.includes('register');
    return savedScreenState?.activeModal === 'onboarding';
  });
  const [partnerRegistrationType, setPartnerRegistrationType] = useState<'CONTRACTOR' | 'VENDOR'>(() => {
    return savedScreenState?.partnerRegistrationType === 'VENDOR' ? 'VENDOR' : 'CONTRACTOR';
  });
  const [partnerRegistrationTier, setPartnerRegistrationTier] = useState<'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR' | 'SUPPLIER'>(() => {
    return savedScreenState?.partnerTier || 'SKILLED_WORKER';
  });
  const [activeContractorId, setActiveContractorId] = useState<string>(() => {
    try {
      const saved = safeWebGet('setu_current_user');
      if (saved) {
        const u = JSON.parse(saved);
        if (u?.contractorId) return u.contractorId;
      }
    } catch {}
    return '';
  });
  const [language, setLanguage] = useState<Language>(() => {
    const savedLang = safeWebGet('setu_lang') as Language | null;
    if (savedLang && ['hi', 'en', 'hinglish'].includes(savedLang)) return savedLang;
    return 'hi';
  });

  const handleSetLanguage = (lang: Language) => {
    setLanguage(lang);
    safeWebSet('setu_lang', lang);
  };

  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title =
        language === 'en'
          ? 'SETU — Skilled Pros, Rates & Turnkey Projects'
          : language === 'hinglish'
          ? 'SETU — Karigar, Rates & Turnkey Projects'
          : 'SETU — कारीगर • सामग्री • टर्नकी प्रोजेक्ट';
    }
  }, [language]);
  const [bottomTab, setBottomTab] = useState<NavTabType>(() => {
    if (initialHash.includes('quick')) return 'quick';
    if (hashMatchesTag(initialHash, 'ai') || hashMatchesTag(initialHash, 'ai-video') || initialHash.includes('estimator')) return 'estimator';
    if (initialHash.includes('jobs') || initialHash.includes('post_job')) return 'jobs';
    if (initialHash.includes('bookings')) return 'bookings';
    if (initialHash.includes('partner')) return 'partner';
    if (initialHash.includes('profile')) return 'profile';
    return (savedScreenState?.bottomTab as NavTabType) || 'home';
  });

  // Security & Role-Based Access Control State (only opens login prompt when NOT already signed in as Admin)
  const [showAdminSecurityModal, setShowAdminSecurityModal] = useState<boolean>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const hash = window.location?.hash || '';
      const pathName = window.location?.pathname || '';
      const search = window.location?.search || '';
      const wantsAdmin = hash.includes('admin') || /^\/admin(?:\/|$)/i.test(pathName) || search.includes('admin=1');
      if (!wantsAdmin) return false;
      const savedToken = safeWebGet('setu_session_token');
      const payload = decodeJwtPayload(savedToken);
      return !(payload && payload.role === 'ADMIN');
    }
    return false;
  });
  const isAdminAuthRef = React.useRef<boolean>(isAdminAuthenticated);
  React.useEffect(() => {
    isAdminAuthRef.current = isAdminAuthenticated;
  }, [isAdminAuthenticated]);
  const [isGuestBrowsing, setIsGuestBrowsing] = useState<boolean>(() => {
    if (detectAppVariant() === 'partner') return false;
    if (initialHash.includes('login')) return false;
    return savedScreenState?.isGuestBrowsing !== false;
  });

  const [contractors, setContractors] = useState<Contractor[]>(INITIAL_CONTRACTORS);
  const [ownContractorProfile, setOwnContractorProfile] = useState<Contractor | null>(null);
  const [materials, setMaterials] = useState<MaterialItem[]>(INITIAL_MATERIALS);
  const [supplierProfiles, setSupplierProfiles] = useState<SupplierProfile[]>([]);
  const [jobRequests, setJobRequests] = useState<JobRequest[]>(INITIAL_JOB_REQUESTS);
  const [notifications, setNotifications] = useState<SetuNotificationItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0);
  const [showNotificationsModal, setShowNotificationsModal] = useState<boolean>(() => {
    if (hasExplicitRouteHash) return initialHash.includes('notifications');
    return savedScreenState?.activeModal === 'notifications';
  });
  const [showBookingsModal, setShowBookingsModal] = useState<boolean>(() => {
    if (hasExplicitRouteHash) return initialHash.includes('bookings');
    return savedScreenState?.activeModal === 'bookings';
  });
  // Offline state starts false and is ONLY set true if backend health check actively fails
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [initialCatalogLoading, setInitialCatalogLoading] = useState<boolean>(true);

  const materialSaveLockRef = React.useRef<Set<string>>(new Set());
  const bookingSubmitLockRef = React.useRef<boolean>(false);
  const bookingStatusLockRef = React.useRef<Set<string>>(new Set());

  const refreshNotifications = React.useCallback(async () => {
    if (!ApiService.getAuthToken()) {
      setNotifications([]);
      setUnreadNotifications(0);
      return;
    }
    try {
      const res = await ApiService.getNotifications();
      if (res && res.success) {
        const list: any[] = Array.isArray(res.notifications) ? res.notifications : [];
        setNotifications(list);
        setUnreadNotifications(Number(res.unreadCount) || 0);
        const latestUnread = list.find((n) => !n.read && !n.isRead);
        if (latestUnread) {
          const evId = latestUnread.idempotencyKey || latestUnread.id || latestUnread._id || '';
          const tLow = `${latestUnread.type || ''} ${latestUnread.title || ''}`.toLowerCase();
          if (/digest|promo|offer/.test(tLow)) {
            triggerSetuBuzz('promotions', { eventId: evId });
          } else if (/quick|urgent|15m|तत्काल/.test(tLow)) {
            triggerSetuBuzz('urgent_lead', { eventId: evId });
          } else if (/payout|wallet|payment|credit|upi/.test(tLow)) {
            triggerSetuBuzz('payout_credited', { eventId: evId });
          } else if (/kyc|approved|confirmed|स्वीकृत|पक्की/.test(tLow)) {
            triggerSetuBuzz('account_success', { eventId: evId });
          } else if (/chat|message|quote/.test(tLow)) {
            triggerSetuBuzz('chat_quote', { eventId: evId });
          } else {
            triggerSetuBuzz('new_business', { eventId: evId });
          }
        }
      }
    } catch {
      // non-fatal notification poll
    }
  }, []);

  const mapBackendBookingToJobRequest = React.useCallback((b: any): JobRequest => ({
    id: b.id || b.customId,
    customId: b.customId || b.id,
    contractorId: b.contractorId || '',
    contractorName: b.contractorName || '',
    contractorPhone: b.contractorPhone || '',
    customerId: b.customerId || '',
    customerPhone: b.customerPhone || '',
    category: b.category || '',
    customerName: b.customerName || 'ग्राहक',
    workType: b.workType || 'निर्माण कार्य',
    location: b.workAddress || b.location || 'भोपाल',
    date: b.createdAt ? new Date(b.createdAt).toLocaleDateString('hi-IN') : b.date || 'हाल ही में',
    hiringType: b.bookingMode || 'दिहाड़ी',
    serviceFlow: b.serviceFlow,
    budgetOffer: Number(b.grandTotal ?? b.totalLaborAmount) || 0,
    totalLaborAmount: Number(b.totalLaborAmount) || 0,
    finalMaterialAmount: Number(b.finalMaterialAmount) || 0,
    grandTotal: Number(b.grandTotal ?? b.totalLaborAmount) || 0,
    escrowAdvanceToken: Number(b.escrowAdvanceToken) || 0,
    paymentMethod: b.paymentMethod,
    paymentStatus: b.paymentStatus,
    refundStatus: b.refundStatus,
    rateMissing: Boolean(b.rateMissing),
    isPriceLocked: Boolean(b.isPriceLocked),
    completionOtp: b.completionOtp,
    quotation: b.quotation || null,
    revisedQuotation: b.revisedQuotation || null,
    scheduledSlot: b.scheduledSlot || undefined,
    cancellationTerms: b.cancellationTerms,
    timeline: Array.isArray(b.timeline) ? b.timeline : [],
    milestones: Array.isArray(b.milestones) ? b.milestones : [],
    progressPhotos: Array.isArray(b.progressPhotos) ? b.progressPhotos : [],
    workMeasurementSpec: b.workMeasurementSpec || null,
    description: b.description || '',
    status: (b.status || b.bookingStatus || 'PENDING') as JobRequest['status'],
  }), []);

  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const refreshBookings = React.useCallback(async () => {
    if (!ApiService.getAuthToken()) return;
    try {
      const liveBookings = await ApiService.getBookings();
      if (Array.isArray(liveBookings) && liveBookings.length > 0) {
        const mapped: JobRequest[] = liveBookings.map(mapBackendBookingToJobRequest);
        setJobRequests((prev) => {
          const seen = new Set(mapped.map((m) => m.id));
          return [...mapped, ...prev.filter((p) => !seen.has(p.id))];
        });
      }
    } catch {
      // non-fatal booking sync
    }
  }, [mapBackendBookingToJobRequest]);

  const handleRefreshAll = React.useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const [healthOk, liveContractors, liveMaterials, liveSuppliers, catConfigRes] = await Promise.all([
        ApiService.checkHealth().catch(() => ({ ok: false })),
        ApiService.getContractors().catch(() => null),
        ApiService.getMaterials().catch(() => null),
        ApiService.getSupplierProfiles().catch(() => null),
        ApiService.getCategoryConfig().catch(() => null),
        refreshBookings(),
        refreshNotifications(),
      ]);
      if (catConfigRes?.success && catConfigRes.config) {
        setCategoryVisibilityConfig(catConfigRes.config);
      }
      if (healthOk?.ok || healthOk?.status === 'ONLINE') {
        setIsOffline(false);
      }
      if (Array.isArray(liveContractors) && liveContractors.length > 0) {
        setContractors(liveContractors.map((c: any) => ({ ...c, id: c.id || c.customId })));
      }
      if (Array.isArray(liveMaterials) && liveMaterials.length > 0) {
        setMaterials((prev) => {
          const seen = new Set(liveMaterials.map((m: any) => m.customId || m.id));
          const normalized = liveMaterials.map((m: any) => ({ ...m, id: m.id || m.customId }));
          return [...normalized, ...prev.filter((p) => !seen.has(p.id))];
        });
      }
      if (Array.isArray(liveSuppliers) && liveSuppliers.length > 0) {
        setSupplierProfiles(liveSuppliers);
      }
      showAppToast(
        pickLang(language, 'रिफ्रेश पूर्ण', 'Refreshed', 'Refreshed'),
        pickLang(language, 'ताज़ा डेटा लोड हो गया है।', 'Latest data loaded.', 'Fresh data load ho gaya.'),
        'success'
      );
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, language, refreshBookings, refreshNotifications]);

  // Sync auth header and hydrate live backend catalog + notifications on mount
  React.useEffect(() => {
    let cancelled = false;
    const savedToken = safeWebGet('setu_session_token');
    if (savedToken && decodeJwtPayload(savedToken)) {
      ApiService.setAuthToken(savedToken);
    } else if (savedToken) {
      // Clear stale/expired token cleanly
      ApiService.clearAuthToken();
      safeWebRemove('setu_current_user');
      safeWebSet('setu_current_role', 'CUSTOMER');
    }

    (async () => {
      // BE-02: Always re-hydrate live currentUser from /api/auth/me so Admin KYC approval & Blue Tick sync immediately!
      if (savedToken && decodeJwtPayload(savedToken)) {
        const meRes = await ApiService.getAuthMe().catch(() => null);
        if (!cancelled && meRes?.success && meRes.user) {
          setCurrentUser(meRes.user);
          safeWebSet('setu_current_user', JSON.stringify(meRes.user));
        }
      }
      const [healthOk, liveContractors, liveMaterials, liveSuppliers, catConfigRes] = await Promise.all([
        ApiService.checkHealth().catch(() => ({ ok: false })),
        ApiService.getContractors(),
        ApiService.getMaterials(),
        ApiService.getSupplierProfiles(),
        ApiService.getCategoryConfig().catch(() => null),
      ]);
      if (cancelled) return;
      if (catConfigRes?.success && catConfigRes.config) {
        setCategoryVisibilityConfig(catConfigRes.config);
      }
      setInitialCatalogLoading(false);
      if (healthOk?.ok || healthOk?.status === 'ONLINE' || (Array.isArray(liveContractors) && liveContractors.length > 0)) {
        setIsOffline(false);
      } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOffline(true);
        showAppToast(
          pickLang(language, 'नेटवर्क संपर्क टूटा', 'Connection Interrupted', 'Network Issue'),
          pickLang(language, 'सर्वर से संपर्क जाँच रहे हैं — ड्राफ्ट सुरक्षित हैं।', 'Checking backend reachability — local drafts stay safe.', 'Server connection check ho raha hai.'),
          'info'
        );
      }
      if (Array.isArray(liveContractors)) {
        if (healthOk?.ok || healthOk?.status === 'ONLINE' || liveContractors.length > 0) {
          const normalized = liveContractors.map((c: any) => ({ ...c, id: c.id || c.customId }));
          setContractors(normalized);
        }
      }
      if (Array.isArray(liveMaterials) && liveMaterials.length > 0) {
        setMaterials((prev) => {
          const seen = new Set(liveMaterials.map((m: any) => m.customId || m.id));
          const normalized = liveMaterials.map((m: any) => ({ ...m, id: m.id || m.customId }));
          return [...normalized, ...prev.filter((p) => !seen.has(p.id))];
        });
      }
      if (Array.isArray(liveSuppliers) && liveSuppliers.length > 0) {
        setSupplierProfiles(liveSuppliers);
      }
      void refreshNotifications();
      void refreshBookings();
    })();

    const notifTimer = setInterval(() => {
      if (!cancelled) void refreshNotifications();
    }, 25000);

    return () => {
      cancelled = true;
      clearInterval(notifTimer);
    };
  }, [refreshNotifications, refreshBookings]);

  // 1. Universal Back Handler + Hash Route Sync + Online/Offline Connectivity Tracking
  React.useEffect(() => {
    const cleanupBack = initWebBackHandler();
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return cleanupBack;
    }

    const onOnline = async () => {
      const res = await ApiService.checkHealth().catch(() => ({ ok: true }));
      if (!res || res.ok !== false || res.status === 'ONLINE') setIsOffline(false);
    };
    const onOffline = async () => {
      // Double-check real backend reachability before ever showing offline status
      const res = await ApiService.checkHealth().catch(() => null);
      if (!res || (!res.ok && res.status !== 'ONLINE')) {
        setIsOffline(true);
        showAppToast(
          pickLang(language, 'ऑफ़लाइन मोड', 'Network Unavailable', 'Network Offline'),
          pickLang(language, 'इंटरनेट आते ही डेटा सिंक हो जाएगा।', 'Saved drafts will sync once reconnected.', 'Reconnect hone par sync hoga.'),
          'info'
        );
      } else {
        setIsOffline(false);
      }
    };
    const onHashChange = () => {
      const h = (window.location?.hash || '').toLowerCase();
      const isRoot = !h || h === '#' || h === '#/' || h === '#/home' || h === '#/root';
      setShowLocationPicker(!isRoot && hashMatchesTag(h, 'location'));
      setShowQuickModalDirectly(!isRoot && hashMatchesTag(h, 'quick'));
      setShowEstimatorDirectly(!isRoot && (hashMatchesTag(h, 'ai') || h.includes('estimator')));
      setShow3DVideoStudio(!isRoot && hashMatchesTag(h, 'ai-video'));
      setShowWorkWithUsModal(!isRoot && hashMatchesTag(h, 'partner'));
      setShowPartnerRegistrationModal(!isRoot && (hashMatchesTag(h, 'onboarding') || h.includes('register')));
      setShowProfileModal(!isRoot && hashMatchesTag(h, 'profile'));
      setShowNotificationsModal(!isRoot && hashMatchesTag(h, 'notifications'));
      setShowBookingsModal(!isRoot && hashMatchesTag(h, 'bookings'));
      if (h.includes('admin')) {
        if (isAdminAuthRef.current) {
          setShowAdminSecurityModal(false);
          setCurrentRole('ADMIN');
        } else {
          setShowAdminSecurityModal(true);
        }
      } else if (isRoot) {
        setShowAdminSecurityModal(false);
      }
      if (hashMatchesTag(h, 'login')) {
        setIsGuestBrowsing(false);
      } else if (isRoot) {
        setIsGuestBrowsing(true);
      }
      if (h.includes('bookings')) {
        setBottomTab('bookings');
      } else if (h.includes('quick')) {
        setBottomTab('quick');
      } else if (h.includes('jobs') || h.includes('post_job') || h.includes('post-job')) {
        setBottomTab('jobs');
      } else if (hashMatchesTag(h, 'ai') || hashMatchesTag(h, 'ai-video') || h.includes('estimator')) {
        setBottomTab('estimator');
      } else if (h.includes('partner')) {
        setBottomTab('partner');
      } else if (h.includes('profile')) {
        setBottomTab('profile');
      } else {
        setBottomTab('home');
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('hashchange', onHashChange);
      cleanupBack();
    };
  }, []);

  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.lang = language === 'en' ? 'en' : 'hi';
    }
  }, [language]);

  // 2. Persist full active modal, role & onboarding tier state so page Refresh keeps exact position
  React.useEffect(() => {
    const activeModal: any = showPartnerRegistrationModal
      ? 'onboarding'
      : show3DVideoStudio
      ? 'ai-video'
      : showWorkWithUsModal
      ? 'partner'
      : showEstimatorDirectly
      ? 'estimator'
      : showQuickModalDirectly
      ? 'quick'
      : showBookingsModal
      ? 'bookings'
      : showProfileModal
      ? 'profile'
      : showLocationPicker
      ? 'location'
      : showNotificationsModal
      ? 'notifications'
      : '';
    saveScreenState({
      currentRole,
      bottomTab,
      isGuestBrowsing,
      activeModal,
      partnerRegistrationType,
      partnerTier: partnerRegistrationTier,
    });
  }, [
    currentRole,
    bottomTab,
    isGuestBrowsing,
    showPartnerRegistrationModal,
    show3DVideoStudio,
    showWorkWithUsModal,
    showEstimatorDirectly,
    showQuickModalDirectly,
    showBookingsModal,
    showProfileModal,
    showLocationPicker,
    showNotificationsModal,
    partnerRegistrationType,
    partnerRegistrationTier,
  ]);

  // 3. Back Handler: When AuthLandingScreen is shown, Back returns smoothly to Customer Home
  React.useEffect(() => {
    if (!currentUser && !isGuestBrowsing) {
      return pushBackHandler('auth_landing', () => {
        setIsGuestBrowsing(true);
        return true;
      }, 'login');
    }
  }, [currentUser, isGuestBrowsing]);

  // 3B. Load Logged-In Karigar / Contractor Own Profile (works even while PENDING Admin approval!)
  React.useEffect(() => {
    const cid = currentUser?.contractorId;
    let cancelled = false;
    if (!cid || !ApiService.getAuthToken()) {
      Promise.resolve().then(() => {
        if (!cancelled) setOwnContractorProfile(null);
      });
      return () => { cancelled = true; };
    }
    void ApiService.getContractorById(cid).then((res) => {
      if (!cancelled && res?.success && res.contractor) {
        const doc = res.contractor;
        setOwnContractorProfile({ ...doc, id: doc.id || doc.customId });
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [currentUser?.contractorId]);

  // 4. Back Handler strictly keeps Partner / Admin workspaces isolated from Customer view

  // 5. Single-owner Modal Back Handlers (LocationPickerModal, QuickServiceModal, Setu3DVideoStudioModal, WorkWithUsModal, SetuAIStudioModal register their own handlers)
  React.useEffect(() => {
    if (showProfileModal) {
      return pushBackHandler('profile_modal', () => {
        setShowProfileModal(false);
        setBottomTab('home');
        return true;
      }, 'profile');
    }
  }, [showProfileModal]);

  React.useEffect(() => {
    if (showNotificationsModal) {
      return pushBackHandler('notifications_modal', () => {
        setShowNotificationsModal(false);
        return true;
      }, 'notifications');
    }
  }, [showNotificationsModal]);

  React.useEffect(() => {
    if (showAdminSecurityModal) {
      return pushBackHandler('admin_security', () => {
        setShowAdminSecurityModal(false);
        return true;
      }, 'admin');
    }
  }, [showAdminSecurityModal]);

  // Contractor updates (updates contractor card + own profile + syncs logged-in user identity)
  const handleUpdateContractorProfile = (updatedFields: Partial<Contractor>) => {
    setOwnContractorProfile((prev) => (prev ? { ...prev, ...updatedFields } : prev));
    setContractors((prev) =>
      prev.map((c) => (c.id === activeContractorId || (c as any).customId === activeContractorId ? { ...c, ...updatedFields } : c))
    );
    if (currentUser) {
      const nextUser = {
        ...currentUser,
        ...(updatedFields.name ? { name: updatedFields.name } : {}),
        ...(updatedFields.avatar ? { avatarUrl: updatedFields.avatar } : {}),
        ...(updatedFields.specialtyHindi ? { tradeOrShop: updatedFields.specialtyHindi } : {}),
      };
      setCurrentUser(nextUser);
      safeWebSet('setu_current_user', JSON.stringify(nextUser));
    }
  };

  // Vendor updates (optimistic + persistent backend sync with rollback on error)
  const handleUpdateMaterial = async (updatedItem: MaterialItem) => {
    if (materialSaveLockRef.current.has(updatedItem.id)) return;
    const prevSnapshot = materials.find((m) => m.id === updatedItem.id);

    if (!ApiService.getAuthToken()) {
      showAppAlert(
        '🔒 विक्रेता लॉगिन आवश्यक',
        'लाइव डेटाबेस में मटेरियल मूल्य सहेजने के लिए कृपया अपनी सेलर ID से लॉगिन करें। अस्थायी परिवर्तन सहेजे नहीं जाएंगे।'
      );
      return;
    }

    materialSaveLockRef.current.add(updatedItem.id);
    setMaterials((prev) =>
      prev.map((m) => (m.id === updatedItem.id ? updatedItem : m))
    );
    try {
      const res = await ApiService.updateMaterial(updatedItem.id, {
        mrp: updatedItem.mrp,
        sellingPrice: updatedItem.sellingPrice,
        inStock: updatedItem.inStock,
        bulkOffer: updatedItem.bulkOffer,
        name: updatedItem.name,
        stockQty: updatedItem.stockQty,
        minOrderQty: updatedItem.minOrderQty,
        listingMode: updatedItem.listingMode,
        sku: updatedItem.sku,
        hsnCode: updatedItem.hsnCode,
        gstPercent: updatedItem.gstPercent,
        deliveryFee: updatedItem.deliveryFee,
        bulkSlabs: updatedItem.bulkSlabs,
        rentalUnit: updatedItem.rentalUnit,
        rentalDeposit: updatedItem.rentalDeposit,
      });
      if (!res?.success) {
        if (prevSnapshot) {
          setMaterials((prev) =>
            prev.map((m) => (m.id === updatedItem.id ? prevSnapshot : m))
          );
        }
        showAppAlert('अपडेट विफल', res?.error || 'मटेरियल सर्वर पर सेव नहीं हो सका।');
      } else if (res.material) {
        setMaterials((prev) =>
          prev.map((m) =>
            m.id === updatedItem.id
              ? { ...res.material, id: res.material.id || res.material.customId || updatedItem.id }
              : m
          )
        );
      }
    } catch (err: any) {
      if (prevSnapshot) {
        setMaterials((prev) =>
          prev.map((m) => (m.id === updatedItem.id ? prevSnapshot : m))
        );
      }
      showAppAlert('त्रुटि', err?.message || 'नेटवर्क त्रुटि के कारण बदलाव सहेजे नहीं गए।');
    } finally {
      materialSaveLockRef.current.delete(updatedItem.id);
    }
  };

  const handleDeleteMaterial = async (materialId: string) => {
    if (!materialId || materialSaveLockRef.current.has(materialId)) return;
    if (!ApiService.getAuthToken()) {
      showAppAlert('🔒 विक्रेता लॉगिन आवश्यक', 'आइटम हटाने के लिए कृपया सेलर ID से लॉगिन करें।');
      return;
    }
    const prevSnapshot = materials.find((m) => m.id === materialId);
    materialSaveLockRef.current.add(materialId);
    setMaterials((prev) => prev.filter((m) => m.id !== materialId));
    try {
      const res = await ApiService.deleteMaterial(materialId);
      if (!res?.success) {
        if (prevSnapshot) setMaterials((prev) => [prevSnapshot, ...prev]);
        showAppAlert('हटाना विफल', res?.error || 'आइटम हटाया नहीं जा सका।');
      } else {
        showAppToast('🗑️ आइटम हटाया गया', 'आपका मटेरियल कैटलॉग अपडेट हो गया है।', 'info');
      }
    } catch (err: any) {
      if (prevSnapshot) setMaterials((prev) => [prevSnapshot, ...prev]);
      showAppAlert('त्रुटि', err?.message || 'आइटम हटाने में नेटवर्क त्रुटि।');
    } finally {
      materialSaveLockRef.current.delete(materialId);
    }
  };

  const handleAddNewMaterial = async (newItem: MaterialItem) => {
    if (materialSaveLockRef.current.has('new_material')) return;
    if (!ApiService.getAuthToken()) {
      showAppAlert(
        '🔒 विक्रेता लॉगिन आवश्यक',
        'नया सामान लाइव कैटलॉग में जोड़ने के लिए कृपया अपनी सेलर ID से लॉगिन करें।'
      );
      return;
    }
    materialSaveLockRef.current.add('new_material');
    setMaterials((prev) => [newItem, ...prev]);
    try {
      const res = await ApiService.createMaterial(newItem);
      if (res?.success && res.material) {
        setMaterials((prev) => [
          { ...res.material, id: res.material.id || res.material.customId },
          ...prev.filter((m) => m.id !== newItem.id),
        ]);
        void refreshNotifications();
      } else {
        setMaterials((prev) => prev.filter((m) => m.id !== newItem.id));
        showAppAlert('सामान सेव नहीं हुआ', res?.error || 'सर्वर ने आइटम स्वीकार नहीं किया। कृपया मूल्य/MRP जांचें।');
      }
    } catch (err: any) {
      setMaterials((prev) => prev.filter((m) => m.id !== newItem.id));
      showAppAlert('त्रुटि', err?.message || 'सर्वर से संपर्क नहीं हो सका।');
    } finally {
      materialSaveLockRef.current.delete('new_material');
    }
  };

  // Partner Registration Handler
  const handlePartnerRegistrationComplete = async (partnerData: any) => {
    const helperCategory = (trade: string) => {
      const tLow = String(trade || '').toLowerCase();
      if (tLow.includes('carpenter') || tLow.includes('बढ़ई')) return 'carpenter';
      if (tLow.includes('टाइल्स') || tLow.includes('tile')) return 'tiling';
      if (tLow.includes('mason') || tLow.includes('मिस्त्री')) return 'mason';
      if (tLow.includes('plumber') || tLow.includes('प्लंबर')) return 'plumber';
      if (tLow.includes('ac') || tLow.includes('एसी')) return 'ac_repair';
      if (tLow.includes('electrician') || tLow.includes('इलेक्ट्रीशियन')) return 'electrician';
      if (tLow.includes('painter') || tLow.includes('पेंटर')) return 'painter';
      if (tLow.includes('टेंट') || tLow.includes('डेकोर')) return 'wedding_tent';
      if (tLow.includes('कैटरर') || tLow.includes('हलवाई')) return 'caterer';
      if (tLow.includes('मेकअप')) return 'wedding_makeup';
      if (tLow.includes('dj') || tLow.includes('डीजे')) return 'event_dj';
      if (tLow.includes('फोटो') || tLow.includes('कैमरा')) return 'wedding_photo';
      return 'general';
    };

    const calculatedCategory = partnerData.category || helperCategory(partnerData.tradeOrShop || '');

    const res = await ApiService.registerPartner({
      ...partnerData,
      category: calculatedCategory,
    });

    if (!res || !res.success) {
      showAppAlert('पंजीकरण त्रुटि', res?.error || 'पार्टनर पंजीकरण सर्वर पर सुरक्षित नहीं हो सका।');
      return false;
    }

    if (res.token) {
      ApiService.setAuthToken(res.token);
    }
    if (res.user) {
      setCurrentUser(res.user);
      safeWebSet('setu_current_user', JSON.stringify(res.user));
      safeSessionSet('setu_session_active', 'true');
    }

    if (partnerData.role === 'CONTRACTOR') {
      const createdId = res.contractor?.customId || res.contractor?.id || `c_${Date.now()}`;
      const newContractor: Contractor = {
        id: createdId,
        name: res.contractor?.name || `${partnerData.name} (${(partnerData.tradeOrShop || '').split(' ')[0]})`,
        category: res.contractor?.category || calculatedCategory,
        mainCategory: partnerData.mainCategory || '',
        subCategory: partnerData.subCategory || '',
        partnerTier: partnerData.partnerTier === 'TURNKEY_CONTRACTOR' ? 'TURNKEY_CONTRACTOR' : 'SKILLED_WORKER',
        includesMaterialSupply: Boolean(partnerData.includesMaterialSupply),
        minProjectBudget: Number(partnerData.minProjectBudget) || 0,
        specialtyHindi: partnerData.tradeOrShop,
        bio: `${partnerData.name} - SETU पंजीकृत कारीगर (${partnerData.experienceYears || 0} वर्ष का अनुभव)`,
        avatar: partnerData.avatarUrl || '',
        city: partnerData.city || '',
        locality: partnerData.locality || '',
        primaryRateType: partnerData.primaryRateType || partnerData.unitLabel || 'दिहाड़ी',
        dailyWageRate: partnerData.dailyWageRate !== undefined ? partnerData.dailyWageRate : null,
        helperRate: partnerData.helperRate !== undefined ? partnerData.helperRate : null,
        contractUnitRate: partnerData.contractUnitRate !== undefined ? partnerData.contractUnitRate : null,
        unitLabel: partnerData.unitLabel || 'प्रति काम',
        additionalRateCards: partnerData.additionalRateCards || [],
        tradeRateSpec: partnerData.tradeRateSpec || {},
        rating: 0,
        reviewsCount: 0,
        experienceYears: partnerData.experienceYears || 0,
        jobsCompleted: 0,
        verified: false,
        moderationStatus: 'PENDING',
        distance: '1.0 km दूर',
        etaMinutes: 20,
        isQuickAvailable: false,
        available: true,
        phoneMasked: partnerData.phone
          ? `+91 ${partnerData.phone.slice(0, 2)}XXX-XX${partnerData.phone.slice(-3)}`
          : '+91 98XXX-XX000',
        skills: [partnerData.tradeOrShop, 'SETU पंजीकृत पार्टनर'],
        portfolioPhotos: partnerData.workPhotoUrl
          ? [
              {
                id: 'p_' + Date.now(),
                title: partnerData.workPhotoTitle || 'हालिया कार्य',
                imageUrl: partnerData.workPhotoUrl,
                date: 'हाल ही में',
                description: 'पार्टनर द्वारा ऑनबोर्डिंग में अपलोड किया गया कार्य।',
              },
            ]
          : [],
        reviews: [],
        recommendedMaterials: contractors[0]?.recommendedMaterials || [],
      };

      // Strict Admin Approval Gate: Keep PENDING profile only in Partner's own workspace, NOT public customer feed!
      setOwnContractorProfile(newContractor);
      setActiveContractorId(createdId);
      setCurrentRole('CONTRACTOR');
      safeWebSet('setu_current_role', 'CONTRACTOR');
    } else {
      if (res.material) {
        setMaterials((prev) => [{ ...res.material, id: res.material.id || res.material.customId }, ...prev]);
      }
      setCurrentRole('VENDOR');
      safeWebSet('setu_current_role', 'VENDOR');
    }
    void refreshNotifications();
    return { ok: true, applicationRefId: res.applicationRefId || res.setuId, setuId: res.setuId };
  };

  // Booking from Customer (durable DB persistence + guest draft preservation)
  const submitPersistedBooking = async (bookingDetails: any): Promise<boolean> => {
    if (bookingSubmitLockRef.current) return false;
    bookingSubmitLockRef.current = true;
    const modeLabel = bookingDetails.bookingMode || bookingDetails.hiringType || 'दिहाड़ी';
    const targetName = bookingDetails.contractorName || bookingDetails.workType || 'ओपन कार्य';
    const workTitle = bookingDetails.workType || `${modeLabel} पर कार्य (${targetName})`;
    const addressText = bookingDetails.workAddress || bookingDetails.location || currentLocation;
    const laborAmount = Math.max(0, Number(bookingDetails.totalLaborAmount ?? bookingDetails.budgetOffer) || 0);
    const idempKey =
      bookingDetails.idempotencyKey ||
      `idemp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await ApiService.createBooking({
        idempotencyKey: idempKey,
        customerName: currentUser ? currentUser.name : bookingDetails.customerName || 'ग्राहक',
        contractorName: targetName,
        contractorId: bookingDetails.contractorId || '',
        category: bookingDetails.category || '',
        workType: workTitle,
        workAddress: addressText,
        bookingMode: ['दिहाड़ी', 'ठेका', 'क्विक रिपेयर', 'भाव_पूछें'].includes(modeLabel) ? modeLabel : 'दिहाड़ी',
        paymentMethod: bookingDetails.paymentMethod || 'CASH',
        totalLaborAmount: laborAmount,
        finalMaterialAmount: Math.max(0, Number(bookingDetails.finalMaterialAmount) || 0),
        escrowAdvanceToken: bookingDetails.escrowAdvanceToken || 0,
        description: bookingDetails.description || 'साइट पर काम का अनुरोध।',
        strictValidation: Boolean(bookingDetails.strictValidation),
        workMeasurementSpec: bookingDetails.workMeasurementSpec || null,
      });

      if (res?.success && res?.booking) {
        safeWebRemove(PENDING_BOOKING_DRAFT_KEY);
        const savedJob = mapBackendBookingToJobRequest(res.booking);
        setJobRequests((prev) => [savedJob, ...prev.filter((j) => j.id !== savedJob.id)]);
        void refreshNotifications();
        return true;
      } else if (res && res.status === 401) {
        safeWebSet(PENDING_BOOKING_DRAFT_KEY, JSON.stringify({ ...bookingDetails, idempotencyKey: idempKey }));
        showAppAlert('लॉगिन आवश्यक', 'आपका ड्राफ्ट सुरक्षित रखा गया है। कृपया पुनः लॉगिन करें।');
        return false;
      } else {
        showAppAlert('बुकिंग सेव नहीं हुई', res?.error || 'सर्वर पर बुकिंग दर्ज नहीं हो सकी। कृपया पुनः प्रयास करें।');
        return false;
      }
    } catch (err: any) {
      showAppAlert('नेटवर्क त्रुटि', err?.message || 'बुकिंग भेजते समय त्रुटि आई।');
      return false;
    } finally {
      bookingSubmitLockRef.current = false;
    }
  };

  const handleNewBookingCreated = async (bookingDetails: any): Promise<boolean> => {
    const idempKey =
      bookingDetails.idempotencyKey ||
      `idemp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    if (!ApiService.getAuthToken()) {
      safeWebSet(
        PENDING_BOOKING_DRAFT_KEY,
        JSON.stringify({ ...bookingDetails, idempotencyKey: idempKey, savedAt: new Date().toISOString() })
      );
      showAppAlert(
        '🔒 लॉगिन आवश्यक — ड्राफ्ट सुरक्षित है',
        'आपका बुकिंग/कोटेशन ड्राफ्ट सुरक्षित रख लिया गया है। डेटाबेस में लाइव भेजने के लिए कृपया लॉगिन करें (कोई नकली बुकिंग नहीं जोड़ी गई)।',
        [
          {
            text: 'अभी लॉगिन करें',
            onPress: () => {
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                try { window.sessionStorage?.removeItem('setu_home_active_modal'); } catch {}
              }
              setIsGuestBrowsing(false);
            },
          },
          { text: 'बाद में', style: 'cancel' },
        ]
      );
      return false;
    }

    return await submitPersistedBooking({ ...bookingDetails, idempotencyKey: idempKey });
  };

  const handleUpdateJobRequestStatus = async (
    jobId: string,
    newStatus: JobRequest['status'],
    scheduledSlot?: { date?: string; window?: string; inspectionDate?: string; etaText?: string }
  ) => {
    if (bookingStatusLockRef.current.has(jobId)) return;
    if (!ApiService.getAuthToken()) {
      showAppAlert(
        '🔒 लॉगिन आवश्यक',
        'कार्य अनुरोध की स्थिति सर्वर पर सहेजने के लिए कृपया अपनी कारीगर ID से लॉगिन करें।'
      );
      return;
    }
    const prevJob = jobRequests.find((j) => j.id === jobId);
    bookingStatusLockRef.current.add(jobId);
    setJobRequests((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? { ...j, status: newStatus, scheduledSlot: scheduledSlot || j.scheduledSlot }
          : j
      )
    );
    try {
      const res = await ApiService.updateBookingStatus(jobId, newStatus as any, '', scheduledSlot);
      if (!res?.success) {
        if (prevJob) {
          setJobRequests((prev) => prev.map((j) => (j.id === jobId ? prevJob : j)));
        }
        showAppAlert('स्थिति अपडेट विफल', res?.error || 'सर्वर पर स्थिति अपडेट नहीं हो सकी।');
        return;
      }
      if (res.booking) {
        const mapped = mapBackendBookingToJobRequest(res.booking);
        setJobRequests((prev) => prev.map((j) => (j.id === jobId ? mapped : j)));
      }
      void refreshNotifications();
      const statusToastMap: Record<string, { t: string; m: string }> = {
        ACCEPTED: { t: '✅ कार्य स्वीकृत हुआ', m: 'ग्राहक को स्वीकृति की सूचना भेज दी गई है।' },
        REJECTED: { t: 'कार्य अस्वीकृत', m: 'अनुरोध अस्वीकृत के रूप में दर्ज कर दिया गया है।' },
        INSPECTION_SCHEDULED: { t: '📅 साइट निरीक्षण तय', m: 'ग्राहक को निरीक्षण समय की सूचना भेज दी गई है।' },
        SCHEDULED: { t: '📅 कार्य समय निर्धारित', m: 'निर्धारित स्लॉट सुरक्षित हो गया है।' },
        ON_THE_WAY: { t: '🛵 कारीगर रास्ते में', m: 'ग्राहक को लाइव स्टेटस अपडेट मिल गया है।' },
        IN_PROGRESS: { t: '🛠️ कार्य शुरू हुआ', m: 'कार्य प्रगति पर दर्ज हो गया है।' },
        COMPLETION_PENDING_APPROVAL: { t: '🔐 OTP सत्यापन बाकी', m: 'ग्राहक से 4-अंकीय OTP लेकर कार्य पूर्ण करें।' },
      };
      const note = statusToastMap[newStatus] || {
        t: 'स्थिति अपडेट हुई',
        m: `कार्य की नई स्थिति (${newStatus}) सर्वर पर सहेजी गई।`,
      };
      showAppAlert(note.t, note.m);
    } catch (err: any) {
      if (prevJob) {
        setJobRequests((prev) => prev.map((j) => (j.id === jobId ? prevJob : j)));
      }
      showAppAlert('त्रुटि', err?.message || 'स्थिति अपडेट नहीं हो सकी।');
    } finally {
      bookingStatusLockRef.current.delete(jobId);
    }
  };

  // Role-Based Access Control (RBAC): "जिसकी जो ID है, उसी से खुले"
  const handleLoginSuccess = (user: any) => {
    setCurrentUser(user);
    if (user?.contractorId) setActiveContractorId(user.contractorId);
    if (user?.location) {
      setCurrentLocation(user.location);
      safeWebSet('setu_current_location', user.location);
    }

    // Persist login session on Web
    safeWebSet('setu_current_user', JSON.stringify(user));
    safeWebSet('setu_current_role', user.role || 'CUSTOMER');
    safeSessionSet('setu_session_active', 'true');
    void refreshNotifications();
    void refreshBookings();

    const savedDraftRaw = safeWebGet(PENDING_BOOKING_DRAFT_KEY);
    if (savedDraftRaw && user?.role === 'CUSTOMER') {
      try {
        const parsedDraft = JSON.parse(savedDraftRaw);
        showAppAlert(
          '📋 सहेजा गया बुकिंग ड्राफ्ट मिला',
          `"${parsedDraft.workType || 'निर्माण कार्य'}" का ड्राफ्ट आपके लॉगिन से पहले सेव किया गया था। क्या आप इसे अब लाइव भेजना चाहते हैं?`,
          [
            {
              text: 'हटाएं',
              style: 'cancel',
              onPress: () => safeWebRemove(PENDING_BOOKING_DRAFT_KEY),
            },
            {
              text: 'हाँ, अभी भेजें ✓',
              onPress: () => {
                void submitPersistedBooking(parsedDraft);
              },
            },
          ]
        );
      } catch {
        safeWebRemove(PENDING_BOOKING_DRAFT_KEY);
      }
    }

    if (user.role === 'CONTRACTOR') {
      setCurrentRole('CONTRACTOR');
      showAppAlert(
        '👷 कारीगर पोर्टल खुला',
        `नमस्ते ${user.name}!\nआपकी कारीगर ID: ${user.setuId} सक्रिय है। सीधे आपका कारीगर डैशबोर्ड खुल गया है।`
      );
    } else if (user.role === 'VENDOR') {
      setCurrentRole('VENDOR');
      showAppAlert(
        '🏪 दुकानदार पोर्टल खुला',
        `नमस्ते ${user.name}!\nआपकी सप्लायर ID: ${user.setuId} सक्रिय है। सीधे आपका सप्लायर डैशबोर्ड खुल गया है।`
      );
    } else if (user.role === 'ADMIN') {
      setIsAdminAuthenticated(true);
      setCurrentRole('ADMIN');
      showAppAlert(
        '🛡️ सुपर एडमिन नियंत्रण कक्ष',
        `नमस्ते ${user.name}!\nएडमिन ID: ${user.setuId} से केंद्रीय नियंत्रण कक्ष खुल गया है।`
      );
    } else {
      setCurrentRole('CUSTOMER');
    }
  };

  const handleLogout = () => {
    ApiService.clearAuthToken();
    setCurrentUser(null);
    setIsAdminAuthenticated(false);
    setCurrentRole('CUSTOMER');
    setIsGuestBrowsing(false);
    setShowProfileModal(false);
    setShowWorkWithUsModal(false);
    setShowPartnerRegistrationModal(false);
    setShowAdminSecurityModal(false);
    setBottomTab('home');

    safeSessionRemove('setu_session_active');
    safeWebRemove('setu_current_user');
    safeWebRemove('setu_session_token');
    safeWebSet('setu_current_role', 'CUSTOMER');
    safeWebRemove('setu_active_contractor_detail');
    safeWebRemove('setu_active_contractor_booking');
    safeWebRemove(PENDING_BOOKING_DRAFT_KEY);
    clearScreenState();
    showAppAlert('लॉगआउट', 'आप सफलतापूर्वक लॉगआउट हो गए हैं।');
  };

  const handleRoleSwitch = (role: UserRole) => {
    if (role === 'ADMIN') {
      const tokenPayload = decodeJwtPayload(ApiService.getAuthToken());
      if (isAdminAuthenticated && tokenPayload?.role === 'ADMIN') {
        setCurrentRole('ADMIN');
        safeWebSet('setu_current_role', 'ADMIN');
      } else {
        setShowAdminSecurityModal(true);
      }
      return;
    }

    if (role === 'CONTRACTOR') {
      if (currentUser && (currentUser.role === 'CONTRACTOR' || currentUser.role === 'ADMIN')) {
        setCurrentRole('CONTRACTOR');
        safeWebSet('setu_current_role', 'CONTRACTOR');
      } else {
        showAppAlert(
          '🔒 कारीगर ID आवश्यक',
          `यह पोर्टल केवल अधिकृत कारीगरों के लिए है। आपका वर्तमान खाता '${currentUser ? currentUser.name : 'अतिथि'}' है।\n\nकृपया कारीगर ID से लॉगिन करें अथवा ऑनबोर्डिंग फॉर्म भरें।`,
          [
            {
              text: 'कारीगर ऑनबोर्डिंग भरें',
              onPress: () => {
                setPartnerRegistrationType('CONTRACTOR');
                setShowWorkWithUsModal(false);
                setShowPartnerRegistrationModal(true);
              },
            },
            { text: 'रद्द करें', style: 'cancel' },
          ]
        );
      }
      return;
    }

    if (role === 'VENDOR') {
      if (currentUser && (currentUser.role === 'VENDOR' || currentUser.role === 'ADMIN')) {
        setCurrentRole('VENDOR');
        safeWebSet('setu_current_role', 'VENDOR');
      } else {
        showAppAlert(
          '🔒 दुकानदार ID आवश्यक',
          `यह पोर्टल केवल अधिकृत सामग्री सप्लायर्स के लिए है।\n\nकृपया सेलर ID से लॉगिन करें अथवा सप्लायर ऑनबोर्डिंग फॉर्म भरें।`,
          [
            {
              text: 'सप्लायर ऑनबोर्डिंग भरें',
              onPress: () => {
                setPartnerRegistrationType('VENDOR');
                setShowWorkWithUsModal(false);
                setShowPartnerRegistrationModal(true);
              },
            },
            { text: 'रद्द करें', style: 'cancel' },
          ]
        );
      }
      return;
    }

    setCurrentRole('CUSTOMER');
    safeWebSet('setu_current_role', 'CUSTOMER');
  };

  const handleBottomTabPress = (tab: NavTabType) => {
    setBottomTab(tab);
    if (tab === 'home') {
      setShowQuickModalDirectly(false);
      setShowEstimatorDirectly(false);
      setShow3DVideoStudio(false);
      setShowBookingsModal(false);
      setShowWorkWithUsModal(false);
      setShowProfileModal(false);
    } else if (tab === 'quick') {
      setShowQuickModalDirectly(true);
    } else if (tab === 'estimator') {
      setShowEstimatorDirectly(true);
    } else if (tab === 'jobs' || tab === 'post_job') {
      setShowQuickModalDirectly(false);
      setShowEstimatorDirectly(false);
      setShow3DVideoStudio(false);
      setShowBookingsModal(false);
      setShowProfileModal(false);
      setShowWorkWithUsModal(true);
    } else if (tab === 'bookings') {
      setShowBookingsModal(true);
    } else if (tab === 'partner') {
      setShowWorkWithUsModal(true);
    } else if (tab === 'profile') {
      setShowProfileModal(true);
    }
  };

  const handleSwitchAppVariant = (nextVariant: 'customer' | 'partner') => {
    setAppVariant(nextVariant);
    syncWebAppVariantUrl(nextVariant);
    if (nextVariant === 'partner') {
      setAuthInitialRole('KARIGAR');
      setShowWorkWithUsModal(false);
      if (currentUser && (currentUser.role === 'CONTRACTOR' || currentUser.role === 'VENDOR' || currentUser.role === 'ADMIN')) {
        setCurrentRole(currentUser.role === 'ADMIN' ? 'ADMIN' : currentUser.role);
        setIsGuestBrowsing(true);
      } else {
        setIsGuestBrowsing(false);
      }
    } else {
      setAuthInitialRole('CUSTOMER');
      setCurrentRole('CUSTOMER');
      setShowWorkWithUsModal(false);
      setShowPartnerRegistrationModal(false);
      setIsGuestBrowsing(true);
    }
  };

  // 🚪 0. APP OPENS WITH LOGIN SCREEN FIRST (If not logged in & not guest; Partner app always authenticates/onboards first)
  if (!currentUser && (!isGuestBrowsing || appVariant === 'partner')) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? '#0B1120' : '#F4F6F9', paddingTop: 0 }}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <AuthLandingScreen
          key={`auth-${appVariant}-${authInitialRole}`}
          language={language}
          variantMode={appVariant}
          initialRoleTab={authInitialRole}
          onToggleLanguage={handleSetLanguage}
          onLoginSuccess={handleLoginSuccess}
          onContinueAsGuest={() => {
            // FE-01: Guest browse MUST clear stale post_job / onboarding flags and route strictly to #/home
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
              try {
                window.sessionStorage?.removeItem('setu_home_active_modal');
              } catch {}
            }
            clearScreenState();
            if (appVariant === 'partner') {
              handleSwitchAppVariant('customer');
              return;
            }
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
              try { window.history.replaceState(null, '', '#/home'); } catch {}
            }
            setCurrentRole('CUSTOMER');
            setBottomTab('home');
            setShowWorkWithUsModal(false);
            setShowPartnerRegistrationModal(false);
            setShowQuickModalDirectly(false);
            setShowEstimatorDirectly(false);
            setShow3DVideoStudio(false);
            setShowBookingsModal(false);
            setShowProfileModal(false);
            setIsGuestBrowsing(true);
          }}
          onOpenPartnerOnboarding={(role) => {
            setPartnerRegistrationType(role === 'VENDOR' ? 'VENDOR' : 'CONTRACTOR');
            setPartnerRegistrationTier(
              role === 'VENDOR' ? 'SUPPLIER' : role === 'CONTRACTOR' ? 'TURNKEY_CONTRACTOR' : 'SKILLED_WORKER'
            );
            setShowPartnerRegistrationModal(true);
          }}
          onSwitchAppVariant={Platform.OS === 'web' ? handleSwitchAppVariant : undefined}
          onRequestAdmin={() => setShowAdminSecurityModal(true)}
        />
        {showPartnerRegistrationModal && (
          <React.Suspense fallback={null}>
            <PartnerRegistrationModal
              key={`${partnerRegistrationType}-${partnerRegistrationTier}-open`}
              visible={showPartnerRegistrationModal}
              initialType={partnerRegistrationType}
              initialTier={partnerRegistrationTier}
              language={language}
              onClose={() => setShowPartnerRegistrationModal(false)}
              onRegistrationComplete={handlePartnerRegistrationComplete}
            />
          </React.Suspense>
        )}
        <AdminSecurityModal
          visible={showAdminSecurityModal}
          language={language}
          onClose={() => setShowAdminSecurityModal(false)}
          onSuccess={(token) => {
            const adminUser = { id: 'admin1', name: 'Super Admin', role: 'ADMIN', setuId: 'SETU-ADMIN-MASTER' };
            setIsAdminAuthenticated(true);
            ApiService.setAdminToken(token);
            setCurrentRole('ADMIN');
            setCurrentUser(adminUser);
            safeWebSet('setu_current_user', JSON.stringify(adminUser));
            safeWebSet('setu_current_role', 'ADMIN');
            safeWebSet('setu_session_token', token);
            safeSessionSet('setu_session_active', 'true');
          }}
        />
        <AppAlertHost />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: themeColors.bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Dedicated Isolated Workspace Top Bar for Partner (Karigar/Turnkey/Vendor) or Super Admin */}
      {currentRole !== 'CUSTOMER' ? (
        <View style={[styles.partnerTopBanner, { backgroundColor: themeColors.headerBg, borderBottomWidth: 1, borderBottomColor: themeColors.headerBorder }]}>
          <View style={[styles.partnerTopBannerInner, shellStyle]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {(() => {
                const isTurnkeyActive = Boolean(
                  ownContractorProfile?.partnerTier === 'TURNKEY_CONTRACTOR' ||
                    currentUser?.partnerTier === 'TURNKEY_CONTRACTOR' ||
                    ownContractorProfile?.category === 'turnkey_builder'
                );
                const badgeBg =
                  currentRole === 'ADMIN'
                    ? '#DC2626'
                    : currentRole === 'VENDOR'
                    ? '#0F766E'
                    : isTurnkeyActive
                    ? '#4338CA'
                    : '#EA580C';
                return (
                  <View style={[styles.partnerRoleTag, { backgroundColor: badgeBg }]}>
                    <Text style={styles.partnerRoleTagText}>
                      {currentRole === 'CONTRACTOR'
                        ? isTurnkeyActive
                          ? pickLang(language, '🏢 टर्नकी कंपनी पोर्टल', '🏢 Turnkey Company Portal', '🏢 Turnkey Portal')
                          : pickLang(language, '👷 कारीगर व विशेषज्ञ पोर्टल', '👷 Karigar & Specialist Portal', '👷 Karigar Portal')
                        : currentRole === 'VENDOR'
                        ? pickLang(language, '🏪 सप्लायर स्टोर पोर्टल', '🏪 Supplier Store Portal', '🏪 Supplier Portal')
                        : pickLang(language, '🛡️ सुपर एडमिन डैशबोर्ड', '🛡️ Super Admin Dashboard', '🛡️ Super Admin Hub')}
                    </Text>
                  </View>
                );
              })()}
              {currentUser?.name && !isCompactPhone && (
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: themeColors.text }} numberOfLines={1}>
                  {currentUser.name}
                </Text>
              )}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: themeColors.cardBorder,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                  padding: 2,
                  gap: 2,
                }}
              >
                {([
                  { id: 'hi', label: 'हिं' },
                  { id: 'en', label: 'EN' },
                  { id: 'hinglish', label: 'Hing' },
                ] as const).map((opt) => {
                  const active = language === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => handleSetLanguage(opt.id)}
                      activeOpacity={0.85}
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 4,
                        borderRadius: 7,
                        backgroundColor: active ? '#EA580C' : 'transparent',
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: active ? '#FFFFFF' : themeColors.textSecondary }}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: themeColors.cardBorder,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={toggleTheme}
                activeOpacity={0.82}
              >
                <SetuIcon name={isDark ? 'sun' : 'moon'} size={15} color={isDark ? '#FBBF24' : '#334155'} />
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  position: 'relative',
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: themeColors.cardBorder,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => {
                  void refreshNotifications();
                  setShowNotificationsModal(true);
                }}
                activeOpacity={0.82}
              >
                <SetuIcon name="bell" size={15} color={unreadNotifications > 0 ? '#EA580C' : themeColors.textSecondary} />
                {unreadNotifications > 0 && (
                  <View style={{ position: 'absolute', top: -4, right: -4, backgroundColor: '#EF4444', minWidth: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '900' }}>
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  backgroundColor: '#EF4444',
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 9,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                }}
                onPress={handleLogout}
              >
                <MaterialIcons name="logout" size={13} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                  {pickLang(language, 'लॉगआउट', 'Logout', 'Logout')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : (
        /* STANDARD CUSTOMER HEADER */
        <Header
          currentLocation={currentLocation}
          onLocationPress={() => setShowLocationPicker(true)}
          onQuickModePress={() => setShowQuickModalDirectly(true)}
          onOpenWorkWithUs={() => setShowWorkWithUsModal(true)}
          showPartnerButton={appVariant === 'all'}
          onOpenProfile={() => {
            if (!currentUser) {
              setIsGuestBrowsing(false);
            } else {
              setShowProfileModal(true);
            }
          }}
          onLogout={handleLogout}
          user={currentUser}
          language={language}
          onToggleLanguage={() => handleSetLanguage(language === 'hi' ? 'en' : language === 'en' ? 'hinglish' : 'hi')}
          onSelectLanguage={handleSetLanguage}
          activeTab={bottomTab}
          onTabPress={handleBottomTabPress}
          unreadNotifications={unreadNotifications}
          onOpenNotifications={() => {
            void refreshNotifications();
            setShowNotificationsModal(true);
          }}
        />
      )}

      {/* Non-intrusive connectivity pill only when backend health check actually fails */}
      {isOffline && (
        <View style={{ backgroundColor: '#FFF7ED', paddingHorizontal: 14, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#FED7AA', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <SetuIcon name="alert" size={14} color="#C2410C" />
          <Text style={{ color: '#9A3412', fontSize: 12, fontWeight: '700' }}>
            {pickLang(
              language,
              'नेटवर्क धीमा है — पुनः प्रयास जारी है।',
              'Connection slow — retrying sync...',
              'Network slow hai — retry kar rahe hain...'
            )}
          </Text>
          <TouchableOpacity
            onPress={async () => {
              const res = await ApiService.checkHealth().catch(() => null);
              if (res && (res.ok || res.status === 'ONLINE')) setIsOffline(false);
            }}
            style={{ backgroundColor: '#EA580C', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
              {pickLang(language, 'जाँचें', 'Retry', 'Retry')}
            </Text>
          </TouchableOpacity>
        </View>
      )}
      <View
        style={[
          styles.screenContainer,
          { backgroundColor: themeColors.bg },
        ]}
      >
        {/* 1. CUSTOMER EXPERIENCE (Strictly hidden inside dedicated Partner App unless Customer mode active) */}
        {currentRole === 'CUSTOMER' && appVariant === 'partner' && (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <View style={{ maxWidth: 440, width: '100%', backgroundColor: themeColors.surface, borderRadius: 20, borderWidth: 1, borderColor: themeColors.cardBorder, padding: 24, alignItems: 'center', gap: 10 }}>
              <SetuIcon name="briefcase" size={32} color="#EA580C" />
              <Text style={{ fontSize: 18, fontWeight: '900', color: themeColors.text, textAlign: 'center' }}>
                {pickLang(language, 'यह SETU पार्टनर ऐप है', 'SETU Partner Account Required', 'SETU Partner App Portal')}
              </Text>
              <Text style={{ fontSize: 13, color: themeColors.textMuted, textAlign: 'center', lineHeight: 19 }}>
                {pickLang(
                  language,
                  'आप अभी ग्राहक (Customer) खाते से लॉगिन हैं। कारीगर, टर्नकी एजेंसी या सप्लायर डैशबोर्ड खोलने के लिए नीचे पंजीकरण या लॉगिन करें।',
                  'You are currently signed in with a Customer account. Complete Partner Onboarding or sign in with a Karigar, Turnkey Agency, or Supplier ID.',
                  'Aap abhi Customer ID se logged in hain. Partner Dashboard ke liye Onboarding karein ya Partner ID se login karein.'
                )}
              </Text>
              <TouchableOpacity
                style={{ width: '100%', minHeight: 46, borderRadius: 12, backgroundColor: '#EA580C', alignItems: 'center', justifyContent: 'center', marginTop: 4 }}
                onPress={() => {
                  setPartnerRegistrationType('CONTRACTOR');
                  setPartnerRegistrationTier('SKILLED_WORKER');
                  setShowPartnerRegistrationModal(true);
                }}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13.5 }}>
                  {pickLang(language, '2 मिनट में पार्टनर ID बनाएँ →', 'Complete 2-Min Partner Onboarding →', '2-Min Partner Onboarding Karein →')}
                </Text>
              </TouchableOpacity>
              {Platform.OS === 'web' && (
                <TouchableOpacity
                  style={{ width: '100%', minHeight: 42, borderRadius: 12, backgroundColor: themeColors.surfaceAlt, borderWidth: 1, borderColor: themeColors.cardBorder, alignItems: 'center', justifyContent: 'center' }}
                  onPress={() => handleSwitchAppVariant('customer')}
                >
                  <Text style={{ color: themeColors.text, fontWeight: '800', fontSize: 12.5 }}>
                    {pickLang(language, 'ग्राहक वेबसाइट (SETU Home) खोलें', 'Open SETU Customer Home', 'Customer Website Kholein')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {currentRole === 'CUSTOMER' && appVariant !== 'partner' && (
          <CustomerHome
            contractors={contractors}
            materials={materials}
            supplierProfiles={supplierProfiles}
            savedRequests={jobRequests}
            currentLocation={currentLocation}
            isLocationPickerOpen={showLocationPicker}
            onOpenLocationPicker={() => setShowLocationPicker(true)}
            onNewBookingCreated={handleNewBookingCreated}
            onRefreshBookings={refreshBookings}
            onRefreshData={handleRefreshAll}
            isRefreshing={isRefreshing}
            isCatalogLoading={initialCatalogLoading}
            showQuickModalDirectly={showQuickModalDirectly}
            onCloseQuickModalDirectly={() => {
              setShowQuickModalDirectly(false);
              setBottomTab('home');
            }}
            showEstimatorDirectly={showEstimatorDirectly}
            onCloseEstimatorDirectly={() => {
              setShowEstimatorDirectly(false);
              setBottomTab('home');
            }}
            showCartDirectly={showCartDirectly}
            onCloseCartDirectly={() => setShowCartDirectly(false)}
            language={language}
            currentUser={currentUser}
            onRequestLogin={() => setIsGuestBrowsing(false)}
            onOpenWorkWithUs={() => setShowWorkWithUsModal(true)}
            onOpen3DVideoStudio={handleOpen3DVideoStudio}
            openPostJobSignal={openPostJobSignal}
          />
        )}

        {/* 2. CONTRACTOR / WORKER WORKSPACE (Own Profile always loads even when PENDING Admin approval) */}
        {currentRole === 'CONTRACTOR' && (() => {
          const matchedPro =
            ownContractorProfile ||
            contractors.find(
              (c) =>
                (activeContractorId && (c.id === activeContractorId || (c as any).customId === activeContractorId)) ||
                (currentUser?.contractorId && (c.id === currentUser.contractorId || (c as any).customId === currentUser.contractorId)) ||
                (c.phone && currentUser?.phone && c.phone === currentUser.phone)
            );
          if (!matchedPro) {
            return (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' }}>
                  आपकी कारीगर प्रोफाइल अभी तैयार नहीं हुई है
                </Text>
                <Text style={{ fontSize: 12, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: 14 }}>
                  अपनी असली प्रोफाइल, फोटो व रेट कार्ड जोड़ने के लिए ऑनबोर्डिंग पूरा करें।
                </Text>
                <TouchableOpacity
                  style={{ backgroundColor: themeColors.goldCta, paddingHorizontal: 20, paddingVertical: 12, minHeight: 48, justifyContent: 'center', borderRadius: 10 }}
                  onPress={() => {
                    setPartnerRegistrationType('CONTRACTOR');
                    setShowPartnerRegistrationModal(true);
                  }}
                >
                  <Text style={{ color: themeColors.goldCtaText, fontWeight: '900', fontSize: 13.5 }}>
                    👷 अपनी कारीगर ID बनाएं ➔
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }
          return (
            <React.Suspense fallback={null}>
              <ContractorDashboard
                contractor={matchedPro}
                allContractors={contractors}
                onUpdateContractorProfile={handleUpdateContractorProfile}
                jobRequests={jobRequests}
                onUpdateJobRequestStatus={handleUpdateJobRequestStatus}
                onRefreshBookings={refreshBookings}
                onRefreshData={handleRefreshAll}
                isRefreshing={isRefreshing}
                currentUser={currentUser}
                language={language}
              />
            </React.Suspense>
          );
        })()}

        {/* 3. MATERIAL VENDOR / SHOPKEEPER DASHBOARD */}
        {currentRole === 'VENDOR' && (
          <React.Suspense fallback={null}>
            <VendorDashboard
              materials={materials}
              vendorId={currentUser?.vendorId || currentUser?.setuId || 'v1'}
              vendorName={currentUser?.tradeOrShop || currentUser?.name}
              language={language}
              onUpdateMaterial={handleUpdateMaterial}
              onAddNewMaterial={handleAddNewMaterial}
              onDeleteMaterial={handleDeleteMaterial}
              onRefreshData={handleRefreshAll}
              isRefreshing={isRefreshing}
              currentUser={currentUser}
            />
          </React.Suspense>
        )}

        {/* 4. SUPER ADMIN CONTROL DASHBOARD */}
        {currentRole === 'ADMIN' && isAdminAuthenticated && (
          <React.Suspense fallback={null}>
            <AdminDashboard language={language} />
          </React.Suspense>
        )}
      </View>

      {/* 5. Sleek Mobile Bottom Navigation Bar for Customer */}
      {currentRole === 'CUSTOMER' && (
        <BottomNavBar
          language={language}
          activeTab={bottomTab}
          onTabPress={handleBottomTabPress}
        />
      )}

      {/* Work With Us (3-Tier Partner Network) Modal */}
      <WorkWithUsModal
        visible={showWorkWithUsModal}
        currentUser={currentUser}
        language={language}
        onClose={() => {
          setShowWorkWithUsModal(false);
          setBottomTab('home');
        }}
        onOpenPartnerRegistration={(type, tier) => {
          setPartnerRegistrationType(type);
          setPartnerRegistrationTier(tier || (type === 'VENDOR' ? 'SUPPLIER' : 'SKILLED_WORKER'));
          setShowWorkWithUsModal(false);
          setShowPartnerRegistrationModal(true);
        }}
        onSelectPartnerRole={handleRoleSwitch}
        onOpenPartnerLogin={() => {
          handleSwitchAppVariant('partner');
        }}
      />

      {/* SETU Multi-Step 3-Tier Partner Onboarding Modal */}
      {showPartnerRegistrationModal && (
        <React.Suspense fallback={null}>
          <PartnerRegistrationModal
            key={`${partnerRegistrationType}-${partnerRegistrationTier}-open`}
            visible={showPartnerRegistrationModal}
            initialType={partnerRegistrationType}
            initialTier={partnerRegistrationTier}
            language={language}
            onClose={() => {
              setShowPartnerRegistrationModal(false);
              setBottomTab('home');
            }}
            onRegistrationComplete={handlePartnerRegistrationComplete}
          />
        </React.Suspense>
      )}

      {/* Customer Profile & Rewards (Points) Modal */}
      <CustomerProfileModal
        visible={showProfileModal}
        user={currentUser}
        onClose={() => {
          setShowProfileModal(false);
          setBottomTab('home');
        }}
        onLoginSuccess={handleLoginSuccess}
        onLogout={handleLogout}
        onOpenAuthLanding={() => {
          setShowProfileModal(false);
          setIsGuestBrowsing(false);
        }}
        onOpenWorkWithUs={() => setShowWorkWithUsModal(true)}
        onOpenBookings={() => setShowBookingsModal(true)}
        onOpenSupplyCart={() => {
          setCurrentRole('CUSTOMER');
          setShowCartDirectly(true);
        }}
        currentLocation={currentLocation}
        onLocationUpdate={(loc) => {
          setCurrentLocation(loc);
          safeWebSet('setu_current_location', loc);
        }}
        language={language}
        onSelectLanguage={handleSetLanguage}
      />

      {/* Super Admin Master Security Gate Modal */}
      <AdminSecurityModal
        visible={showAdminSecurityModal}
        language={language}
        onClose={() => setShowAdminSecurityModal(false)}
        onSuccess={(token) => {
          const adminUser = { id: 'admin1', name: 'Super Admin', role: 'ADMIN', setuId: 'SETU-ADMIN-MASTER' };
          setIsAdminAuthenticated(true);
          ApiService.setAdminToken(token);
          setCurrentRole('ADMIN');
          setCurrentUser(adminUser);
          safeWebSet('setu_current_user', JSON.stringify(adminUser));
          safeWebSet('setu_current_role', 'ADMIN');
          safeWebSet('setu_session_token', token);
          safeSessionSet('setu_session_active', 'true');
        }}
      />

      {/* Location Picker Modal */}
      <LocationPickerModal
        visible={showLocationPicker}
        currentLocation={currentLocation}
        language={language}
        onClose={() => setShowLocationPicker(false)}
        onSelectLocation={(loc) => {
          setCurrentLocation(loc);
          safeWebSet('setu_current_location', loc);
          showAppToast(
            pickLang(language, 'लोकेशन अपडेट हुई', 'Location Updated', 'Location Updated'),
            pickLang(
              language,
              `अब आपको ${loc} के पास के कारीगर और दुकानें दिखेंगी।`,
              `Showing verified pros & suppliers near ${loc}.`,
              `Ab aapko ${loc} ke nearby pros aur stores dikhenge.`
            ),
            'success'
          );
        }}
      />

      {/* Lifetime-Free Flagship 3D Video Studio (#/ai-video) */}
      {show3DVideoStudio && (
        <React.Suspense fallback={null}>
          <Setu3DVideoStudioModal
            visible={show3DVideoStudio}
            onClose={() => {
              setShow3DVideoStudio(false);
              setStudio3DPrefill(null);
              setBottomTab('home');
            }}
            language={language}
            currentLocation={currentLocation}
            initialPhotoBase64={studio3DPrefill?.photoBase64}
            initialPrompt={studio3DPrefill?.prompt}
            initialSourceMode={studio3DPrefill?.sourceMode}
            onPostDesignAsJob={(prefill) => {
              setShow3DVideoStudio(false);
              setBottomTab('home');
              setCurrentRole('CUSTOMER');
              setOpenPostJobSignal({
                nonce: Date.now(),
                title: prefill.title,
                description: prefill.description,
                budget: prefill.budget,
                categoryId: prefill.categoryId,
              });
            }}
          />
        </React.Suspense>
      )}

      {/* In-App SETU Notification Center Drawer */}
      <NotificationCenterModal
        visible={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        notifications={notifications}
        language={language}
        onRefresh={refreshNotifications}
        onMarkRead={async (notifId) => {
          await ApiService.markNotificationsRead(notifId);
          setNotifications((prev) =>
            prev.map((n) => (!notifId || n.id === notifId ? { ...n, read: true } : n))
          );
          if (!notifId) setUnreadNotifications(0);
          else setUnreadNotifications((c) => Math.max(0, c - 1));
        }}
      />

      {/* Customer My Bookings & Quote Requests Modal (#/bookings) */}
      <MyBookingsModal
        visible={showBookingsModal}
        onClose={() => {
          setShowBookingsModal(false);
          setBottomTab('home');
        }}
        bookings={jobRequests}
        language={language}
        currentUser={currentUser}
        onOpenLogin={() => setIsGuestBrowsing(false)}
        onRefreshBookings={refreshBookings}
      />

      {/* Global SETU Branded Dialog & Toast Host */}
      <AppAlertHost />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
  },
  screenContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  partnerTopBanner: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  partnerTopBannerInner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backToCustomerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backToCustomerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  partnerRoleTag: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  partnerRoleTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
});
