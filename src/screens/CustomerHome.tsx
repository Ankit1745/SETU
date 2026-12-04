import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  Platform,
  Linking,
  Image,
  Pressable,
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
import { Language, TRANSLATIONS } from '../i18n/translations';
import { getSetuLogo } from '../constants/logos';
import { useResponsive } from '../hooks/useResponsive';
import { normalizeTradeCategory } from '../data/tradeRateConfig';
import {
  SERVICE_CATEGORIES,
  PROJECT_SERVICE_CATEGORIES,
  ALL_SERVICE_CATEGORIES,
  SUPPLIER_STORE_CATEGORIES,
  ServiceSubcategoryItem,
  getMainCategoryById,
  getSupplierCategoryById,
} from '../data/serviceCatalog';
import { SupplyCategoryPicker } from '../components/SupplyCategoryPicker';
import { WorkSupplyList } from '../components/WorkSupplyList';
import { getWorkSupplyIds, matchesSupplyCategory, getSupplyCategory, supplyGroups } from '../data/supplyCatalog';
import { CascadingCategoryDropdowns } from '../components/CascadingCategoryDropdowns';
import { HorizontalScrollChips } from '../components/HorizontalScrollChips';
import { AppFooter } from '../components/AppFooter';
import { pushBackHandler } from '../utils/webBackHandler';
import { isContractorQuickEligible, doesContractorServeLocation, resolveCanonicalCity } from '../utils/contractorMatching';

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
}) => {
  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;
  const t = TRANSLATIONS[language];
  const {
    width,
    isTabletOrDesktop,
    isSplitDesktop,
    isDesktop,
    horizontalPadding,
    shellStyle,
    getModalStyles,
  } = useResponsive();
  const proCols = width >= 1180 ? 3 : width >= 720 ? 2 : 1;
  const proCardWidth = proCols === 3 ? '32.2%' : proCols === 2 ? '48.8%' : '100%';
  const postModalResponsive = getModalStyles({ maxWidth: 620 });

  const [searchQuery, setSearchQuery] = useState('');
  const [marketFlow, setMarketFlow] = useState<'SERVICES' | 'TURNKEY' | 'SUPPLIERS'>('SERVICES');
  const [selectedSupplyCatId, setSelectedSupplyCatId] = useState<string>('civil');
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

  // Phase P3: Search History, Filters, Sort, Compare Tray, Favourites, Supply Cart, Bids & Scoped Chat
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = safeLocalGet('setu_recent_searches');
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  });
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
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

  // Custom Job Posting (Task & Budget Posting)
  const [showPostTaskModal, setShowPostTaskModal] = useState(() => {
    if (hasExplicitHomeHash) return initialHomeHash.includes('post_job');
    return safeSessionGet('setu_home_active_modal') === 'post_job';
  });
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
  const [postTaskTitle, setPostTaskTitle] = useState('');
  const [postTaskBudget, setPostTaskBudget] = useState('');
  const [postTaskAddress, setPostTaskAddress] = useState('');
  const [postMainCatId, setPostMainCatId] = useState<string>('construction');
  const [postSubCatId, setPostSubCatId] = useState<string>('const_carpenter_new');
  const [postCustomWork, setPostCustomWork] = useState<string>('');
  const [postTaskCategory, setPostTaskCategory] = useState<string>('carpenter');
  const scrollViewRef = React.useRef<any>(null);
  const [prosSectionY, setProsSectionY] = useState<number>(0);

  const handlePostTaskSubmit = async () => {
    const budgetNum = Number(postTaskBudget.trim());
    const finalSiteAddr = (postTaskAddress.trim() || currentLocation.split('•')[0].trim() || 'भोपाल');
    const customLabel = postCustomWork.trim();
    if (postTaskTitle.trim().length < 5) {
      showAppAlert(
        language === 'en' ? 'Mandatory Work Description (*)' : 'काम का विवरण अनिवार्य (*)',
        language === 'en' ? 'Please describe the work needed (at least 5 characters).' : 'कृपया कम से कम 5 अक्षरों में स्पष्ट लिखें कि क्या काम करवाना है।'
      );
      return;
    }
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
      showAppAlert(
        language === 'en' ? 'Mandatory Budget (*)' : 'बजट राशि अनिवार्य (*)',
        language === 'en' ? 'Please enter a valid positive budget (> 0).' : 'कृपया वैध धनात्मक अनुमानित बजट (₹ > 0) अवश्य लिखें।'
      );
      return;
    }
    const newJob = {
      id: 'jr_' + Date.now(),
      contractorId: 'open_market',
      contractorName: 'ओपन कस्टम जॉब',
      category: postTaskCategory,
      mainCategory: postMainCatId,
      subCategory: postSubCatId,
      bookingMode: 'भाव_पूछें',
      workType: customLabel ? `${customLabel} — ${postTaskTitle.trim()}` : postTaskTitle.trim(),
      hiringType: 'ओपन कस्टम जॉब (Budget Offer)',
      customerName: 'सत्यापित ग्राहक',
      location: finalSiteAddr,
      workAddress: finalSiteAddr,
      budgetOffer: Math.round(budgetNum),
      totalLaborAmount: Math.round(budgetNum),
      description: `ग्राहक द्वारा पोस्ट किया गया ओपन टास्क (${finalSiteAddr})। बजट: ₹${Math.round(budgetNum)}`,
      date: 'तत्काल / आज ही',
      status: 'PENDING',
    };
    const postedOk = await onNewBookingCreated(newJob);
    if (postedOk === false) return;
    setShowPostTaskModal(false);
    setPostTaskTitle('');
    setPostTaskBudget('');
    setPostTaskAddress('');
    setPostCustomWork('');
    showAppAlert(
      language === 'en' ? '🎉 Job Posted Successfully!' : '🎉 आपका काम लाइव हो गया!',
      language === 'en'
        ? `Nearby contractors alerted for "${newJob.workType}" with budget ₹${newJob.budgetOffer}.`
        : `"${newJob.workType}" के लिए पास के कारीगरों को अलर्ट भेज दिया गया है। वे आपके बजट (₹${newJob.budgetOffer}) पर जल्द संपर्क करेंगे।`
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
      setShowPostTaskModal(!isRoot && h.includes('post_job'));
      setShowCategoryModal(!isRoot && h.includes('category'));
      if (isRoot) {
        setShowQuickModal(false);
        setShowSetuAI(false);
      }
    };
    window.addEventListener('hashchange', syncHomeHash);
    return () => window.removeEventListener('hashchange', syncHomeHash);
  }, []);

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

  // Dynamic filter for contractors across Flow 1 (Skilled) & Flow 2 (Turnkey)
  const filteredContractors = contractors.filter((c) => {
    const cat = c.category || 'general';
    const normProCat = normalizeTradeCategory(cat);
    const isTurnkeyPro =
      c.partnerTier === 'TURNKEY_CONTRACTOR' ||
      normProCat === 'turnkey_builder' ||
      cat === 'project_contract';

    if (!doesContractorServeLocation(c, currentLocation)) return false;

    if (marketFlow === 'TURNKEY') {
      if (!isTurnkeyPro) return false;
    } else if (marketFlow === 'SERVICES') {
      if (selectedTierFilter === 'TURNKEY_CONTRACTOR' && !isTurnkeyPro) return false;
      if (selectedTierFilter === 'SKILLED_WORKER' && isTurnkeyPro) return false;
      if (selectedTierFilter === 'QUICK_LIVE' && !isContractorQuickEligible(c, currentLocation)) return false;
    }
    // 1. Need filter
    if (selectedNeed === 'QUICK' && !isContractorQuickEligible(c, currentLocation)) return false;
    if (
      selectedNeed === 'CONSTRUCTION' &&
      !['carpenter', 'mason', 'painter', 'electrician', 'plumber', 'tiling', 'false_ceiling', 'welder', 'aluminium_upvc', 'waterproofing', 'ac_repair', 'labor'].includes(normProCat)
    ) {
      return false;
    }
    if (
      selectedNeed === 'WEDDING' &&
      !['wedding_tent', 'caterer', 'wedding_photo', 'wedding_makeup'].includes(normProCat)
    ) {
      return false;
    }
    if (selectedNeed === 'MATERIALS' && (!c.recommendedMaterials || c.recommendedMaterials.length === 0)) return false;

    // 2. Cascading Main Category / Subcategory / Trade filter
    if (selectedSubCategory) {
      if (c.subCategory) {
        if (c.subCategory !== selectedSubCategory.id) return false;
      } else if (normProCat !== selectedSubCategory.canonicalTradeId) {
        return false;
      }
    } else if (selectedMainCategory !== 'all') {
      const activePool = marketFlow === 'TURNKEY' ? PROJECT_SERVICE_CATEGORIES : SERVICE_CATEGORIES;
      const mainObj = getMainCategoryById(selectedMainCategory, activePool);
      const allowedCanonicals = mainObj.subcategories.map((s) => s.canonicalTradeId);
      const matchesMainField = c.mainCategory === selectedMainCategory;
      const matchesCanonical = allowedCanonicals.includes(normProCat);
      if (!matchesMainField && !matchesCanonical) return false;
    } else if (selectedCategory !== 'all') {
      const catNorm = normalizeTradeCategory(selectedCategory);
      if (normProCat !== catNorm) return false;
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
        c.bio,
        c.subCategory,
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
    <View style={[styles.container, isTabletOrDesktop && { backgroundColor: '#EFF3F8' }]}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.mainScrollContent,
          isTabletOrDesktop && { paddingHorizontal: horizontalPadding, paddingTop: 14, paddingBottom: 48 },
        ]}
      >
        <View style={shellStyle}>
          {/* Hero Row: 3D Spotlight + Search Card side-by-side on Desktop */}
          <View style={isSplitDesktop ? styles.heroSplitRow : undefined}>
            {/* 🌟 3D HERO BRAND SPOTLIGHT CARD */}
            <View
              style={[
                styles.heroSpotlightCard,
                isTabletOrDesktop && { marginHorizontal: 0, marginTop: 0, marginBottom: isSplitDesktop ? 0 : 12 },
                isSplitDesktop && { flex: 1.05, justifyContent: 'space-between', padding: 18 },
              ]}
            >
              <View style={styles.heroSpotlightContent}>
                <View style={styles.heroLogo3DContainer}>
                  <Image source={logoSource} style={styles.heroLogo3DImg} resizeMode="cover" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.heroSpotlightTitle}>
                      {language === 'hi' ? 'सेतु • विश्वसनीय साथी' : 'SETU • Trusted Network'}
                    </Text>
                    <View style={styles.heroLiveBadge}>
                      <View style={styles.heroLiveDot} />
                      <Text style={styles.heroLiveText}>15m LIVE</Text>
                    </View>
                  </View>
                  <Text style={styles.heroSpotlightSub}>
                    {language === 'hi'
                      ? 'स्मार्ट होम नेटवर्क: 15 मिनट में सत्यापित कारीगर • पारदर्शी मानक दरें'
                      : 'Verified Smart Home Network: 15-min Pros • Transparent Standard Rates'}
                  </Text>
                </View>
              </View>

              {/* Quick Metrics & Trust Badges Strip */}
              <View style={styles.heroMetricsStrip}>
                <View style={styles.heroMetricItem}>
                  <Ionicons name="shield-checkmark" size={13} color="#22C55E" />
                  <Text style={styles.heroMetricText}>
                    {language === 'hi' ? 'आधार सत्यापित' : 'Aadhaar Verified'}
                  </Text>
                </View>
                <View style={styles.heroMetricDivider} />
                <View style={styles.heroMetricItem}>
                  <Ionicons name="flash" size={13} color="#EA580C" />
                  <Text style={styles.heroMetricText}>
                    {language === 'hi' ? '15m एक्सप्रेस' : '15m Express'}
                  </Text>
                </View>
                <View style={styles.heroMetricDivider} />
                <View style={styles.heroMetricItem}>
                  <Ionicons name="lock-closed" size={12} color="#0284C7" />
                  <Text style={styles.heroMetricText}>
                    {language === 'hi' ? 'एस्क्रो सुरक्षित' : 'Escrow Safe'}
                  </Text>
                </View>
              </View>
            </View>

            {/* 1. TOP DISCOVERY & SEARCH CARD */}
            <View
              style={[
                styles.topDiscoveryCard,
                isTabletOrDesktop && styles.topDiscoveryCardDesktop,
                isSplitDesktop && { flex: 1, justifyContent: 'center' },
              ]}
            >
          {/* "क्या काम करवाना है?" Search Input */}
          <View style={styles.mainSearchRow}>
            <Ionicons name="search" size={20} color="#2563EB" />
            <TextInput
              style={styles.mainSearchInput}
              placeholder={language === 'hi' ? 'क्या काम करवाना है? (बढ़ई, प्लंबर, plambar, नल, पुट्टी...)' : 'What work do you need? (Carpenter, Plumber, Tiles, Pipe repair...)'}
              placeholderTextColor="#94A3B8"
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
              style={[styles.mainMicBtn, isListening && styles.mainMicBtnActive]}
              onPress={handleStartVoiceSearch}
            >
              <MaterialIcons name="mic" size={20} color={isListening ? '#EF4444' : '#2563EB'} />
            </TouchableOpacity>
          </View>

          {(showSearchSuggestions || recentSearches.length > 0) && (
            <View style={{ marginBottom: 8 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
                {recentSearches.map((rs, idx) => (
                  <TouchableOpacity
                    key={`rec_${idx}`}
                    style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14 }}
                    onPress={() => {
                      setSearchQuery(rs);
                      setShowSearchSuggestions(false);
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#1D4ED8' }}>🕘 {rs}</Text>
                  </TouchableOpacity>
                ))}
                {['प्लंबर', 'नल मरम्मत', 'बढ़ई', 'इलेक्ट्रीशियन', 'टाइल्स', 'A-to-Z निर्माण', 'सीमेंट'].map((sug) => (
                  <TouchableOpacity
                    key={`sug_${sug}`}
                    style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14 }}
                    onPress={() => {
                      setSearchQuery(sug);
                      recordSearchTerm(sug);
                      setShowSearchSuggestions(false);
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '600', color: '#334155' }}>🔍 {sug}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Location Selector & Search Action */}
          <View style={styles.locAndActionRow}>
            <TouchableOpacity
              style={styles.localityPickerBtn}
              onPress={onOpenLocationPicker}
              activeOpacity={0.8}
            >
              <Ionicons name="location" size={15} color="#D97706" />
              <Text style={styles.localityPickerText} numberOfLines={1}>
                {currentLocation.split('•')[0].trim() || 'इलाका चुनें (भोपाल)'}
              </Text>
              <Ionicons name="chevron-down" size={14} color="#64748B" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.findProsBtn}
              onPress={() => {
                recordSearchTerm(searchQuery);
                setShowSearchSuggestions(false);
                scrollViewRef.current?.scrollTo({ y: Math.max(0, prosSectionY - 10), animated: true });
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.findProsBtnText}>
                {language === 'hi' ? 'कारीगर खोजें ➔' : 'Find Pros ➔'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* P3 Quick Utility Row: Multi-Bid Job Post, Supply Quote Cart, Saved Favourites */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            <TouchableOpacity
              style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}
              onPress={() => setShowJobBidsModal(true)}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#1D4ED8' }}>
                📢 {tr('मल्टी-बिड जॉब व कोटेशन तुलना', 'Open Jobs & Multi-Bids', 'Open Jobs & Bids')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}
              onPress={() => setShowSupplyCartModal(true)}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#047857' }}>
                🛒 {tr(`सामग्री कार्ट (${supplyCart.reduce((s, i) => s + i.qty, 0)})`, `Supply Cart (${supplyCart.reduce((s, i) => s + i.qty, 0)})`, `Cart (${supplyCart.reduce((s, i) => s + i.qty, 0)})`)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                backgroundColor: showSavedOnly ? '#FFE4E6' : '#F8FAFC',
                borderWidth: 1,
                borderColor: showSavedOnly ? '#F43F5E' : '#CBD5E1',
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 10,
              }}
              onPress={() => setShowSavedOnly((v) => !v)}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: showSavedOnly ? '#BE123C' : '#334155' }}>
                ❤️ {tr(`सहेजे गए (${favouriteIds.length})`, `Saved (${favouriteIds.length})`, `Saved (${favouriteIds.length})`)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
          </View>

        {/* 2. 3-FLOW MARKETPLACE SWITCHER + HOMEPAGE TURNKEY CARD + CASCADING CATEGORIES */}
        <View style={[styles.categoriesSection, isTabletOrDesktop && styles.categoriesSectionDesktop]}>
          {/* Dedicated Homepage Entry Card for Flow 2: End-to-End Turnkey Contracts */}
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
                  🏢 {language === 'en' ? 'End-to-End Turnkey Projects (A-to-Z)' : 'संपूर्ण टर्नकी प्रोजेक्ट (A-to-Z कॉन्ट्रैक्ट)'}
                </Text>
                <View style={{ backgroundColor: '#1E293B', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ color: '#38BDF8', fontSize: 10, fontWeight: '800' }}>
                    {PROJECT_SERVICE_CATEGORIES.length} समूह • {PROJECT_SERVICE_CATEGORIES.reduce((a, g) => a + g.subcategories.length, 0)} प्रोजेक्ट
                  </Text>
                </View>
              </View>
              <Text style={{ color: '#CBD5E1', fontSize: 11.5, lineHeight: 16 }}>
                {language === 'en'
                  ? 'Houses, Interiors, Weddings, Solar, Industrial PEB & Independent Quality Audits / Field Research — full scope & transparent quotes.'
                  : 'भवन निर्माण, इंटीरियर, शादी-इवेंट, सोलर, फैक्ट्री, व थर्ड-पार्टी क्वालिटी ऑडिट / फील्ड रिसर्च प्रोजेक्ट — सर्वे से हैंडओवर तक।'}
              </Text>
            </View>
            <View style={{ backgroundColor: '#F59E0B', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 }}>
              <Text style={{ color: '#0F172A', fontSize: 11.5, fontWeight: '900' }}>
                {language === 'en' ? 'Explore ➔' : 'खोलें ➔'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Primary 3-Flow Tabs */}
          <HorizontalScrollChips containerStyle={{ marginBottom: 10 }}>
            {[
              {
                id: 'SERVICES' as const,
                label: tr(
                  `👷 कारीगर और सेवाएँ (${SERVICE_CATEGORIES.length} श्रेणियाँ)`,
                  `👷 Skills & Services (${SERVICE_CATEGORIES.length})`,
                  `👷 Karigar & Services (${SERVICE_CATEGORIES.length})`
                ),
                color: '#2563EB',
              },
              {
                id: 'TURNKEY' as const,
                label: tr(
                  `🏢 टर्नकी प्रोजेक्ट A-to-Z (${PROJECT_SERVICE_CATEGORIES.length})`,
                  `🏢 Turnkey Projects (${PROJECT_SERVICE_CATEGORIES.length})`,
                  `🏢 Turnkey A-to-Z (${PROJECT_SERVICE_CATEGORIES.length})`
                ),
                color: '#7C3AED',
              },
              {
                id: 'SUPPLIERS' as const,
                label: tr(
                  `🏪 सामग्री सप्लायर (${SUPPLIER_STORE_CATEGORIES.length})`,
                  `🏪 Material Suppliers (${SUPPLIER_STORE_CATEGORIES.length})`,
                  `🏪 Material Suppliers (${SUPPLIER_STORE_CATEGORIES.length})`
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
                    if (tab.id === 'SERVICES') {
                      setSelectedTierFilter('ALL');
                      setSelectedMainCategory('all');
                      setSelectedSubCategory(null);
                      setSelectedCategory('all');
                    } else if (tab.id === 'TURNKEY') {
                      setSelectedTierFilter('TURNKEY_CONTRACTOR');
                      setSelectedMainCategory('all');
                      setSelectedSubCategory(null);
                      setSelectedCategory('all');
                    }
                  }}
                  activeOpacity={0.85}
                  style={{
                    paddingHorizontal: 13,
                    paddingVertical: 8,
                    borderRadius: 999,
                    backgroundColor: active ? tab.color : '#FFFFFF',
                    borderWidth: 1.5,
                    borderColor: active ? tab.color : '#CBD5E1',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : '#1E293B' }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              onPress={() => setShowCategoryModal(true)}
              activeOpacity={0.85}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: '#F1F5F9',
                borderWidth: 1.5,
                borderColor: '#94A3B8',
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Ionicons name="grid-outline" size={13} color="#0F172A" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                {tr('सभी श्रेणियाँ चुनें', 'Category Picker', 'Sabhi Categories')}
              </Text>
            </TouchableOpacity>
          </HorizontalScrollChips>

          {marketFlow !== 'SUPPLIERS' && (() => {
            const activeCatalogList = marketFlow === 'TURNKEY' ? PROJECT_SERVICE_CATEGORIES : SERVICE_CATEGORIES;
            const catList = [
              {
                id: 'all',
                label:
                  language === 'en'
                    ? `🌟 All ${activeCatalogList.length} ${marketFlow === 'TURNKEY' ? 'Project Groups' : 'Categories'}`
                    : `🌟 सभी ${activeCatalogList.length} ${marketFlow === 'TURNKEY' ? 'प्रोजेक्ट समूह' : 'श्रेणियाँ'}`,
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
                label: `${mc.number}. ${language === 'en' ? mc.nameEn : mc.nameHi.split('(')[0].split('-')[0].trim()}`,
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
                            isActive && {
                              backgroundColor: cat.color || '#2563EB',
                              borderColor: cat.color || '#3B82F6',
                            },
                          ]}
                          onPress={cat.action}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.categoryPillText, isActive && styles.categoryPillTextActive]}>
                            {cat.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <HorizontalScrollChips contentContainerStyle={styles.categoryPillsScroll}>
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
                            isActive && {
                              backgroundColor: cat.color || '#2563EB',
                              borderColor: cat.color || '#3B82F6',
                            },
                          ]}
                          onPress={cat.action}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.categoryPillText, isActive && styles.categoryPillTextActive]}>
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
                              isSubActive && { color: '#FFFFFF', fontWeight: '800' },
                            ]}
                          >
                            {language === 'en' ? sub.nameEn : sub.nameHi.split('-')[0].trim()}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </HorizontalScrollChips>
                )}

                {/* Researched India Benchmark Rates, DA Policy & Work-to-Supply Links */}
                {(selectedSubCategory || activeMainObj) && (
                  <View
                    style={{
                      marginTop: 10,
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1.5,
                      borderColor: '#CBD5E1',
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#0F172A' }}>
                      📊 {selectedSubCategory ? (language === 'en' ? selectedSubCategory.nameEn : selectedSubCategory.nameHi) : (language === 'en' ? activeMainObj?.nameEn : activeMainObj?.nameHi)}
                    </Text>
                    {Boolean(selectedSubCategory?.rateRangeHi || activeMainObj?.rateModelSummaryHi) && (
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#0369A1', marginTop: 4 }}>
                        💰 मानक भारतीय दरें: {selectedSubCategory?.rateRangeHi || activeMainObj?.rateModelSummaryHi}
                      </Text>
                    )}
                    {Boolean(selectedSubCategory?.billingBasisHi) && (
                      <Text style={{ fontSize: 12, color: '#334155', marginTop: 3, lineHeight: 17 }}>
                        📏 बिलिंग आधार: {selectedSubCategory?.billingBasisHi}
                      </Text>
                    )}
                    {Boolean(selectedSubCategory?.daNoteHi || activeMainObj?.daPolicyHi) && (
                      <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 3, lineHeight: 16 }}>
                        🚕 शर्तें / TA-DA: {selectedSubCategory?.daNoteHi || activeMainObj?.daPolicyHi}
                      </Text>
                    )}
                    {Boolean(selectedSubCategory?.professionalBioHi) && (
                      <Text style={{ fontSize: 11.5, color: '#0F766E', marginTop: 4, fontWeight: '700' }}>
                        🛠️ {selectedSubCategory?.professionalBioHi}
                      </Text>
                    )}
                    {selectedSubCategory && (
                      <WorkSupplyList
                        ids={getWorkSupplyIds(selectedSubCategory.id, marketFlow === 'TURNKEY')}
                        isEn={language === 'en'}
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

        {/* 3 & 4. UNIFIED AI STUDIO + POST CUSTOM JOB ROW (side-by-side on Desktop) */}
        <View style={isSplitDesktop ? styles.dualStripRow : undefined}>
          {/* 3. SINGLE UNIFIED SETU MASTER ARTISAN AI ENTRY */}
          <View
            style={[
              styles.aiAssistStrip,
              isTabletOrDesktop && { paddingHorizontal: 0, backgroundColor: 'transparent' },
              isSplitDesktop && { flex: 1, paddingVertical: 0 },
            ]}
          >
            <TouchableOpacity
              style={[styles.aiAssistBtn, isSplitDesktop && { height: '100%' }]}
              onPress={() => {
                setSetuInitialPrompt('');
                setShowSetuAI(true);
              }}
              activeOpacity={0.88}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={styles.aiSparkleBadge}>
                  <Ionicons name="sparkles" size={14} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.aiAssistBtnTitle}>
                    {language === 'hi' ? '✨ SETU AI से पूछें (डिज़ाइन, रेट & रिपेयर)' : '✨ Ask SETU AI (Design, Rates & Repairs)'}
                  </Text>
                  <Text style={styles.aiAssistBtnSub} numberOfLines={1}>
                    {language === 'hi' ? 'फोटो भेजें — SETU आपका पूरा काम, बजट और डिज़ाइन संभालेगा' : 'Send photo — SETU handles estimate, design & booking'}
                  </Text>
                </View>
              </View>
              <Ionicons name="arrow-forward-circle" size={22} color="#4F46E5" />
            </TouchableOpacity>
          </View>

          {/* 4. POST A CUSTOM JOB & BUDGET */}
          <View
            style={[
              styles.postJobBannerStrip,
              isTabletOrDesktop && { paddingHorizontal: 0, backgroundColor: 'transparent' },
              isSplitDesktop && { flex: 1, paddingVertical: 0 },
            ]}
          >
            <TouchableOpacity
              style={[styles.postJobBtn, isSplitDesktop && { height: '100%' }]}
              onPress={() => setShowPostTaskModal(true)}
              activeOpacity={0.88}
            >
              <View style={styles.postJobIconWrap}>
                <Ionicons name="create-outline" size={16} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.postJobTitle}>
                    {language === 'hi' ? '📝 अपना काम और बजट पोस्ट करें' : '📝 Post a Job & Name Budget'}
                  </Text>
                  <View style={styles.postJobFreeTag}>
                    <Text style={styles.postJobFreeTagText}>फ्री कोटेशन</Text>
                  </View>
                </View>
                <Text style={styles.postJobSub} numberOfLines={1}>
                  {language === 'hi' ? 'अपनी जरूरत बताएं, पास के कारीगर आपके बजट में संपर्क करेंगे' : 'Post details, nearby contractors will bid within your budget'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#059669" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 5. DAILY CITY MARKET RATE INDEX */}
        <View style={[styles.marketIndexSection, isTabletOrDesktop && styles.marketIndexSectionDesktop]}>
          <View style={styles.marketIndexHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="stats-chart" size={15} color="#D97706" />
              <Text style={styles.marketIndexTitle}>
                {language === 'hi' ? '📊 आज का भोपाल बाजार भाव' : '📊 Today’s Bhopal Market Rates'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowRateSurveyModal(true)}
              style={{ marginTop: 4 }}
            >
              <Text style={[styles.marketIndexSub, { color: '#1D4ED8', fontWeight: '700' }]}>
                {language === 'en' ? 'Rate Index ➔' : 'सभी राज्यों के भाव देखें ➔'}
              </Text>
            </TouchableOpacity>
          </View>

          {isTabletOrDesktop ? (
            <View style={styles.marketIndexGridDesktop}>
              {BHOPAL_MARKET_INDEX.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.marketIndexCard,
                    { width: isDesktop ? '23.8%' : '48.8%' },
                  ]}
                >
                  <View style={styles.marketIndexTop}>
                    <Text style={styles.marketIndexItemTitle} numberOfLines={1}>{item.title}</Text>
                    <View style={[styles.marketTrendBadge, item.trend === 'up' ? styles.trendUp : item.trend === 'down' ? styles.trendDown : styles.trendStable]}>
                      <Text style={[styles.marketTrendText, item.trend === 'up' ? styles.trendUpText : item.trend === 'down' ? styles.trendDownText : styles.trendStableText]}>
                        {item.trend === 'up' ? '▲' : item.trend === 'down' ? '▼' : '●'} {item.changeText}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.marketPriceRow}>
                    <Text style={styles.marketPriceVal}>{item.price}</Text>
                    <Text style={styles.marketPriceUnit}>/ {item.unit}</Text>
                  </View>
                  <Text style={styles.marketSourceText}>📍 {item.verifiedWholesaleMarket}</Text>
                </View>
              ))}
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.marketIndexScroll}>
              {BHOPAL_MARKET_INDEX.map((item) => (
                <View key={item.id} style={styles.marketIndexCard}>
                  <View style={styles.marketIndexTop}>
                    <Text style={styles.marketIndexItemTitle} numberOfLines={1}>{item.title}</Text>
                    <View style={[styles.marketTrendBadge, item.trend === 'up' ? styles.trendUp : item.trend === 'down' ? styles.trendDown : styles.trendStable]}>
                      <Text style={[styles.marketTrendText, item.trend === 'up' ? styles.trendUpText : item.trend === 'down' ? styles.trendDownText : styles.trendStableText]}>
                        {item.trend === 'up' ? '▲' : item.trend === 'down' ? '▼' : '●'} {item.changeText}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.marketPriceRow}>
                    <Text style={styles.marketPriceVal}>{item.price}</Text>
                    <Text style={styles.marketPriceUnit}>/ {item.unit}</Text>
                  </View>
                  <Text style={styles.marketSourceText}>📍 {item.verifiedWholesaleMarket}</Text>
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
          <View style={styles.areaLiveBanner}>
            <View style={styles.areaLiveLeft}>
              <Ionicons name="location" size={14} color={COLORS.secondary} />
              <Text style={styles.areaLiveText} numberOfLines={1}>
                {currentLocation.split('•')[0].trim()}
              </Text>
            </View>
            <TouchableOpacity onPress={onOpenLocationPicker} style={styles.changeLocBtn}>
              <Text style={styles.changeLocBtnText}>
                {language === 'hi' ? 'लोकेशन बदलें ➔' : 'Change ➔'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* 3-Pillar Partner Filter Strip (Easy 1-Tap Switch) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 8 }}
          >
            {[
              { id: 'ALL' as const, label: language === 'en' ? '🌟 All Pros' : '🌟 सभी विशेषज्ञ व कॉन्ट्रैक्टर', color: COLORS.primary },
              { id: 'SKILLED_WORKER' as const, label: language === 'en' ? '👷 Skilled Pros' : '👷 विशेषज्ञ व कारीगर', color: '#0369A1' },
              { id: 'TURNKEY_CONTRACTOR' as const, label: language === 'en' ? '🏢 Turnkey Projects' : '🏢 टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर', color: '#6D28D9' },
              { id: 'QUICK_LIVE' as const, label: language === 'en' ? '⚡ Quick Live Now' : '⚡ तुरंत खाली (Quick)', color: '#059669' },
            ].map((tierTab) => {
              const active = selectedTierFilter === tierTab.id;
              return (
                <TouchableOpacity
                  key={tierTab.id}
                  onPress={() => setSelectedTierFilter(tierTab.id)}
                  activeOpacity={0.85}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor: active ? tierTab.color : '#FFFFFF',
                    borderWidth: 1.5,
                    borderColor: active ? tierTab.color : '#CBD5E1',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '800',
                      color: active ? '#FFFFFF' : '#334155',
                    }}
                  >
                    {tierTab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* P3 Transparent Filter & Sort Bar + Floating Compare Bar */}
          {marketFlow !== 'SUPPLIERS' && (
            <View style={{ marginBottom: 8, gap: 6 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
                {(['ALL', 'दिहाड़ी', 'ठेका', 'भाव_पूछें'] as const).map((rt) => (
                  <TouchableOpacity
                    key={rt}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 16,
                      backgroundColor: selectedRateType === rt ? '#0F172A' : '#F1F5F9',
                    }}
                    onPress={() => setSelectedRateType(rt)}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: selectedRateType === rt ? '#FFFFFF' : '#334155' }}>
                      {rt === 'ALL' ? tr('सभी दरें', 'All Rates', 'All Rates') : rt === 'भाव_पूछें' ? tr('भाव पूछें', 'Ask Quote', 'Bhav Poochen') : rt}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 16,
                    backgroundColor: verifiedOnly ? '#047857' : '#F1F5F9',
                  }}
                  onPress={() => setVerifiedOnly((v) => !v)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: verifiedOnly ? '#FFFFFF' : '#334155' }}>✓ KYC सत्यापित</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 16,
                    backgroundColor: availableTodayOnly ? '#0369A1' : '#F1F5F9',
                  }}
                  onPress={() => setAvailableTodayOnly((v) => !v)}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: availableTodayOnly ? '#FFFFFF' : '#334155' }}>⚡ आज उपलब्ध</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 16,
                    backgroundColor: minRatingFilter >= 4.5 ? '#D97706' : '#F1F5F9',
                  }}
                  onPress={() => setMinRatingFilter((r) => (r >= 4.5 ? 0 : 4.5))}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: minRatingFilter >= 4.5 ? '#FFFFFF' : '#334155' }}>⭐ 4.5+</Text>
                </TouchableOpacity>
                <TextInput
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
                    borderRadius: 14,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                    fontSize: 11,
                    width: 96,
                    color: '#0F172A',
                  }}
                  value={maxPriceFilter}
                  onChangeText={setMaxPriceFilter}
                  keyboardType="numeric"
                  placeholder={tr('अधिकतम ₹', 'Max ₹', 'Max ₹')}
                  placeholderTextColor="#94A3B8"
                />
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748B' }}>{tr('क्रम:', 'Sort:', 'Sort:')}</Text>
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
                      borderColor: sortBy === sOpt.id ? COLORS.primary : '#CBD5E1',
                      backgroundColor: sortBy === sOpt.id ? '#EFF6FF' : '#FFFFFF',
                    }}
                    onPress={() => setSortBy(sOpt.id)}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: sortBy === sOpt.id ? COLORS.primary : '#475569' }}>{sOpt.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {compareIds.length > 0 && (
                <View style={{ backgroundColor: '#1E293B', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800', flex: 1 }}>
                    ⚖️ {compareIds.length}/3 {tr('प्रोफाइल तुलना के लिए चुनी गईं', 'selected for side-by-side comparison', 'selected for compare')}
                  </Text>
                  <TouchableOpacity
                    style={{ backgroundColor: '#3B82F6', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                    onPress={() => setShowCompareModal(true)}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>{tr('तुलना देखें ➔', 'Compare Now ➔', 'Compare ➔')}</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {marketFlow !== 'SUPPLIERS' && (
            <>
          <View style={styles.prosHeaderRow}>
            <View>
              <Text style={styles.prosSectionTitle}>
                {marketFlow === 'TURNKEY' || selectedTierFilter === 'TURNKEY_CONTRACTOR'
                  ? language === 'en'
                    ? 'End-to-End Turnkey Project Contractors (A-to-Z)'
                    : 'संपूर्ण टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर व एजेंसियाँ (A-to-Z)'
                  : t.nearbyTitle}
              </Text>
              <Text style={styles.prosSectionSub}>
                {filteredContractors.length}{' '}
                {marketFlow === 'TURNKEY'
                  ? language === 'en' ? 'turnkey project contractors available' : 'टर्नकी प्रोजेक्ट पार्टनर उपलब्ध'
                  : language === 'hi' ? 'सत्यापित कारीगर / विशेषज्ञ उपलब्ध' : 'Verified pros available'}
              </Text>
            </View>
          </View>

          {filteredContractors.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name={contractors.length === 0 ? 'construct-outline' : 'search-outline'} size={36} color={COLORS.primary} />
              <Text style={styles.emptyTitle}>
                {contractors.length === 0
                  ? (language === 'hi' ? 'आपके क्षेत्र में सत्यापित कारीगर जुड़ रहे हैं' : 'Verified Pros Joining Your Area')
                  : (language === 'hi' ? 'कोई कारीगर नहीं मिला' : 'No Pros Found')}
              </Text>
              <Text style={styles.emptySub}>
                {contractors.length === 0
                  ? (language === 'hi'
                      ? 'अभी अपना काम व बजट पोस्ट करें — पास के सत्यापित कारीगर व पार्टनर तुरंत संपर्क करेंगे।'
                      : 'Post your work & budget now — verified nearby contractors will reach out promptly.')
                  : (language === 'hi'
                      ? 'कृपया सर्च शब्द बदलें या अन्य श्रेणी चुनें।'
                      : 'Please adjust your search or clear filters.')}
              </Text>
              {contractors.length === 0 ? (
                <TouchableOpacity
                  style={styles.resetBtn}
                  onPress={() => setShowPostTaskModal(true)}
                >
                  <Text style={styles.resetBtnText}>
                    {language === 'hi' ? '📝 अपना काम व बजट पोस्ट करें ➔' : '📝 Post Job & Budget ➔'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.resetBtn}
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
                    {language === 'hi' ? 'सभी फिल्टर रीसेट करें' : 'Reset All Filters'}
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
              if (!showAllSupplierCities && activeSupplyUserCity) {
                const spCity = resolveCanonicalCity([sp.city, sp.locality].filter(Boolean).join(' '));
                if (spCity && spCity !== activeSupplyUserCity) return false;
              }
              if (showSavedOnly && !favouriteIds.includes(sp.id)) return false;
              if (searchQuery.trim()) {
                const sc = scoreSearchMatch(searchQuery, [sp.name, sp.locality, sp.city, sp.categoryLabel, sp.itemNames]);
                if (sc <= 0) return false;
              }
              if (marketFlow === 'SUPPLIERS') {
                return sp.supplyCategoryId === selectedSupplyCatId;
              }
              if (linkedWorkSupplySet.size > 0) {
                return linkedWorkSupplySet.has(sp.supplyCategoryId);
              }
              return false;
            });

            const visibleMaterials = materials.filter((m) => {
              if (m.inStock === false) return false;
              if (!showAllSupplierCities && activeSupplyUserCity) {
                const matCity = resolveCanonicalCity([m.storeDistance, m.storeName].filter(Boolean).join(' '));
                if (matCity && matCity !== activeSupplyUserCity) return false;
              }
              if (showSavedOnly && !favouriteIds.includes(m.id)) return false;
              if (marketFlow === 'SUPPLIERS') {
                if (!matchesSupplyCategory(m, activeSupplySet)) return false;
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
                return scoreSearchMatch(searchQuery, [m.name, m.brand, m.storeName, m.category, m.sku]) > 0;
              }
              return true;
            });

            const selectedSupplyCatObj = getSupplyCategory(selectedSupplyCatId);
            const totalSupplyGroups = supplyGroups.length;
            const totalSupplyCategories = supplyGroups.reduce((sum, g) => sum + g.items.length, 0);

            return (
              <View style={{ marginTop: 22 }}>
                <View style={styles.prosHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.prosSectionTitle}>
                      {marketFlow === 'SUPPLIERS'
                        ? tr(
                            `🏪 सामग्री व उपकरण सप्लायर (${totalSupplyGroups} समूह • ${totalSupplyCategories} श्रेणियाँ)`,
                            `🏪 Material & Equipment Suppliers (${totalSupplyCategories} Categories)`,
                            `🏪 Material & Equipment Suppliers (${totalSupplyGroups} Groups • ${totalSupplyCategories} Categories)`
                          )
                        : tr(
                            '🏪 इस काम से जुड़े सप्लायर व कच्चा माल',
                            '🏪 Linked Materials & Supplier Stock',
                            '🏪 Is Kaam Se Jude Suppliers & Samaan'
                          )}
                    </Text>
                    <Text style={styles.prosSectionSub}>
                      {tr(
                        `श्रेणियाँ: ${totalSupplyCategories} • उपलब्ध सप्लायर दुकानें: ${matchingSuppliers.length} • सूचीबद्ध आइटम: ${visibleMaterials.length} (दर न होने पर "भाव पूछें")`,
                        `${totalSupplyCategories} supply categories • ${matchingSuppliers.length} available seller(s) • ${visibleMaterials.length} item(s) ("Ask Rate" when unpriced)`,
                        `${totalSupplyCategories} categories • ${matchingSuppliers.length} available dukaanein • ${visibleMaterials.length} items ("Bhav Puchhein")`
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
                  />
                )}

                {marketFlow === 'SUPPLIERS' && matchingSuppliers.length === 0 && visibleMaterials.length === 0 && (
                  <View style={styles.emptyCard}>
                    <Ionicons name="storefront-outline" size={32} color="#0F766E" />
                    <Text style={styles.emptyTitle}>
                      {selectedSupplyCatObj ? (language === 'en' ? selectedSupplyCatObj.nameEn : selectedSupplyCatObj.nameHi) : 'सप्लायर श्रेणी'}
                    </Text>
                    <Text style={styles.emptySub}>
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
                          {tr('सभी शहरों के सप्लायर देखें ➔', 'Show All Cities Suppliers ➔', 'All Cities Suppliers ➔')}
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.resetBtn, { backgroundColor: '#0F766E' }]}
                      onPress={() => {
                        const sc = getSupplierCategoryById(selectedSupplyCatId);
                        setQuoteMaterialItem({
                          id: `ask_${selectedSupplyCatId}`,
                          name: sc?.nameHi || 'कच्चा माल / उपकरण',
                          brand: '',
                          category: sc?.legacyCategory || 'general',
                          supplyCategoryId: selectedSupplyCatId,
                          mrp: 0,
                          sellingPrice: 0,
                          quoteOnly: true,
                          unit: 'मात्रा अनुसार',
                          bulkOffer: '',
                          storeName: 'SETU स्थानीय सप्लायर नेटवर्क',
                          storeDistance: currentLocation.split('•')[0].trim(),
                          inStock: true,
                          image: '',
                        });
                      }}
                    >
                      <Text style={styles.resetBtnText}>💬 सीधे स्थानीय सप्लायर से भाव पूछें ➔</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Supplier Store Profiles List */}
                {matchingSuppliers.length > 0 && (
                  <View style={{ marginBottom: 14, gap: 8 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A' }}>
                      🏬 सप्लायर दुकानें ({matchingSuppliers.length})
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
                              backgroundColor: '#F0FDFA',
                              borderWidth: 1.5,
                              borderColor: '#99F6E4',
                              borderRadius: 12,
                              padding: 12,
                              marginBottom: 8,
                            },
                            proCols > 1 ? { width: proCardWidth as any, marginBottom: 0 } : undefined,
                          ]}
                        >
                          <Text style={{ fontSize: 14, fontWeight: '900', color: '#115E59' }}>
                            🏪 {shop.name}
                          </Text>
                          <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>
                            📍 {shop.locality}, {shop.city} • {shop.supplyCategoryNameHi || shop.categoryLabel}
                          </Text>
                          <Text style={{ fontSize: 12, color: '#0F172A', fontWeight: '700', marginTop: 5 }} numberOfLines={2}>
                            उपलब्ध सामान: {(shop.itemNames || []).join(', ')} ({(shop.itemNames || []).length} आइटम)
                          </Text>
                          <Text style={{ fontSize: 11.5, color: '#0F766E', fontWeight: '800', marginTop: 6 }}>
                            सप्लायर प्रोफाइल खोलें व सामान का भाव पूछें ➔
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

      {/* ✨ UNIFIED SETU AI FLOATING BUTTON — Hidden whenever SETU Studio or any modal is open */}
      {!isSetuModalOpen &&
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
                right: isTabletOrDesktop ? 24 : 14,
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
            <View style={styles.floatingFabBadgePulse} />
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
          if (prefill?.title) setPostTaskTitle(prefill.title);
          if (prefill?.budget && prefill.budget > 0) setPostTaskBudget(String(prefill.budget));
          if (prefill?.category) {
            const normCat = normalizeTradeCategory(prefill.category);
            setPostTaskCategory(normCat);
            for (const m of SERVICE_CATEGORIES) {
              const s = m.subcategories.find((sub) => sub.canonicalTradeId === normCat);
              if (s) {
                setPostMainCatId(m.id);
                setPostSubCatId(s.id);
                break;
              }
            }
          }
          setShowPostTaskModal(true);
        }}
        onOpenLocationPicker={onOpenLocationPicker}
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
        onPostOpenJob={(service, problem) => {
          setShowQuickModal(false);
          if (onCloseQuickModalDirectly) onCloseQuickModalDirectly();
          setPostTaskCategory(service.category || 'general');
          setPostTaskTitle(`${service.title} — ${problem}`);
          setShowPostTaskModal(true);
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

      {/* 7. Post Custom Job & Budget Modal */}
      <Modal visible={showPostTaskModal} transparent animationType="slide" onRequestClose={() => setShowPostTaskModal(false)}>
        <View style={postModalResponsive.overlayStyle}>
          <View style={[styles.postModalCard, postModalResponsive.containerStyle]}>
            <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.postModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="create" size={18} color="#059669" />
                <Text style={styles.postModalTitle}>
                  {language === 'hi' ? 'अपना काम और बजट पोस्ट करें' : 'Post Work & Set Budget'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowPostTaskModal(false)}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.postModalSub}>
              {language === 'hi' 
                ? 'अपनी जरूरत और बजट बताएं, पास के सत्यापित कारीगर सीधे संपर्क करेंगे:'
                : 'Post your custom requirement & budget for nearby verified pros to bid:'}
            </Text>

            {/* Work Title */}
            <Text style={styles.inputFieldLabel}>
              काम का विवरण (क्या करवाना है?) <Text style={{ color: '#DC2626', fontWeight: '900' }}>* अनिवार्य</Text>
            </Text>
            <TextInput
              style={styles.postTextInput}
              placeholder="उदा. बेडरूम में 2 अलमारी के हैंडल और 1 नया लॉक लगाना है"
              value={postTaskTitle}
              onChangeText={setPostTaskTitle}
              multiline
            />

            {/* 2-Level Cascading Work Category Dropdowns (All 12 Main Categories & Subcategories) */}
            <View style={{ marginBottom: 4 }}>
              <CascadingCategoryDropdowns
                selectedMainId={postMainCatId}
                selectedSubId={postSubCatId}
                customWorkText={postCustomWork}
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
            <Text style={styles.inputFieldLabel}>कार्य स्थल का इलाका / पता:</Text>
            <TextInput
              style={[styles.postTextInput, { minHeight: 38 }]}
              placeholder={currentLocation.split('•')[0].trim() || 'उदा. एमपी नगर, भोपाल'}
              value={postTaskAddress}
              onChangeText={setPostTaskAddress}
            />

            {/* Budget Offer */}
            <Text style={styles.inputFieldLabel}>
              आपका अनुमानित बजट ऑफर (₹ कुल लेबर) <Text style={{ color: '#DC2626', fontWeight: '900' }}>*</Text>
            </Text>
            <View style={styles.budgetInputRow}>
              <Text style={styles.budgetCurrency}>₹</Text>
              <TextInput
                style={styles.budgetInput}
                placeholder="उदा. 800"
                keyboardType="numeric"
                value={postTaskBudget}
                onChangeText={setPostTaskBudget}
              />
              <Text style={styles.budgetUnit}>कुल बजट</Text>
            </View>

            <View style={styles.postNoticeBox}>
              <Ionicons name="shield-checkmark" size={14} color="#059669" />
              <Text style={styles.postNoticeText}>
                {language === 'hi'
                  ? '100% फ्री पोस्टिंग: कोई अग्रिम शुल्क नहीं। कारीगर के काम पूरा करने पर ही भुगतान होगा।'
                  : '100% Free to post: Zero upfront fee. Pay only upon satisfactory completion.'}
              </Text>
            </View>

            <TouchableOpacity style={styles.submitPostJobBtn} onPress={handlePostTaskSubmit} activeOpacity={0.85}>
              <Text style={styles.submitPostJobBtnText}>
                {language === 'hi' ? 'जॉब पोस्ट करें (कारीगरों को अलर्ट भेजें) ➔' : 'Broadcast Job to Pros ➔'}
              </Text>
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 8. Supplier Store Profile Modal (Shows Shop Details, Linked Items & Direct "भाव पूछें") */}
      <Modal
        visible={Boolean(selectedSupplierShop)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedSupplierShop(null)}
      >
        <View style={postModalResponsive.overlayStyle}>
          <View style={[styles.postModalCard, postModalResponsive.containerStyle]}>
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
                उपलब्ध श्रेणी सामग्री: {selectedSupplierShop?.description}
              </Text>

              {Boolean((selectedSupplierShop as any)?.tradeRateSpec) && (
                <View style={{ backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#99F6E4', borderRadius: 10, padding: 10, marginBottom: 10, gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#115E59' }}>
                    📋 सप्लायर प्रोफाइल एवं कोटेशन विवरण
                  </Text>
                  {Boolean((selectedSupplierShop as any).tradeRateSpec.entityType) && (
                    <Text style={{ fontSize: 11.5, color: '#0F172A' }}>
                      प्रतिष्ठान प्रकार: {(selectedSupplierShop as any).tradeRateSpec.entityType}
                    </Text>
                  )}
                  {Boolean((selectedSupplierShop as any).tradeRateSpec.quotationMethod) && (
                    <Text style={{ fontSize: 11.5, color: '#0F172A' }}>
                      बिलिंग / कोटेशन: {(selectedSupplierShop as any).tradeRateSpec.quotationMethod}
                    </Text>
                  )}
                  {Boolean((selectedSupplierShop as any).tradeRateSpec.deliveryRadiusKm) && (
                    <Text style={{ fontSize: 11.5, color: '#0F172A' }}>
                      डिलीवरी दायरा: {(selectedSupplierShop as any).tradeRateSpec.deliveryRadiusKm}
                    </Text>
                  )}
                </View>
              )}

              <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#0F172A', marginBottom: 8 }}>
                दुकान के उपलब्ध सामान व दर स्थिति:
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
                      {mat.quoteOnly || Number(mat.sellingPrice) <= 0 ? 'दर: भाव पूछें' : `₹${mat.sellingPrice}`} • {mat.unit}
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
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>भाव पूछें</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 9. Material & Equipment Quotation Request Modal ("भाव पूछें") */}
      <Modal
        visible={Boolean(quoteMaterialItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setQuoteMaterialItem(null)}
      >
        <View style={postModalResponsive.overlayStyle}>
          <View style={[styles.postModalCard, postModalResponsive.containerStyle]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.postModalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.postModalTitle}>
                    💬 सामान का भाव पूछें
                  </Text>
                  <Text style={styles.postModalSub}>
                    {quoteMaterialItem?.name} • 🏪 {quoteMaterialItem?.storeName}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setQuoteMaterialItem(null)}>
                  <Ionicons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>

              <Text style={styles.inputFieldLabel}>अनुमानित मात्रा ({quoteMaterialItem?.unit || 'इकाई'}):</Text>
              <TextInput
                style={[styles.postTextInput, { minHeight: 40 }]}
                value={quoteQtyText}
                onChangeText={setQuoteQtyText}
                placeholder="जैसे: 20 बोरी / 500 kg / 2 ट्रॉली"
              />

              <Text style={styles.inputFieldLabel}>डिलीवरी शहर व इलाका:</Text>
              <TextInput
                style={[styles.postTextInput, { minHeight: 40 }]}
                value={quoteCityText}
                onChangeText={setQuoteCityText}
                placeholder={currentLocation.split('•')[0].trim() || 'शहर / इलाका'}
              />

              <Text style={styles.inputFieldLabel}>ब्रांड या गुणवत्ता आवश्यकता (वैकल्पिक):</Text>
              <TextInput
                style={[styles.postTextInput, { minHeight: 60 }]}
                value={quoteNoteText}
                onChangeText={setQuoteNoteText}
                placeholder="उदा. डिलीवरी भाड़ा अलग या शामिल, कौन सा ब्रांड आदि"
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
                  {tr('भाव अनुरोध भेजें (पुष्टि नहीं) ➔', 'Send Rate Inquiry ➔', 'Rate Inquiry Bhejein ➔')}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 10. Category Picker Modal (#/category deep link) */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={postModalResponsive.overlayStyle}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowCategoryModal(false)} />
          <View style={[styles.postModalCard, postModalResponsive.containerStyle]}>
            <View style={styles.postModalHeader}>
              <Text style={styles.postModalTitle}>
                {tr('सभी कार्य श्रेणियाँ चुनें', 'Browse All Categories', 'Sabhi Categories Chuno')}
              </Text>
              <TouchableOpacity
                onPress={() => setShowCategoryModal(false)}
                accessibilityLabel="Close category picker"
              >
                <Ionicons name="close" size={22} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <CascadingCategoryDropdowns
                selectedMainId={selectedMainCategory !== 'all' ? selectedMainCategory : SERVICE_CATEGORIES[0].id}
                selectedSubId={selectedSubCategory?.id || SERVICE_CATEGORIES[0].subcategories[0].id}
                categories={marketFlow === 'TURNKEY' ? PROJECT_SERVICE_CATEGORIES : SERVICE_CATEGORIES}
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
        </View>
      </Modal>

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
