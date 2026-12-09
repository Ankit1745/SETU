import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Platform,
  Linking,
  Image,
  RefreshControl,
} from 'react-native';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import {
  BHOPAL_MARKET_INDEX,
  INITIAL_MATERIALS,
  Contractor,
  MaterialItem,
  MegaContract,
  QuickServiceItem,
  JobRequest,
  SupplierProfile,
  SupplyCartItem,
} from '../data/mockData';
import { showAppAlert, showAppToast } from '../utils/appAlert';
import { ContractorCard } from '../components/ContractorCard';
import { MaterialCard } from '../components/MaterialCard';
import { BookingModal } from '../components/BookingModal';
import { ContractorDetailModal } from '../components/ContractorDetailModal';
import { QuickServiceModal } from '../components/QuickServiceModal';
import { MegaContractModal } from '../components/MegaContractModal';
import { RateSurveyModal } from '../components/RateSurveyModal';
import { SetuAIStudioModal, SetuBookingPrefill } from '../components/SetuAIStudioModal';
import { CompareProsModal } from '../components/CompareProsModal';
import { JobBidsModal } from '../components/JobBidsModal';
import { SupplyCartModal } from '../components/SupplyCartModal';
import { PartnerChatModal } from '../components/PartnerChatModal';
import { scoreSearchMatch } from '../../shared/searchNormalizer';
import { ApiService } from '../services/api';
import { COLORS } from '../theme/colors';
import { Language, TRANSLATIONS, pickLang, transliterateDevanagariToHinglish } from '../i18n/translations';
import { FullPageOverlay, PortalDialogBackdrop } from '../components/FullPageOverlay';
import { SetuIcon } from '../components/SetuIcon';
import { AIVoiceFormAssistant } from '../components/AIVoiceFormAssistant';
import { AiPhotoProblemDealWidget } from '../components/AiPhotoProblemDealWidget';
import { getSetuLogo } from '../constants/logos';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme, web3DCardProps, web3DCtaProps } from '../theme/ThemeContext';
import { normalizeTradeCategory } from '../data/tradeRateConfig';
import {
  SERVICE_CATEGORIES,
  PROJECT_SERVICE_CATEGORIES,
  ALL_SERVICE_CATEGORIES,
  ServiceSubcategoryItem,
  getMainCategoryById,
  getSupplierCategoryById,
} from '../data/serviceCatalog';
import { SupplyCategoryPicker } from '../components/SupplyCategoryPicker';
import { WorkSupplyList } from '../components/WorkSupplyList';
import { getWorkSupplyIds, matchesSupplyCategory, getSupplyCategory } from '../data/supplyCatalog';
import { CascadingCategoryDropdowns } from '../components/CascadingCategoryDropdowns';
import { HorizontalScrollChips } from '../components/HorizontalScrollChips';
import { AppFooter } from '../components/AppFooter';
import { pushBackHandler } from '../utils/webBackHandler';
import { isContractorQuickEligible, doesContractorServeLocation, resolveCanonicalCity } from '../utils/contractorMatching';
import { useCategoryVisibility } from '../utils/categoryConfigStore';

interface CustomerHomeProps {
  contractors: Contractor[];
  materials?: MaterialItem[];
  supplierProfiles?: SupplierProfile[];
  savedRequests?: JobRequest[];
  currentLocation: string;
  isLocationPickerOpen?: boolean;
  onOpenLocationPicker: () => void;
  onNewBookingCreated: (booking: any) => Promise<boolean> | boolean | void;
  onRefreshBookings?: () => void;
  onRefreshData?: () => Promise<void> | void;
  isRefreshing?: boolean;
  isCatalogLoading?: boolean;
  showQuickModalDirectly?: boolean;
  onCloseQuickModalDirectly?: () => void;
  showEstimatorDirectly?: boolean;
  onCloseEstimatorDirectly?: () => void;
  showCartDirectly?: boolean;
  onCloseCartDirectly?: () => void;
  language?: Language;
  currentUser?: any;
  onRequestLogin?: () => void;
  onOpenWorkWithUs?: () => void;
  onOpen3DVideoStudio?: (photoBase64?: string, prompt?: string, sourceMode?: 'photo' | 'video_call' | 'size') => void;
  openPostJobSignal?: { nonce: number; title?: string; description?: string; budget?: number; categoryId?: string } | null;
}

function safeSessionGet(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage?.getItem(key) ?? null : null;
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') window.sessionStorage?.setItem(key, value);
  } catch {
    // Ignore
  }
}

function safeLocalGet(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage?.getItem(key) ?? null : null;
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') window.localStorage?.setItem(key, value);
  } catch {
    // Ignore quota / private browsing errors
  }
}

function safeLocalRemove(key: string): void {
  try {
    if (typeof window !== 'undefined') window.localStorage?.removeItem(key);
  } catch {
    // Ignore
  }
}

export const CustomerHome: React.FC<CustomerHomeProps> = ({
  contractors,
  materials = INITIAL_MATERIALS,
  supplierProfiles = [],
  savedRequests = [],
  currentLocation,
  isLocationPickerOpen = false,
  onOpenLocationPicker,
  onNewBookingCreated,
  onRefreshBookings,
  onRefreshData,
  isRefreshing = false,
  isCatalogLoading = false,
  showQuickModalDirectly = false,
  onCloseQuickModalDirectly,
  showEstimatorDirectly = false,
  onCloseEstimatorDirectly,
  showCartDirectly = false,
  onCloseCartDirectly,
  language = 'hi',
  currentUser,
  onRequestLogin,
  onOpenWorkWithUs,
  onOpen3DVideoStudio,
  openPostJobSignal,
}) => {
  const isTurnkeyUser = Boolean(
    String(currentUser?.role || '').toUpperCase() === 'ADMIN' ||
      String(currentUser?.partnerTier || '').toUpperCase() === 'TURNKEY_CONTRACTOR' ||
      ['GIVER', 'BOTH'].includes(String(currentUser?.roleMode || '').toUpperCase())
  );
  const tr = (hi: string, en: string, hg: string) => pickLang(language, hi, en, hg);
  const langSafe = (hiText?: string, enText?: string) => {
    if (language === 'hi') return hiText || enText || '';
    if (enText) return enText;
    return hiText ? transliterateDevanagariToHinglish(hiText) : '';
  };
  const t = TRANSLATIONS[language];
  const {
    width,
    isTabletOrDesktop,
    isSplitDesktop,
    isDesktop,
    horizontalPadding,
    shellStyle,
  } = useResponsive();
  const { colors: themeColors, isDark } = useTheme();
  const {
    visibleCustomerSkillCategories,
    visibleCustomerTurnkeyCategories,
    visibleSupplyGroups,
    visibleSupplierCategories,
  } = useCategoryVisibility();
  const proCols = width >= 1180 ? 3 : width >= 720 ? 2 : 1;
  const proCardWidth = proCols === 3 ? '32.2%' : proCols === 2 ? '48.8%' : '100%';

  const [searchQuery, setSearchQuery] = useState('');
  const [marketFlow, setMarketFlow] = useState<'SERVICES' | 'TURNKEY' | 'SUPPLIERS'>('SERVICES');
  const [selectedSupplyCatId, setSelectedSupplyCatId] = useState<string>('all');
  const [selectedSupplierShop, setSelectedSupplierShop] = useState<SupplierProfile | null>(null);
  const [quoteMaterialItem, setQuoteMaterialItem] = useState<MaterialItem | null>(null);
  const [quoteQtyText, setQuoteQtyText] = useState('10');
  const [quoteCityText, setQuoteCityText] = useState('');
  const [quoteNoteText, setQuoteNoteText] = useState('');
  const [selectedNeed, setSelectedNeed] = useState<'ALL' | 'QUICK' | 'CONSTRUCTION' | 'WEDDING' | 'MATERIALS'>('ALL');
  const [selectedTierFilter, setSelectedTierFilter] = useState<'ALL' | 'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR' | 'QUICK_LIVE'>(() => {
    const saved = safeSessionGet('setu_home_tier_filter');
    return saved === 'SKILLED_WORKER' || saved === 'TURNKEY_CONTRACTOR' || saved === 'QUICK_LIVE' ? saved : 'ALL';
  });
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedMainCategory, setSelectedMainCategory] = useState<string>(() => safeSessionGet('setu_home_main_cat') || 'all');
  const [selectedSubCategory, setSelectedSubCategory] = useState<ServiceSubcategoryItem | null>(null);
  const [selectedRateType, setSelectedRateType] = useState<string>('ALL');
  const [pullHintActive, setPullHintActive] = useState(false);
  const scrollOffsetYRef = React.useRef(0);
  const touchStartYRef = React.useRef<number | null>(null);

  // Phase P3: Search History, Filters, Sort, Compare Tray, Favourites, Supply Cart, Bids & Scoped Chat
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = safeLocalGet('setu_recent_searches');
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  });
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const [showToolsRow, setShowToolsRow] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [availableTodayOnly, setAvailableTodayOnly] = useState(false);
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);
  const [maxPriceFilter, setMaxPriceFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'RELEVANCE' | 'RATING' | 'PRICE_ASC' | 'ETA' | 'JOBS'>('RELEVANCE');
  const [showAllSupplierCities, setShowAllSupplierCities] = useState(false);
  const [favouriteIds, setFavouriteIds] = useState<string[]>(() => {
    try {
      const raw = safeLocalGet('setu_favourites');
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  });
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showJobBidsModal, setShowJobBidsModal] = useState(false);
  const [jobBidsInitialTab, setJobBidsInitialTab] = useState<'OPEN_JOBS' | 'CREATE' | 'MY_POSTS'>('OPEN_JOBS');
  const [jobBidsInitialKind, setJobBidsInitialKind] = useState<'CLIENT_WORK' | 'TURNKEY_HIRING'>('TURNKEY_HIRING');
  const [supplyCart, setSupplyCart] = useState<SupplyCartItem[]>(() => {
    try {
      const raw = safeLocalGet('setu_supply_cart');
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  });
  const [showSupplyCartModal, setShowSupplyCartModal] = useState(false);
  const [chatTarget, setChatTarget] = useState<{
    scopeType: 'BOOKING' | 'JOB' | 'ORDER' | 'SUPPORT';
    scopeId: string;
    peerName: string;
  } | null>(null);

  const recordSearchTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      safeLocalSet('setu_recent_searches', JSON.stringify(next));
      return next;
    });
  };

  const handleToggleFavourite = (targetType: 'CONTRACTOR' | 'MATERIAL', targetId: string) => {
    setFavouriteIds((prev) => {
      const exists = prev.includes(targetId);
      const next = exists ? prev.filter((x) => x !== targetId) : [targetId, ...prev];
      safeLocalSet('setu_favourites', JSON.stringify(next));
      return next;
    });
    if (ApiService.getAuthToken()) {
      ApiService.toggleFavourite(targetType, targetId).catch(() => {});
    }
  };

  const handleToggleCompare = (contractor: Contractor) => {
    setCompareIds((prev) => {
      if (prev.includes(contractor.id)) return prev.filter((id) => id !== contractor.id);
      if (prev.length >= 3) {
        showAppAlert(tr('अधिकतम 3 प्रोफाइल', 'Max 3 Pros', 'Max 3 Pros'), tr('तुलना में अधिकतम 3 कारीगर चुन सकते हैं।', 'You can compare up to 3 pros side-by-side.', 'Maximum 3 pros compare ho sakte hain.'));
        return prev;
      }
      return [...prev, contractor.id];
    });
  };

  const handleAddSupplyCartItem = (mat: MaterialItem, qty = 1) => {
    setSupplyCart((prev) => {
      const existing = prev.find((i) => i.material.id === mat.id);
      const next = existing
        ? prev.map((i) => (i.material.id === mat.id ? { ...i, qty: i.qty + qty } : i))
        : [{ material: mat, qty: Math.max(qty, Number(mat.minOrderQty) || 1) }, ...prev];
      safeLocalSet('setu_supply_cart', JSON.stringify(next));
      return next;
    });
    showAppToast('🛒 कार्ट में जुड़ा', `${mat.name} सामग्री कार्ट में सहेजा गया।`, 'success');
  };

  // Real Speech Recognition
  const [isListening, setIsListening] = useState(false);

  // Unified SETU AI Studio & Modals state (restored on reload when no explicit URL hash overrides)
  const initialHomeHash =
    typeof window !== 'undefined' ? (window.location?.hash || '').toLowerCase() : '';
  const hasExplicitHomeHash = Boolean(
    initialHomeHash && initialHomeHash !== '#' && initialHomeHash !== '#/'
  );

  const [visibleProsLimit, setVisibleProsLimit] = useState<number>(12);
  const [visibleMaterialsLimit, setVisibleMaterialsLimit] = useState<number>(12);

  const [showSetuAI, setShowSetuAI] = useState(() => {
    if (hasExplicitHomeHash) return false;
    return safeSessionGet('setu_home_active_modal') === 'ai';
  });
  const [setuInitialPrompt, setSetuInitialPrompt] = useState('');
  const [showQuickModal, setShowQuickModal] = useState(() => {
    if (hasExplicitHomeHash) return false;
    return safeSessionGet('setu_home_active_modal') === 'quick';
  });
  const [showRateSurveyModal, setShowRateSurveyModal] = useState(() => {
    if (hasExplicitHomeHash) return initialHomeHash.includes('rates');
    return safeSessionGet('setu_home_active_modal') === 'rates';
  });
  const [selectedMegaContract, setSelectedMegaContract] = useState<MegaContract | null>(null);
  const [selectedContractorForBooking, setSelectedContractorForBooking] = useState<Contractor | null>(() => {
    if (typeof window === 'undefined' || !contractors || contractors.length === 0) return null;
    const hash = window.location?.hash || '';
    const matchBooking = hash.match(/booking=([^&]+)/);
    const targetBookingId = matchBooking ? matchBooking[1] : safeLocalGet('setu_active_contractor_booking');
    return targetBookingId
      ? contractors.find((c) => c.id === targetBookingId || (c as any).customId === targetBookingId || (c as any).userId === targetBookingId) || null
      : null;
  });
  const [bookingPrefill, setBookingPrefill] = useState<SetuBookingPrefill | null>(null);
  const [selectedContractorForDetail, setSelectedContractorForDetail] = useState<Contractor | null>(() => {
    if (typeof window === 'undefined' || !contractors || contractors.length === 0) return null;
    const hash = window.location?.hash || '';
    const matchDetail = hash.match(/contractor=([^&]+)/);
    const targetDetailId = matchDetail ? matchDetail[1] : safeLocalGet('setu_active_contractor_detail');
    return targetDetailId
      ? contractors.find((c) => c.id === targetDetailId || (c as any).customId === targetDetailId || (c as any).userId === targetDetailId) || null
      : null;
  });

  // Legacy Customer Post Task state stays closed — Job Posting is reserved strictly for Turnkey Partners
  const [showPostTaskModal, setShowPostTaskModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(() => {
    if (hasExplicitHomeHash) return initialHomeHash.includes('category');
    return safeSessionGet('setu_home_active_modal') === 'category';
  });

  React.useEffect(() => {
    safeSessionSet('setu_home_tier_filter', selectedTierFilter);
  }, [selectedTierFilter]);

  React.useEffect(() => {
    safeSessionSet('setu_home_main_cat', selectedMainCategory);
  }, [selectedMainCategory]);

  React.useEffect(() => {
    const activeModalTag = showSetuAI
      ? 'ai'
      : showQuickModal
      ? 'quick'
      : showRateSurveyModal
      ? 'rates'
      : showPostTaskModal
      ? 'post_job'
      : showCategoryModal
      ? 'category'
      : '';
    safeSessionSet('setu_home_active_modal', activeModalTag);
  }, [showSetuAI, showQuickModal, showRateSurveyModal, showPostTaskModal, showCategoryModal]);
  const [postTaskTitle, setPostTaskTitle] = useState(() => {
    try {
      const saved = safeLocalGet('setu_post_job_draft_v1');
      if (saved) return JSON.parse(saved).title || '';
    } catch {}
    return '';
  });
  const [postTaskBudget, setPostTaskBudget] = useState(() => {
    try {
      const saved = safeLocalGet('setu_post_job_draft_v1');
      if (saved) return JSON.parse(saved).budget || '';
    } catch {}
    return '';
  });
  const [postTaskAddress, setPostTaskAddress] = useState(() => {
    try {
      const saved = safeLocalGet('setu_post_job_draft_v1');
      if (saved) return JSON.parse(saved).address || '';
    } catch {}
    return '';
  });
  const [postMainCatId, setPostMainCatId] = useState<string>('construction');
  const [postSubCatId, setPostSubCatId] = useState<string>('const_carpenter_new');
  const [postCustomWork, setPostCustomWork] = useState<string>('');
  const [postTaskCategory, setPostTaskCategory] = useState<string>('carpenter');
  const [postJobErrors, setPostJobErrors] = useState<Record<string, string>>({});
  const scrollViewRef = React.useRef<any>(null);
  const [prosSectionY, setProsSectionY] = useState<number>(0);

  React.useEffect(() => {
    safeLocalSet(
      'setu_post_job_draft_v1',
      JSON.stringify({
        title: postTaskTitle,
        budget: postTaskBudget,
        address: postTaskAddress,
        mainCatId: postMainCatId,
        subCatId: postSubCatId,
      })
    );
  }, [postTaskTitle, postTaskBudget, postTaskAddress, postMainCatId, postSubCatId]);

  React.useEffect(() => {
    if (!openPostJobSignal || !openPostJobSignal.nonce) return;
    const timer = setTimeout(() => {
      if (openPostJobSignal.categoryId) {
        const norm = normalizeTradeCategory(openPostJobSignal.categoryId);
        setSelectedCategory(norm);
        for (const m of SERVICE_CATEGORIES) {
          const s = m.subcategories.find((sub) => sub.canonicalTradeId === norm);
          if (s) {
            setSelectedMainCategory(m.id);
            setSelectedSubCategory(s);
            break;
          }
        }
        scrollViewRef.current?.scrollTo({ y: Math.max(0, prosSectionY - 10), animated: true });
        showAppToast(
          pickLang(language, 'सत्यापित प्रोफाइल्स फ़िल्टर की गईं', 'Matching Profiles Filtered', 'Matching Pros Dikha Rahe Hain'),
          pickLang(language, 'पसंदीदा प्रोफाइल कार्ड से सीधे बुक / हायर करें।', 'Tap Book / Hire on any verified profile below.', 'Profile card se seedha Hire karein.'),
          'info'
        );
      } else {
        setJobBidsInitialTab('OPEN_JOBS');
        setJobBidsInitialKind('TURNKEY_HIRING');
        setShowJobBidsModal(true);
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openPostJobSignal]);

  const handlePostTaskSubmit = async (overrides?: { budgetOverride?: number; titleOverride?: string }) => {
    const effectiveTitle = (overrides?.titleOverride ?? postTaskTitle).trim();
    const budgetNum = Number(
      overrides?.budgetOverride !== undefined ? overrides.budgetOverride : postTaskBudget.trim()
    );
    const finalSiteAddr = (postTaskAddress.trim() || currentLocation.split('•')[0].trim() || 'Bhopal');
    const customLabel = postCustomWork.trim();
    const errs: Record<string, string> = {};
    if (effectiveTitle.length < 5) {
      errs.title = tr(
        'कृपया कम से कम 5 अक्षरों में स्पष्ट लिखें कि क्या काम करवाना है।',
        'Please describe the work needed (at least 5 characters).',
        'Kam se kam 5 characters me kaam ka vivaran likhein.'
      );
    }
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
      errs.budget = tr(
        'कृपया वैध धनात्मक अनुमानित बजट (₹ > 0) लिखें।',
        'Please enter a valid positive budget (greater than 0).',
        'Sahi budget amount (0 se zyada) daalein.'
      );
    }
    if (Object.keys(errs).length > 0) {
      setPostJobErrors(errs);
      return;
    }
    setPostJobErrors({});
    const newJob = {
      id: 'jr_' + Date.now(),
      contractorId: 'open_market',
      contractorName: tr('ओपन कस्टम जॉब', 'Open Custom Job', 'Open Custom Job'),
      category: postTaskCategory,
      mainCategory: postMainCatId,
      subCategory: postSubCatId,
      bookingMode: 'भाव_पूछें',
      workType: customLabel ? `${customLabel} — ${effectiveTitle}` : effectiveTitle,
      hiringType: 'ओपन कस्टम जॉब (Budget Offer)',
      customerName: tr('सत्यापित ग्राहक', 'Verified Customer', 'Verified Customer'),
      location: finalSiteAddr,
      workAddress: finalSiteAddr,
      budgetOffer: Math.round(budgetNum),
      totalLaborAmount: Math.round(budgetNum),
      description: `Open Task (${finalSiteAddr}) • Budget: ₹${Math.round(budgetNum)}`,
      date: tr('तत्काल / आज ही', 'Immediate / Today', 'Aaj Hi'),
      status: 'PENDING',
    };
    const postedOk = await onNewBookingCreated(newJob);
    if (postedOk === false) return;
    setShowPostTaskModal(false);
    setPostTaskTitle('');
    setPostTaskBudget('');
    setPostTaskAddress('');
    setPostCustomWork('');
    safeLocalRemove('setu_post_job_draft_v1');
    showAppToast(
      tr('आपका काम लाइव हो गया!', 'Job Posted Successfully!', 'Job Post Ho Gayi!'),
      tr(
        `"${newJob.workType}" के लिए पास के कारीगरों को अलर्ट भेजा गया है (₹${newJob.budgetOffer})।`,
        `Nearby pros alerted for "${newJob.workType}" (₹${newJob.budgetOffer}).`,
        `"${newJob.workType}" ke liye nearby pros ko alert bhej diya gaya hai.`
      ),
      'success'
    );
  };

  const isQuickModalOpen = showQuickModal || showQuickModalDirectly;
  const isSetuModalOpen = showSetuAI || showEstimatorDirectly;

  const handleOpenContractorDetail = (c: Contractor) => {
    setSelectedContractorForDetail(c);
    if (typeof window !== 'undefined') {
      safeLocalSet('setu_active_contractor_detail', c.id);
    }
  };

  const handleCloseContractorDetail = () => {
    setSelectedContractorForDetail(null);
    if (typeof window !== 'undefined') {
      safeLocalRemove('setu_active_contractor_detail');
    }
  };

  const handleOpenBooking = (c: Contractor, prefill?: SetuBookingPrefill) => {
    setBookingPrefill(prefill || null);
    setSelectedContractorForBooking(c);
    if (typeof window !== 'undefined') {
      safeLocalSet('setu_active_contractor_booking', c.id);
    }
  };

  const handleCloseBooking = () => {
    setSelectedContractorForBooking(null);
    setBookingPrefill(null);
    if (typeof window !== 'undefined') {
      safeLocalRemove('setu_active_contractor_booking');
    }
  };

  React.useEffect(() => {
    if (showQuickModal && !showQuickModalDirectly) {
      return pushBackHandler('quick_service', () => {
        setShowQuickModal(false);
        return true;
      }, 'quick');
    }
  }, [showQuickModal, showQuickModalDirectly]);

  React.useEffect(() => {
    if (showRateSurveyModal) {
      return pushBackHandler('rate_survey', () => {
        setShowRateSurveyModal(false);
        return true;
      }, 'rates');
    }
  }, [showRateSurveyModal]);

  React.useEffect(() => {
    if (showPostTaskModal) {
      return pushBackHandler('post_task', () => {
        setShowPostTaskModal(false);
        return true;
      }, 'post_job');
    }
  }, [showPostTaskModal]);

  React.useEffect(() => {
    if (showCategoryModal) {
      return pushBackHandler('category_picker', () => {
        setShowCategoryModal(false);
        return true;
      }, 'category');
    }
  }, [showCategoryModal]);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const syncHomeHash = () => {
      const h = (window.location?.hash || '').toLowerCase();
      const isRoot = !h || h === '#' || h === '#/' || h === '#/home' || h === '#/root';
      setShowRateSurveyModal(!isRoot && h.includes('rates'));
      setShowPostTaskModal(false);
      setShowCategoryModal(!isRoot && h.includes('category'));
      setShowJobBidsModal(!isRoot && (h === '#/jobs' || h.startsWith('#/jobs/') || h.startsWith('#/jobs?') || h.includes('post_job')));
      if (isRoot) {
        setShowQuickModal(false);
        setShowSetuAI(false);
        setShowJobBidsModal(false);
        onCloseEstimatorDirectly?.();
        onCloseQuickModalDirectly?.();
      }
    };
    window.addEventListener('hashchange', syncHomeHash);
    return () => window.removeEventListener('hashchange', syncHomeHash);
  }, [onCloseEstimatorDirectly, onCloseQuickModalDirectly]);

  React.useEffect(() => {
    if (selectedContractorForDetail) {
      return pushBackHandler('contractor_detail', () => {
        handleCloseContractorDetail();
        return true;
      }, 'contractor=' + selectedContractorForDetail.id);
    }
  }, [selectedContractorForDetail]);

  React.useEffect(() => {
    if (selectedContractorForBooking) {
      return pushBackHandler('contractor_booking', () => {
        handleCloseBooking();
        return true;
      }, 'booking=' + selectedContractorForBooking.id);
    }
  }, [selectedContractorForBooking]);

  React.useEffect(() => {
    if (selectedSupplierShop) {
      return pushBackHandler('supplier_shop', () => {
        setSelectedSupplierShop(null);
        return true;
      }, 'supplier=' + selectedSupplierShop.id);
    }
  }, [selectedSupplierShop]);

  React.useEffect(() => {
    if (quoteMaterialItem) {
      return pushBackHandler('material_quote', () => {
        setQuoteMaterialItem(null);
        return true;
      }, 'matquote=' + quoteMaterialItem.id);
    }
  }, [quoteMaterialItem]);

  // Dynamic filter for verified/approved contractors across Flow 1 (Skilled) & Flow 2 (Turnkey)
  const filteredContractors = contractors.filter((c) => {
    const modStat = String((c as any).moderationStatus || 'APPROVED').toUpperCase();
    if (!c.verified || modStat === 'PENDING' || modStat === 'SUSPENDED') return false;

    const cat = c.category || 'general';
    const normProCat = normalizeTradeCategory(cat);
    const allProCanonicals = Array.from(
      new Set([
        normProCat,
        ...(Array.isArray((c as any).services) ? (c as any).services : []).map((s: string) => normalizeTradeCategory(s)),
      ])
    );
    const allProSubs = new Set<string>([
      ...(c.subCategory ? [c.subCategory] : []),
      ...(Array.isArray((c as any).subCategories) ? (c as any).subCategories : []),
    ]);
    const isTurnkeyPro =
      c.partnerTier === 'TURNKEY_CONTRACTOR' ||
      normProCat === 'turnkey_builder' ||
      cat === 'project_contract';

    const hasExplicitQuery = Boolean(searchQuery.trim());
    if (!hasExplicitQuery && !doesContractorServeLocation(c, currentLocation)) return false;

    if (!hasExplicitQuery) {
      if (marketFlow === 'TURNKEY') {
        if (!isTurnkeyPro) return false;
      } else if (marketFlow === 'SERVICES') {
        if (selectedTierFilter === 'TURNKEY_CONTRACTOR' && !isTurnkeyPro) return false;
        if (selectedTierFilter === 'SKILLED_WORKER' && isTurnkeyPro) return false;
        if (selectedTierFilter === 'QUICK_LIVE' && !isContractorQuickEligible(c, currentLocation)) return false;
      }
    }
    // 1. Need filter
    if (selectedNeed === 'QUICK' && !isContractorQuickEligible(c, currentLocation)) return false;
    if (
      selectedNeed === 'CONSTRUCTION' &&
      !allProCanonicals.some((pc) => ['carpenter', 'mason', 'painter', 'electrician', 'plumber', 'tiling', 'false_ceiling', 'welder', 'aluminium_upvc', 'waterproofing', 'ac_repair', 'labor'].includes(pc))
    ) {
      return false;
    }
    if (
      selectedNeed === 'WEDDING' &&
      !allProCanonicals.some((pc) => ['wedding_tent', 'caterer', 'wedding_photo', 'wedding_makeup'].includes(pc))
    ) {
      return false;
    }
    if (selectedNeed === 'MATERIALS' && (!c.recommendedMaterials || c.recommendedMaterials.length === 0)) return false;

    // 2. Cascading Main Category / Subcategory / Trade filter (supports multiple services)
    if (selectedSubCategory) {
      if (!allProSubs.has(selectedSubCategory.id) && !allProCanonicals.includes(selectedSubCategory.canonicalTradeId)) {
        return false;
      }
    } else if (selectedMainCategory !== 'all') {
      const activePool = marketFlow === 'TURNKEY' ? PROJECT_SERVICE_CATEGORIES : SERVICE_CATEGORIES;
      const mainObj = getMainCategoryById(selectedMainCategory, activePool);
      const allowedCanonicals = mainObj.subcategories.map((s) => s.canonicalTradeId);
      const matchesMainField = c.mainCategory === selectedMainCategory;
      const matchesCanonical = allProCanonicals.some((pc) => allowedCanonicals.includes(pc));
      if (!matchesMainField && !matchesCanonical) return false;
    } else if (selectedCategory !== 'all') {
      const catNorm = normalizeTradeCategory(selectedCategory);
      if (!allProCanonicals.includes(catNorm)) return false;
    }

    // 3. Rate Type + Quality Filters
    if (selectedRateType !== 'ALL') {
      if (selectedRateType === 'दिहाड़ी' && (!c.dailyWageRate || c.dailyWageRate <= 0)) return false;
      if (selectedRateType === 'ठेका' && (!c.contractUnitRate || c.contractUnitRate <= 0)) return false;
      if (selectedRateType === 'भाव_पूछें' && ((c.dailyWageRate && c.dailyWageRate > 0) || (c.contractUnitRate && c.contractUnitRate > 0))) return false;
      if (!['दिहाड़ी', 'ठेका', 'भाव_पूछें'].includes(selectedRateType) && c.primaryRateType !== selectedRateType) return false;
    }
    if (verifiedOnly && !c.verified) return false;
    if (availableTodayOnly && c.available === false) return false;
    if (minRatingFilter > 0 && Number(c.rating || 0) < minRatingFilter) return false;
    const maxBudgetNum = Number(maxPriceFilter.replace(/[^0-9]/g, '')) || 0;
    if (maxBudgetNum > 0) {
      const effPrice = Number(c.contractUnitRate || c.dailyWageRate || c.rateMatrix?.[0]?.rate || 0);
      if (effPrice > maxBudgetNum) return false;
    }
    if (showSavedOnly && !favouriteIds.includes(c.id)) return false;

    // 4. Typo-tolerant Hindi/Hinglish/English Search query
    if (searchQuery.trim()) {
      const score = scoreSearchMatch(searchQuery, [
        c.name,
        c.specialtyHindi,
        (c as any).specialtyEnglish,
        c.bio,
        c.category,
        c.mainCategory,
        c.subCategory,
        (c as any).services,
        (c as any).subCategories,
        (c as any).industry,
        (c as any).applicationRefId,
        c.workScope,
        c.skills,
        c.locality,
        c.city,
      ]);
      if (score <= 0) return false;
    }

    return true;
  }).sort((a, b) => {
    if (searchQuery.trim() && sortBy === 'RELEVANCE') {
      return (
        scoreSearchMatch(searchQuery, [b.name, b.specialtyHindi, b.skills, b.subCategory]) -
        scoreSearchMatch(searchQuery, [a.name, a.specialtyHindi, a.skills, a.subCategory])
      );
    }
    if (sortBy === 'RATING') return Number(b.rating || 0) - Number(a.rating || 0);
    if (sortBy === 'PRICE_ASC') {
      const pa = Number(a.contractUnitRate || a.dailyWageRate || 999999);
      const pb = Number(b.contractUnitRate || b.dailyWageRate || 999999);
      return pa - pb;
    }
    if (sortBy === 'ETA') return Number(a.etaMinutes || 99) - Number(b.etaMinutes || 99);
    if (sortBy === 'JOBS') return Number(b.jobsCompleted || 0) - Number(a.jobsCompleted || 0);
    return 0;
  });

  const handleCall = (contractor: Contractor) => {
    const directDigits = (contractor.phone || '').replace(/\D/g, '');
    const maskedDigits = (contractor.phoneMasked && !contractor.phoneMasked.includes('XXX'))
      ? contractor.phoneMasked.replace(/\D/g, '')
      : '';
    const rawDigits = directDigits.length >= 10 ? directDigits : maskedDigits;

    if (!rawDigits || rawDigits.length < 10) {
      showAppAlert(
        language === 'en' ? 'Direct Call Unavailable' : 'सीधा कॉल अनुपलब्ध',
        language === 'en'
          ? 'Contractor phone number not available. Please send a booking or quotation request through the app.'
          : 'कारीगर का सीधा फोन नंबर सार्वजनिक नहीं है। कृपया ऐप के माध्यम से बुकिंग या कोटेशन अनुरोध भेजें।'
      );
      return;
    }
    const phone = rawDigits.slice(-10);
    const telUrl = `tel:+91${phone}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.href = telUrl;
    } else {
      Linking.openURL(telUrl).catch(() => {
        showAppAlert('कॉल डायलर', `कृपया सीधे +91 ${phone} पर डायल करें।`);
      });
    }
  };

  const handleBookingConfirmed = async (booking: any) => {
    handleCloseBooking();
    const persistedOk = await onNewBookingCreated(booking);
    if (persistedOk === false) return;
    if (booking.isQuoteRequest) {
      showAppAlert(
        language === 'en' ? '📩 Quotation Request Sent (Unconfirmed)' : '📩 कोटेशन अनुरोध भेजा गया (पुष्टि नहीं)',
        language === 'en'
          ? `Quotation request sent to ${booking.contractorName}. This is not a confirmed booking until the contractor sends a quote and you accept.`
          : `${booking.contractorName} को कोटेशन अनुरोध भेजा गया है। ठेकेदार से रेट आने और आपकी मंजूरी के बाद ही बुकिंग कन्फर्म होगी।`,
        [{ text: language === 'en' ? 'OK' : 'ठीक है' }]
      );
      return;
    }
    const isCashZeroAdvance = booking.paymentMethod === 'CASH' || !booking.escrowAdvanceToken;
    showAppAlert(
      language === 'en' ? '✓ Booking Request Saved!' : '✓ बुकिंग अनुरोध दर्ज हुआ!',
      isCashZeroAdvance
        ? language === 'en'
          ? `Booking request sent to ${booking.contractorName}. ₹0 advance due now; pay directly on completion.`
          : `आपकी बुकिंग ${booking.contractorName} के पास दर्ज हो गई है। अभी ₹0 अग्रिम देय है।`
        : language === 'en'
        ? `Booking request saved for ${booking.contractorName}. Escrow advance token (₹${booking.escrowAdvanceToken}) payment is pending confirmation.`
        : `आपकी बुकिंग ${booking.contractorName} के पास दर्ज हो गई है। एस्क्रो टोकन (₹${booking.escrowAdvanceToken}) की पुष्टि भुगतान के बाद होगी।`,
      [{ text: language === 'en' ? 'OK' : 'ठीक है' }]
    );
  };

  const handleQuickDispatch = async (
    service: QuickServiceItem,
    problem: string,
    matchedPro?: Contractor | null,
    scheduleSlot?: string
  ): Promise<boolean> => {
    const saved = await onNewBookingCreated({
      contractorId: matchedPro?.id || '',
      contractorPhone: matchedPro?.phone || '',
      category: service.category || 'general',
      bookingMode: scheduleSlot ? 'भाव_पूछें' : 'क्विक रिपेयर',
      workType: scheduleSlot ? `शेड्यूल्ड रिपेयर: ${service.title}` : `क्विक रिपेयर: ${service.title}`,
      contractorName: matchedPro?.name || `${service.title} (ओपन स्लॉट अनुरोध)`,
      totalLaborAmount: service.startingPrice,
      escrowAdvanceToken: 0,
      paymentMethod: 'CASH',
      workAddress: currentLocation,
      description: `समस्या: ${problem}${scheduleSlot ? ` | समय: ${scheduleSlot}` : ''}`,
      date: scheduleSlot || 'तत्काल (उपलब्धता अनुसार)',
    });
    if (saved === false) return false;
    setShowQuickModal(false);
    if (onCloseQuickModalDirectly) onCloseQuickModalDirectly();
    showAppAlert(
      scheduleSlot
        ? language === 'en' ? '📅 Visit Slot Requested!' : '📅 स्लॉट अनुरोध दर्ज हुआ!'
        : language === 'en' ? '⚡ Express Request Sent!' : '⚡ एक्सप्रेस अनुरोध भेजा गया!',
      scheduleSlot
        ? language === 'en'
          ? `Visit request logged for ${service.title} (${scheduleSlot}). Nearby pros will confirm availability.`
          : `${service.title} के लिए ${scheduleSlot} का अनुरोध दर्ज हो गया है। उपलब्ध कारीगर जल्द पुष्टि करेंगे।`
        : language === 'en'
        ? `Request sent to ${matchedPro?.name || 'nearby pro'} (${matchedPro?.locality || currentLocation}). Estimated arrival: ${matchedPro?.etaMinutes ? `${matchedPro.etaMinutes} mins` : service.estimatedTime}.`
        : `${matchedPro?.name || 'निकटतम कारीगर'} को अनुरोध भेजा गया है। अनुमानित समय: ${matchedPro?.etaMinutes ? `${matchedPro.etaMinutes} मिनट` : service.estimatedTime}।`
    );
    return true;
  };

  // Real Speech Recognition (Voice AI)
  const handleStartVoiceSearch = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (SpeechRecognition) {
        try {
          const recognition = new SpeechRecognition();
          recognition.lang = language === 'en' ? 'en-IN' : 'hi-IN';
          recognition.continuous = false;
          recognition.interimResults = true;

          recognition.onstart = () => {
            setIsListening(true);
          };

          recognition.onresult = (event: any) => {
            const transcript = Array.from(event.results)
              .map((res: any) => res[0].transcript)
              .join('');
            setSearchQuery(transcript);
          };

          recognition.onerror = () => {
            setIsListening(false);
          };

          recognition.onend = () => {
            setIsListening(false);
          };

          recognition.start();
          return;
        } catch (e) {
          console.error('Speech recognition failed to start:', e);
        }
      }
    }

    showAppAlert(
      language === 'en' ? '🎙️ Voice Assistant' : '🎙️ वॉयस असिस्टेंट',
      language === 'en'
        ? 'Please allow microphone access or tap on quick categories below.'
        : 'कृपया ब्राउज़र में माइक्रोफोन अनुमति दें अथवा नीचे दिए गए तुरंत विकल्पों पर टैप करें।'
    );
  };

  const logoSource = getSetuLogo(language);

  return (
    <View
      style={[styles.container, { backgroundColor: themeColors.bg }]}
      {...(Platform.OS === 'web'
        ? {
            onTouchStart: (e: any) => {
              if (scrollOffsetYRef.current <= 4) {
                touchStartYRef.current = e.nativeEvent?.pageY ?? e.nativeEvent?.touches?.[0]?.pageY ?? null;
              } else {
                touchStartYRef.current = null;
              }
            },
            onTouchMove: (e: any) => {
              if (touchStartYRef.current === null || scrollOffsetYRef.current > 4) return;
              const curY = e.nativeEvent?.pageY ?? e.nativeEvent?.touches?.[0]?.pageY ?? touchStartYRef.current;
              if (curY - touchStartYRef.current > 70 && !pullHintActive) {
                setPullHintActive(true);
              }
            },
            onTouchEnd: () => {
              if (pullHintActive) {
                setPullHintActive(false);
                void onRefreshData?.();
              }
              touchStartYRef.current = null;
            },
          }
        : {})}
    >
      {(pullHintActive || isRefreshing) && (
        <View style={{ backgroundColor: '#EA580C', paddingVertical: 6, alignItems: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
            ↻ {tr('ताज़ा डेटा लोड हो रहा है...', 'Refreshing SETU...', 'Refresh ho raha hai...')}
          </Text>
        </View>
      )}
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => {
          scrollOffsetYRef.current = e.nativeEvent?.contentOffset?.y ?? 0;
        }}
        refreshControl={
          <RefreshControl
            refreshing={Boolean(isRefreshing)}
            onRefresh={() => void onRefreshData?.()}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        contentContainerStyle={[
          styles.mainScrollContent,
          !isTabletOrDesktop && { paddingBottom: 84 },
          isTabletOrDesktop && { paddingHorizontal: horizontalPadding, paddingTop: 14, paddingBottom: 48 },
        ]}
      >
        <View style={shellStyle}>
          {/* Clear 2-Part Mode Switcher: Part 1 Normal Service Hire vs Part 2 SETU Jobs */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: themeColors.surface,
              borderColor: themeColors.cardBorder,
              borderWidth: 1,
              borderRadius: 14,
              padding: 4,
              gap: 6,
              marginBottom: 12,
            }}
          >
            <View
              style={{
                flex: 1,
                minHeight: 40,
                backgroundColor: '#0F172A',
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Text style={{ fontSize: isTabletOrDesktop ? 12 : 11.5, fontWeight: '900', color: '#FFFFFF' }} numberOfLines={1}>
                🛠️ {isTabletOrDesktop
                  ? tr('पार्ट 1: क्विक व प्रोफ़ाइल हायर (Normal)', 'Part 1: Quick & Profile Hire', 'Part 1: Normal Hire')
                  : tr('सामान्य सेवा / हायर', 'Normal Hire', 'Normal Hire')}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setJobBidsInitialTab('OPEN_JOBS');
                setJobBidsInitialKind('TURNKEY_HIRING');
                setShowJobBidsModal(true);
              }}
              activeOpacity={0.85}
              style={{
                flex: 1,
                minHeight: 40,
                backgroundColor: isDark ? 'rgba(124,58,237,0.2)' : '#F5F3FF',
                borderRadius: 10,
                borderWidth: 1,
                borderColor: '#7C3AED',
                paddingHorizontal: 10,
                paddingVertical: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Ionicons name="briefcase-outline" size={14} color={isDark ? '#C4B5FD' : '#6D28D9'} />
              <Text style={{ fontSize: isTabletOrDesktop ? 12 : 11.5, fontWeight: '900', color: isDark ? '#DDD6FE' : '#5B21B6' }} numberOfLines={1}>
                💼 {isTabletOrDesktop
                  ? tr('पार्ट 2: कंपनी जॉब्स (Apply)', 'Part 2: SETU Jobs (Apply)', 'Part 2: SETU Jobs')
                  : tr('SETU जॉब्स (Apply)', 'SETU Jobs', 'SETU Jobs')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Hero Row: 3D Spotlight + Search Card side-by-side on Desktop */}
          <View style={isSplitDesktop ? styles.heroSplitRow : undefined}>
            {/* 🌟 HERO BRAND SPOTLIGHT CARD (3D Layered Preview Card, Zero Blank Whitespace) */}
            <View
              {...web3DCardProps()}
              style={[
                styles.heroSpotlightCard,
                {
                  backgroundColor: themeColors.surface,
                  borderColor: themeColors.cardBorder,
                },
                !isTabletOrDesktop && { paddingVertical: 12, paddingHorizontal: 14, marginBottom: 10 },
                isTabletOrDesktop && { marginHorizontal: 0, marginTop: 0, marginBottom: isSplitDesktop ? 0 : 12 },
                isSplitDesktop && { flex: 1.05, justifyContent: 'space-between', gap: 12, padding: 20 },
              ]}
            >
              <View style={styles.heroSpotlightContent}>
                <View style={styles.heroLogo3DContainer}>
                  <Image source={logoSource} style={styles.heroLogo3DImg} resizeMode="cover" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.heroSpotlightTitle, { color: themeColors.text }]}>
                      {tr('सेतु • घर और काम का साथी', 'SETU • Home & Work Network', 'SETU • Ghar aur Kaam Ka Saathi')}
                    </Text>
                    <View style={styles.heroLiveBadge}>
                      <View
                        style={[
                          styles.heroLiveDot,
                          Platform.OS === 'web' ? ({ animation: 'setuPulseDot 1.8s ease-in-out infinite' } as any) : null,
                        ]}
                      />
                      <Text style={styles.heroLiveText}>LIVE</Text>
                    </View>
                  </View>
                  <Text style={[styles.heroSpotlightSub, { color: themeColors.textMuted }]}>
                    {tr(
                      'फोटो से 3D नक्शा, सही रेट और पक्के कारीगर',
                      '3D design from photo, clear rates & verified pros',
                      'Photo se 3D design, sahi rate aur pakke karigar'
                    )}
                  </Text>
                </View>
              </View>

              {/* 3D Layered Quick-Preview Visual Card (City Mandi Benchmark + Live Pro Count + 3D Studio Shortcut) */}
              <View
                style={{
                  backgroundColor: themeColors.surfaceAlt,
                  borderColor: themeColors.cardBorder,
                  borderWidth: 1,
                  borderRadius: 14,
                  padding: 10,
                  marginTop: 10,
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: themeColors.verified }} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: themeColors.text }} numberOfLines={1}>
                    {contractors.length}+ {tr('सत्यापित कारीगर', 'Verified Pros', 'Verified Pros')} •{' '}
                    {tr('मंडी ₹1,650+/sqft', 'Mandi ₹1,650+/sqft', 'Mandi ₹1,650+/sqft')}
                  </Text>
                </View>

                <TouchableOpacity
                  {...web3DCtaProps()}
                  onPress={() => {
                    setSetuInitialPrompt('');
                    setShowSetuAI(true);
                  }}
                  activeOpacity={0.86}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    backgroundColor: themeColors.goldCta,
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: 9,
                    borderBottomWidth: 2,
                    borderBottomColor: '#CA8A04',
                  }}
                >
                  <SetuIcon name="sparkles" size={13} color={themeColors.goldCtaText} animated="sparkle" />
                  <Text style={{ fontSize: 11, fontWeight: '900', color: themeColors.goldCtaText }}>
                    {tr('SETU AI खोलें', 'Open SETU AI', 'SETU AI Kholein')}
                  </Text>
                </TouchableOpacity>
              </View>

              {isTabletOrDesktop && (
                <View style={[styles.heroMetricsStrip, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                  <View style={styles.heroMetricItem}>
                    <SetuIcon name="shield-check" size={14} color={themeColors.verified} />
                    <Text style={[styles.heroMetricText, { color: themeColors.text }]}>
                      {tr('आधार सत्यापित', 'Aadhaar Verified', 'Aadhaar Verified')}
                    </Text>
                  </View>
                  <View style={[styles.heroMetricDivider, { backgroundColor: themeColors.cardBorder }]} />
                  <View style={styles.heroMetricItem}>
                    <SetuIcon name="video" size={14} color={themeColors.amber} />
                    <Text style={[styles.heroMetricText, { color: themeColors.text }]}>
                      {tr('फोटो / लाइव 3D', 'Photo & Live 3D', 'Photo & Live 3D')}
                    </Text>
                  </View>
                  <View style={[styles.heroMetricDivider, { backgroundColor: themeColors.cardBorder }]} />
                  <View style={styles.heroMetricItem}>
                    <SetuIcon name="lock" size={13} color={themeColors.trustBlue} />
                    <Text style={[styles.heroMetricText, { color: themeColors.text }]}>
                      {tr('सुरक्षित बुकिंग', 'Safe Booking', 'Safe Booking')}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* 1. TOP DISCOVERY & SEARCH CARD */}
            <View
              {...web3DCardProps()}
              style={[
                styles.topDiscoveryCard,
                { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                isTabletOrDesktop && styles.topDiscoveryCardDesktop,
                isSplitDesktop && { flex: 1, justifyContent: 'center' },
              ]}
            >
          {/* "क्या काम करवाना है?" Search Input */}
          <View
            style={[
              styles.mainSearchRow,
              { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder },
            ]}
          >
            <Ionicons name="search" size={20} color={themeColors.trustBlue} />
            <TextInput
              style={[styles.mainSearchInput, { color: themeColors.text }]}
              placeholder={language === 'hi' ? 'क्या काम करवाना है? (बढ़ई, प्लंबर, plambar, नल, पुट्टी...)' : 'What work do you need? (Carpenter, Plumber, Tiles, Pipe repair...)'}
              placeholderTextColor={themeColors.textMuted}
              value={searchQuery}
              onFocus={() => setShowSearchSuggestions(true)}
              onChangeText={(txt) => {
                setSearchQuery(txt);
                setShowSearchSuggestions(true);
              }}
              onSubmitEditing={() => {
                recordSearchTerm(searchQuery);
                setShowSearchSuggestions(false);
              }}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => { setSearchQuery(''); setShowSearchSuggestions(false); }} style={{ padding: 4 }}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                styles.mainMicBtn,
                { backgroundColor: isListening ? (isDark ? 'rgba(239,68,68,0.22)' : '#FEE2E2') : themeColors.surfaceAlt },
              ]}
              onPress={handleStartVoiceSearch}
            >
              <MaterialIcons name="mic" size={20} color={isListening ? themeColors.danger : themeColors.trustBlue} />
            </TouchableOpacity>
          </View>

          {showSearchSuggestions && (
            <View style={{ marginBottom: 8 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
                {recentSearches.map((rs, idx) => (
                  <TouchableOpacity
                    key={`rec_${idx}`}
                    style={{
                      backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : '#EFF6FF',
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(96,165,250,0.35)' : '#BFDBFE',
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 14,
                    }}
                    onPress={() => {
                      setSearchQuery(rs);
                      setShowSearchSuggestions(false);
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: themeColors.trustBlue }}>🕘 {rs}</Text>
                  </TouchableOpacity>
                ))}
                {['प्लंबर', 'नल मरम्मत', 'बढ़ई', 'इलेक्ट्रीशियन', 'टाइल्स', 'A-to-Z निर्माण', 'सीमेंट'].map((sug) => (
                  <TouchableOpacity
                    key={`sug_${sug}`}
                    style={{
                      backgroundColor: themeColors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: themeColors.cardBorder,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 14,
                    }}
                    onPress={() => {
                      setSearchQuery(sug);
                      recordSearchTerm(sug);
                      setShowSearchSuggestions(false);
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '600', color: themeColors.textSecondary }}>🔍 {sug}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Location Selector & Search Action */}
          <View style={styles.locAndActionRow}>
            <TouchableOpacity
              style={[
                styles.localityPickerBtn,
                {
                  backgroundColor: themeColors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: themeColors.cardBorder,
                  minHeight: 48,
                },
              ]}
              onPress={onOpenLocationPicker}
              activeOpacity={0.8}
            >
              <Ionicons name="location" size={15} color={themeColors.amber} />
              <Text style={[styles.localityPickerText, { color: themeColors.text }]} numberOfLines={1}>
                {currentLocation.split('•')[0].trim() || 'इलाका चुनें (भोपाल)'}
              </Text>
              <Ionicons name="chevron-down" size={14} color={themeColors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              {...web3DCtaProps()}
              style={[
                styles.findProsBtn,
                {
                  backgroundColor: themeColors.goldCta,
                  borderBottomWidth: 3,
                  borderBottomColor: '#CA8A04',
                  minHeight: 48,
                  justifyContent: 'center',
                },
              ]}
              onPress={() => {
                recordSearchTerm(searchQuery);
                setShowSearchSuggestions(false);
                scrollViewRef.current?.scrollTo({ y: Math.max(0, prosSectionY - 10), animated: true });
              }}
              activeOpacity={0.85}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text style={[styles.findProsBtnText, { color: themeColors.goldCtaText, fontWeight: '900' }]}>
                  {tr('कारीगर खोजें', 'Find Pros', 'Find Pros')}
                </Text>
                <SetuIcon name="arrow-right" size={14} color={themeColors.goldCtaText} />
              </View>
            </TouchableOpacity>
          </View>

          {/* Clean 4-Card Quick Action Grid: Strictly Customer Normal Hire (Quick 15m + Profile Hire) & Part 2 SETU Jobs */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <TouchableOpacity
              {...web3DCardProps()}
              style={{
                flexGrow: 1,
                minWidth: isTabletOrDesktop ? '23%' : '47%',
                minHeight: 58,
                backgroundColor: isDark ? '#151F32' : '#EFF6FF',
                borderRadius: 16,
                padding: 12,
                borderWidth: 1,
                borderColor: isDark ? 'rgba(96,165,250,0.28)' : '#BFDBFE',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
              onPress={() => setShowQuickModal(true)}
              activeOpacity={0.88}
            >
              <View style={{ position: 'relative', width: 38, height: 38, borderRadius: 11, backgroundColor: themeColors.trustBlue, alignItems: 'center', justifyContent: 'center' }}>
                <SetuIcon name="zap" size={18} color="#FFFFFF" animated="bolt" />
                <View
                  style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    width: 9,
                    height: 9,
                    borderRadius: 5,
                    backgroundColor: themeColors.danger,
                    borderWidth: 1.5,
                    borderColor: '#FFFFFF',
                    ...(Platform.OS === 'web' ? ({ animation: 'setuPulseDot 1.6s ease-in-out infinite' } as any) : null),
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: themeColors.text }}>
                  {tr('⚡ 15 मिनट विज़िट', '⚡ Quick 15m Visit', '⚡ Quick 15m Visit')}
                </Text>
                <Text style={{ fontSize: 10.5, color: isDark ? '#93C5FD' : '#1E40AF', fontWeight: '700' }} numberOfLines={1}>
                  {tr('तुरंत कारीगर बुलाएं', 'Instant ₹199 visit', 'Turant karigar bulayein')}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              {...web3DCardProps()}
              style={{
                flexGrow: 1,
                minWidth: isTabletOrDesktop ? '23%' : '47%',
                minHeight: 58,
                backgroundColor: isDark ? '#151F32' : '#ECFDF5',
                borderRadius: 16,
                padding: 12,
                borderWidth: 1,
                borderColor: isDark ? 'rgba(34,197,94,0.28)' : '#A7F3D0',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
              onPress={() => {
                setMarketFlow('SERVICES');
                scrollViewRef.current?.scrollTo({ y: Math.max(0, prosSectionY - 10), animated: true });
              }}
              activeOpacity={0.88}
            >
              <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: themeColors.verified, alignItems: 'center', justifyContent: 'center' }}>
                <SetuIcon name="shield-check" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: themeColors.text }}>
                  {tr('प्रोफ़ाइल से हायर करें', 'Hire from Profiles', 'Profile Se Hire Karein')}
                </Text>
                <Text style={{ fontSize: 10.5, color: isDark ? '#4ADE80' : '#065F46', fontWeight: '700' }} numberOfLines={1}>
                  {tr('सीधा बुक व कॉल करें', 'Book verified pros', 'Seedha book & call karein')}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              {...web3DCardProps()}
              style={{
                flexGrow: 1,
                minWidth: isTabletOrDesktop ? '23%' : '47%',
                minHeight: 58,
                backgroundColor: isDark ? '#151F32' : '#F5F3FF',
                borderRadius: 16,
                padding: 12,
                borderWidth: 1,
                borderColor: isDark ? 'rgba(167,139,250,0.3)' : '#DDD6FE',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
              onPress={() => {
                setJobBidsInitialTab('OPEN_JOBS');
                setJobBidsInitialKind('TURNKEY_HIRING');
                setShowJobBidsModal(true);
              }}
              activeOpacity={0.88}
            >
              <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: '#7C3AED', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="briefcase-outline" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: themeColors.text }}>
                  {tr('💼 SETU जॉब्स (Apply)', '💼 SETU Jobs', '💼 SETU Jobs')}
                </Text>
                <Text style={{ fontSize: 10.5, color: isDark ? '#C4B5FD' : '#5B21B6', fontWeight: '700' }} numberOfLines={1}>
                  {tr('कंपनी वैकेंसी व आवेदन', 'Company vacancies', 'Company jobs me apply')}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              {...web3DCardProps()}
              style={{
                flexGrow: 1,
                minWidth: isTabletOrDesktop ? '23%' : '47%',
                minHeight: 58,
                backgroundColor: isDark ? '#151F32' : '#FFFBEB',
                borderRadius: 16,
                padding: 12,
                borderWidth: 1,
                borderColor: isDark ? 'rgba(250,204,21,0.32)' : '#FDE68A',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
              onPress={() => {
                setSetuInitialPrompt('');
                setShowSetuAI(true);
              }}
              activeOpacity={0.88}
            >
              <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: '#EA580C', alignItems: 'center', justifyContent: 'center' }}>
                <SetuIcon name="sparkles" size={18} color="#FFFFFF" animated="sparkle" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: themeColors.text }}>
                  {tr('✨ SETU AI', '✨ SETU AI', '✨ SETU AI')}
                </Text>
                <Text style={{ fontSize: 10.5, color: isDark ? '#FACC15' : '#9A3412', fontWeight: '700' }} numberOfLines={1}>
                  {tr('फोटो • कॉल • 3D • खर्च', 'Photo • Call • 3D • Cost', 'Photo • Call • 3D • Kharch')}
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Tools Row: Always visible on Desktop Website, Clean Compact Toggle on Mobile App */}
          <View style={{ marginTop: 8 }}>
            {!isTabletOrDesktop && (
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: themeColors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: themeColors.cardBorder,
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                  borderRadius: 10,
                }}
                onPress={() => setShowToolsRow((v) => !v)}
                activeOpacity={0.85}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: themeColors.text }}>
                  {tr(
                    `अन्य सुविधाएं (कार्ट ${supplyCart.reduce((s, i) => s + i.qty, 0)} • सहेजे गए ${favouriteIds.length})`,
                    `More Options (Bids • Cart ${supplyCart.reduce((s, i) => s + i.qty, 0)} • Saved ${favouriteIds.length})`,
                    `Aur Options (Bids • Cart ${supplyCart.reduce((s, i) => s + i.qty, 0)} • Saved ${favouriteIds.length})`
                  )}
                </Text>
                <Ionicons name={showToolsRow ? 'chevron-up' : 'chevron-down'} size={15} color={themeColors.textMuted} />
              </TouchableOpacity>
            )}

            {(isTabletOrDesktop || showToolsRow) && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: isTabletOrDesktop ? 0 : 6 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : '#EFF6FF',
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(96,165,250,0.35)' : '#BFDBFE',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                  }}
                  onPress={() => {
                    setJobBidsInitialTab('OPEN_JOBS');
                    setJobBidsInitialKind('TURNKEY_HIRING');
                    setShowJobBidsModal(true);
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: themeColors.trustBlue }}>
                    💼 {tr('कंपनी जॉब्स व वैकेंसी', 'SETU Jobs & Vacancies', 'SETU Company Jobs')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    backgroundColor: isDark ? 'rgba(34,197,94,0.14)' : '#ECFDF5',
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(74,222,128,0.35)' : '#A7F3D0',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                  }}
                  onPress={() => setShowSupplyCartModal(true)}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: themeColors.verified }}>
                    🛒 {tr(`सामग्री कार्ट (${supplyCart.reduce((s, i) => s + i.qty, 0)})`, `Supply Cart (${supplyCart.reduce((s, i) => s + i.qty, 0)})`, `Cart (${supplyCart.reduce((s, i) => s + i.qty, 0)})`)}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    backgroundColor: showSavedOnly ? (isDark ? 'rgba(239,68,68,0.22)' : '#FFE4E6') : themeColors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: showSavedOnly ? themeColors.danger : themeColors.cardBorder,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 10,
                  }}
                  onPress={() => setShowSavedOnly((v) => !v)}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: showSavedOnly ? themeColors.danger : themeColors.text }}>
                    ❤️ {tr(`सहेजे गए (${favouriteIds.length})`, `Saved (${favouriteIds.length})`, `Saved (${favouriteIds.length})`)}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
          </View>

        {/* 2. 3-FLOW MARKETPLACE SWITCHER + HOMEPAGE TURNKEY CARD + CASCADING CATEGORIES */}
        <View
          style={[
            styles.categoriesSection,
            { backgroundColor: themeColors.surface, borderBottomColor: themeColors.cardBorder },
            isTabletOrDesktop && styles.categoriesSectionDesktop,
          ]}
        >
          {/* Turnkey Projects Spotlight Banner shown cleanly on Desktop Website */}
          {isTabletOrDesktop && (
          <TouchableOpacity
            onPress={() => {
              setMarketFlow('TURNKEY');
              setSelectedTierFilter('TURNKEY_CONTRACTOR');
              setSelectedMainCategory(PROJECT_SERVICE_CATEGORIES[0]?.id || 'all');
              setSelectedSubCategory(null);
              setSelectedCategory('all');
            }}
            activeOpacity={0.9}
            style={{
              backgroundColor: '#0F172A',
              borderRadius: 12,
              padding: 13,
              marginBottom: 12,
              borderWidth: 1.5,
              borderColor: marketFlow === 'TURNKEY' ? '#F59E0B' : '#334155',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                <Text style={{ color: '#FBBF24', fontSize: 13.5, fontWeight: '900' }}>
                  {tr('संपूर्ण टर्नकी प्रोजेक्ट (A-to-Z कॉन्ट्रैक्ट)', 'End-to-End Turnkey Projects (A-to-Z)', 'Turnkey Projects (A-to-Z Contract)')}
                </Text>
                <View style={{ backgroundColor: '#1E293B', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ color: '#38BDF8', fontSize: 10, fontWeight: '800' }}>
                    {PROJECT_SERVICE_CATEGORIES.length} {tr('समूह', 'Groups', 'Groups')} • {PROJECT_SERVICE_CATEGORIES.reduce((a, g) => a + g.subcategories.length, 0)} {tr('प्रोजेक्ट', 'Projects', 'Projects')}
                  </Text>
                </View>
              </View>
              <Text style={{ color: '#CBD5E1', fontSize: 11.5, lineHeight: 16 }}>
                {tr(
                  'घर, दुकान, इंटीरियर, सोलर, इवेंट व ऑडिट — पूरा ठेका और पारदर्शी रेट।',
                  'Homes, interiors, solar, events & quality audits — end-to-end contracts.',
                  'Ghar, interior, solar, event & audit — complete A-to-Z contract.'
                )}
              </Text>
            </View>
            <View style={{ backgroundColor: '#EA580C', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' }}>
                {tr('खोलें', 'Explore', 'Explore')}
              </Text>
              <SetuIcon name="arrow-right" size={13} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
          )}

          {/* Systematic Balanced 3-Tab Segmented Switcher */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: themeColors.surfaceAlt,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: themeColors.cardBorder,
              padding: 4,
              gap: 4,
              marginBottom: 10,
            }}
          >
            {[
              {
                id: 'SERVICES' as const,
                label: tr(
                  `👷 कारीगर (${visibleCustomerSkillCategories.length})`,
                  `👷 Karigar (${visibleCustomerSkillCategories.length})`,
                  `👷 Karigar (${visibleCustomerSkillCategories.length})`
                ),
                color: '#2563EB',
              },
              {
                id: 'TURNKEY' as const,
                label: tr(
                  `🏢 टर्नकी (${visibleCustomerTurnkeyCategories.length})`,
                  `🏢 Turnkey (${visibleCustomerTurnkeyCategories.length})`,
                  `🏢 Turnkey (${visibleCustomerTurnkeyCategories.length})`
                ),
                color: '#7C3AED',
              },
              {
                id: 'SUPPLIERS' as const,
                label: tr(
                  `🏪 सप्लायर्स (${supplierProfiles.length > 0 ? supplierProfiles.length : visibleSupplierCategories.length})`,
                  `🏪 Suppliers (${supplierProfiles.length > 0 ? supplierProfiles.length : visibleSupplierCategories.length})`,
                  `🏪 Suppliers (${supplierProfiles.length > 0 ? supplierProfiles.length : visibleSupplierCategories.length})`
                ),
                color: '#0F766E',
              },
            ].map((tab) => {
              const active = marketFlow === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => {
                    setMarketFlow(tab.id);
                    setSelectedMainCategory('all');
                    setSelectedSubCategory(null);
                    setSelectedCategory('all');
                    setSelectedNeed('ALL');
                    if (tab.id === 'SERVICES') {
                      setSelectedTierFilter('ALL');
                    } else if (tab.id === 'TURNKEY') {
                      setSelectedTierFilter('TURNKEY_CONTRACTOR');
                    } else {
                      setSelectedTierFilter('ALL');
                    }
                  }}
                  activeOpacity={0.85}
                  style={{
                    flex: 1,
                    minHeight: 42,
                    paddingHorizontal: 8,
                    paddingVertical: 9,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: active ? tab.color : 'transparent',
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: isTabletOrDesktop ? 13 : 11.5,
                      fontWeight: '900',
                      color: active ? '#FFFFFF' : themeColors.textSecondary,
                    }}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Turnkey Projects Info & Action Strip (Post Job/Form strictly exclusive to registered Turnkey Partners) */}
          {marketFlow === 'TURNKEY' && (
            <View
              style={{
                backgroundColor: isDark ? '#1E1B4B' : '#F5F3FF',
                borderRadius: 12,
                borderWidth: 1,
                borderColor: isDark ? 'rgba(167,139,250,0.35)' : '#DDD6FE',
                padding: 12,
                marginBottom: 10,
                gap: 8,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '900', color: isDark ? '#E9D5FF' : '#4C1D95' }}>
                  🏢 {tr('टर्नकी कंपनियाँ — प्रोफ़ाइल से सीधा हायर करें या कंपनी जॉब्स देखें', 'Turnkey Companies — Hire from Profiles or Browse Vacancies', 'Turnkey Companies — Profile Hire ya Vacancies Dekhein')}
                </Text>
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: isDark ? '#C4B5FD' : '#6D28D9' }}>
                  {tr('वैकेंसी व कस्टम फॉर्म केवल टर्नकी डैशबोर्ड से', 'Only Turnkey Companies post vacancies', 'Post Job sirf Turnkey Partners ke liye')}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => {
                    setJobBidsInitialTab('OPEN_JOBS');
                    setJobBidsInitialKind('TURNKEY_HIRING');
                    setShowJobBidsModal(true);
                  }}
                  style={{
                    flexGrow: 1,
                    minHeight: 40,
                    backgroundColor: '#7C3AED',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Ionicons name="briefcase-outline" size={14} color="#FFFFFF" />
                  <Text style={{ fontSize: 11.5, fontWeight: '900', color: '#FFFFFF' }}>
                    {tr('💼 कंपनी की जॉब्स / वैकेंसी देखें', 'Browse Company Vacancies (Apply)', 'Company Jobs Dekhein')}
                  </Text>
                </TouchableOpacity>
                {!isTurnkeyUser && onOpenWorkWithUs && (
                  <TouchableOpacity
                    onPress={() => onOpenWorkWithUs()}
                    style={{
                      flexGrow: 1,
                      minHeight: 40,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: '#7C3AED',
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Ionicons name="business-outline" size={14} color={isDark ? '#C4B5FD' : '#6D28D9'} />
                    <Text style={{ fontSize: 11.5, fontWeight: '900', color: isDark ? '#C4B5FD' : '#6D28D9' }}>
                      {tr('🏢 टर्नकी कंपनी रजिस्टर करें (Post Jobs)', 'Register Turnkey Company to Post Jobs', 'Turnkey Company Register Karein')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {marketFlow !== 'SUPPLIERS' && (() => {
            const activeCatalogList = marketFlow === 'TURNKEY' ? visibleCustomerTurnkeyCategories : visibleCustomerSkillCategories;
            const catList = [
              {
                id: 'all',
                label: tr(
                  `सभी (${activeCatalogList.length})`,
                  `All (${activeCatalogList.length})`,
                  `Sabhi (${activeCatalogList.length})`
                ),
                color: marketFlow === 'TURNKEY' ? '#7C3AED' : COLORS.primary,
                action: () => {
                  setSelectedMainCategory('all');
                  setSelectedSubCategory(null);
                  setSelectedCategory('all');
                  setSelectedNeed('ALL');
                },
              },
              ...activeCatalogList.map((mc) => ({
                id: mc.id,
                label: `${mc.number}. ${language === 'hi' ? mc.nameHi.replace(/\s*\([^)]*\)$/, '').trim() : mc.nameEn}`,
                color: mc.color,
                action: () => {
                  setSelectedMainCategory(mc.id);
                  setSelectedSubCategory(null);
                  setSelectedCategory('all');
                  setSelectedNeed('ALL');
                },
              })),
            ];
            const activeMainObj =
              selectedMainCategory !== 'all' ? getMainCategoryById(selectedMainCategory, activeCatalogList) : null;

            return (
              <View>
                {isTabletOrDesktop ? (
                  <View style={[styles.categoryPillsScroll, styles.categoryPillsDesktopWrap]}>
                    <TouchableOpacity
                      style={[
                        styles.categoryPill,
                        { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder, flexDirection: 'row', alignItems: 'center', gap: 5 },
                      ]}
                      onPress={() => setShowCategoryModal(true)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="grid-outline" size={13} color={themeColors.text} />
                      <Text style={[styles.categoryPillText, { color: themeColors.text, fontWeight: '800' }]}>
                        {tr('सभी श्रेणियाँ', 'All Categories', 'Categories')}
                      </Text>
                    </TouchableOpacity>
                    {catList.map((cat) => {
                      const isActive =
                        (cat.id === 'all' &&
                          selectedMainCategory === 'all' &&
                          selectedCategory === 'all' &&
                          selectedNeed === 'ALL') ||
                        cat.id === selectedMainCategory;
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          style={[
                            styles.categoryPill,
                            { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                            isActive && {
                              backgroundColor: cat.color || themeColors.trustBlue,
                              borderColor: cat.color || themeColors.trustBlue,
                              transform: [{ scale: 1.04 }],
                            },
                          ]}
                          onPress={cat.action}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.categoryPillText,
                              { color: themeColors.textSecondary },
                              isActive && {
                                color: cat.color === COLORS.primary ? '#111827' : '#FFFFFF',
                                fontWeight: '900',
                              },
                            ]}
                          >
                            {cat.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <HorizontalScrollChips contentContainerStyle={styles.categoryPillsScroll}>
                    <TouchableOpacity
                      style={[
                        styles.categoryPill,
                        { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder, flexDirection: 'row', alignItems: 'center', gap: 5 },
                      ]}
                      onPress={() => setShowCategoryModal(true)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="grid-outline" size={13} color={themeColors.text} />
                      <Text style={[styles.categoryPillText, { color: themeColors.text, fontWeight: '800' }]}>
                        {tr('श्रेणियाँ', 'Categories', 'Categories')}
                      </Text>
                    </TouchableOpacity>
                    {catList.map((cat) => {
                      const isActive =
                        (cat.id === 'all' &&
                          selectedMainCategory === 'all' &&
                          selectedCategory === 'all' &&
                          selectedNeed === 'ALL') ||
                        cat.id === selectedMainCategory;
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          style={[
                            styles.categoryPill,
                            { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                            isActive && {
                              backgroundColor: cat.color || themeColors.trustBlue,
                              borderColor: cat.color || themeColors.trustBlue,
                              transform: [{ scale: 1.04 }],
                            },
                          ]}
                          onPress={cat.action}
                          activeOpacity={0.8}
                        >
                          <Text
                            style={[
                              styles.categoryPillText,
                              { color: themeColors.textSecondary },
                              isActive && {
                                color: cat.color === COLORS.primary ? '#111827' : '#FFFFFF',
                                fontWeight: '900',
                              },
                            ]}
                          >
                            {cat.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </HorizontalScrollChips>
                )}

                {activeMainObj && (
                  <HorizontalScrollChips
                    containerStyle={{ marginTop: 6 }}
                    contentContainerStyle={styles.subCategoryBar}
                  >
                    <TouchableOpacity
                      style={[
                        styles.subCategoryPill,
                        { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                        !selectedSubCategory && {
                          backgroundColor: activeMainObj.color,
                          borderColor: activeMainObj.color,
                        },
                      ]}
                      onPress={() => {
                        setSelectedSubCategory(null);
                        setSelectedCategory('all');
                      }}
                    >
                      <Text
                        style={[
                          styles.subCategoryPillText,
                          { color: themeColors.textSecondary },
                          !selectedSubCategory && { color: '#FFFFFF', fontWeight: '800' },
                        ]}
                      >
                        {tr('सभी उप-श्रेणियाँ', `All ${activeMainObj.nameEn}`, 'Sabhi Sub-categories')}
                      </Text>
                    </TouchableOpacity>
                    {activeMainObj.subcategories.map((sub) => {
                      const isSubActive = selectedSubCategory?.id === sub.id;
                      return (
                        <TouchableOpacity
                          key={sub.id}
                          style={[
                            styles.subCategoryPill,
                            { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                            isSubActive && {
                              backgroundColor: activeMainObj.color,
                              borderColor: activeMainObj.color,
                            },
                          ]}
                          onPress={() => {
                            setSelectedSubCategory(sub);
                            setSelectedCategory(sub.canonicalTradeId);
                          }}
                        >
                          <Text
                            style={[
                              styles.subCategoryPillText,
                              { color: themeColors.textSecondary },
                              isSubActive && { color: '#FFFFFF', fontWeight: '800' },
                            ]}
                          >
                            {language === 'hi' ? sub.nameHi : sub.nameEn}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </HorizontalScrollChips>
                )}

                {/* Compact Benchmark Rate Card + Work-to-Supply Links */}
                {(selectedSubCategory || activeMainObj) && (
                  <View
                    style={{
                      marginTop: 10,
                      backgroundColor: themeColors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: themeColors.cardBorder,
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: themeColors.text }}>
                      {selectedSubCategory
                        ? language === 'hi'
                          ? selectedSubCategory.nameHi
                          : selectedSubCategory.nameEn
                        : language === 'hi'
                        ? activeMainObj?.nameHi
                        : activeMainObj?.nameEn}
                    </Text>
                    {Boolean(selectedSubCategory?.rateRangeHi || activeMainObj?.rateModelSummaryHi) && (
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: themeColors.trustBlue, marginTop: 4 }}>
                        {tr('अनुमानित दर:', 'Est. Rate:', 'Approx Rate:')}{' '}
                        {langSafe(selectedSubCategory?.rateRangeHi || activeMainObj?.rateModelSummaryHi)}
                      </Text>
                    )}
                    {Boolean(selectedSubCategory?.billingBasisHi) && (
                      <Text style={{ fontSize: 11.5, color: themeColors.textSecondary, marginTop: 3 }} numberOfLines={2}>
                        {langSafe(selectedSubCategory?.billingBasisHi)}
                      </Text>
                    )}
                    {selectedSubCategory && (
                      <WorkSupplyList
                        ids={getWorkSupplyIds(selectedSubCategory.id, marketFlow === 'TURNKEY')}
                        isEn={language !== 'hi'}
                        onSelectSupply={(supplyId) => {
                          setSelectedSupplyCatId(supplyId);
                          setMarketFlow('SUPPLIERS');
                        }}
                      />
                    )}
                  </View>
                )}
              </View>
            );
          })()}
        </View>

        {/* Duplicate AI/Post strips omitted — already in Top Grid & Bottom Bar for an uncluttered experience */}

        {/* 5. DAILY CITY MARKET RATE INDEX */}
        <View
          style={[
            styles.marketIndexSection,
            { backgroundColor: themeColors.surface, borderBottomColor: themeColors.cardBorder },
            isTabletOrDesktop && styles.marketIndexSectionDesktop,
          ]}
        >
          <View style={styles.marketIndexHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
              <SetuIcon name="trending-up" size={15} color={themeColors.amber} />
              <Text style={[styles.marketIndexTitle, { color: themeColors.text, flexShrink: 1 }]}>
                {tr(
                  `आज का मंडी भाव (शाम 6 बजे तक मान्य) • ${new Date().toLocaleDateString('en-IN')}`,
                  `Today’s Mandi Rate (Valid till 6 PM) • ${new Date().toLocaleDateString('en-IN')}`,
                  `Aaj Ka Mandi Rate (Valid till 6 PM) • ${new Date().toLocaleDateString('en-IN')}`
                )}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowRateSurveyModal(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 }}
            >
              <Text style={[styles.marketIndexSub, { color: themeColors.amber, fontWeight: '800' }]}>
                {tr('सभी राज्यों के भाव देखें', 'Rate Index', 'All State Rates')}
              </Text>
              <SetuIcon name="arrow-right" size={13} color={themeColors.amber} />
            </TouchableOpacity>
          </View>

          {isTabletOrDesktop ? (
            <View style={styles.marketIndexGridDesktop}>
              {BHOPAL_MARKET_INDEX.map((item) => (
                <View
                  key={item.id}
                  {...web3DCardProps()}
                  style={[
                    styles.marketIndexCard,
                    { width: isDesktop ? '23.8%' : '48.8%', backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                  ]}
                >
                  <View style={styles.marketIndexTop}>
                    <Text style={[styles.marketIndexItemTitle, { color: themeColors.text }]} numberOfLines={1}>
                      {langSafe(item.title, item.titleEn)}
                    </Text>
                    <View style={[styles.marketTrendBadge, item.trend === 'up' ? styles.trendUp : item.trend === 'down' ? styles.trendDown : styles.trendStable]}>
                      <Text style={[styles.marketTrendText, item.trend === 'up' ? styles.trendUpText : item.trend === 'down' ? styles.trendDownText : styles.trendStableText]}>
                        {langSafe(item.changeText, item.changeTextEn)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.marketPriceRow}>
                    <Text style={[styles.marketPriceVal, { color: themeColors.text }]}>{item.price}</Text>
                    <Text style={[styles.marketPriceUnit, { color: themeColors.textMuted }]}>/ {langSafe(item.unit, item.unitEn)}</Text>
                  </View>
                  <Text style={[styles.marketSourceText, { color: themeColors.textMuted }]}>
                    {langSafe(item.verifiedWholesaleMarket, item.verifiedWholesaleMarketEn)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.marketIndexScroll}>
              {BHOPAL_MARKET_INDEX.map((item) => (
                <View key={item.id} {...web3DCardProps()} style={[styles.marketIndexCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                  <View style={styles.marketIndexTop}>
                    <Text style={[styles.marketIndexItemTitle, { color: themeColors.text }]} numberOfLines={1}>
                      {langSafe(item.title, item.titleEn)}
                    </Text>
                    <View style={[styles.marketTrendBadge, item.trend === 'up' ? styles.trendUp : item.trend === 'down' ? styles.trendDown : styles.trendStable]}>
                      <Text style={[styles.marketTrendText, item.trend === 'up' ? styles.trendUpText : item.trend === 'down' ? styles.trendDownText : styles.trendStableText]}>
                        {langSafe(item.changeText, item.changeTextEn)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.marketPriceRow}>
                    <Text style={[styles.marketPriceVal, { color: themeColors.text }]}>{item.price}</Text>
                    <Text style={[styles.marketPriceUnit, { color: themeColors.textMuted }]}>/ {langSafe(item.unit, item.unitEn)}</Text>
                  </View>
                  <Text style={[styles.marketSourceText, { color: themeColors.textMuted }]}>
                    {langSafe(item.verifiedWholesaleMarket, item.verifiedWholesaleMarketEn)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        {/* 5. NEARBY PROS LIST */}
        <View
          style={[styles.prosSection, isTabletOrDesktop && { paddingHorizontal: 0, marginTop: 16 }]}
          onLayout={(e) => setProsSectionY(e.nativeEvent.layout.y)}
        >
          <View style={[styles.areaLiveBanner, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
            <View style={styles.areaLiveLeft}>
              <SetuIcon name="map-pin" size={14} color={themeColors.amber} />
              <Text style={[styles.areaLiveText, { color: themeColors.text }]} numberOfLines={1}>
                {langSafe(currentLocation.split('•')[0].trim())}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onOpenLocationPicker}
              style={[
                styles.changeLocBtn,
                {
                  backgroundColor: themeColors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: themeColors.cardBorder,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                },
              ]}
            >
              <Text style={[styles.changeLocBtnText, { color: themeColors.trustBlue }]}>
                {tr('लोकेशन बदलें', 'Change', 'Change')}
              </Text>
              <SetuIcon name="arrow-right" size={12} color={themeColors.trustBlue} />
            </TouchableOpacity>
          </View>

          {/* Compact Filter, Quick Live & Sort Controls (Zero duplicate tier strip) */}
          {marketFlow !== 'SUPPLIERS' && (
            <View style={{ marginBottom: 8, gap: 6, marginTop: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    backgroundColor: showAdvancedFilters ? themeColors.authority : themeColors.surface,
                    borderWidth: 1,
                    borderColor: showAdvancedFilters ? themeColors.authority : themeColors.cardBorder,
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 16,
                  }}
                  onPress={() => setShowAdvancedFilters((v) => !v)}
                >
                  <Ionicons name="options-outline" size={14} color={showAdvancedFilters ? '#FFFFFF' : themeColors.textSecondary} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: showAdvancedFilters ? '#FFFFFF' : themeColors.textSecondary }}>
                    {tr('फ़िल्टर व क्रम', 'Filters & Sort', 'Filters & Sort')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 16,
                    backgroundColor: selectedTierFilter === 'QUICK_LIVE' ? '#059669' : themeColors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: selectedTierFilter === 'QUICK_LIVE' ? '#059669' : themeColors.cardBorder,
                  }}
                  onPress={() =>
                    setSelectedTierFilter((prev) =>
                      prev === 'QUICK_LIVE' ? (marketFlow === 'TURNKEY' ? 'TURNKEY_CONTRACTOR' : 'ALL') : 'QUICK_LIVE'
                    )
                  }
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: selectedTierFilter === 'QUICK_LIVE' ? '#FFFFFF' : themeColors.textSecondary }}>
                    ⚡ {tr('तुरंत खाली', 'Quick Live', 'Quick Live')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 16,
                    backgroundColor: verifiedOnly ? themeColors.verified : themeColors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: verifiedOnly ? themeColors.verified : themeColors.cardBorder,
                  }}
                  onPress={() => setVerifiedOnly((v) => !v)}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: verifiedOnly ? '#FFFFFF' : themeColors.textSecondary }}>
                    ✓ {tr('KYC सत्यापित', 'KYC Verified', 'KYC Verified')}
                  </Text>
                </TouchableOpacity>
              </View>

              {(isTabletOrDesktop || showAdvancedFilters) && (
                <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
                {(['ALL', 'दिहाड़ी', 'ठेका', 'भाव_पूछें'] as const).map((rt) => (
                  <TouchableOpacity
                    key={rt}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: selectedRateType === rt ? themeColors.trustBlue : themeColors.cardBorder,
                      backgroundColor: selectedRateType === rt ? themeColors.trustBlue : themeColors.surfaceAlt,
                    }}
                    onPress={() => setSelectedRateType(rt)}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: selectedRateType === rt ? '#FFFFFF' : themeColors.textSecondary }}>
                      {rt === 'ALL'
                        ? tr('सभी दरें', 'All Rates', 'All Rates')
                        : rt === 'दिहाड़ी'
                        ? tr('दिहाड़ी', 'Daily Wage', 'Dihadi')
                        : rt === 'ठेका'
                        ? tr('ठेका', 'Contract', 'Theka')
                        : tr('भाव पूछें', 'Ask Quote', 'Bhav Poochen')}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: availableTodayOnly ? themeColors.trustBlue : themeColors.cardBorder,
                    backgroundColor: availableTodayOnly ? themeColors.trustBlue : themeColors.surfaceAlt,
                  }}
                  onPress={() => setAvailableTodayOnly((v) => !v)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: availableTodayOnly ? '#FFFFFF' : themeColors.textSecondary }}>
                    {tr('आज उपलब्ध', 'Available Today', 'Aaj Available')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: minRatingFilter >= 4.5 ? themeColors.amber : themeColors.cardBorder,
                    backgroundColor: minRatingFilter >= 4.5 ? themeColors.amber : themeColors.surfaceAlt,
                  }}
                  onPress={() => setMinRatingFilter((r) => (r >= 4.5 ? 0 : 4.5))}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: minRatingFilter >= 4.5 ? '#111827' : themeColors.textSecondary }}>⭐ 4.5+</Text>
                </TouchableOpacity>
                <TextInput
                  style={{
                    backgroundColor: themeColors.inputBg,
                    borderWidth: 1,
                    borderColor: themeColors.inputBorder,
                    borderRadius: 14,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                    fontSize: 11,
                    width: 96,
                    color: themeColors.text,
                  }}
                  value={maxPriceFilter}
                  onChangeText={setMaxPriceFilter}
                  keyboardType="numeric"
                  placeholder={tr('अधिकतम ₹', 'Max ₹', 'Max ₹')}
                  placeholderTextColor={themeColors.textMuted}
                />
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: themeColors.textMuted }}>{tr('क्रम:', 'Sort:', 'Sort:')}</Text>
                {([
                  { id: 'RELEVANCE', label: tr('प्रासंगिक', 'Relevance', 'Relevance') },
                  { id: 'RATING', label: tr('★ उच्च रेटिंग', 'Highest Rated', 'Top Rated') },
                  { id: 'PRICE_ASC', label: tr('₹ कम-से-अधिक', 'Price Low→High', 'Lowest Price') },
                  { id: 'ETA', label: tr('⚡ सबसे तेज', 'Nearest / ETA', 'Fastest') },
                  { id: 'JOBS', label: tr('🏆 अधिक अनुभव', 'Most Completed', 'Most Jobs') },
                ] as const).map((sOpt) => (
                  <TouchableOpacity
                    key={sOpt.id}
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: sortBy === sOpt.id ? themeColors.trustBlue : themeColors.cardBorder,
                      backgroundColor: sortBy === sOpt.id ? (isDark ? 'rgba(59,130,246,0.18)' : '#EFF6FF') : themeColors.surfaceAlt,
                    }}
                    onPress={() => setSortBy(sOpt.id)}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: sortBy === sOpt.id ? themeColors.trustBlue : themeColors.textSecondary }}>{sOpt.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
                </>
              )}

              {compareIds.length > 0 && (
                <View style={{ backgroundColor: '#1E293B', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800', flex: 1 }}>
                    ⚖️ {compareIds.length}/3 {tr('प्रोफाइल तुलना के लिए चुनी गईं', 'selected for side-by-side comparison', 'selected for compare')}
                  </Text>
                  <TouchableOpacity
                    style={{ backgroundColor: '#3B82F6', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                    onPress={() => setShowCompareModal(true)}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>{tr('तुलना देखें', 'Compare Now', 'Compare Karein')}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {marketFlow !== 'SUPPLIERS' && (
            <>
          <View style={styles.prosHeaderRow}>
            <View>
              <Text style={[styles.prosSectionTitle, { color: themeColors.text }]}>
                {marketFlow === 'TURNKEY' || selectedTierFilter === 'TURNKEY_CONTRACTOR'
                  ? tr(
                      'संपूर्ण टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर व एजेंसियाँ (A-to-Z)',
                      'End-to-End Turnkey Project Contractors (A-to-Z)',
                      'A-to-Z Turnkey Project Contractors'
                    )
                  : t.nearbyTitle}
              </Text>
              <Text style={[styles.prosSectionSub, { color: themeColors.textMuted }]}>
                {filteredContractors.length}{' '}
                {marketFlow === 'TURNKEY'
                  ? tr('टर्नकी प्रोजेक्ट पार्टनर उपलब्ध', 'turnkey project contractors available', 'turnkey contractors available')
                  : tr('सत्यापित कारीगर / विशेषज्ञ उपलब्ध', 'Verified pros available', 'Verified pros available')}
              </Text>
            </View>
          </View>

          {isCatalogLoading && contractors.length === 0 ? (
            <View style={proCols > 1 ? styles.prosGridContainer : undefined}>
              {[1, 2, 3].map((skIdx) => (
                <View
                  key={`sk_${skIdx}`}
                  style={[
                    {
                      backgroundColor: themeColors.surface,
                      borderColor: themeColors.cardBorder,
                      borderWidth: 1,
                      borderRadius: 20,
                      padding: 14,
                      marginBottom: 14,
                      gap: 10,
                    },
                    proCols > 1 ? { width: proCardWidth as any, marginBottom: 0 } : undefined,
                  ]}
                >
                  <View
                    style={[
                      { height: 130, borderRadius: 14, backgroundColor: themeColors.surfaceAlt },
                      Platform.OS === 'web' ? ({ animation: 'setuPulseDot 1.4s ease-in-out infinite' } as any) : null,
                    ]}
                  />
                  <View style={{ height: 16, width: '65%', borderRadius: 8, backgroundColor: themeColors.surfaceAlt }} />
                  <View style={{ height: 12, width: '42%', borderRadius: 6, backgroundColor: themeColors.surfaceAlt }} />
                  <View style={{ height: 44, width: '100%', borderRadius: 10, backgroundColor: themeColors.surfaceAlt }} />
                </View>
              ))}
            </View>
          ) : filteredContractors.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
              <SetuIcon name={contractors.length === 0 ? 'hammer' : 'search'} size={34} color={COLORS.primary} />
              <Text style={[styles.emptyTitle, { color: themeColors.text }]}>
                {contractors.length === 0
                  ? tr('आपके क्षेत्र में सत्यापित कारीगर जुड़ रहे हैं', 'Verified Pros Joining Your Area', 'Verified Pros Aapke Area me Jud Rahe Hain')
                  : tr('कोई कारीगर नहीं मिला', 'No Pros Found', 'Koi Pro Nahi Mila')}
              </Text>
              <Text style={[styles.emptySub, { color: themeColors.textMuted }]}>
                {contractors.length === 0
                  ? tr(
                      'अभी अपना काम व बजट पोस्ट करें — पास के सत्यापित कारीगर व पार्टनर तुरंत संपर्क करेंगे।',
                      'Post your work & budget now — verified nearby contractors will reach out promptly.',
                      'Apna kaam & budget post karein — verified pros turant call karenge.'
                    )
                  : tr(
                      'कृपया सर्च शब्द बदलें या अन्य श्रेणी चुनें।',
                      'Please adjust your search or clear filters.',
                      'Search words badlein ya filter reset karein.'
                    )}
              </Text>
              {contractors.length === 0 ? (
                <TouchableOpacity
                  style={[styles.resetBtn, { backgroundColor: themeColors.goldCta, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 }]}
                  onPress={() => setShowQuickModal(true)}
                >
                  <Text style={[styles.resetBtnText, { color: themeColors.goldCtaText, fontWeight: '900', fontSize: 12.5 }]}>
                    {tr('⚡ 15 मिनट क्विक विज़िट बुक करें', 'Book Quick 15m Visit', 'Quick 15m Visit Book Karein')}
                  </Text>
                  <SetuIcon name="arrow-right" size={14} color={themeColors.goldCtaText} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.resetBtn, { backgroundColor: themeColors.goldCta, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 }]}
                  onPress={() => {
                    setSearchQuery('');
                    setSelectedNeed('ALL');
                    setSelectedTierFilter('ALL');
                    setSelectedMainCategory('all');
                    setSelectedSubCategory(null);
                    setSelectedCategory('all');
                    setSelectedRateType('ALL');
                    setVerifiedOnly(false);
                    setAvailableTodayOnly(false);
                    setMinRatingFilter(0);
                    setMaxPriceFilter('');
                    setShowSavedOnly(false);
                  }}
                >
                  <Text style={styles.resetBtnText}>
                    {tr('सभी फिल्टर रीसेट करें', 'Reset All Filters', 'Sabhi Filter Reset Karein')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View>
              <View style={proCols > 1 ? styles.prosGridContainer : undefined}>
                {filteredContractors.slice(0, visibleProsLimit).map((contractor) => (
                  <ContractorCard
                    key={contractor.id}
                    contractor={contractor}
                    language={language}
                    onViewProfilePress={handleOpenContractorDetail}
                    onBookPress={handleOpenBooking}
                    onCallPress={handleCall}
                    isFavourite={favouriteIds.includes(contractor.id)}
                    onToggleFavourite={(c) => handleToggleFavourite('CONTRACTOR', c.id)}
                    isCompared={compareIds.includes(contractor.id)}
                    onToggleCompare={handleToggleCompare}
                    containerStyle={
                      proCols > 1
                        ? { width: proCardWidth as any, marginBottom: 0 }
                        : undefined
                    }
                  />
                ))}
              </View>
              {filteredContractors.length > visibleProsLimit && (
                <View style={{ alignItems: 'center', marginTop: 12, marginBottom: 6 }}>
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#0F172A',
                      paddingHorizontal: 18,
                      paddingVertical: 10,
                      borderRadius: 999,
                    }}
                    onPress={() => setVisibleProsLimit((prev) => prev + 24)}
                    activeOpacity={0.85}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                      {tr(
                        `और कारीगर दिखाएं (${filteredContractors.length - visibleProsLimit} शेष)`,
                        `Show More Pros (${filteredContractors.length - visibleProsLimit} remaining)`,
                        `Aur Karigar Dekhein (${filteredContractors.length - visibleProsLimit} bache)`
                      )}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
            </>
          )}

          {/* 6. FLOW 3: MATERIAL & EQUIPMENT SUPPLIERS (40 Categories + Shop Profiles + "भाव पूछें") */}
          {(marketFlow === 'SUPPLIERS' || materials.length > 0 || supplierProfiles.length > 0) && (() => {
            const linkedWorkSupplySet = selectedSubCategory
              ? new Set(getWorkSupplyIds(selectedSubCategory.id, marketFlow === 'TURNKEY'))
              : new Set<string>();

            const activeSupplySet =
              marketFlow === 'SUPPLIERS'
                ? new Set([selectedSupplyCatId])
                : linkedWorkSupplySet;

            const activeSupplyUserCity = resolveCanonicalCity(currentLocation);
            const matchingSuppliers = supplierProfiles.filter((sp) => {
              if (!showAllSupplierCities && !searchQuery.trim() && activeSupplyUserCity) {
                const spCity = resolveCanonicalCity([sp.city, sp.locality].filter(Boolean).join(' '));
                if (spCity && spCity !== activeSupplyUserCity) return false;
              }
              if (showSavedOnly && !favouriteIds.includes(sp.id)) return false;
              if (searchQuery.trim()) {
                const tradeSyn = searchQuery.toLowerCase();
                const synQuery = /plumb|नल|पाइप/.test(tradeSyn)
                  ? `${searchQuery} sanitary pipe tap cpvc upvc bathroom`
                  : /electri|बिजली|वायर/.test(tradeSyn)
                  ? `${searchQuery} wire switch mcb led lighting`
                  : /carpent|बढ़ई|फर्नीचर|wood/.test(tradeSyn)
                  ? `${searchQuery} plywood mica timber hardware`
                  : /paint|पेंट|पुट्टी/.test(tradeSyn)
                  ? `${searchQuery} paint putty primer distemper`
                  : searchQuery;
                const sc = scoreSearchMatch(synQuery, [sp.name, (sp as any).shopName, sp.locality, sp.city, sp.categoryLabel, sp.itemNames]);
                if (sc <= 0) return false;
              }
              if (marketFlow === 'SUPPLIERS') {
                if (!selectedSupplyCatId || selectedSupplyCatId === 'all' || selectedSupplyCatId === 'general') return true;
                return sp.supplyCategoryId === selectedSupplyCatId || sp.supplyCategoryId === 'general';
              }
              if (linkedWorkSupplySet.size > 0) {
                return linkedWorkSupplySet.has(sp.supplyCategoryId);
              }
              return true;
            });

            const visibleMaterials = materials.filter((m) => {
              if (m.inStock === false) return false;
              if (!showAllSupplierCities && !searchQuery.trim() && activeSupplyUserCity) {
                const matCity = resolveCanonicalCity([m.storeDistance, m.storeName, (m as any).city].filter(Boolean).join(' '));
                if (matCity && matCity !== activeSupplyUserCity) return false;
              }
              if (showSavedOnly && !favouriteIds.includes(m.id)) return false;
              if (marketFlow === 'SUPPLIERS') {
                if (selectedSupplyCatId !== 'all' && selectedSupplyCatId !== 'general' && !matchesSupplyCategory(m, activeSupplySet)) return false;
              } else if (selectedSubCategory || selectedCategory !== 'all') {
                if (linkedWorkSupplySet.size > 0 && m.supplyCategoryId) {
                  if (!linkedWorkSupplySet.has(m.supplyCategoryId)) return false;
                } else {
                  const rawMatCat = String(m.category || 'general').toLowerCase();
                  if (rawMatCat !== 'general') {
                    const targetCat = selectedSubCategory?.canonicalTradeId || selectedCategory;
                    const normSel = normalizeTradeCategory(targetCat);
                    const matCat = normalizeTradeCategory(rawMatCat);
                    if (matCat !== normSel) return false;
                  }
                }
              } else if (selectedMainCategory !== 'all') {
                const rawMatCat = String(m.category || 'general').toLowerCase();
                if (rawMatCat !== 'general') {
                  const allowed = getMainCategoryById(selectedMainCategory, ALL_SERVICE_CATEGORIES).subcategories.map((s) => s.canonicalTradeId);
                  const matCat = normalizeTradeCategory(rawMatCat);
                  if (!allowed.includes(matCat)) return false;
                }
              }
              if (searchQuery.trim()) {
                const tradeSyn = searchQuery.toLowerCase();
                const synQuery = /plumb|नल|पाइप/.test(tradeSyn)
                  ? `${searchQuery} sanitary pipe tap cpvc upvc`
                  : /electri|बिजली|वायर/.test(tradeSyn)
                  ? `${searchQuery} wire switch mcb led`
                  : /carpent|बढ़ई|फर्नीचर|wood/.test(tradeSyn)
                  ? `${searchQuery} plywood mica timber`
                  : /paint|पेंट|पुट्टी/.test(tradeSyn)
                  ? `${searchQuery} paint putty primer`
                  : searchQuery;
                return scoreSearchMatch(synQuery, [m.name, m.brand, m.storeName, m.category, m.sku]) > 0;
              }
              return true;
            });

            const selectedSupplyCatObj = getSupplyCategory(selectedSupplyCatId);
            const totalSupplyCategories = visibleSupplyGroups.reduce((sum, g) => sum + g.items.length, 0);

            return (
              <View style={{ marginTop: 22 }}>
                <View style={styles.prosHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.prosSectionTitle, { color: themeColors.text }]}>
                      {marketFlow === 'SUPPLIERS'
                        ? tr(
                            `🏪 सामग्री सप्लायर (${matchingSuppliers.length} स्टोर)`,
                            `🏪 Suppliers (${matchingSuppliers.length} Stores)`,
                            `🏪 Suppliers (${matchingSuppliers.length} Stores)`
                          )
                        : tr(
                            '🏪 जुड़े हुए मटेरियल सप्लायर',
                            '🏪 Linked Suppliers',
                            '🏪 Jude Hue Suppliers'
                          )}
                    </Text>
                    <Text style={[styles.prosSectionSub, { color: themeColors.textMuted }]}>
                      {tr(
                        `${totalSupplyCategories} श्रेणियाँ • ${matchingSuppliers.length} स्टोर • ${visibleMaterials.length} आइटम`,
                        `${totalSupplyCategories} categories • ${matchingSuppliers.length} stores • ${visibleMaterials.length} items`,
                        `${totalSupplyCategories} categories • ${matchingSuppliers.length} stores • ${visibleMaterials.length} items`
                      )}
                    </Text>
                  </View>
                </View>

                {marketFlow === 'SUPPLIERS' && (
                  <SupplyCategoryPicker
                    value={selectedSupplyCatId}
                    onChange={setSelectedSupplyCatId}
                    isEn={language === 'en'}
                    language={language}
                    groups={visibleSupplyGroups}
                  />
                )}

                {marketFlow === 'SUPPLIERS' && matchingSuppliers.length === 0 && visibleMaterials.length === 0 && (
                  <View style={[styles.emptyCard, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
                    <Ionicons name="storefront-outline" size={32} color={themeColors.verified} />
                    <Text style={[styles.emptyTitle, { color: themeColors.text }]}>
                      {selectedSupplyCatObj ? (language === 'en' ? selectedSupplyCatObj.nameEn : selectedSupplyCatObj.nameHi) : 'सप्लायर श्रेणी'}
                    </Text>
                    <Text style={[styles.emptySub, { color: themeColors.textMuted }]}>
                      {!showAllSupplierCities && activeSupplyUserCity && supplierProfiles.length > 0
                        ? tr('इस शहर में अभी कोई स्टोर सूचीबद्ध नहीं। नीचे बटन से अन्य शहरों के सप्लायर देख सकते हैं या नया स्टोर रजिस्टर करें।', 'No suppliers matched this city yet. Toggle Show All Cities below to view pan-India stores.', 'Is city me abhi stores kam hain.')
                        : tr('इस श्रेणी में नए स्थानीय स्टोर जुड़ रहे हैं। "पार्टनर बनें" में सप्लायर दुकान रजिस्टर करें।', 'Suppliers are joining this category.', 'Is category me stores jud rahe hain.')}
                    </Text>
                    {!showAllSupplierCities && activeSupplyUserCity && (
                      <TouchableOpacity
                        style={{ marginTop: 8, backgroundColor: '#0F766E', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 }}
                        onPress={() => setShowAllSupplierCities(true)}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                          {tr('सभी शहरों के सप्लायर देखें', 'Show All Cities Suppliers', 'All Cities Suppliers Dekhein')}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.resetBtn, { backgroundColor: '#0F766E' }]}
                      onPress={() => {
                        const sc = getSupplierCategoryById(selectedSupplyCatId);
                        setQuoteMaterialItem({
                          id: `ask_${selectedSupplyCatId}`,
                          name: (language === 'hi' ? sc?.nameHi : sc?.nameEn) || 'Material / Supply',
                          brand: '',
                          category: sc?.legacyCategory || 'general',
                          supplyCategoryId: selectedSupplyCatId,
                          mrp: 0,
                          sellingPrice: 0,
                          quoteOnly: true,
                          unit: tr('मात्रा अनुसार', 'Per Quantity', 'Per Quantity'),
                          bulkOffer: '',
                          storeName: 'SETU Local Supplier Network',
                          storeDistance: currentLocation.split('•')[0].trim(),
                          inStock: true,
                          image: '',
                        });
                      }}
                    >
                      <Text style={styles.resetBtnText}>
                        {tr('सीधे स्थानीय सप्लायर से भाव पूछें', 'Ask Quote from Local Suppliers', 'Local Suppliers se Rate Poochen')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Supplier Store Profiles List */}
                {matchingSuppliers.length > 0 && (
                  <View style={{ marginBottom: 14, gap: 8 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: themeColors.text }}>
                      🏬 {tr(`सप्लायर दुकानें (${matchingSuppliers.length})`, `Supplier Stores (${matchingSuppliers.length})`, `Supplier Stores (${matchingSuppliers.length})`)}
                    </Text>
                    <View style={proCols > 1 ? styles.prosGridContainer : undefined}>
                      {matchingSuppliers.map((shop) => (
                        <TouchableOpacity
                          key={shop.id}
                          onPress={() => {
                            setQuoteCityText(currentLocation.split('•')[0].trim());
                            setSelectedSupplierShop(shop);
                          }}
                          activeOpacity={0.85}
                          style={[
                            {
                              backgroundColor: isDark ? themeColors.surface : '#F0FDFA',
                              borderWidth: 1.5,
                              borderColor: isDark ? 'rgba(45, 212, 191, 0.25)' : '#99F6E4',
                              borderRadius: 16,
                              padding: 14,
                              marginBottom: 8,
                            },
                            proCols > 1 ? { width: proCardWidth as any, marginBottom: 0 } : undefined,
                          ]}
                        >
                          <Text style={{ fontSize: 14, fontWeight: '900', color: isDark ? '#5EEAD4' : '#115E59' }}>
                            🏪 {shop.name}
                          </Text>
                          <Text style={{ fontSize: 11.5, color: themeColors.textMuted, marginTop: 3 }}>
                            📍 {shop.locality}, {shop.city} • {shop.supplyCategoryNameHi || shop.categoryLabel}
                          </Text>
                          <Text style={{ fontSize: 12, color: themeColors.text, fontWeight: '700', marginTop: 5 }} numberOfLines={2}>
                            {tr('उपलब्ध सामान', 'Available Items', 'Available Items')}: {(shop.itemNames || []).map((nm: string) => langSafe(nm)).join(', ')} ({(shop.itemNames || []).length} {tr('आइटम', 'items', 'items')})
                          </Text>
                          <Text style={{ fontSize: 11.5, color: themeColors.verified, fontWeight: '800', marginTop: 6 }}>
                            {tr('सप्लायर प्रोफाइल खोलें व सामान का भाव पूछें', 'Open Store Profile & Request Quote', 'Store Profile Kholein & Quote Maangein')}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {visibleMaterials.length > 0 && (
                  <View>
                    <View style={proCols > 1 ? styles.prosGridContainer : undefined}>
                      {visibleMaterials.slice(0, visibleMaterialsLimit).map((item) => (
                        <View
                          key={item.id}
                          style={proCols > 1 ? { width: proCardWidth as any } : undefined}
                        >
                          <MaterialCard
                            item={item}
                            language={language}
                            isFavourite={favouriteIds.includes(item.id)}
                            onToggleFavourite={(mat) => handleToggleFavourite('MATERIAL', mat.id)}
                            cartQty={supplyCart.find((c) => c.material.id === item.id)?.qty || 0}
                            onPressCard={(mat) => {
                              const matchedShop =
                                supplierProfiles.find(
                                  (s) =>
                                    s.id === mat.supplierId ||
                                    s.id === mat.vendorId ||
                                    (s as any).customId === mat.supplierId ||
                                    s.name === mat.storeName
                                ) ||
                                ({
                                  id: mat.supplierId || mat.vendorId || mat.id,
                                  vendorId: mat.vendorId || mat.supplierId,
                                  name: mat.storeName || mat.brand || 'SETU Supplier',
                                  city: (mat as any).city || currentLocation.split('•')[0].trim(),
                                  locality: (mat as any).locality || mat.storeDistance || '',
                                  categoryLabel: mat.category || 'Building Materials',
                                  supplyCategoryId: mat.supplyCategoryId || 'general',
                                  itemNames: [mat.name],
                                } as any);
                              setQuoteCityText(currentLocation.split('•')[0].trim());
                              setSelectedSupplierShop(matchedShop);
                            }}
                            onAddToCart={(mat) => {
                              handleAddSupplyCartItem(mat, 1);
                            }}
                          />
                        </View>
                      ))}
                    </View>
                    {visibleMaterials.length > visibleMaterialsLimit && (
                      <View style={{ alignItems: 'center', marginTop: 10 }}>
                        <TouchableOpacity
                          style={{ backgroundColor: '#0F766E', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 }}
                          onPress={() => setVisibleMaterialsLimit((prev) => prev + 24)}
                          activeOpacity={0.85}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                            {tr(
                              `और सामग्री देखें (${visibleMaterials.length - visibleMaterialsLimit} शेष)`,
                              `Show More Items (${visibleMaterials.length - visibleMaterialsLimit} left)`,
                              `Aur Items Dekhein (${visibleMaterials.length - visibleMaterialsLimit})`
                            )}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })()}

          {/* Saved Non-Confirmed Quotation & Rate Inquiry Requests */}
          {savedRequests.length > 0 && (
            <View
              style={{
                marginTop: 18,
                backgroundColor: '#FFFBEB',
                borderWidth: 1,
                borderColor: '#FDE68A',
                borderRadius: 12,
                padding: 12,
                gap: 6,
              }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#92400E' }}>
                📋 आपके भेजे गए कोटेशन और भाव पूछताछ अनुरोध ({savedRequests.length}) — पुष्ट बुकिंग नहीं
              </Text>
              {savedRequests.slice(0, 6).map((req) => (
                <View
                  key={req.id}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 8,
                    padding: 8,
                    borderWidth: 1,
                    borderColor: '#FEF3C7',
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0F172A' }}>
                    • {req.workType}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                    स्थिति: {req.status === 'REQUESTED' ? 'अनुरोध भेजा गया (पुष्टि लंबित)' : req.status} • 📍 {req.location}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Responsive Platform Footer & Policy Dialogs */}
          <AppFooter
            language={language}
            onOpenWorkWithUs={onOpenWorkWithUs || (() => {})}
            onOpenRates={() => setShowRateSurveyModal(true)}
          />
        </View>
        </View>
      </ScrollView>

      {/* Floating SETU AI FAB (Desktop Website only — mobile already has sticky SETU AI tab so footer stays clear) */}
      {isTabletOrDesktop &&
        !isSetuModalOpen &&
        !isQuickModalOpen &&
        !showRateSurveyModal &&
        !showPostTaskModal &&
        !showCategoryModal &&
        !selectedMegaContract &&
        !selectedContractorForDetail &&
        !selectedContractorForBooking &&
        !selectedSupplierShop &&
        !quoteMaterialItem && (
          <TouchableOpacity
            style={[
              styles.floatingAIFab,
              {
                bottom: isDesktop ? 24 : 20,
                right: 24,
              },
            ]}
            onPress={() => {
              setSetuInitialPrompt('');
              setShowSetuAI(true);
            }}
            activeOpacity={0.88}
            accessibilityLabel="SETU AI"
          >
            <Ionicons name="sparkles" size={16} color="#FBBF24" />
            <Text style={styles.floatingFabLabel}>SETU</Text>
            <View
              style={[
                styles.floatingFabBadgePulse,
                Platform.OS === 'web' ? ({ animation: 'setuPulseDot 1.8s ease-in-out infinite' } as any) : null,
              ]}
            />
          </TouchableOpacity>
        )}

      {/* MODALS */}
      {/* 0. Unified SETU Master Artisan Chat & In-Photo Designer */}
      <SetuAIStudioModal
        visible={Boolean(isSetuModalOpen && !isLocationPickerOpen)}
        onClose={() => {
          setShowSetuAI(false);
          setSetuInitialPrompt('');
          if (showEstimatorDirectly && onCloseEstimatorDirectly) {
            onCloseEstimatorDirectly();
          }
        }}
        language={language}
        currentLocation={currentLocation}
        contractors={contractors}
        materials={materials}
        initialPrompt={setuInitialPrompt}
        onBookContractor={(c, prefill) => handleOpenBooking(c, prefill)}
        onFilterCategory={(category) => {
          const normCat = normalizeTradeCategory(category);
          const matchedMain = SERVICE_CATEGORIES.find((m) =>
            m.subcategories.some((s) => s.canonicalTradeId === normCat)
          );
          if (matchedMain) {
            setSelectedMainCategory(matchedMain.id);
            const matchedSub = matchedMain.subcategories.find((s) => s.canonicalTradeId === normCat) || null;
            setSelectedSubCategory(matchedSub);
          } else {
            setSelectedMainCategory('all');
            setSelectedSubCategory(null);
          }
          setSelectedCategory(category);
          setSelectedNeed('ALL');
          setTimeout(() => {
            scrollViewRef.current?.scrollTo({ y: Math.max(0, prosSectionY - 10), animated: true });
          }, 180);
        }}
        onOpenBudgetJobPost={(prefill) => {
          if (prefill?.category) {
            const normCat = normalizeTradeCategory(prefill.category);
            setSelectedCategory(normCat);
            for (const m of SERVICE_CATEGORIES) {
              const s = m.subcategories.find((sub) => sub.canonicalTradeId === normCat);
              if (s) {
                setSelectedMainCategory(m.id);
                setSelectedSubCategory(s);
                break;
              }
            }
          }
          scrollViewRef.current?.scrollTo({ y: Math.max(0, prosSectionY - 10), animated: true });
          showAppToast(
            tr('पसंदीदा प्रोफाइल्स तैयार हैं', 'Verified Pros Ready Below', 'Matching Profiles Taiyar Hain'),
            tr('प्रोफ़ाइल कार्ड से सीधे बुक करें या 15m Quick सेवा चुनें।', 'Book directly from profile cards or pick Quick 15m.', 'Profile card se Book karein.'),
            'info'
          );
        }}
        onOpenLocationPicker={onOpenLocationPicker}
        onOpen3DVideoStudio={onOpen3DVideoStudio}
        onOpenPartnerRegistration={onOpenWorkWithUs}
        currentUser={currentUser}
        onRequestLogin={onRequestLogin}
      />

      {/* 1. Contractor Detail Profile Modal */}
      {selectedContractorForDetail && (
        <ContractorDetailModal
          visible={!!selectedContractorForDetail}
          contractor={selectedContractorForDetail}
          onClose={handleCloseContractorDetail}
          onBookPress={(c) => {
            handleCloseContractorDetail();
            handleOpenBooking(c);
          }}
          onCallPress={handleCall}
          isCompared={compareIds.includes(selectedContractorForDetail.id)}
          onToggleCompare={handleToggleCompare}
          onOpenChat={(c) => {
            if (!ApiService.getAuthToken()) {
              showAppAlert('लॉगिन आवश्यक', 'चैट शुरू करने के लिए कृपया लॉगिन करें।');
              return;
            }
            setChatTarget({ scopeType: 'BOOKING', scopeId: `inquiry_${c.id}`, peerName: c.name });
          }}
        />
      )}

      {/* 2. Direct Escrow Advance Booking Modal */}
      {selectedContractorForBooking && (
        <BookingModal
          key={`${selectedContractorForBooking.id}_${bookingPrefill?.mode || 'default'}_${bookingPrefill?.includeMaterials ? 'mat' : 'nomat'}_${bookingPrefill?.initialLaborEstimate || 0}_${bookingPrefill?.initialMaterialEstimate || 0}`}
          visible={!!selectedContractorForBooking}
          contractor={selectedContractorForBooking}
          onClose={handleCloseBooking}
          onConfirmBooking={handleBookingConfirmed}
          language={language}
          currentLocation={currentLocation}
          initialMode={bookingPrefill?.mode || 'दिहाड़ी'}
          initialIncludeMaterials={Boolean(bookingPrefill?.includeMaterials)}
          initialDescription={bookingPrefill?.description || ''}
          initialLaborEstimate={bookingPrefill?.initialLaborEstimate || 0}
          initialMaterialEstimate={bookingPrefill?.initialMaterialEstimate || 0}
        />
      )}

      {/* All-India Fair Rate Benchmarks Survey Modal */}
      <RateSurveyModal
        visible={showRateSurveyModal}
        onClose={() => setShowRateSurveyModal(false)}
        language={language}
      />

      {/* 4. SETU Express Quick SOS Service Modal */}
      <QuickServiceModal
        visible={isQuickModalOpen}
        contractors={contractors}
        currentLocation={currentLocation}
        language={language}
        onClose={() => {
          setShowQuickModal(false);
          if (onCloseQuickModalDirectly) onCloseQuickModalDirectly();
        }}
        onDispatchConfirmed={handleQuickDispatch}
        onPostOpenJob={(service) => {
          setShowQuickModal(false);
          if (onCloseQuickModalDirectly) onCloseQuickModalDirectly();
          setSelectedCategory(service.category || 'all');
          scrollViewRef.current?.scrollTo({ y: Math.max(0, prosSectionY - 10), animated: true });
          showAppToast(
            tr('संबंधित कारीगर दिखाए गए', 'Matching Specialists Filtered', 'Category Pros Dikha Rahe Hain'),
            tr('आप किसी भी प्रोफाइल कार्ड से सीधे बुक कर सकते हैं।', 'Hire directly from any profile card below.', 'Profile card se book karein.'),
            'info'
          );
        }}
      />

      {/* 5. Turnkey Mega Contract Modal */}
      {selectedMegaContract && (
        <MegaContractModal
          visible={!!selectedMegaContract}
          contract={selectedMegaContract}
          onClose={() => setSelectedMegaContract(null)}
          onRequestConsultation={(c: MegaContract) => {
            setSelectedMegaContract(null);
            showAppAlert(
              language === 'en' ? 'Consultation Scheduled' : 'कंसल्टेशन बुक हुआ',
              language === 'en'
                ? `SETU Chief Engineer will connect within 24 hours.`
                : `"${c.title}" के लिए SETU इंजीनियर 24 घंटे में संपर्क करेंगे।`
            );
          }}
        />
      )}

      {/* 7. Post Custom Job & Budget Full-Page View (#/post_job) */}
      <FullPageOverlay
        visible={showPostTaskModal}
        onRequestClose={() => setShowPostTaskModal(false)}
        backgroundColor={themeColors.bg}
        zIndex={1300}
      >
        <View style={{ flex: 1, maxWidth: 820, width: '100%', alignSelf: 'center', backgroundColor: themeColors.surface, borderRadius: 0 }}>
          {/* Animated Live Completion Progress Bar */}
          {(() => {
            const pct = Math.min(
              100,
              Math.round(
                ((postTaskTitle.trim().length >= 5 ? 1 : 0) +
                  (Number(postTaskBudget) > 0 ? 1 : 0) +
                  (postTaskAddress.trim().length > 0 ? 1 : 0)) /
                  3 *
                  100
              ) || 25
            );
            return (
              <View style={{ height: 4, backgroundColor: themeColors.surfaceAlt, width: '100%' }}>
                <View
                  style={{
                    height: 4,
                    width: `${pct}%` as any,
                    backgroundColor: themeColors.goldCta,
                    ...(Platform.OS === 'web' ? ({ transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)' } as any) : null),
                  }}
                />
              </View>
            );
          })()}
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
            <View style={styles.postModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: isDark ? 'rgba(34,197,94,0.16)' : '#ECFDF5', alignItems: 'center', justifyContent: 'center' }}>
                  <SetuIcon name="plus" size={18} color={themeColors.verified} />
                </View>
                <Text style={[styles.postModalTitle, { color: themeColors.text }]}>
                  {tr('अपना काम और बजट पोस्ट करें', 'Post Work & Set Budget', 'Apna Kaam aur Budget Post Karein')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowPostTaskModal(false)}
                accessibilityLabel="Close Post Job"
                style={{ padding: 8, borderRadius: 10, backgroundColor: themeColors.surfaceAlt }}
              >
                <SetuIcon name="x" size={20} color={themeColors.text} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.postModalSub, { color: themeColors.textMuted }]}>
              {tr(
                'अपनी जरूरत और बजट बताएं — या माइक से बोलकर 10 सेकंड में फॉर्म भरें:',
                'Describe your work and budget — or speak into SETU AI Assistant to auto-fill:',
                'Apni zaroorat batayein ya SETU AI mic se form auto-fill karein:'
              )}
            </Text>

            <AIVoiceFormAssistant
              formType="post_job"
              language={language}
              onApplyFields={(fields) => {
                if (fields.title) setPostTaskTitle(fields.title);
                else if (fields.description) setPostTaskTitle(fields.description);
                const parsedBudget = Number(fields.budget || 0);
                if (Number.isFinite(parsedBudget) && parsedBudget > 0) {
                  setPostTaskBudget(String(Math.round(parsedBudget)));
                }
                if (fields.address || fields.locality) {
                  setPostTaskAddress([fields.locality, fields.city].filter(Boolean).join(', ') || fields.address || '');
                }
                if (fields.mainCategoryId || fields.subCategoryId) {
                  const matchedMain =
                    SERVICE_CATEGORIES.find((m) => m.id === fields.mainCategoryId) || SERVICE_CATEGORIES[0];
                  if (matchedMain) {
                    const matchedSub =
                      matchedMain.subcategories.find((sub) => sub.id === fields.subCategoryId) ||
                      matchedMain.subcategories[0];
                    setPostMainCatId(matchedMain.id);
                    if (matchedSub) {
                      setPostSubCatId(matchedSub.id);
                      setPostTaskCategory(matchedSub.canonicalTradeId);
                    }
                  }
                } else if (fields.categoryLabel) {
                  const norm = normalizeTradeCategory(fields.categoryLabel);
                  setPostTaskCategory(norm);
                  for (const m of SERVICE_CATEGORIES) {
                    const s = m.subcategories.find((sub) => sub.canonicalTradeId === norm);
                    if (s) {
                      setPostMainCatId(m.id);
                      setPostSubCatId(s.id);
                      break;
                    }
                  }
                }
                setPostJobErrors({});
              }}
            />

            {/* AI Photo Problem Diagnosis -> Confirm / Edit -> Multi-Specialist Quotes & Deal */}
            <AiPhotoProblemDealWidget
              language={language}
              currentLocation={currentLocation}
              contractors={contractors}
              contextCategory={postTaskCategory}
              initialProblemText={postTaskTitle}
              onProblemVerified={({ problemText, category, recommendedBudget }) => {
                setPostTaskTitle(problemText);
                setPostTaskCategory(category);
                if (recommendedBudget > 0 && !postTaskBudget) {
                  setPostTaskBudget(String(recommendedBudget));
                }
                for (const m of SERVICE_CATEGORIES) {
                  const s = m.subcategories.find((sub) => sub.canonicalTradeId === category);
                  if (s) {
                    setPostMainCatId(m.id);
                    setPostSubCatId(s.id);
                    break;
                  }
                }
                setPostJobErrors({});
              }}
              onDealAccepted={(opt, verifiedProblem) => {
                setShowPostTaskModal(false);
                if (opt.specialist) {
                  handleOpenBooking(opt.specialist, {
                    mode: 'ठेका',
                    initialLaborEstimate: opt.estimatedAmount,
                    description: `${verifiedProblem} (${opt.tierLabel})`,
                  });
                } else {
                  setPostTaskTitle(verifiedProblem);
                  setPostTaskBudget(String(opt.estimatedAmount));
                  void handlePostTaskSubmit({
                    titleOverride: verifiedProblem,
                    budgetOverride: opt.estimatedAmount,
                  });
                }
              }}
            />

            {/* Work Title */}
            <Text style={[styles.inputFieldLabel, { color: themeColors.text }]}>
              {tr('काम का विवरण (क्या करवाना है?)', 'Work Description (What needs to be done?)', 'Kaam ka Vivaran')}{' '}
              <Text style={{ color: themeColors.danger, fontWeight: '900' }}>*</Text>
            </Text>
            <TextInput
              style={[
                styles.postTextInput,
                { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
                postJobErrors.title && { borderColor: themeColors.danger, borderWidth: 1.5 },
              ]}
              placeholder={tr(
                'उदा. बेडरूम में 2 अलमारी के हैंडल और 1 नया लॉक लगाना है',
                'e.g. Install 2 wardrobe handles and 1 main door lock in bedroom',
                'Jaise: Bedroom me 2 almirah handles aur 1 lock lagwana hai'
              )}
              placeholderTextColor={themeColors.textMuted}
              value={postTaskTitle}
              onChangeText={(v) => {
                setPostTaskTitle(v);
                if (postJobErrors.title) setPostJobErrors((p) => ({ ...p, title: '' }));
              }}
              multiline
            />
            {postJobErrors.title ? (
              <Text style={{ color: themeColors.danger, fontSize: 12, fontWeight: '600', marginTop: 6, marginBottom: 12 }}>
                {postJobErrors.title}
              </Text>
            ) : null}

            {/* 2-Level Cascading Work Category Dropdowns */}
            <View style={{ marginBottom: 4 }}>
              <CascadingCategoryDropdowns
                selectedMainId={postMainCatId}
                selectedSubId={postSubCatId}
                customWorkText={postCustomWork}
                categories={visibleCustomerSkillCategories}
                language={language}
                onChangeMain={(main, defaultSub) => {
                  setPostMainCatId(main.id);
                  setPostSubCatId(defaultSub.id);
                  setPostTaskCategory(defaultSub.canonicalTradeId);
                }}
                onChangeSub={(sub) => {
                  setPostSubCatId(sub.id);
                  setPostTaskCategory(sub.canonicalTradeId);
                }}
                onChangeCustomWork={setPostCustomWork}
              />
            </View>

            {/* Site Location */}
            <Text style={[styles.inputFieldLabel, { color: themeColors.text }]}>
              {tr('कार्य स्थल का इलाका / पता:', 'Site Locality / Address:', 'Site Location / Address:')}
            </Text>
            <TextInput
              style={[
                styles.postTextInput,
                { minHeight: 40, backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
              ]}
              placeholder={currentLocation.split('•')[0].trim() || 'MP Nagar, Bhopal'}
              placeholderTextColor={themeColors.textMuted}
              value={postTaskAddress}
              onChangeText={setPostTaskAddress}
            />

            {/* Budget Offer */}
            <Text style={[styles.inputFieldLabel, { color: themeColors.text }]}>
              {tr('आपका अनुमानित बजट ऑफर (₹ कुल लेबर)', 'Estimated Budget Offer (₹ Total)', 'Aapka Estimated Budget (₹)')}{' '}
              <Text style={{ color: themeColors.danger, fontWeight: '900' }}>*</Text>
            </Text>
            <View
              style={[
                styles.budgetInputRow,
                { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder },
                postJobErrors.budget && { borderColor: themeColors.danger, borderWidth: 1.5 },
              ]}
            >
              <Text style={[styles.budgetCurrency, { color: themeColors.verified }]}>₹</Text>
              <TextInput
                style={[styles.budgetInput, { color: themeColors.text }]}
                placeholder="1500"
                placeholderTextColor={themeColors.textMuted}
                keyboardType="numeric"
                value={postTaskBudget}
                onChangeText={(v) => {
                  setPostTaskBudget(v.replace(/[^0-9]/g, ''));
                  if (postJobErrors.budget) setPostJobErrors((p) => ({ ...p, budget: '' }));
                }}
              />
              <Text style={[styles.budgetUnit, { color: themeColors.textMuted }]}>{tr('कुल बजट', 'Total Budget', 'Total Budget')}</Text>
            </View>
            {postJobErrors.budget ? (
              <Text style={{ color: themeColors.danger, fontSize: 12, fontWeight: '600', marginTop: 6, marginBottom: 12 }}>
                {postJobErrors.budget}
              </Text>
            ) : null}

            <View
              style={[
                styles.postNoticeBox,
                {
                  backgroundColor: isDark ? 'rgba(34,197,94,0.12)' : '#F0FDF4',
                  borderColor: isDark ? 'rgba(74,222,128,0.3)' : '#BBF7D0',
                },
              ]}
            >
              <SetuIcon name="shield-check" size={15} color={themeColors.verified} />
              <Text style={[styles.postNoticeText, isDark ? { color: '#86EFAC' } : null]}>
                {tr(
                  '100% फ्री पोस्टिंग: कोई अग्रिम शुल्क नहीं। कारीगर के काम पूरा करने पर ही भुगतान होगा।',
                  '100% Free to post: Zero upfront fee. Pay only upon satisfactory completion.',
                  '100% Free job post: Koi advance fee nahi. Kaam poora hone par payment.'
                )}
              </Text>
            </View>

            <TouchableOpacity style={[styles.submitPostJobBtn, { backgroundColor: '#EAB308', minHeight: 48 }]} onPress={() => void handlePostTaskSubmit()} activeOpacity={0.85}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <Text style={[styles.submitPostJobBtnText, { color: '#111827', fontWeight: '900' }]}>
                  {tr('जॉब पोस्ट करें (कारीगरों को अलर्ट भेजें)', 'Broadcast Job to Pros', 'Job Post Karein (Pros ko Alert)')}
                </Text>
                <SetuIcon name="arrow-right" size={15} color="#111827" />
              </View>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </FullPageOverlay>

      {/* 8. Supplier Store Profile Modal (Responsive Portal Dialog) */}
      <PortalDialogBackdrop
        visible={Boolean(selectedSupplierShop)}
        onClose={() => setSelectedSupplierShop(null)}
        maxWidth={560}
      >
        <View style={[styles.postModalCard, { width: '100%', maxHeight: '100%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.postModalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.postModalTitle}>
                    🏪 {selectedSupplierShop?.name}
                  </Text>
                  <Text style={styles.postModalSub}>
                    📍 {selectedSupplierShop?.locality}, {selectedSupplierShop?.city} • {selectedSupplierShop?.supplyCategoryNameHi || selectedSupplierShop?.categoryLabel}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedSupplierShop(null)}>
                  <Ionicons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 12.5, color: '#334155', marginBottom: 10 }}>
                {tr('उपलब्ध श्रेणी सामग्री:', 'Available Supply Items:', 'Available Items:')} {selectedSupplierShop?.description}
              </Text>

              {Boolean((selectedSupplierShop as any)?.tradeRateSpec) && (
                <View style={{ backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', borderRadius: 10, padding: 10, marginBottom: 10, gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#115E59' }}>
                    📋 {tr('सप्लायर प्रोफाइल एवं कोटेशन विवरण', 'Supplier Profile & Quote Details', 'Supplier Profile & Quote Details')}
                  </Text>
                  {Boolean((selectedSupplierShop as any).tradeRateSpec.entityType) && (
                    <Text style={{ fontSize: 11.5, color: '#0F172A' }}>
                      {tr('प्रतिष्ठान प्रकार:', 'Store Type:', 'Store Type:')} {(selectedSupplierShop as any).tradeRateSpec.entityType}
                    </Text>
                  )}
                  {Boolean((selectedSupplierShop as any).tradeRateSpec.quotationMethod) && (
                    <Text style={{ fontSize: 11.5, color: '#0F172A' }}>
                      {tr('बिलिंग / कोटेशन:', 'Billing / Quote:', 'Billing / Quote:')} {(selectedSupplierShop as any).tradeRateSpec.quotationMethod}
                    </Text>
                  )}
                  {Boolean((selectedSupplierShop as any).tradeRateSpec.deliveryRadiusKm) && (
                    <Text style={{ fontSize: 11.5, color: '#0F172A' }}>
                      {tr('डिलीवरी दायरा:', 'Delivery Radius:', 'Delivery Radius:')} {(selectedSupplierShop as any).tradeRateSpec.deliveryRadiusKm}
                    </Text>
                  )}
                </View>
              )}

              <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#0F172A', marginBottom: 8 }}>
                {tr('दुकान के उपलब्ध सामान व दर स्थिति:', 'Store Inventory & Rates:', 'Dukaan Ka Samaan & Rates:')}
              </Text>
              {(selectedSupplierShop
                ? materials.filter(
                    (m) =>
                      m.vendorId === selectedSupplierShop.id ||
                      ((selectedSupplierShop as any).vendorId && m.vendorId === (selectedSupplierShop as any).vendorId) ||
                      m.storeName === selectedSupplierShop.name
                  )
                : []
              ).map((mat) => (
                <View
                  key={mat.id}
                  style={{
                    backgroundColor: '#F8FAFC',
                    borderRadius: 10,
                    padding: 10,
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
                    marginBottom: 8,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#0F172A' }}>{mat.name}</Text>
                    <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                      {mat.quoteOnly || Number(mat.sellingPrice) <= 0 ? tr('दर: भाव पूछें', 'Ask Quote', 'Bhav Poochen') : `₹${mat.sellingPrice}`} • {mat.unit}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={{ backgroundColor: '#0F766E', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
                    onPress={() => {
                      const shopName = selectedSupplierShop?.name;
                      setSelectedSupplierShop(null);
                      setQuoteQtyText('10');
                      setQuoteCityText(currentLocation.split('•')[0].trim());
                      setQuoteNoteText('');
                      setQuoteMaterialItem({ ...mat, storeName: shopName || mat.storeName });
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>{tr('भाव पूछें', 'Ask Rate', 'Rate Poochen')}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
        </View>
      </PortalDialogBackdrop>

      {/* 9. Material & Equipment Quotation Request Modal (Responsive Portal Dialog) */}
      <PortalDialogBackdrop
        visible={Boolean(quoteMaterialItem)}
        onClose={() => setQuoteMaterialItem(null)}
        maxWidth={540}
      >
        <View style={[styles.postModalCard, { width: '100%', maxHeight: '100%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.postModalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.postModalTitle}>
                    💬 {tr('सामान का भाव पूछें', 'Request Material Quote', 'Samaan Ka Rate Poochen')}
                  </Text>
                  <Text style={styles.postModalSub}>
                    {quoteMaterialItem?.name} • 🏪 {quoteMaterialItem?.storeName}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setQuoteMaterialItem(null)}>
                  <Ionicons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>

              <Text style={styles.inputFieldLabel}>{tr('अनुमानित मात्रा', 'Estimated Quantity', 'Quantity')} ({quoteMaterialItem?.unit || tr('इकाई', 'Unit', 'Unit')}):</Text>
              <TextInput
                style={[styles.postTextInput, { minHeight: 40 }]}
                value={quoteQtyText}
                onChangeText={setQuoteQtyText}
                placeholder={tr('जैसे: 20 बोरी / 500 kg / 2 ट्रॉली', 'e.g. 20 bags / 500 kg', 'Jaise: 20 bori / 500 kg')}
              />

              <Text style={styles.inputFieldLabel}>{tr('डिलीवरी शहर व इलाका:', 'Delivery City & Locality:', 'Delivery City & Locality:')}</Text>
              <TextInput
                style={[styles.postTextInput, { minHeight: 40 }]}
                value={quoteCityText}
                onChangeText={setQuoteCityText}
                placeholder={currentLocation.split('•')[0].trim() || tr('शहर / इलाका', 'City / Locality', 'City / Locality')}
              />

              <Text style={styles.inputFieldLabel}>{tr('ब्रांड या गुणवत्ता आवश्यकता (वैकल्पिक):', 'Brand or Quality Requirement (Optional):', 'Brand ya Quality Requirement (Optional):')}</Text>
              <TextInput
                style={[styles.postTextInput, { minHeight: 60 }]}
                value={quoteNoteText}
                onChangeText={setQuoteNoteText}
                placeholder={tr('उदा. डिलीवरी भाड़ा अलग या शामिल, कौन सा ब्रांड आदि', 'e.g. Delivery included/excluded, preferred brand', 'Jaise: delivery charge, preferred brand')}
                multiline
              />

              <TouchableOpacity
                style={[styles.submitPostJobBtn, { backgroundColor: '#0F766E' }]}
                onPress={async () => {
                  if (!quoteMaterialItem) return;
                  const targetItem = quoteMaterialItem;
                  const cityVal = quoteCityText.trim() || currentLocation.split('•')[0].trim() || 'भोपाल';
                  const qtyVal = quoteQtyText.trim() || 'तय मात्रा';
                  const priceLabel = Number(targetItem.sellingPrice) > 0
                    ? `₹${targetItem.sellingPrice}/${targetItem.unit}`
                    : 'भाव पूछें';
                  const ok = await onNewBookingCreated({
                    id: 'mat_q_' + Date.now(),
                    contractorId: targetItem.vendorId || 'supplier',
                    contractorName: targetItem.storeName || 'SETU सप्लायर',
                    category: targetItem.category || 'general',
                    isQuoteRequest: true,
                    status: 'REQUESTED',
                    bookingMode: 'भाव_पूछें',
                    workType: `भाव पूछताछ (${targetItem.name} • मात्रा: ${qtyVal})`,
                    totalLaborAmount: 0,
                    finalMaterialAmount: Number(targetItem.sellingPrice) || 0,
                    workAddress: cityVal,
                    description: `${targetItem.name} — ${priceLabel} | मात्रा: ${qtyVal} | नोट: ${quoteNoteText.trim() || 'ताज़ा मंडी भाव बताएं'}`,
                    date: new Date().toLocaleDateString('hi-IN'),
                  });
                  setQuoteMaterialItem(null);
                  if (ok === false) return;
                  showAppAlert(
                    tr('✅ भाव अनुरोध भेजा गया!', '✅ Rate Inquiry Sent!', '✅ Rate Inquiry Bheji Gayi!'),
                    tr(
                      `"${targetItem.name}" के ताज़ा भाव के लिए ${targetItem.storeName} को कोटेशन अनुरोध भेज दिया गया है।`,
                      `Rate inquiry sent to ${targetItem.storeName}.`,
                      `"${targetItem.name}" ke rate ke liye ${targetItem.storeName} ko inquiry bhej di gayi hai.`
                    )
                  );
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.submitPostJobBtnText}>
                  {tr('भाव अनुरोध भेजें (पुष्टि नहीं)', 'Send Rate Inquiry', 'Rate Inquiry Bhejein')}
                </Text>
              </TouchableOpacity>
            </ScrollView>
        </View>
      </PortalDialogBackdrop>

      {/* 10. Category Picker Full-Page View (#/category deep link) */}
      <FullPageOverlay
        visible={showCategoryModal}
        onRequestClose={() => setShowCategoryModal(false)}
        backgroundColor="#F8FAFC"
        zIndex={1300}
      >
        <View style={{ flex: 1, maxWidth: 820, width: '100%', alignSelf: 'center', backgroundColor: '#FFFFFF' }}>
          <View style={[styles.postModalHeader, { padding: 16, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }]}>
            <Text style={styles.postModalTitle}>
              {tr('सभी कार्य श्रेणियाँ चुनें', 'Browse All Categories', 'Sabhi Categories Chuno')}
            </Text>
            <TouchableOpacity
              onPress={() => setShowCategoryModal(false)}
              accessibilityLabel="Close category picker"
              style={{ padding: 8, borderRadius: 10, backgroundColor: '#F1F5F9' }}
            >
              <SetuIcon name="x" size={20} color="#0F172A" />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
            <CascadingCategoryDropdowns
              selectedMainId={selectedMainCategory !== 'all' ? selectedMainCategory : visibleCustomerSkillCategories[0].id}
              selectedSubId={selectedSubCategory?.id || visibleCustomerSkillCategories[0].subcategories[0].id}
              categories={marketFlow === 'TURNKEY' ? visibleCustomerTurnkeyCategories : visibleCustomerSkillCategories}
              language={language}
              onChangeMain={(main, defaultSub) => {
                setSelectedMainCategory(main.id);
                setSelectedSubCategory(defaultSub);
                setSelectedCategory(defaultSub.canonicalTradeId);
                setSelectedNeed('ALL');
              }}
              onChangeSub={(sub) => {
                setSelectedSubCategory(sub);
                setSelectedCategory(sub.canonicalTradeId);
                setShowCategoryModal(false);
              }}
            />
          </ScrollView>
        </View>
      </FullPageOverlay>

      {/* P3 Customer Experience Modals: Side-by-Side Compare, Multi-Bid Jobs, Supply Quote Cart & Chat */}
      <CompareProsModal
        visible={showCompareModal}
        contractors={contractors.filter((c) => compareIds.includes(c.id))}
        onClose={() => setShowCompareModal(false)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onClear={() => {
          setCompareIds([]);
          setShowCompareModal(false);
        }}
        onBookContractor={(c) => handleOpenBooking(c)}
        language={language}
      />

      <JobBidsModal
        visible={showJobBidsModal}
        onClose={() => setShowJobBidsModal(false)}
        currentLocation={currentLocation}
        currentUser={currentUser}
        language={language}
        initialTab={isTurnkeyUser ? jobBidsInitialTab : 'OPEN_JOBS'}
        initialPostKind={jobBidsInitialKind}
        canCreateJob={isTurnkeyUser}
        onJobAwarded={() => onRefreshBookings?.()}
        onRequestLogin={onRequestLogin}
      />

      <SupplyCartModal
        visible={showSupplyCartModal || showCartDirectly}
        onClose={() => {
          setShowSupplyCartModal(false);
          onCloseCartDirectly?.();
        }}
        cartItems={supplyCart}
        onUpdateQty={(materialId, qty) => {
          setSupplyCart((prev) => {
            const next = prev.map((x) => (x.material.id === materialId ? { ...x, qty } : x));
            safeLocalSet('setu_supply_cart', JSON.stringify(next));
            return next;
          });
        }}
        onRemoveItem={(materialId) => {
          setSupplyCart((prev) => {
            const next = prev.filter((x) => x.material.id !== materialId);
            safeLocalSet('setu_supply_cart', JSON.stringify(next));
            return next;
          });
        }}
        onClearCart={() => {
          setSupplyCart([]);
          safeLocalSet('setu_supply_cart', JSON.stringify([]));
        }}
        currentLocation={currentLocation}
        currentUser={currentUser}
        language={language}
        onRequestLogin={onRequestLogin}
        onOpenChat={(orderId, storeName) => {
          setShowSupplyCartModal(false);
          setChatTarget({ scopeType: 'ORDER', scopeId: orderId, peerName: storeName });
        }}
      />

      <PartnerChatModal
        visible={Boolean(chatTarget)}
        scopeType={chatTarget?.scopeType || 'BOOKING'}
        scopeId={chatTarget?.scopeId || ''}
        peerName={chatTarget?.peerName || 'SETU Partner'}
        onClose={() => setChatTarget(null)}
        language={language}
        currentUser={currentUser}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  heroSplitRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 16,
    marginBottom: 14,
  },
  topDiscoveryCardDesktop: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  categoriesSectionDesktop: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
    paddingVertical: 10,
  },
  categoryPillsDesktopWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  dualStripRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
    marginBottom: 14,
  },
  marketIndexSectionDesktop: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  marketIndexGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: 10,
  },
  prosGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    alignItems: 'stretch',
  },
  searchSection: {
    backgroundColor: COLORS.cardBg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  // 3D Hero Brand Spotlight Styles
  heroSpotlightCard: {
    backgroundColor: '#0B1120',
    marginHorizontal: 10,
    marginTop: 10,
    marginBottom: 8,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 122, 0, 0.35)',
    ...Platform.select({
      web: {
        boxShadow: '0 8px 24px -4px rgba(0, 0, 0, 0.4), 0 0 16px rgba(255, 122, 0, 0.15)',
      },
      default: {
        shadowColor: '#FF7A00',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 6,
      },
    }),
  },
  heroSpotlightContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroLogo3DContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 1.5,
    borderColor: '#FF7A00',
    ...Platform.select({
      web: {
        boxShadow: '0 0 12px rgba(255, 122, 0, 0.5)',
      },
    }),
  },
  heroLogo3DImg: {
    width: '100%',
    height: '100%',
  },
  heroSpotlightTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  heroSpotlightSub: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 2,
    lineHeight: 14,
  },
  heroLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
    gap: 4,
  },
  heroLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22C55E',
  },
  heroLiveText: {
    color: '#22C55E',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
  },
  heroMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  heroMetricText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  heroMetricDivider: {
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },

  // Top Discovery Search Box & Locality
  topDiscoveryCard: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  mainSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  mainSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
  },
  mainMicBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
  },
  mainMicBtnActive: {
    backgroundColor: '#FEE2E2',
  },
  locAndActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 8,
  },
  localityPickerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  localityPickerText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  findProsBtn: {
    backgroundColor: '#1E40AF',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  findProsBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  // Categories Section
  categoriesSection: {
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  categoryPillsScroll: {
    paddingHorizontal: 12,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      web: {
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
      },
    }),
  },
  categoryPillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)',
      },
      default: {
        elevation: 3,
      },
    }),
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  categoryPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  subCategoryBar: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 2,
    gap: 7,
  },
  subCategoryPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  subCategoryPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  // Clean AI Assist Strip
  aiAssistStrip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
  },
  aiAssistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    borderWidth: 1.5,
    borderColor: '#DDD6FE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(124, 58, 237, 0.08)',
      },
      default: {
        elevation: 2,
      },
    }),
  },
  aiSparkleBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiAssistBtnTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#3730A3',
  },
  aiAssistBtnSub: {
    fontSize: 10,
    color: '#6366F1',
    fontWeight: '600',
    marginTop: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  voiceButton: {
    padding: 3,
  },
  // 📹 HERO BANNER: AI उस्ताद वीडियो कॉल & 3D स्टूडियो
  aiHeroBannerWrap: {
    paddingHorizontal: 12,
    marginTop: 10,
    marginBottom: 6,
  },
  aiHeroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  aiHeroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  liveCallPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  liveCallRedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
  },
  liveCallPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  aiFreeTag: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  aiFreeTagText: {
    color: '#10B981',
    fontSize: 9.5,
    fontWeight: '800',
  },
  aiHeroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  aiHeroTextWrap: {
    flex: 1,
  },
  aiHeroTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    lineHeight: 18,
  },
  aiHeroSubtitle: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
    lineHeight: 14,
  },
  aiHeroIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 3,
  },
  aiHeroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  aiStartCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  aiStartCallBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  ai3dStudioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
    borderWidth: 1,
    borderColor: '#475569',
  },
  ai3dStudioPillText: {
    color: '#C4B5FD',
    fontSize: 10.5,
    fontWeight: '800',
  },
  // 🤖 AI TRENDING SECTION & CLEAN MODE TABS
  aiTrendingSection: {
    paddingHorizontal: 12,
    marginTop: 10,
    marginBottom: 8,
  },
  aiTrendingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  aiTrendingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aiSparkleIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiTrendingTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1E293B',
  },
  askAiPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  askAiPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#4F46E5',
  },
  aiChipsScroll: {
    gap: 8,
  },
  aiTrendingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  aiTrendingCardText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
  },
  aiCardArrow: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  aiCardArrowText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#4F46E5',
  },
  cleanModeTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginVertical: 8,
    gap: 6,
  },
  cleanModeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 5,
  },
  cleanModeTabActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  cleanModeTabActiveRed: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  cleanModeTabText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
  },
  cleanModeTabTextActive: {
    color: '#FFFFFF',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  prosSection: {
    paddingHorizontal: 12,
    marginTop: 10,
    paddingBottom: 24,
  },
  prosHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  prosSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  prosSectionSub: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 8,
  },
  emptySub: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 3,
    marginBottom: 12,
  },
  resetBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  resetBtnText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  rateSurveyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  surveyIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rateSurveyTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  surveyTag: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  surveyTagText: {
    color: COLORS.primary,
    fontSize: 8.5,
    fontWeight: '800',
  },
  rateSurveySub: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  areaLiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 7,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  areaLiveLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  areaLiveText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
  },
  changeLocBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
  },
  changeLocBtnText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  voiceAssistantStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 10,
    gap: 8,
  },
  voiceAiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderRadius: 18,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 6,
  },
  micPulseDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceAiText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  quickVoiceSuggestions: {
    gap: 6,
    alignItems: 'center',
  },
  quickVoiceChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  quickVoiceChipActive: {
    backgroundColor: COLORS.primaryLight,
    borderColor: COLORS.primary,
  },
  quickVoiceChipText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  quickVoiceChipTextActive: {
    color: COLORS.primaryDark,
  },
  storiesSection: {
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 8,
  },
  storiesContainer: {
    paddingHorizontal: 12,
    gap: 12,
    alignItems: 'center',
  },
  storyBubble: {
    alignItems: 'center',
    width: 60,
  },
  storyRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2.2,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
    backgroundColor: '#FFFFFF',
  },
  storyCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
    textAlign: 'center',
  },
  voiceButtonActive: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
  },
  voiceAiPillListening: {
    backgroundColor: '#EF4444',
  },
  micPulseDotActive: {
    backgroundColor: '#FFFFFF',
  },
  voiceOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  voiceModalBox: {
    width: '90%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  voiceOrbWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  voicePulseRing: {
    position: 'absolute',
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
  },
  voiceOrb: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  voiceModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  voiceModalSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 14,
  },
  transcriptCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    minHeight: 60,
    justifyContent: 'center',
    marginBottom: 16,
  },
  transcriptText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
    textAlign: 'center',
  },
  voiceDoneBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  voiceDoneBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  mainScrollContent: {
    paddingBottom: 120,
  },
  floatingAIFab: {
    position: 'absolute',
    bottom: 20,
    right: 14,
    paddingHorizontal: 13,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 99,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  floatingFabLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  floatingFabBadgePulse: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  // Post a Job Strip
  postJobBannerStrip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F8FAFC',
  },
  postJobBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1.5,
    borderColor: '#86EFAC',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  postJobIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  postJobTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#065F46',
  },
  postJobFreeTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  postJobFreeTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#15803D',
  },
  postJobSub: {
    fontSize: 10,
    color: '#047857',
    marginTop: 1,
  },
  // Regional Material & Labor Market Index
  marketIndexSection: {
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  marketIndexHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 14,
    marginBottom: 6,
  },
  marketIndexTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  marketIndexSub: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  marketIndexScroll: {
    paddingHorizontal: 12,
    gap: 8,
  },
  marketIndexCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    padding: 10,
    width: 175,
  },
  marketIndexTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  marketIndexItemTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#78350F',
    flex: 1,
  },
  marketTrendBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    marginLeft: 4,
  },
  trendUp: {
    backgroundColor: '#FEE2E2',
  },
  trendDown: {
    backgroundColor: '#DCFCE7',
  },
  trendStable: {
    backgroundColor: '#F1F5F9',
  },
  marketTrendText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  trendUpText: {
    color: '#DC2626',
  },
  trendDownText: {
    color: '#16A34A',
  },
  trendStableText: {
    color: '#64748B',
  },
  marketPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    marginTop: 2,
  },
  marketPriceVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#92400E',
  },
  marketPriceUnit: {
    fontSize: 9.5,
    color: '#B45309',
    fontWeight: '600',
  },
  marketSourceText: {
    fontSize: 8.5,
    color: '#A16207',
    marginTop: 4,
  },
  // Post Task Modal Styles
  postModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  postModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: '90%',
  },
  postModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  postModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  postModalSub: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 12,
    lineHeight: 15,
  },
  inputFieldLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
    marginTop: 8,
  },
  postTextInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    fontSize: 12,
    minHeight: 55,
    textAlignVertical: 'top',
  },
  categorySelectRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catSelectPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  catSelectPillActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  catSelectText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  catSelectTextActive: {
    color: '#FFFFFF',
  },
  budgetInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  budgetCurrency: {
    fontSize: 14,
    fontWeight: '800',
    color: '#059669',
    marginRight: 4,
  },
  budgetInput: {
    flex: 1,
    height: 38,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  budgetUnit: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  postNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 8,
    padding: 8,
    marginTop: 12,
  },
  postNoticeText: {
    fontSize: 10,
    color: '#15803D',
    fontWeight: '600',
    flex: 1,
  },
  submitPostJobBtn: {
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 10,
  },
  submitPostJobBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
