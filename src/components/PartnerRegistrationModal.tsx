import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Switch,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { pickImageFromGallery, capturePhotoFromCamera } from '../utils/mediaPicker';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert } from '../utils/appAlert';
import { detectLiveGpsLocation } from '../utils/liveLocation';
import { pushBackHandler } from '../utils/webBackHandler';
import { FullPageOverlay } from './FullPageOverlay';
import { CascadingCategoryDropdowns } from './CascadingCategoryDropdowns';
import { SupplyCategoryPicker } from './SupplyCategoryPicker';
import { AIVoiceFormAssistant, ParsedAiFormFields } from './AIVoiceFormAssistant';
import { SetuIcon } from './SetuIcon';
import {
  CONTRACTOR_ROLE_MODES,
  LEGAL_ENTITY_TYPES,
  SELLER_SCALES,
  getEntityKycRuleForContractor,
  getSellerScaleMeta,
  validatePartnerKycFields,
  ContractorRoleMode,
  LegalEntityType,
  SellerScaleType,
} from '../../shared/kycValidators';
import {
  resolveTurnkeyDomainKey,
  resolveTurnkeyRateProfileId,
  resolveTurnkeyIndustrySync,
} from '../utils/skillMatching';

import {
  resolvePartnerArchetype,
  ARCHETYPE_FORM_SCHEMAS,
} from '../data/partnerFormProfiles';
import {
  PartnerTierType,
  SERVICE_CATEGORIES,
  TURNKEY_ATOZ_CATEGORIES,
  SUPPLIER_STORE_CATEGORIES,
  PROJECT_SERVICE_CATEGORIES,
  TurnkeyProjectCategory,
  MainServiceCategory,
  ServiceSubcategoryItem,
} from '../data/serviceCatalog';
import { findProjectItemById } from '../data/projectCatalog';
import { getTradeRateProfile, ORDERED_15_TRADES } from '../data/tradeRateConfig';
import { useCategoryVisibility } from '../utils/categoryConfigStore';

const EMERGENCY_QUICK_TRADES = new Set(['plumber', 'electrician', 'ac_tech', 'ac_repair', 'carpenter']);

const PARTNER_DRAFT_KEY = 'setu_partner_reg_draft_v1';

interface PartnerRegDraft {
  partnerTier?: PartnerTierType;
  currentStep?: number;
  fullName?: string;
  phone?: string;
  optionalEmail?: string;
  avatarUrl?: string;
  selectedMainCatId?: string;
  selectedSubCatId?: string;
  selectedTurnkeyMainId?: string;
  selectedTurnkeyId?: string;
  selectedExtraServices?: string[];
  roleMode?: ContractorRoleMode;
  legalEntityType?: LegalEntityType;
  sellerScale?: SellerScaleType;
  registrationNumber?: string;
  neededWorkersScope?: string;
  customSkillText?: string;
  vendorCategoryId?: string;
  storeName?: string;
  city?: string;
  locality?: string;
  pinCode?: string;
  includesMaterialSupply?: boolean;
  minProjectBudget?: string;
  experienceYears?: string;
  isTeamThekedar?: boolean;
  teamSize?: string;
  deliveryRadiusKm?: string;
  minFreeDeliveryAmount?: string;
  selectedPrimaryModeId?: string;
  tradeFieldValues?: Record<string, string>;
  dailyRate?: string;
  helperRate?: string;
  thekaRate?: string;
  thekaUnitLabel?: string;
  entityType?: string;
  quotationMethod?: string;
  extraArchetypeFields?: Record<string, string>;
  quickServiceEnabled?: boolean;
  supplierBusinessType?: 'RETAILER' | 'WHOLESALER' | 'MANUFACTURER' | 'DISTRIBUTOR' | 'RENTAL';
  supplierWorkingHours?: string;
  supplierDefaultMoq?: string;
  aadhaarNumber?: string;
  panNumber?: string;
  gstNumber?: string;
  aadhaarPhotoUrl?: string;
  tradeLicenseUrl?: string;
  noCriminalRecord?: boolean;
  acceptedPartnerTerms?: boolean;
  workPhotoTitle?: string;
  workPhotoUrl?: string;
  extraPortfolioPhotos?: { id: string; title: string; imageUrl: string }[];
  accountHolderName?: string;
  bankAccountNumber?: string;
  confirmBankAccount?: string;
  ifscCode?: string;
  upiId?: string;
  workBioText?: string;
}

function readPartnerDraft(): PartnerRegDraft | null {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage?.getItem(PARTNER_DRAFT_KEY) || window.sessionStorage?.getItem(PARTNER_DRAFT_KEY);
      if (raw) return JSON.parse(raw) as PartnerRegDraft;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function clearPartnerDraft(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.removeItem(PARTNER_DRAFT_KEY);
      window.sessionStorage?.removeItem(PARTNER_DRAFT_KEY);
    }
  } catch {
    // ignore
  }
}

interface PartnerRegistrationModalProps {
  visible: boolean;
  initialType?: 'CONTRACTOR' | 'VENDOR';
  initialTier?: PartnerTierType;
  language?: Language;
  onClose: () => void;
  onRegistrationComplete: (
    partnerData: any
  ) => Promise<boolean | { ok: boolean; applicationRefId?: string; setuId?: string }> | boolean | void;
}

export const PartnerRegistrationModal: React.FC<PartnerRegistrationModalProps> = ({
  visible,
  initialType = 'CONTRACTOR',
  initialTier,
  language = 'hi',
  onClose,
  onRegistrationComplete,
}) => {
  const { colors: themeColors, isDark } = useTheme();
  const {
    visibleKarigarCategories,
    visibleTurnkeyCategories,
    visibleSupplyGroups,
  } = useCategoryVisibility();
  const resolvedIncomingTier: PartnerTierType =
    initialTier || (initialType === 'VENDOR' ? 'SUPPLIER' : 'SKILLED_WORKER');
  const initialDraft = readPartnerDraft();
  const initialMatchedDraft =
    initialDraft && (!initialDraft.partnerTier || initialDraft.partnerTier === resolvedIncomingTier)
      ? initialDraft
      : null;

  const [partnerTier, setPartnerTier] = useState<PartnerTierType>(
    initialMatchedDraft?.partnerTier || resolvedIncomingTier
  );
  const partnerType: 'CONTRACTOR' | 'VENDOR' = partnerTier === 'SUPPLIER' ? 'VENDOR' : 'CONTRACTOR';
  const [currentStep, setCurrentStep] = useState<number>(
    Math.min(3, Math.max(1, Number(initialMatchedDraft?.currentStep) || 1))
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showExtraServices, setShowExtraServices] = useState(false);
  const [showOptionalBackup, setShowOptionalBackup] = useState(false);
  const [showMoreStep2, setShowMoreStep2] = useState(false);
  const [showOptionalKyc, setShowOptionalKyc] = useState(false);
  const [showBankForm, setShowBankForm] = useState(false);
  const scrollViewRef = useRef<any>(null);
  const [submittedSuccessInfo, setSubmittedSuccessInfo] = useState<{
    applicationRefId: string;
    setuId?: string;
    tierLabel: string;
    name: string;
  } | null>(null);

  // STEP 1: Basic Info, Optional Email+Password, Company RoleMode/LegalEntity/Industry & SellerScale
  const [fullName, setFullName] = useState(initialMatchedDraft?.fullName || '');
  const [phone, setPhone] = useState(initialMatchedDraft?.phone || '');
  const [optionalEmail, setOptionalEmail] = useState(initialMatchedDraft?.optionalEmail || '');
  const [optionalPassword, setOptionalPassword] = useState('');
  const [roleMode, setRoleMode] = useState<ContractorRoleMode>(
    (initialMatchedDraft?.roleMode as ContractorRoleMode) || (resolvedIncomingTier === 'TURNKEY_CONTRACTOR' ? 'BOTH' : 'TAKER')
  );
  const [legalEntityType, setLegalEntityType] = useState<LegalEntityType>(
    (initialMatchedDraft?.legalEntityType as LegalEntityType) || (resolvedIncomingTier === 'TURNKEY_CONTRACTOR' ? 'SOLE_PROPRIETORSHIP' : 'INDIVIDUAL')
  );
  const [neededWorkersScope, setNeededWorkersScope] = useState<string>(initialMatchedDraft?.neededWorkersScope || '');
  const [sellerScale, setSellerScale] = useState<SellerScaleType>(
    (initialMatchedDraft?.sellerScale as SellerScaleType) || 'UNREGISTERED'
  );
  const [registrationNumber, setRegistrationNumber] = useState(initialMatchedDraft?.registrationNumber || '');
  const [confirmBankAccount, setConfirmBankAccount] = useState(initialMatchedDraft?.confirmBankAccount || '');
  const [tradeLicenseUrl, setTradeLicenseUrl] = useState(initialMatchedDraft?.tradeLicenseUrl || '');
  const [avatarUrl, setAvatarUrl] = useState(initialMatchedDraft?.avatarUrl || '');
  const [selectedMainCatId, setSelectedMainCatId] = useState<string>(
    initialMatchedDraft?.selectedMainCatId && visibleKarigarCategories.some((c) => c.id === initialMatchedDraft.selectedMainCatId)
      ? initialMatchedDraft.selectedMainCatId
      : (visibleKarigarCategories[0] || SERVICE_CATEGORIES[0]).id
  );
  const [selectedSubCatId, setSelectedSubCatId] = useState<string>(
    initialMatchedDraft?.selectedSubCatId || (visibleKarigarCategories[0] || SERVICE_CATEGORIES[0]).subcategories[0].id
  );
  const [selectedTurnkeyId, setSelectedTurnkeyId] = useState<string>(
    initialMatchedDraft?.selectedTurnkeyId || TURNKEY_ATOZ_CATEGORIES[0].id
  );
  const [selectedTurnkeyMainId, setSelectedTurnkeyMainId] = useState<string>(() => {
    if (initialMatchedDraft?.selectedTurnkeyMainId) return initialMatchedDraft.selectedTurnkeyMainId;
    const matched = findProjectItemById(initialMatchedDraft?.selectedTurnkeyId);
    return matched ? `project_${matched.group.id}` : PROJECT_SERVICE_CATEGORIES[0]?.id || 'project_building';
  });
  const [includesMaterialSupply, setIncludesMaterialSupply] = useState<boolean>(
    initialMatchedDraft?.includesMaterialSupply ?? resolvedIncomingTier === 'TURNKEY_CONTRACTOR'
  );
  const [minProjectBudget, setMinProjectBudget] = useState<string>(
    initialMatchedDraft?.minProjectBudget || '50000'
  );
  const [customSkillText, setCustomSkillText] = useState(initialMatchedDraft?.customSkillText || '');
  const [selectedTrade, setSelectedTrade] = useState(() => {
    if (resolvedIncomingTier === 'TURNKEY_CONTRACTOR') {
      const tk = TURNKEY_ATOZ_CATEGORIES[0];
      return `${tk.nameHi} (${tk.nameEn})`;
    }
    return `${SERVICE_CATEGORIES[0].subcategories[0].nameHi} (${SERVICE_CATEGORIES[0].subcategories[0].nameEn})`;
  });
  const [resolvedCanonicalCat, setResolvedCanonicalCat] = useState<string>(
    resolvedIncomingTier === 'TURNKEY_CONTRACTOR'
      ? 'turnkey_builder'
      : SERVICE_CATEGORIES[0].subcategories[0].canonicalTradeId
  );
  const [vendorCategoryId, setVendorCategoryId] = useState<string>(
    initialMatchedDraft?.vendorCategoryId || SUPPLIER_STORE_CATEGORIES[0].id
  );
  const [storeName, setStoreName] = useState(initialMatchedDraft?.storeName || '');
  // FE-08: Do NOT pre-fill Bhopal / MP Nagar by default; let user type or tap GPS
  const [city, setCity] = useState(initialMatchedDraft?.city || '');
  const [locality, setLocality] = useState(initialMatchedDraft?.locality || '');
  const [pinCode, setPinCode] = useState(initialMatchedDraft?.pinCode || '');
  const [selectedExtraServices, setSelectedExtraServices] = useState<string[]>(
    Array.isArray(initialMatchedDraft?.selectedExtraServices) ? initialMatchedDraft.selectedExtraServices : []
  );
  const [quickServiceEnabled, setQuickServiceEnabled] = useState(Boolean(initialMatchedDraft?.quickServiceEnabled));
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  // STEP 2: Identity & KYC Verification (SETU Verified Pro)
  const [aadhaarNumber, setAadhaarNumber] = useState(initialMatchedDraft?.aadhaarNumber || '');
  const [panNumber, setPanNumber] = useState(initialMatchedDraft?.panNumber || '');
  const [gstNumber, setGstNumber] = useState(initialMatchedDraft?.gstNumber || '');
  // FE-15: Legal compliance — Self declaration & Partner Terms start unchecked (false)
  const [noCriminalRecord, setNoCriminalRecord] = useState(Boolean(initialMatchedDraft?.noCriminalRecord));
  const [acceptedPartnerTerms, setAcceptedPartnerTerms] = useState(Boolean(initialMatchedDraft?.acceptedPartnerTerms));
  // STEP 5: Bank Account & UPI Setup for Instant Escrow Payouts (declared above draft persistence hook)
  const [accountHolderName, setAccountHolderName] = useState(initialMatchedDraft?.accountHolderName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(initialMatchedDraft?.bankAccountNumber || '');
  const [ifscCode, setIfscCode] = useState(initialMatchedDraft?.ifscCode || '');
  const [upiId, setUpiId] = useState(initialMatchedDraft?.upiId || '');
  const [aadhaarPhotoUrl, setAadhaarPhotoUrl] = useState(initialMatchedDraft?.aadhaarPhotoUrl || '');
  const [isUploading, setIsUploading] = useState(false);

  // STEP 3: Experience, Tools & Domain-Adaptive Rate Card (Fixed: Audit/IT/Events use real non-sqft rates)
  const activeTurnkeyDomain = resolveTurnkeyDomainKey(`${selectedTurnkeyMainId} ${selectedTurnkeyId}`);
  const activeTradeProfile = getTradeRateProfile(
    partnerTier === 'TURNKEY_CONTRACTOR'
      ? resolveTurnkeyRateProfileId(selectedTurnkeyMainId, selectedTurnkeyId)
      : resolvedCanonicalCat || selectedTrade
  );
  const activeArchetype = resolvePartnerArchetype(
    partnerTier,
    partnerTier === 'TURNKEY_CONTRACTOR' ? selectedTurnkeyMainId : selectedMainCatId,
    partnerTier === 'TURNKEY_CONTRACTOR' ? selectedTurnkeyId : selectedSubCatId
  );
  const archetypeSchema = ARCHETYPE_FORM_SCHEMAS[activeArchetype];
  const [entityType, setEntityType] = useState<string>(initialMatchedDraft?.entityType || '');
  const [quotationMethod, setQuotationMethod] = useState<string>(initialMatchedDraft?.quotationMethod || '');
  const [extraArchetypeFields, setExtraArchetypeFields] = useState<Record<string, string>>(
    initialMatchedDraft?.extraArchetypeFields || {}
  );
  const [workBioText, setWorkBioText] = useState<string>(initialMatchedDraft?.workBioText || '');
  const [showSampleProfilePreview, setShowSampleProfilePreview] = useState<boolean>(false);
  const selectedEntityType =
    entityType && archetypeSchema.entityOptions.includes(entityType)
      ? entityType
      : archetypeSchema.entityOptions[0] || '';
  const selectedQuotationMethod =
    quotationMethod && archetypeSchema.quotationModes.includes(quotationMethod)
      ? quotationMethod
      : archetypeSchema.quotationModes[0] || '';
  const [selectedPrimaryModeId, setSelectedPrimaryModeId] = useState<string>(
    initialMatchedDraft?.selectedPrimaryModeId ||
      (resolvedIncomingTier === 'TURNKEY_CONTRACTOR'
        ? getTradeRateProfile('turnkey_builder').rateModes[0].id
        : ORDERED_15_TRADES[0].rateModes[0].id)
  );
  const [tradeFieldValues, setTradeFieldValues] = useState<Record<string, string>>(
    initialMatchedDraft?.tradeFieldValues || {}
  );
  const [experienceYears, setExperienceYears] = useState(initialMatchedDraft?.experienceYears || '0');
  const [isTeamThekedar, setIsTeamThekedar] = useState(
    initialMatchedDraft?.isTeamThekedar ?? resolvedIncomingTier === 'TURNKEY_CONTRACTOR'
  );
  const [teamSize, setTeamSize] = useState(
    initialMatchedDraft?.teamSize || (resolvedIncomingTier === 'TURNKEY_CONTRACTOR' ? '8' : '1')
  );
  const [hasOwnTools] = useState(true);
  const [dailyRate, setDailyRate] = useState(initialMatchedDraft?.dailyRate || '');
  const [helperRate, setHelperRate] = useState(initialMatchedDraft?.helperRate || '');
  const [thekaRate, setThekaRate] = useState(initialMatchedDraft?.thekaRate || '');
  const [thekaUnitLabel, setThekaUnitLabel] = useState(
    initialMatchedDraft?.thekaUnitLabel ||
      (resolvedIncomingTier === 'TURNKEY_CONTRACTOR'
        ? getTradeRateProfile('turnkey_builder').rateModes[0].unitHi
        : ORDERED_15_TRADES[0].rateModes[0].unitHi)
  );
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState(initialMatchedDraft?.deliveryRadiusKm || '10');
  const [minFreeDeliveryAmount, setMinFreeDeliveryAmount] = useState(
    initialMatchedDraft?.minFreeDeliveryAmount || '3000'
  );
  const [supplierBusinessType, setSupplierBusinessType] = useState<'RETAILER' | 'WHOLESALER' | 'MANUFACTURER' | 'DISTRIBUTOR' | 'RENTAL'>(
    initialMatchedDraft?.supplierBusinessType || 'RETAILER'
  );
  const [supplierWorkingHours, setSupplierWorkingHours] = useState(
    initialMatchedDraft?.supplierWorkingHours || '09:00 AM - 08:00 PM'
  );
  const [supplierDefaultMoq, setSupplierDefaultMoq] = useState(initialMatchedDraft?.supplierDefaultMoq || '1');
  const [workPhotoTitle, setWorkPhotoTitle] = useState(initialMatchedDraft?.workPhotoTitle || '');
  const [workPhotoUrl, setWorkPhotoUrl] = useState(initialMatchedDraft?.workPhotoUrl || '');
  const [extraPortfolioPhotos, setExtraPortfolioPhotos] = useState<{ id: string; title: string; imageUrl: string }[]>(
    Array.isArray(initialMatchedDraft?.extraPortfolioPhotos) ? initialMatchedDraft.extraPortfolioPhotos : []
  );

  const applySelectedTurnkey = useCallback((tk: TurnkeyProjectCategory, domainMainId?: string) => {
    const resolvedDomain = domainMainId || selectedTurnkeyMainId;
    const domKey = resolveTurnkeyDomainKey(`${resolvedDomain} ${tk.id}`);
    setSelectedTurnkeyId(tk.id);
    setResolvedCanonicalCat('turnkey_builder');
    setSelectedTrade(`${tk.nameHi} (${tk.nameEn})`);
    const rateProfileId = resolveTurnkeyRateProfileId(resolvedDomain, tk.id);
    const prof = getTradeRateProfile(rateProfileId);
    const firstMode = prof.rateModes[0];
    setSelectedPrimaryModeId(firstMode.id);
    setThekaUnitLabel(firstMode.unitHi);
    setIncludesMaterialSupply(!['audit_research', 'digital'].includes(domKey));
    setIsTeamThekedar(true);
    if (teamSize === '1') setTeamSize('8');
    setTradeFieldValues({});
  }, [selectedTurnkeyMainId, teamSize]);

  const applySelectedSubcategory = useCallback((main: MainServiceCategory, sub: ServiceSubcategoryItem) => {
    setSelectedMainCatId(main.id);
    setSelectedSubCatId(sub.id);
    setResolvedCanonicalCat(sub.canonicalTradeId);
    const label = `${sub.nameHi} (${sub.nameEn})`;
    setSelectedTrade(label);
    const prof = getTradeRateProfile(sub.canonicalTradeId);
    const firstMode = prof.rateModes[0];
    setSelectedPrimaryModeId(firstMode.id);
    setThekaUnitLabel(firstMode.unitHi);
    setDailyRate('');
    setHelperRate('');
    setThekaRate('');
    setTradeFieldValues({});
    if (!EMERGENCY_QUICK_TRADES.has(sub.canonicalTradeId)) {
      setQuickServiceEnabled(false);
    }
  }, []);

  const switchPartnerTier = useCallback((nextTier: PartnerTierType, resetStep = true) => {
    setPartnerTier(nextTier);
    setSelectedExtraServices([]);
    setFieldErrors({});
    setShowExtraServices(false);
    setShowMoreStep2(false);
    setShowOptionalKyc(false);
    setShowBankForm(false);
    if (resetStep) setCurrentStep(1);
    if (nextTier === 'TURNKEY_CONTRACTOR') {
      const firstGrp = visibleTurnkeyCategories[0] || PROJECT_SERVICE_CATEGORIES[0];
      const tk = TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === selectedTurnkeyId) || TURNKEY_ATOZ_CATEGORIES[0];
      if (!selectedTurnkeyMainId && firstGrp) setSelectedTurnkeyMainId(firstGrp.id);
      applySelectedTurnkey(tk, selectedTurnkeyMainId || firstGrp?.id);
      setQuickServiceEnabled(false);
      setRoleMode('BOTH');
      setLegalEntityType('SOLE_PROPRIETORSHIP');
    } else if (nextTier === 'SKILLED_WORKER') {
      const main = visibleKarigarCategories.find((m) => m.id === selectedMainCatId) || visibleKarigarCategories[0] || SERVICE_CATEGORIES[0];
      const sub = main.subcategories.find((s) => s.id === selectedSubCatId) || main.subcategories[0];
      applySelectedSubcategory(main, sub);
      setIncludesMaterialSupply(false);
    } else {
      setIncludesMaterialSupply(true);
      setQuickServiceEnabled(false);
    }
  }, [applySelectedSubcategory, applySelectedTurnkey, selectedMainCatId, selectedSubCatId, selectedTurnkeyId, selectedTurnkeyMainId, visibleKarigarCategories, visibleTurnkeyCategories]);

  const handleUserTierSwitch = useCallback((nextTier: PartnerTierType) => {
    if (nextTier === partnerTier) return;
    const hasProgress =
      currentStep > 1 ||
      selectedExtraServices.length > 0 ||
      storeName.trim().length > 0 ||
      customSkillText.trim().length > 0 ||
      workBioText.trim().length > 0;
    if (!hasProgress) {
      switchPartnerTier(nextTier, true);
      return;
    }
    showAppAlert(
      pickLang(language, 'श्रेणी बदलें?', 'Switch Partner Type?', 'Partner Type Badlein?'),
      pickLang(
        language,
        'पार्टनर वर्ग बदलने से आप Step 1 पर वापस जाएंगे और अतिरिक्त सेवा चयन रीसेट होगा। क्या आप जारी रखना चाहते हैं?',
        'Switching partner type will take you back to Step 1 and reset extra services. Continue?',
        'Partner type badalne se Step 1 khulega aur extra services reset hongi. Aage badhein?'
      ),
      [
        { text: pickLang(language, 'नहीं, रुकें', 'Keep Current', 'Nahi'), style: 'cancel' },
        { text: pickLang(language, 'हाँ, बदलें', 'Switch Type', 'Haan, Badlein'), onPress: () => switchPartnerTier(nextTier, true) },
      ]
    );
  }, [partnerTier, currentStep, selectedExtraServices.length, storeName, customSkillText, workBioText, language, switchPartnerTier]);

  const switchPartnerTierRef = useRef(switchPartnerTier);
  useEffect(() => {
    switchPartnerTierRef.current = switchPartnerTier;
  }, [switchPartnerTier]);

  const prevVisibleRef = useRef<boolean>(false);
  const prevIncomingTierRef = useRef<PartnerTierType>(resolvedIncomingTier);
  useEffect(() => {
    const justOpened = visible && !prevVisibleRef.current;
    const tierChanged = visible && prevIncomingTierRef.current !== resolvedIncomingTier;
    prevVisibleRef.current = visible;
    prevIncomingTierRef.current = resolvedIncomingTier;
    if (!justOpened && !tierChanged) return;

    const draft = readPartnerDraft();
    const canKeepStep = draft && draft.partnerTier === resolvedIncomingTier;
    if (!canKeepStep) {
      const timer = setTimeout(() => {
        switchPartnerTierRef.current(resolvedIncomingTier, true);
      }, 0);
      return () => clearTimeout(timer);
    } else if (tierChanged) {
      const timer = setTimeout(() => {
        setPartnerTier(resolvedIncomingTier);
        setCurrentStep(1);
      }, 0);
      return () => clearTimeout(timer);
    } else {
      const timer = setTimeout(() => {
        setCurrentStep((prev) => Math.min(3, Math.max(1, prev)));
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [visible, resolvedIncomingTier]);

  useEffect(() => {
    if (!visible) return;
    try {
      if (typeof window !== 'undefined') {
        const snapshot: PartnerRegDraft = {
          partnerTier,
          currentStep,
          fullName,
          phone,
          optionalEmail,
          avatarUrl,
          selectedMainCatId,
          selectedSubCatId,
          selectedTurnkeyMainId,
          selectedTurnkeyId,
          selectedExtraServices,
          roleMode,
          legalEntityType,
          sellerScale,
          registrationNumber,
          neededWorkersScope,
          customSkillText,
          vendorCategoryId,
          storeName,
          city,
          locality,
          pinCode,
          includesMaterialSupply,
          minProjectBudget,
          experienceYears,
          isTeamThekedar,
          teamSize,
          deliveryRadiusKm,
          minFreeDeliveryAmount,
          selectedPrimaryModeId,
          tradeFieldValues,
          dailyRate,
          helperRate,
          thekaRate,
          thekaUnitLabel,
          entityType,
          quotationMethod,
          extraArchetypeFields,
          quickServiceEnabled,
          supplierBusinessType,
          supplierWorkingHours,
          supplierDefaultMoq,
          aadhaarNumber,
          panNumber,
          gstNumber,
          aadhaarPhotoUrl,
          tradeLicenseUrl,
          noCriminalRecord,
          acceptedPartnerTerms,
          workPhotoTitle,
          workPhotoUrl,
          extraPortfolioPhotos,
          accountHolderName,
          bankAccountNumber,
          confirmBankAccount,
          ifscCode,
          upiId,
          workBioText,
        };
        const {
          aadhaarNumber: _sessionAadhaar,
          panNumber: _sessionPan,
          bankAccountNumber: _sessionBank,
          confirmBankAccount: _sessionConfirmBank,
          ...localSafeSnapshot
        } = snapshot;
        window.sessionStorage?.setItem(PARTNER_DRAFT_KEY, JSON.stringify(snapshot));
        window.localStorage?.setItem(PARTNER_DRAFT_KEY, JSON.stringify(localSafeSnapshot));
      }
    } catch {
      // ignore storage errors
    }
  }, [
    visible,
    partnerTier,
    currentStep,
    fullName,
    phone,
    optionalEmail,
    avatarUrl,
    selectedMainCatId,
    selectedSubCatId,
    selectedTurnkeyMainId,
    selectedTurnkeyId,
    selectedExtraServices,
    roleMode,
    legalEntityType,
    sellerScale,
    registrationNumber,
    neededWorkersScope,
    customSkillText,
    vendorCategoryId,
    storeName,
    city,
    locality,
    pinCode,
    includesMaterialSupply,
    minProjectBudget,
    experienceYears,
    isTeamThekedar,
    teamSize,
    deliveryRadiusKm,
    minFreeDeliveryAmount,
    selectedPrimaryModeId,
    tradeFieldValues,
    dailyRate,
    helperRate,
    thekaRate,
    thekaUnitLabel,
    entityType,
    quotationMethod,
    extraArchetypeFields,
    quickServiceEnabled,
    supplierBusinessType,
    supplierWorkingHours,
    supplierDefaultMoq,
    aadhaarNumber,
    panNumber,
    gstNumber,
    aadhaarPhotoUrl,
    tradeLicenseUrl,
    noCriminalRecord,
    acceptedPartnerTerms,
    workPhotoTitle,
    workPhotoUrl,
    extraPortfolioPhotos,
    accountHolderName,
    bankAccountNumber,
    confirmBankAccount,
    ifscCode,
    upiId,
    workBioText,
  ]);

  const handleManualClose = useCallback(() => {
    clearPartnerDraft();
    setSubmittedSuccessInfo(null);
    setFieldErrors({});
    setCurrentStep(1);
    setShowExtraServices(false);
    setShowOptionalBackup(false);
    setShowMoreStep2(false);
    setShowOptionalKyc(false);
    setShowBankForm(false);
    onClose();
  }, [onClose]);

  const handleManualCloseRef = useRef(handleManualClose);
  useEffect(() => {
    handleManualCloseRef.current = handleManualClose;
  }, [handleManualClose]);

  useEffect(() => {
    if (!visible) return;
    const tag = currentStep > 1 ? `onboarding-step-${currentStep}` : 'onboarding';
    return pushBackHandler(
      'partner_registration_modal',
      () => {
        if (currentStep > 1) {
          setCurrentStep((prev) => Math.max(1, prev - 1));
          return true;
        }
        handleManualCloseRef.current();
        return true;
      },
      tag
    );
  }, [visible, currentStep]);

  const handleTradeFieldChange = (fieldKey: string, val: string, mapsTo?: string) => {
    setTradeFieldValues((prev) => ({ ...prev, [fieldKey]: val }));
    if (mapsTo === 'dailyWageRate' || fieldKey === 'dailyWageRate') setDailyRate(val);
    if (mapsTo === 'helperRate' || fieldKey === 'helperRate') setHelperRate(val);
    if (mapsTo === 'contractUnitRate' || fieldKey === 'contractUnitRate') setThekaRate(val);
  };

  const handlePickImage = async (type: 'avatar' | 'aadhaar' | 'work' | 'license', fromCamera = false) => {
    setIsUploading(true);
    try {
      const picked = fromCamera ? await capturePhotoFromCamera() : await pickImageFromGallery();
      if (!picked || !picked.base64) {
        setIsUploading(false);
        return;
      }

      const isKyc = type === 'aadhaar' || type === 'license';
      const folder = type === 'aadhaar' ? 'kyc' : type === 'license' ? 'license' : type === 'avatar' ? 'avatar' : 'portfolio';
      const uploadRes = await ApiService.uploadFile(
        picked.base64,
        picked.name || (isKyc ? 'kyc_document.jpg' : type === 'avatar' ? 'profile_photo.jpg' : 'work_photo.jpg'),
        folder,
        isKyc
      );

      setIsUploading(false);
      if (uploadRes && uploadRes.success) {
        const fileRef = isKyc ? (uploadRes.privateRef || uploadRes.filename) : (uploadRes.fullUrl || uploadRes.url);
        if (type === 'license') {
          setTradeLicenseUrl(fileRef);
          showAppAlert('✅ प्रमाणपत्र अपलोड हुआ', 'आपका ITI / ट्रेड लाइसेंस सुरक्षित अपलोड हो गया है।');
        } else if (type === 'aadhaar') {
          setAadhaarPhotoUrl(fileRef);
          showAppAlert('✅ केवाईसी दस्तावेज सुरक्षित', 'आपका पहचान पत्र सुरक्षित प्राइवेट स्टोरेज में अपलोड हो गया है। केवल अधिकृत एडमिन सत्यापन हेतु देख सकते हैं।');
        } else if (type === 'avatar') {
          setAvatarUrl(fileRef);
          showAppAlert('✅ प्रोफाइल फोटो अपलोड सफल', 'आपकी असली प्रोफाइल फोटो जुड़ चुकी है।');
        } else {
          setWorkPhotoUrl(fileRef);
          setExtraPortfolioPhotos((prev) => [
            ...prev,
            {
              id: `port_${Date.now()}`,
              title: workPhotoTitle.trim() || `कार्य फोटो ${prev.length + 1}`,
              imageUrl: fileRef,
            },
          ]);
          showAppAlert('✅ फोटो अपलोड सफल', 'आपकी कार्य फोटो सफलतापूर्वक जुड़ गई है!');
        }
      } else {
        showAppAlert('अपलोड विफल', uploadRes?.error || 'फाइल अपलोड नहीं हो सकी।');
      }
    } catch (err: any) {
      setIsUploading(false);
      showAppAlert('त्रुटि', 'फाइल अपलोड में समस्या: ' + err.message);
    }
  };

  const handleDetectPartnerGps = async () => {
    setIsDetectingGps(true);
    const res = await detectLiveGpsLocation();
    setIsDetectingGps(false);
    if (res.ok) {
      if (res.city) setCity(res.city);
      if (res.area) setLocality(res.area);
      showAppAlert(
        '📍 लाइव लोकेशन सेट हुई',
        `आपका वर्तमान पता पहचाना गया: ${res.formattedLocation}`
      );
    } else {
      showAppAlert('GPS लोकेशन', res.error || 'GPS लोकेशन नहीं मिल सकी। कृपया शहर व इलाका हाथ से भरें।');
    }
  };

  // Fast 3-step partner onboarding: 1. Trade & City -> 2. Rate & Photos -> 3. KYC & Payout
  const totalSteps = 3;

  const parseSafeOptionalRate = (raw: string): number | null | 'INVALID' => {
    if (!raw.trim()) return null;
    const num = Number(raw.trim());
    if (!Number.isFinite(num) || num <= 0) return 'INVALID';
    return Math.round(num);
  };

  const handleApplyVoiceFields = (f: ParsedAiFormFields) => {
    setFieldErrors({});
    const effectiveTier =
      f.partnerTier === 'TURNKEY_CONTRACTOR' || f.partnerTier === 'SKILLED_WORKER' || f.partnerTier === 'SUPPLIER'
        ? (f.partnerTier as PartnerTierType)
        : partnerTier;
    if (effectiveTier !== partnerTier) {
      switchPartnerTier(effectiveTier, false);
    }

    if (f.name) {
      setFullName(f.name);
      if (effectiveTier === 'SUPPLIER' && !storeName.trim()) setStoreName(f.name);
    }
    if (f.phone) setPhone(f.phone);
    if (f.email) {
      setOptionalEmail(f.email);
      setShowOptionalBackup(true);
    }
    if (f.panNumber) {
      setPanNumber(f.panNumber);
      setShowOptionalKyc(true);
    }
    if (f.pinCode) {
      setPinCode(f.pinCode);
      setShowOptionalBackup(true);
    }
    if (f.city) setCity(f.city);
    if (f.locality) setLocality(f.locality);
    if (f.experienceYears) setExperienceYears(f.experienceYears);
    if (f.upiId) setUpiId(f.upiId);
    if (f.gstin) {
      setGstNumber(f.gstin);
      setShowOptionalKyc(true);
    }
    if (f.teamSize) {
      setIsTeamThekedar(Number(f.teamSize) > 1);
      setTeamSize(f.teamSize);
    }
    if (f.description && f.description.length > 6) setWorkBioText(f.description);
    if (typeof f.quickServiceEnabled === 'boolean') setQuickServiceEnabled(f.quickServiceEnabled);

    let nextProfile = activeTradeProfile;
    if (effectiveTier === 'TURNKEY_CONTRACTOR') {
      const visibleTkIds = new Set(
        visibleTurnkeyCategories.flatMap((g) => (g.subcategories || []).map((s) => s.id))
      );
      const tk =
        (f.subCategoryId && visibleTkIds.has(f.subCategoryId)
          ? TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === f.subCategoryId)
          : undefined) ||
        TURNKEY_ATOZ_CATEGORIES.find((t) => visibleTkIds.has(t.id)) ||
        TURNKEY_ATOZ_CATEGORIES[0];
      const matchedGrp =
        visibleTurnkeyCategories.find((g) => (g.subcategories || []).some((s) => s.id === tk.id)) ||
        visibleTurnkeyCategories[0];
      if (matchedGrp) setSelectedTurnkeyMainId(matchedGrp.id);
      applySelectedTurnkey(tk, matchedGrp?.id);
      nextProfile = getTradeRateProfile(resolveTurnkeyRateProfileId(matchedGrp?.id || '', tk.id));
    } else if (effectiveTier === 'SKILLED_WORKER' && f.mainCategoryId && f.subCategoryId) {
      const m =
        visibleKarigarCategories.find((x) => x.id === f.mainCategoryId) ||
        SERVICE_CATEGORIES.find((x) => x.id === f.mainCategoryId) ||
        visibleKarigarCategories[0] ||
        SERVICE_CATEGORIES[0];
      const s = m?.subcategories.find((y) => y.id === f.subCategoryId) || m?.subcategories[0];
      if (m && s) {
        applySelectedSubcategory(m, s);
        nextProfile = getTradeRateProfile(s.canonicalTradeId);
      }
    } else if (effectiveTier === 'SUPPLIER' && f.supplyCategoryId) {
      const visibleSupIds = new Set(visibleSupplyGroups.flatMap((g) => g.items.map((it) => it.id)));
      setVendorCategoryId(
        visibleSupIds.has(f.supplyCategoryId)
          ? f.supplyCategoryId
          : visibleSupplyGroups[0]?.items?.[0]?.id || f.supplyCategoryId
      );
    }

    if (Array.isArray(f.services) && f.services.length > 0) {
      const subIds = Array.from(new Set(f.services.map((sv) => sv.subId).filter(Boolean)));
      setSelectedExtraServices(subIds);
      if (subIds.length > 0) setShowExtraServices(true);
    }

    // Sync rate BOTH to top-level state AND directly to Step 3 rate columns (never clobbering unrelated numeric fields like teamSize)
    if (f.rate || f.helperRate) {
      if (f.rate) {
        if (f.rateUnit === 'sqft' || f.rateUnit === 'lumpsum') setThekaRate(f.rate);
        else setDailyRate(f.rate);
      }
      if (f.helperRate) setHelperRate(f.helperRate);

      setTradeFieldValues((prev) => {
        const next = { ...prev };
        for (const tf of nextProfile.contractorFields || []) {
          if (f.rate && (tf.mapsToColumn === 'dailyWageRate' || tf.mapsToColumn === 'contractUnitRate')) {
            if (
              (f.rateUnit === 'sqft' && tf.mapsToColumn === 'contractUnitRate') ||
              (f.rateUnit !== 'sqft' && tf.mapsToColumn === 'dailyWageRate')
            ) {
              next[tf.key] = f.rate;
            }
          }
          if (f.helperRate && tf.mapsToColumn === 'helperRate') {
            next[tf.key] = f.helperRate;
          }
        }
        return next;
      });
    }
  };

  const handleNext = () => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const errs: Record<string, string> = {};
    if (currentStep === 1) {
      let backupErr = false;
      if (fullName.trim().length < 2) {
        errs.fullName = pickLang(language, 'कृपया पूरा नाम (कम से कम 2 अक्षर) दर्ज करें।', 'Please enter full name (min 2 chars).', 'Full name daalein (min 2 chars).');
      }
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        errs.phone = pickLang(language, 'मान्य 10-अंकीय भारतीय मोबाइल नंबर (6-9 से शुरू) दर्ज करें।', 'Enter valid 10-digit Indian mobile starting 6-9.', 'Valid 10-digit mobile (6-9 se shuru) daalein.');
      }
      if (optionalEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(optionalEmail.trim())) {
        errs.optionalEmail = pickLang(language, 'अमान्य ईमेल पता।', 'Invalid email format.', 'Email galat hai.');
        backupErr = true;
      }
      if (optionalPassword && optionalPassword.length < 6) {
        errs.optionalPassword = pickLang(language, 'पासवर्ड कम से कम 6 अक्षरों का रखें।', 'Password must be at least 6 chars.', 'Password min 6 chars.');
        backupErr = true;
      }
      const activeMain = SERVICE_CATEGORIES.find((m) => m.id === selectedMainCatId);
      const activeSub = activeMain?.subcategories.find((s) => s.id === selectedSubCatId);
      if (
        partnerTier === 'SKILLED_WORKER' &&
        (activeSub?.isCustom || selectedMainCatId === 'other_custom') &&
        customSkillText.trim().length < 2
      ) {
        errs.customSkill = pickLang(language, 'अपना सटीक काम या कौशल लिखें।', 'Specify your custom skill.', 'Apna exact skill likhein.');
      }
      if (partnerTier === 'SUPPLIER' && storeName.trim().length < 2) {
        errs.storeName = pickLang(language, 'कृपया दुकान / फर्म का नाम दर्ज करें।', 'Please enter store / business name.', 'Store / firm name daalein.');
      }
      if (!city.trim()) {
        errs.city = pickLang(language, 'शहर अनिवार्य है।', 'City is required.', 'City daalein.');
      }
      if (!locality.trim()) {
        errs.locality = pickLang(language, 'इलाका / कार्य क्षेत्र अनिवार्य है।', 'Locality is required.', 'Area / locality daalein.');
      }
      if (pinCode.trim() && !/^[1-9]\d{5}$/.test(pinCode.trim())) {
        errs.pinCode = pickLang(language, 'कृपया मान्य 6-अंकीय पिनकोड डालें (जैसे 462011)।', 'Enter a valid 6-digit Indian PIN code.', 'Sahi 6-digit PIN code daalein.');
        backupErr = true;
      }
      if (Object.keys(errs).length > 0) {
        if (backupErr) setShowOptionalBackup(true);
        setFieldErrors(errs);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
    } else if (currentStep === 2) {
      let moreStep2Err = false;
      if (partnerType === 'CONTRACTOR') {
        if (partnerTier === 'TURNKEY_CONTRACTOR' && roleMode === 'GIVER') {
          if (neededWorkersScope.trim().length < 3) {
            errs.neededWorkersScope = pickLang(
              language,
              'कृपया बताएं आपको किस श्रेणी के कारीगर या एजेंसी की आवश्यकता है।',
              'Specify which workers or agencies you want to hire.',
              'Batayein aapko kaunsi team ya karigar chahiye.'
            );
          }
        } else {
          if (!selectedPrimaryModeId) {
            errs.rateMode = pickLang(language, 'कृपया मुख्य दर तरीका चुनें।', 'Select primary rate mode.', 'Rate mode chunein.');
          }
          for (const field of activeTradeProfile.contractorFields) {
            const matchesSelectedPrimary =
              Boolean(field.alwaysMandatory) ||
              Boolean(field.mandatoryWhenModes && field.mandatoryWhenModes.includes(selectedPrimaryModeId));
            const rawVal = (tradeFieldValues[field.key] || '').trim();

            if (matchesSelectedPrimary && !rawVal) {
              errs[field.key] = pickLang(
                language,
                `"${field.labelHi.replace(' *', '')}" भरना अनिवार्य है।`,
                `"${((field as any).labelEn || field.labelHi).replace(' *', '')}" is required.`,
                `"${((field as any).labelEn || field.labelHi).replace(' *', '')}" bharna zaroori hai.`
              );
              continue;
            }

            if (rawVal && field.isNumeric) {
              const num = Number(rawVal);
              if (!Number.isFinite(num) || num <= 0) {
                errs[field.key] = pickLang(
                  language,
                  '0 या नकारात्मक दर मान्य नहीं — कृपया ₹ > 0 दर्ज करें।',
                  'Enter a positive rate greater than 0.',
                  '0 se zyada sahi rate daalein.'
                );
                if (!matchesSelectedPrimary) moreStep2Err = true;
              } else if (field.min !== undefined && num < field.min) {
                errs[field.key] = pickLang(
                  language,
                  `न्यूनतम ${field.min} (${field.unitHi}) आवश्यक है।`,
                  `Minimum ${field.min} (${field.unitHi}) required.`,
                  `Minimum ${field.min} (${field.unitHi}) chahiye.`
                );
                if (!matchesSelectedPrimary) moreStep2Err = true;
              } else if (field.max !== undefined && num > field.max) {
                errs[field.key] = pickLang(
                  language,
                  `अधिकतम ${field.max} (${field.unitHi}) तक मान्य है।`,
                  `Maximum allowed is ${field.max} (${field.unitHi}).`,
                  `Maximum ${field.max} (${field.unitHi}) tak valid hai.`
                );
                if (!matchesSelectedPrimary) moreStep2Err = true;
              }
            }
          }
        }
      } else {
        const radiusNum = deliveryRadiusKm.trim() === '' ? NaN : Number(deliveryRadiusKm);
        if (!Number.isFinite(radiusNum) || radiusNum < 0) {
          errs.deliveryRadiusKm = pickLang(
            language,
            'कृपया मान्य डिलीवरी दायरा दर्ज करें (पिकअप-ओनली के लिए 0)।',
            'Enter a valid radius in km (0 for Pickup Only).',
            'Valid km daalein (Pickup Only ke liye 0).'
          );
        }
        const moqVal = supplierDefaultMoq.trim() === '' ? 1 : Number(supplierDefaultMoq);
        if (!Number.isFinite(moqVal) || moqVal < 1) {
          errs.supplierDefaultMoq = pickLang(
            language,
            'MOQ कम से कम 1 होना चाहिए।',
            'MOQ must be at least 1.',
            'MOQ kam se kam 1 hona chahiye.'
          );
          moreStep2Err = true;
        }
      }

      const candidateUrl = workPhotoUrl.trim();
      if (candidateUrl && !candidateUrl.startsWith('/uploads/') && !/^https:\/\//i.test(candidateUrl)) {
        errs.workPhotoUrl = pickLang(
          language,
          'कृपया वैध HTTPS इमेज URL डालें या ऊपर बटन से फोटो चुनें।',
          'Upload a photo above or enter a valid HTTPS image URL.',
          'Photo button se chunein ya valid HTTPS image URL daalein.'
        );
      }

      if (Object.keys(errs).length > 0) {
        if (moreStep2Err) setShowMoreStep2(true);
        setFieldErrors(errs);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
    } else if (currentStep === totalSteps) {
      const kycRules =
        partnerTier === 'SUPPLIER'
          ? getSellerScaleMeta(sellerScale).rules
          : partnerTier === 'TURNKEY_CONTRACTOR'
          ? getEntityKycRuleForContractor(legalEntityType, roleMode)
          : { aadhaar: 'MANDATORY' as const, pan: 'OPTIONAL' as const, gstin: 'OPTIONAL' as const, regNo: 'NA' as const, bank: 'OPTIONAL' as const };

      const finalCheck = validatePartnerKycFields({
        partnerTier,
        role: partnerType,
        legalEntityType,
        roleMode,
        sellerScale,
        aadhaarNumber,
        panNumber,
        gstin: gstNumber,
        registrationNumber,
        accountHolderName,
        bankAccount: bankAccountNumber,
        confirmBankAccount,
        ifscCode,
        upiId,
      });

      let optionalKycErr = false;
      let optionalBankErr = false;

      for (const k of ['aadhaarNumber', 'panNumber', 'gstin', 'registrationNumber'] as const) {
        if (finalCheck.errors[k]) {
          errs[k] = finalCheck.errors[k];
          const isMand =
            k === 'aadhaarNumber'
              ? kycRules.aadhaar === 'MANDATORY'
              : k === 'panNumber'
              ? kycRules.pan === 'MANDATORY'
              : k === 'gstin'
              ? kycRules.gstin === 'MANDATORY'
              : kycRules.regNo === 'MANDATORY';
          if (!isMand) optionalKycErr = true;
        }
      }

      for (const k of ['accountHolderName', 'bankAccount', 'confirmBankAccount', 'ifscCode', 'upiId'] as const) {
        if (finalCheck.errors[k]) {
          errs[k] = finalCheck.errors[k];
          if (k !== 'upiId' && kycRules.bank !== 'MANDATORY') optionalBankErr = true;
        }
      }

      if (!acceptedPartnerTerms) {
        errs.acceptedPartnerTerms = pickLang(
          language,
          'कृपया SETU पार्टनर नियम, सत्यता घोषणा व शर्तें स्वीकार करें।',
          'Please accept SETU Partner Terms, Truthfulness & Anti-Fraud Policy.',
          'Kripya SETU Partner Terms aur Self-Declaration accept karein.'
        );
      }

      if (Object.keys(errs).length > 0) {
        if (optionalKycErr) setShowOptionalKyc(true);
        if (optionalBankErr) setShowBankForm(true);
        setFieldErrors(errs);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
    }

    setFieldErrors({});
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    } else {
      handleFinalSubmit();
    }
  };

  const handleFinalSubmit = async () => {
    if (isSubmitting) return;
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const parsedDaily = parseSafeOptionalRate(dailyRate);
    const parsedHelper = parseSafeOptionalRate(helperRate);
    const parsedTheka = parseSafeOptionalRate(thekaRate);

    const activeMode =
      activeTradeProfile.rateModes.find((m) => m.id === selectedPrimaryModeId) ||
      activeTradeProfile.rateModes[0];
    const resolvedCategory =
      partnerTier === 'TURNKEY_CONTRACTOR'
        ? 'turnkey_builder'
        : resolvedCanonicalCat || activeTradeProfile.id;
    const activeMain = SERVICE_CATEGORIES.find((m) => m.id === selectedMainCatId);
    const activeSub = activeMain?.subcategories.find((s) => s.id === selectedSubCatId);
    const activeTurnkey =
      TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === selectedTurnkeyId) || TURNKEY_ATOZ_CATEGORIES[0];
    const activeSupCat =
      SUPPLIER_STORE_CATEGORIES.find((s) => s.id === vendorCategoryId) ||
      SUPPLIER_STORE_CATEGORIES[0];
    const displaySubLabel =
      partnerTier === 'TURNKEY_CONTRACTOR'
        ? customSkillText.trim()
          ? `${activeTurnkey.nameHi} — ${customSkillText.trim()}`
          : `${activeTurnkey.nameHi} (${activeTurnkey.nameEn})`
        : (activeSub?.isCustom || selectedMainCatId === 'other_custom') && customSkillText.trim()
        ? customSkillText.trim()
        : activeSub
        ? `${activeSub.nameHi} (${activeSub.nameEn})`
        : selectedTrade;

    // Build structured additionalRateCards from all entered trade-specific fields
    const additionalRateCards: { title: string; rate: string }[] = [];
    for (const f of activeTradeProfile.contractorFields) {
      const val = (tradeFieldValues[f.key] || '').trim();
      if (!val || !f.cardTitleHi) continue;
      if (f.key === 'materialBillPercent') {
        additionalRateCards.push({ title: f.cardTitleHi, rate: `${val}% (बिल अनुसार)` });
      } else if (f.isNumeric && !f.unitHi.includes('₹')) {
        additionalRateCards.push({ title: f.cardTitleHi, rate: `${val} ${f.unitHi}` });
      } else if (f.isNumeric) {
        additionalRateCards.push({ title: f.cardTitleHi, rate: `₹${val} ${f.unitHi.replace('₹ ', '')}` });
      } else {
        additionalRateCards.push({ title: f.cardTitleHi, rate: val });
      }
    }

    const parsedMinBudget = Math.max(0, parseInt(minProjectBudget.replace(/\D/g, ''), 10) || 0);

    const turnkeySync = resolveTurnkeyIndustrySync(selectedTurnkeyMainId, selectedTurnkeyId);
    const newPartner = {
      name: fullName.trim(),
      phone: cleanPhone,
      email: optionalEmail.trim().toLowerCase() || undefined,
      password: optionalPassword || undefined,
      role: partnerType,
      partnerTier,
      roleMode: partnerTier === 'TURNKEY_CONTRACTOR' ? roleMode : 'TAKER',
      legalEntityType: partnerTier === 'TURNKEY_CONTRACTOR' ? legalEntityType : 'INDIVIDUAL',
      sellerScale: partnerTier === 'SUPPLIER' ? sellerScale : undefined,
      industry:
        partnerTier === 'TURNKEY_CONTRACTOR'
          ? selectedTurnkeyMainId.replace(/^project_/, '') || turnkeySync.industryId
          : undefined,
      neededWorkersScope: partnerTier === 'TURNKEY_CONTRACTOR' && roleMode === 'GIVER' ? neededWorkersScope.trim() : undefined,
      registrationNumber: registrationNumber.trim().toUpperCase() || undefined,
      tradeLicenseUrl: tradeLicenseUrl || undefined,
      confirmBankAccount: confirmBankAccount.trim() || undefined,
      includesMaterialSupply:
        partnerTier === 'SUPPLIER' ? true : partnerTier === 'TURNKEY_CONTRACTOR' ? includesMaterialSupply : false,
      minProjectBudget: partnerTier === 'TURNKEY_CONTRACTOR' ? parsedMinBudget || 50000 : 0,
      category: partnerType === 'VENDOR' ? vendorCategoryId : resolvedCategory,
      supplyCategoryId: partnerType === 'VENDOR' ? vendorCategoryId : undefined,
      services: Array.from(
        new Set(
          [
            resolvedCategory,
            partnerTier === 'TURNKEY_CONTRACTOR' ? selectedTurnkeyMainId : '',
            partnerTier === 'TURNKEY_CONTRACTOR' ? activeTurnkey.id : '',
            partnerTier === 'TURNKEY_CONTRACTOR' ? turnkeySync.canonicalTradeId : '',
            ...selectedExtraServices,
          ].filter(Boolean)
        )
      ),
      subCategories: Array.from(
        new Set(
          [
            displaySubLabel,
            partnerTier === 'TURNKEY_CONTRACTOR' ? activeTurnkey.id : '',
            ...selectedExtraServices,
          ].filter(Boolean)
        )
      ),
      quickServiceEnabled:
        partnerTier === 'SKILLED_WORKER' && EMERGENCY_QUICK_TRADES.has(resolvedCategory)
          ? quickServiceEnabled
          : false,
      mainCategory:
        partnerTier === 'TURNKEY_CONTRACTOR'
          ? 'टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर (संपूर्ण कार्य)'
          : partnerType === 'CONTRACTOR'
          ? activeMain
            ? `${activeMain.nameEn} (${activeMain.nameHi})`
            : ''
          : `${activeSupCat.nameHi} (${activeSupCat.nameEn})`,
      subCategory: partnerType === 'CONTRACTOR' ? displaySubLabel : activeSupCat.itemsExampleHi,
      tradeOrShop:
        partnerType === 'CONTRACTOR'
          ? displaySubLabel
          : storeName.trim() || `${fullName.trim()} मटेरियल स्टोर`,
      city: city.trim(),
      locality: locality.trim(),
      pinCode: pinCode.replace(/\D/g, '').slice(0, 6),
      primaryRateType: partnerType === 'CONTRACTOR' ? activeMode.primaryRateTypeLabel : 'थोक व खुदरा सप्लायर',
      primaryRateMode: partnerType === 'CONTRACTOR' ? selectedPrimaryModeId : 'supplier_catalog',
      dailyWageRate: parsedDaily === 'INVALID' ? null : parsedDaily,
      helperRate: parsedHelper === 'INVALID' ? null : parsedHelper,
      contractUnitRate: parsedTheka === 'INVALID' ? null : parsedTheka,
      unitLabel: (thekaUnitLabel || activeMode.unitHi).trim() || (partnerType === 'VENDOR' ? 'प्रति इकाई' : 'प्रति काम'),
      additionalRateCards,
      bio: workBioText.trim() || undefined,
      workScope:
        extraArchetypeFields.scopeDeliverables ||
        extraArchetypeFields.coverageZones ||
        extraArchetypeFields.inspectionType ||
        undefined,
      tradeRateSpec: {
        primaryModeId: partnerType === 'CONTRACTOR' ? selectedPrimaryModeId : 'supplier_catalog',
        archetypeId: activeArchetype,
        entityType: selectedEntityType,
        quotationMethod: selectedQuotationMethod,
        ...extraArchetypeFields,
        ...tradeFieldValues,
      },
      strictValidation: true,
      experienceYears: Math.max(0, parseInt(experienceYears, 10) || 0),
      isTeamThekedar,
      teamSize: isTeamThekedar ? Math.max(1, parseInt(teamSize, 10) || 4) : 1,
      hasOwnTools,
      noCriminalRecord,
      deliveryRadiusKm: Math.max(1, parseInt(deliveryRadiusKm, 10) || 10),
      minFreeDeliveryAmount: Math.max(0, parseInt(minFreeDeliveryAmount, 10) || 0),
      businessType: partnerType === 'VENDOR' ? supplierBusinessType : undefined,
      workingHours: partnerType === 'VENDOR' ? supplierWorkingHours.trim() : undefined,
      defaultMoq: partnerType === 'VENDOR' ? Math.max(1, parseInt(supplierDefaultMoq, 10) || 1) : 1,
      gstin: gstNumber.trim().toUpperCase(),
      accountHolderName: accountHolderName.trim(),
      bankAccount: bankAccountNumber.trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      upiId: upiId.trim(),
      aadhaarNumber: aadhaarNumber.replace(/\D/g, ''),
      panNumber: panNumber.trim().toUpperCase(),
      gstNumber: gstNumber.trim().toUpperCase(),
      aadhaarDocRef: aadhaarPhotoUrl,
      avatarUrl: avatarUrl.trim(),
      workPhotoUrl: extraPortfolioPhotos[0]?.imageUrl || workPhotoUrl.trim(),
      portfolioPhotos: extraPortfolioPhotos,
      workPhotoTitle: workPhotoTitle.trim(),
      kycStatus: 'PENDING_APPROVAL',
      verified: false,
      rating: 0,
      reviewsCount: 0,
      registeredAt: new Date().toISOString(),
    };

    setIsSubmitting(true);
    try {
      const regResult = await onRegistrationComplete(newPartner);
      if (regResult === false || (regResult && typeof regResult === 'object' && regResult.ok === false)) return;
      clearPartnerDraft();
      setCurrentStep(1);
      const refId =
        (regResult && typeof regResult === 'object' && (regResult.applicationRefId || regResult.setuId)) ||
        `SETU-${partnerTier === 'SUPPLIER' ? 'VEN' : partnerTier === 'TURNKEY_CONTRACTOR' ? 'AGN' : 'KRG'}-${Date.now().toString().slice(-6)}`;
      setSubmittedSuccessInfo({
        applicationRefId: refId,
        setuId: regResult && typeof regResult === 'object' ? regResult.setuId : undefined,
        tierLabel:
          partnerTier === 'TURNKEY_CONTRACTOR'
            ? 'टर्नकी एजेंसी / कंपनी'
            : partnerTier === 'SUPPLIER'
            ? 'सप्लायर / स्टोर'
            : 'कुशल कारीगर / विशेषज्ञ',
        name: fullName.trim() || storeName.trim(),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FullPageOverlay visible={visible} onRequestClose={handleManualClose} zIndex={9020} backgroundColor={themeColors.bg}>
      <View style={[styles.fullPageShell, { backgroundColor: themeColors.bg }]}>
        <View style={[styles.container, styles.fullPageInner, { backgroundColor: themeColors.surface }]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: themeColors.cardBorder, backgroundColor: themeColors.surface }]}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.headerTitle, { color: themeColors.text }]}>
                {partnerTier === 'TURNKEY_CONTRACTOR'
                  ? pickLang(language, 'टर्नकी एजेंसी पंजीकरण', 'Turnkey Agency Onboarding', 'Turnkey Agency Setup')
                  : partnerTier === 'SUPPLIER'
                  ? pickLang(language, 'सप्लायर / स्टोर पंजीकरण', 'Supplier Store Onboarding', 'Supplier Store Setup')
                  : pickLang(language, 'कारीगर व विशेषज्ञ पंजीकरण', 'Karigar & Pro Onboarding', 'Karigar & Pro Setup')}
              </Text>
              <Text style={[styles.headerSub, { color: themeColors.trustBlue }]}>
                {pickLang(
                  language,
                  `आसान 3-चरण पंजीकरण • चरण ${currentStep} / ${totalSteps}`,
                  `Quick 3-Step Setup • Step ${currentStep} of ${totalSteps}`,
                  `Easy 3-Step Setup • Step ${currentStep} of ${totalSteps}`
                )}
              </Text>
            </View>
            <TouchableOpacity onPress={handleManualClose} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Close Onboarding">
              <SetuIcon name="x" size={20} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          {!submittedSuccessInfo && (
          <>
          {/* 3-Tier Partner Role Toggle */}
          <View style={[styles.typeToggleRow, { backgroundColor: themeColors.surfaceAlt, borderBottomColor: themeColors.cardBorder }]}>
            <TouchableOpacity
              style={[
                styles.typeBtn,
                { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                partnerTier === 'SKILLED_WORKER' && { backgroundColor: themeColors.goldCta, borderColor: themeColors.goldCta },
              ]}
              onPress={() => handleUserTierSwitch('SKILLED_WORKER')}
            >
              <Ionicons
                name="hammer-outline"
                size={14}
                color={partnerTier === 'SKILLED_WORKER' ? '#111827' : themeColors.textMuted}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: partnerTier === 'SKILLED_WORKER' ? '#111827' : themeColors.text },
                  partnerTier === 'SKILLED_WORKER' && { fontWeight: '900' },
                ]}
                numberOfLines={1}
              >
                {pickLang(language, '1. कारीगर', '1. Karigar', '1. Karigar')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeBtn,
                { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                partnerTier === 'TURNKEY_CONTRACTOR' && {
                  backgroundColor: '#6D28D9',
                  borderColor: '#6D28D9',
                },
              ]}
              onPress={() => handleUserTierSwitch('TURNKEY_CONTRACTOR')}
            >
              <Ionicons
                name="business-outline"
                size={14}
                color={partnerTier === 'TURNKEY_CONTRACTOR' ? '#FFFFFF' : '#7C3AED'}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: partnerTier === 'TURNKEY_CONTRACTOR' ? '#FFFFFF' : themeColors.text },
                ]}
                numberOfLines={1}
              >
                {pickLang(language, '2. टर्नकी एजेंसी', '2. Turnkey', '2. Turnkey')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeBtn,
                { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                partnerTier === 'SUPPLIER' && {
                  backgroundColor: '#0F766E',
                  borderColor: '#0F766E',
                },
              ]}
              onPress={() => handleUserTierSwitch('SUPPLIER')}
            >
              <MaterialIcons
                name="storefront"
                size={14}
                color={partnerTier === 'SUPPLIER' ? '#FFFFFF' : '#0F766E'}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: partnerTier === 'SUPPLIER' ? '#FFFFFF' : '#0F766E' },
                ]}
                numberOfLines={1}
              >
                {pickLang(language, '3. सप्लायर', '3. Supplier', '3. Supplier')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Visual 3-Step Pill Stepper (Uber / Rapido / Blinkit style) */}
          <View style={[styles.stepperRow, { backgroundColor: themeColors.surface, borderBottomColor: themeColors.cardBorder }]}>
            {[
              { num: 1, title: pickLang(language, 'काम व शहर', 'Trade & City', 'Kaam & City') },
              { num: 2, title: pickLang(language, 'रेट व फोटो', 'Rate & Photo', 'Rate & Photo') },
              { num: 3, title: pickLang(language, 'KYC व भुगतान', 'KYC & Payout', 'KYC & Payout') },
            ].map((st) => {
              const isDone = st.num < currentStep;
              const isActive = st.num === currentStep;
              const activeAccent =
                partnerTier === 'TURNKEY_CONTRACTOR'
                  ? '#6D28D9'
                  : partnerTier === 'SUPPLIER'
                  ? '#0F766E'
                  : themeColors.goldCta;
              const activeTextColor = partnerTier === 'SKILLED_WORKER' ? '#111827' : '#FFFFFF';
              return (
                <TouchableOpacity
                  key={st.num}
                  disabled={st.num > currentStep}
                  onPress={() => {
                    if (st.num < currentStep) setCurrentStep(st.num);
                  }}
                  style={[
                    styles.stepperPill,
                    {
                      backgroundColor: isActive
                        ? activeAccent
                        : isDone
                        ? (themeColors.isDark ? 'rgba(34, 197, 94, 0.14)' : '#DCFCE7')
                        : themeColors.surfaceAlt,
                      borderColor: isActive
                        ? activeAccent
                        : isDone
                        ? themeColors.verified
                        : themeColors.cardBorder,
                    },
                  ]}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.stepperBadge,
                      {
                        color: isActive ? activeTextColor : isDone ? themeColors.verified : themeColors.textMuted,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {isDone ? '✓' : `${st.num}.`} {st.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Animated Step Progress Bar */}
          <View style={[styles.progressTrack, { backgroundColor: themeColors.surfaceMuted }]}>
            <View
              style={[
                styles.progressBar,
                {
                  width: `${(currentStep / totalSteps) * 100}%` as any,
                  backgroundColor: themeColors.goldCta,
                  ...(Platform.OS === 'web' ? ({ transition: 'width 0.35s cubic-bezier(0.22, 1, 0.36, 1)' } as any) : null),
                },
              ]}
            />
          </View>
          </>
          )}

          <ScrollView ref={scrollViewRef} style={styles.body} contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {submittedSuccessInfo ? (
              <View style={{ paddingVertical: 28, paddingHorizontal: 14, alignItems: 'center', gap: 14 }}>
                <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center' }}>
                  <SetuIcon name="check-circle" size={38} color="#15803D" animated="pop" />
                </View>
                <Text style={{ fontSize: 20, fontWeight: '900', color: themeColors.text, textAlign: 'center' }}>
                  🎉 {pickLang(language, 'आवेदन सफलतापूर्वक सबमिट हुआ!', 'Application Submitted!', 'Application Submit Ho Gayi!')}
                </Text>
                <Text style={{ fontSize: 14, color: themeColors.textMuted, textAlign: 'center', lineHeight: 20 }}>
                  {submittedSuccessInfo.name} ({submittedSuccessInfo.tierLabel}) — {pickLang(
                    language,
                    'आपका आवेदन SETU एडमिन सत्यापन के लिए प्राप्त हो गया है।',
                    'Your application has been received for SETU Admin KYC verification.',
                    'Aapki application SETU Admin verification ke liye receive ho gayi hai.'
                  )}
                </Text>
                <View style={{ backgroundColor: themeColors.surfaceAlt, borderWidth: 1.5, borderColor: '#0F766E', borderRadius: 14, paddingHorizontal: 20, paddingVertical: 14, width: '100%', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F766E' }}>
                    {pickLang(language, 'आवेदन संदर्भ संख्या (Application Reference ID)', 'Application Reference ID', 'Application Reference ID')}
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: '#0F766E', letterSpacing: 0.6 }}>
                    {submittedSuccessInfo.applicationRefId}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, color: themeColors.textMuted, textAlign: 'center' }}>
                  ⏳ {pickLang(
                    language,
                    'स्थिति: Admin Verification Pending • सत्यापित होते ही आपको ब्लू टिक व लाइव ग्राहक लीड्स मिलेंगी।',
                    'Status: Admin Verification Pending • Blue Tick & live customer leads unlock upon approval.',
                    'Status: Admin Verification Pending • Approve hote hi Blue Tick aur live leads milengi.'
                  )}
                </Text>
                <TouchableOpacity
                  style={{ backgroundColor: themeColors.goldCta, borderRadius: 12, paddingVertical: 14, paddingHorizontal: 28, width: '100%', alignItems: 'center', minHeight: 48 }}
                  onPress={() => {
                    setSubmittedSuccessInfo(null);
                    onClose();
                  }}
                >
                  <Text style={{ color: '#111827', fontSize: 14, fontWeight: '900' }}>
                    {pickLang(language, 'पार्टनर डैशबोर्ड खोलें ➔', 'Open Partner Dashboard ➔', 'Dashboard Kholein ➔')}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
            <>
            {Object.values(fieldErrors).filter(Boolean).length > 0 && (
              <View
                style={{
                  backgroundColor: isDark ? 'rgba(220,38,38,0.16)' : '#FEF2F2',
                  borderColor: isDark ? 'rgba(248,113,113,0.4)' : '#FECACA',
                  borderWidth: 1,
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 12,
                  gap: 4,
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#FCA5A5' : '#991B1B' }}>
                  {pickLang(
                    language,
                    `कृपया ${Object.values(fieldErrors).filter(Boolean).length} फ़ील्ड सही करें:`,
                    `Please fix ${Object.values(fieldErrors).filter(Boolean).length} field(s):`,
                    `Please ${Object.values(fieldErrors).filter(Boolean).length} field(s) sahi karein:`
                  )}
                </Text>
                {Object.values(fieldErrors).filter(Boolean).slice(0, 3).map((msg, i) => (
                  <Text key={i} style={{ fontSize: 12, color: isDark ? '#FECACA' : '#B91C1C' }}>
                    • {msg}
                  </Text>
                ))}
              </View>
            )}

            {/* ================= STEP 1: ULTRA-SIMPLE TRADE, NAME & CITY ================= */}
            {currentStep === 1 && (
              <View style={{ gap: 12 }}>
                <AIVoiceFormAssistant
                  formType="onboarding"
                  partnerTier={partnerTier}
                  language={language}
                  onApplyFields={handleApplyVoiceFields}
                />

                {/* Card 1: Essential Identity */}
                <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                  <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                    {pickLang(language, '1. आपकी पहचान व संपर्क', '1. Basic Details & Phone', '1. Naam aur Phone')}
                  </Text>

                  <Text style={[styles.label, { color: themeColors.text, marginTop: 4 }]}>
                    {pickLang(language, archetypeSchema.nameFieldLabelHi, 'Full Name / Business Name', 'Poora Naam / Firm Name')}<Text style={styles.reqStar}> *</Text>
                  </Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.fullName) && styles.inputError]}
                    placeholder={pickLang(language, archetypeSchema.namePlaceholderHi, 'e.g. Ramesh Sharma', 'Example: Ramesh Sharma')}
                    placeholderTextColor={themeColors.textMuted}
                    value={fullName}
                    onChangeText={(txt) => {
                      setFullName(txt);
                      if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
                    }}
                  />
                  {fieldErrors.fullName ? <Text style={styles.inlineErrorText}>{fieldErrors.fullName}</Text> : null}

                  <Text style={[styles.label, { color: themeColors.text }]}>
                    {pickLang(language, 'मोबाइल नंबर (WhatsApp/OTP)', 'Mobile Number (WhatsApp/OTP)', 'Mobile Number (WhatsApp/OTP)')}<Text style={styles.reqStar}> *</Text>
                  </Text>
                  <View style={[styles.phoneBox, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder }, Boolean(fieldErrors.phone) && styles.inputError]}>
                    <Text style={[styles.prefix, { color: themeColors.text }]}>+91</Text>
                    <TextInput
                      style={[styles.phoneInput, { color: themeColors.text }]}
                      placeholder={pickLang(language, '10 अंकों का मोबाइल नंबर', '10-digit Indian mobile', '10-digit mobile number')}
                      placeholderTextColor={themeColors.textMuted}
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={phone}
                      onChangeText={(txt) => {
                        setPhone(txt.replace(/\D/g, '').slice(0, 10));
                        if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                      }}
                    />
                  </View>
                  {fieldErrors.phone ? <Text style={styles.inlineErrorText}>{fieldErrors.phone}</Text> : null}

                  {partnerTier === 'TURNKEY_CONTRACTOR' && (
                    <View style={{ marginTop: 10 }}>
                      <Text style={[styles.label, { color: themeColors.text, marginTop: 0 }]}>
                        {pickLang(language, 'आपका रोल:', 'Your Role:', 'Aapka Role:')}<Text style={styles.reqStar}> *</Text>
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
                        {CONTRACTOR_ROLE_MODES.map((rm) => {
                          const active = roleMode === rm.id;
                          const shortLbl =
                            rm.id === 'TAKER'
                              ? pickLang(language, 'ठेका लेना है', 'Take Projects', 'Work Taker')
                              : rm.id === 'GIVER'
                              ? pickLang(language, 'टीम हायर करनी है', 'Hire Teams', 'Hire Teams')
                              : pickLang(language, 'दोनों (लें व दें)', 'Both', 'Both');
                          return (
                            <TouchableOpacity
                              key={rm.id}
                              onPress={() => setRoleMode(rm.id)}
                              style={{
                                flex: 1,
                                paddingVertical: 8,
                                paddingHorizontal: 6,
                                borderRadius: 8,
                                borderWidth: 1.5,
                                borderColor: active ? '#6D28D9' : themeColors.cardBorder,
                                backgroundColor: active ? '#6D28D9' : themeColors.surface,
                                alignItems: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : themeColors.text }} numberOfLines={1}>
                                {shortLbl}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <Text style={[styles.label, { color: themeColors.text }]}>
                        {pickLang(language, 'कंपनी / फर्म का प्रकार:', 'Firm / Company Type:', 'Company / Firm Type:')}<Text style={styles.reqStar}> *</Text>
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {LEGAL_ENTITY_TYPES.map((ent) => {
                          const active = legalEntityType === ent.id;
                          return (
                            <TouchableOpacity
                              key={ent.id}
                              onPress={() => setLegalEntityType(ent.id)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: active ? '#6D28D9' : themeColors.cardBorder,
                                backgroundColor: active ? '#6D28D9' : themeColors.surface,
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : themeColors.text }}>
                                {pickLang(language, ent.labelHi, ent.labelEn, ent.labelHinglish || ent.labelEn)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {(() => {
                        const previewRule = getEntityKycRuleForContractor(legalEntityType, roleMode);
                        const reqs = [
                          previewRule.aadhaar === 'MANDATORY' ? pickLang(language, 'आधार', 'Aadhaar', 'Aadhaar') : '',
                          previewRule.pan === 'MANDATORY' ? 'PAN' : '',
                          previewRule.gstin === 'MANDATORY' ? 'GSTIN' : '',
                          previewRule.regNo === 'MANDATORY' ? 'CIN/Reg' : '',
                          previewRule.bank === 'MANDATORY' ? pickLang(language, 'बैंक खाता', 'Bank', 'Bank') : '',
                        ].filter(Boolean);
                        return (
                          <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.verified, marginTop: 6 }}>
                            ✓ {pickLang(language, 'Step 3 KYC में आवश्यक:', 'Step 3 KYC Required:', 'Step 3 KYC Zaroori:')} {reqs.join(' + ') || 'Aadhaar'}
                          </Text>
                        );
                      })()}
                    </View>
                  )}

                  {partnerTier === 'SUPPLIER' && (
                    <View style={{ marginTop: 10 }}>
                      <Text style={[styles.label, { color: themeColors.text, marginTop: 0 }]}>
                        {pickLang(language, 'दुकान / कंपनी का स्केल:', 'Store / Company Scale:', 'Shop Scale:')}<Text style={styles.reqStar}> *</Text>
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                        {SELLER_SCALES.map((sc) => {
                          const active = sellerScale === sc.id;
                          return (
                            <TouchableOpacity
                              key={sc.id}
                              onPress={() => setSellerScale(sc.id)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: active ? '#0F766E' : themeColors.cardBorder,
                                backgroundColor: active ? '#0F766E' : themeColors.surface,
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : themeColors.text }}>
                                {pickLang(language, sc.labelHi, sc.labelEn, sc.labelHinglish || sc.labelEn)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <Text style={[styles.label, { color: themeColors.text }]}>
                        {pickLang(language, 'दुकान / स्टोर का नाम', 'Shop / Store Name', 'Shop / Store Name')}<Text style={styles.reqStar}> *</Text>
                      </Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.storeName) && styles.inputError]}
                        placeholder={pickLang(language, 'उदा. मालवा बिल्डमार्ट ट्रेडर्स', 'e.g. Malwa Building Traders', 'Example: Malwa Building Traders')}
                        placeholderTextColor={themeColors.textMuted}
                        value={storeName}
                        onChangeText={(v) => {
                          setStoreName(v);
                          if (fieldErrors.storeName) setFieldErrors((p) => ({ ...p, storeName: '' }));
                        }}
                      />
                      {fieldErrors.storeName ? <Text style={styles.inlineErrorText}>{fieldErrors.storeName}</Text> : null}
                    </View>
                  )}
                </View>

                {/* Card 2: Work Category */}
                <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                  <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                    {partnerTier === 'SUPPLIER'
                      ? pickLang(language, '2. आप क्या बेचते / रेंट देते हैं?', '2. What Do You Supply?', '2. Samaan / Supply Category')
                      : pickLang(language, '2. आपका मुख्य काम (Category)', '2. Primary Trade / Domain', '2. Aapka Mukhya Kaam')}
                  </Text>

                  {partnerTier === 'TURNKEY_CONTRACTOR' ? (
                    <View style={{ marginTop: 4 }}>
                      <CascadingCategoryDropdowns
                        selectedMainId={selectedTurnkeyMainId}
                        selectedSubId={selectedTurnkeyId}
                        customWorkText={customSkillText}
                        categories={visibleTurnkeyCategories}
                        language={language}
                        onChangeMain={(main, defaultSub) => {
                          setSelectedTurnkeyMainId(main.id);
                          const matchTk = TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === defaultSub.id);
                          if (matchTk) applySelectedTurnkey(matchTk, main.id);
                        }}
                        onChangeSub={(sub) => {
                          const matchTk = TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === sub.id);
                          if (matchTk) applySelectedTurnkey(matchTk, selectedTurnkeyMainId);
                        }}
                        onChangeCustomWork={setCustomSkillText}
                      />

                      {!['audit_research', 'digital'].includes(activeTurnkeyDomain) && roleMode !== 'GIVER' && (
                        <View style={[styles.toggleCard, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, marginTop: 10 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.toggleTitle, { color: themeColors.text }]}>
                              {pickLang(language, 'क्या सामग्री (Material) सहित ठेका लेते हैं?', 'Include Material in Contract?', 'Material Sahit Theka Lete Hain?')}
                            </Text>
                            <Text style={[styles.toggleSub, { color: themeColors.textMuted }]}>
                              {includesMaterialSupply
                                ? pickLang(language, 'हाँ — मटेरियल + लेबर दोनों', 'Yes — Material + Labour turnkey', 'Haan — Material + Labour dono')
                                : pickLang(language, 'केवल लेबर व सुपरविज़न', 'Labour & supervision only', 'Sirf Labour & Supervision')}
                            </Text>
                          </View>
                          <Switch
                            value={includesMaterialSupply}
                            onValueChange={setIncludesMaterialSupply}
                            trackColor={{ false: '#CBD5E1', true: '#C4B5FD' }}
                            thumbColor={includesMaterialSupply ? '#6D28D9' : '#94A3B8'}
                          />
                        </View>
                      )}

                      {(() => {
                        const activeTkGroup = visibleTurnkeyCategories.find((g) => g.id === selectedTurnkeyMainId) || visibleTurnkeyCategories[0];
                        const siblingProjects = (activeTkGroup?.subcategories || []).filter((s) => s.id !== selectedTurnkeyId);
                        return (
                          <View style={{ marginTop: 8 }}>
                            <TouchableOpacity
                              onPress={() => setShowExtraServices((p) => !p)}
                              style={[styles.collapsiblePill, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}
                            >
                              <Text style={[styles.collapsiblePillText, { color: themeColors.trustBlue }]}>
                                {showExtraServices ? '▲ ' : '+ '}
                                {pickLang(
                                  language,
                                  `अतिरिक्त प्रोजेक्ट्स व न्यूनतम बजट (ऐच्छिक${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`,
                                  `Extra Projects & Min Budget (Optional${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`,
                                  `Aur Projects & Min Budget (Optional${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`
                                )}
                              </Text>
                            </TouchableOpacity>

                            {showExtraServices && (
                              <View style={{ marginTop: 8, gap: 8 }}>
                                {siblingProjects.length > 0 && (
                                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                                    {siblingProjects.map((sub) => {
                                      const chipId = sub.id;
                                      const checked = selectedExtraServices.includes(chipId);
                                      const chipLabel = pickLang(language, sub.nameHi, sub.nameEn, sub.nameEn);
                                      return (
                                        <TouchableOpacity
                                          key={sub.id}
                                          onPress={() =>
                                            setSelectedExtraServices((prev) =>
                                              prev.includes(chipId) ? prev.filter((x) => x !== chipId) : [...prev, chipId]
                                            )
                                          }
                                          style={{
                                            paddingHorizontal: 10,
                                            paddingVertical: 6,
                                            borderRadius: 999,
                                            borderWidth: 1,
                                            borderColor: checked ? '#6D28D9' : themeColors.cardBorder,
                                            backgroundColor: checked ? '#6D28D9' : themeColors.surface,
                                          }}
                                        >
                                          <Text style={{ fontSize: 12, fontWeight: '800', color: checked ? '#FFFFFF' : themeColors.text }}>
                                            {checked ? '✓ ' : '+ '}{chipLabel}
                                          </Text>
                                        </TouchableOpacity>
                                      );
                                    })}
                                  </View>
                                )}
                                {!['audit_research', 'digital'].includes(activeTurnkeyDomain) && roleMode !== 'GIVER' && (
                                  <View>
                                    <Text style={[styles.label, { color: themeColors.text }]}>
                                      {pickLang(language, 'न्यूनतम प्रोजेक्ट बजट (₹):', 'Min Project Budget (₹):', 'Min Project Budget (₹):')}
                                    </Text>
                                    <TextInput
                                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                                      placeholder="50000"
                                      placeholderTextColor={themeColors.textMuted}
                                      keyboardType="numeric"
                                      value={minProjectBudget}
                                      onChangeText={setMinProjectBudget}
                                    />
                                  </View>
                                )}
                              </View>
                            )}
                          </View>
                        );
                      })()}
                    </View>
                  ) : partnerType === 'CONTRACTOR' ? (
                    <View style={{ marginTop: 4 }}>
                      <CascadingCategoryDropdowns
                        selectedMainId={selectedMainCatId}
                        selectedSubId={selectedSubCatId}
                        customWorkText={customSkillText}
                        categories={visibleKarigarCategories}
                        language={language}
                        onChangeMain={(main, defaultSub) => applySelectedSubcategory(main, defaultSub)}
                        onChangeSub={(sub) => {
                          const main = visibleKarigarCategories.find((m) => m.id === selectedMainCatId) || visibleKarigarCategories[0] || SERVICE_CATEGORIES[0];
                          applySelectedSubcategory(main, sub);
                        }}
                        onChangeCustomWork={(txt) => {
                          setCustomSkillText(txt);
                          if (fieldErrors.customSkill) setFieldErrors((p) => ({ ...p, customSkill: '' }));
                        }}
                      />
                      {fieldErrors.customSkill ? <Text style={styles.inlineErrorText}>{fieldErrors.customSkill}</Text> : null}

                      {EMERGENCY_QUICK_TRADES.has(resolvedCanonicalCat) && (
                        <View style={[styles.toggleCard, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, marginTop: 10 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.text }}>
                              ⚡ {pickLang(language, '15-मिनट क्विक सर्विस अलर्ट पाएं?', 'Get 15-min Quick Visit Alerts?', '15-min Quick Service Alerts chahiye?')}
                            </Text>
                          </View>
                          <Switch
                            value={quickServiceEnabled}
                            onValueChange={setQuickServiceEnabled}
                            trackColor={{ false: '#CBD5E1', true: '#FDBA74' }}
                            thumbColor={quickServiceEnabled ? '#0F766E' : '#94A3B8'}
                          />
                        </View>
                      )}

                      {(() => {
                        const activeMainObj =
                          visibleKarigarCategories.find((m) => m.id === selectedMainCatId) || visibleKarigarCategories[0] || SERVICE_CATEGORIES[0];
                        const dynamicSiblings = (activeMainObj?.subcategories || []).filter((sub) => sub.id !== selectedSubCatId);
                        if (dynamicSiblings.length === 0) return null;
                        return (
                          <View style={{ marginTop: 8 }}>
                            <TouchableOpacity
                              onPress={() => setShowExtraServices((p) => !p)}
                              style={[styles.collapsiblePill, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}
                            >
                              <Text style={[styles.collapsiblePillText, { color: themeColors.trustBlue }]}>
                                {showExtraServices ? '▲ ' : '+ '}
                                {pickLang(
                                  language,
                                  `अतिरिक्त कौशल जोड़ें (ऐच्छिक${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`,
                                  `Add Extra Skills (Optional${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`,
                                  `Aur Skills Jodein (Optional${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`
                                )}
                              </Text>
                            </TouchableOpacity>
                            {showExtraServices && (
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                {dynamicSiblings.map((sub) => {
                                  const chipId = sub.id;
                                  const checked = selectedExtraServices.includes(chipId) || selectedExtraServices.includes(sub.canonicalTradeId);
                                  const chipLabel = pickLang(language, sub.nameHi, sub.nameEn, sub.nameEn);
                                  return (
                                    <TouchableOpacity
                                      key={sub.id}
                                      onPress={() =>
                                        setSelectedExtraServices((prev) =>
                                          prev.includes(chipId) ? prev.filter((x) => x !== chipId) : [...prev, chipId]
                                        )
                                      }
                                      style={{
                                        paddingHorizontal: 10,
                                        paddingVertical: 6,
                                        borderRadius: 999,
                                        borderWidth: 1,
                                        borderColor: checked ? '#EAB308' : themeColors.cardBorder,
                                        backgroundColor: checked ? '#EAB308' : themeColors.surface,
                                      }}
                                    >
                                      <Text style={{ fontSize: 12, fontWeight: '800', color: checked ? '#111827' : themeColors.text }}>
                                        {checked ? '✓ ' : '+ '}{chipLabel}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        );
                      })()}
                    </View>
                  ) : (
                    <View style={{ marginTop: 4 }}>
                      <SupplyCategoryPicker
                        value={vendorCategoryId}
                        onChange={setVendorCategoryId}
                        language={language}
                        groups={visibleSupplyGroups}
                      />
                      {(() => {
                        const activeSupGrp =
                          visibleSupplyGroups.find((g) => g.items.some((i) => i.id === vendorCategoryId)) || visibleSupplyGroups[0];
                        const extraSupItems = (activeSupGrp?.items || []).filter((i) => i.id !== vendorCategoryId);
                        if (extraSupItems.length === 0) return null;
                        return (
                          <View style={{ marginTop: 8 }}>
                            <TouchableOpacity
                              onPress={() => setShowExtraServices((p) => !p)}
                              style={[styles.collapsiblePill, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}
                            >
                              <Text style={[styles.collapsiblePillText, { color: themeColors.trustBlue }]}>
                                {showExtraServices ? '▲ ' : '+ '}
                                {pickLang(
                                  language,
                                  `अतिरिक्त सामग्री चुनें (ऐच्छिक${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`,
                                  `Add Extra Supply Categories (Optional${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`,
                                  `Aur Supply Chunein (Optional${selectedExtraServices.length > 0 ? ` • ${selectedExtraServices.length}` : ''})`
                                )}
                              </Text>
                            </TouchableOpacity>
                            {showExtraServices && (
                              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                {extraSupItems.map((supIt) => {
                                  const picked = selectedExtraServices.includes(supIt.id);
                                  const supLbl = pickLang(language, supIt.nameHi, supIt.nameEn || supIt.nameHi, supIt.nameEn || supIt.nameHi);
                                  return (
                                    <TouchableOpacity
                                      key={supIt.id}
                                      onPress={() =>
                                        setSelectedExtraServices((prev) =>
                                          prev.includes(supIt.id) ? prev.filter((x) => x !== supIt.id) : [...prev, supIt.id]
                                        )
                                      }
                                      style={{
                                        paddingHorizontal: 10,
                                        paddingVertical: 6,
                                        borderRadius: 999,
                                        borderWidth: 1,
                                        borderColor: picked ? '#0F766E' : themeColors.cardBorder,
                                        backgroundColor: picked ? '#0F766E' : themeColors.surface,
                                      }}
                                    >
                                      <Text style={{ fontSize: 12, fontWeight: '800', color: picked ? '#FFFFFF' : themeColors.text }}>
                                        {picked ? '✓ ' : '+ '}{supLbl}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        );
                      })()}
                    </View>
                  )}
                </View>

                {/* Card 3: Location (1-Tap GPS + City + Locality) */}
                <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={[styles.sectionCardTitle, { color: themeColors.text, marginBottom: 0 }]}>
                      {pickLang(language, '3. शहर व कार्य क्षेत्र', '3. City & Service Area', '3. Shehar aur Area')}
                    </Text>
                    <TouchableOpacity
                      onPress={handleDetectPartnerGps}
                      disabled={isDetectingGps}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: themeColors.surface,
                        borderWidth: 1,
                        borderColor: themeColors.trustBlue,
                        borderRadius: 999,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                      }}
                    >
                      {isDetectingGps ? (
                        <ActivityIndicator size="small" color={themeColors.trustBlue} />
                      ) : (
                        <MaterialIcons name="my-location" size={14} color={themeColors.trustBlue} />
                      )}
                      <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>
                        {isDetectingGps
                          ? pickLang(language, 'खोज रहे...', 'Locating...', 'Locating...')
                          : pickLang(language, 'GPS से भरें', 'Use GPS', 'Live GPS')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.row}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.label, { color: themeColors.text }]}>
                        {pickLang(language, 'शहर', 'City', 'City')}<Text style={styles.reqStar}> *</Text>
                      </Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.city) && styles.inputError]}
                        placeholder={pickLang(language, 'जैसे इंदौर, जयपुर, भोपाल', 'e.g. Indore, Jaipur, Bhopal', 'e.g. Indore, Jaipur, Bhopal')}
                        placeholderTextColor={themeColors.textMuted}
                        value={city}
                        onChangeText={(v) => {
                          setCity(v);
                          if (fieldErrors.city) setFieldErrors((p) => ({ ...p, city: '' }));
                        }}
                      />
                      {fieldErrors.city ? <Text style={styles.inlineErrorText}>{fieldErrors.city}</Text> : null}
                    </View>
                    <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
                      <Text style={[styles.label, { color: themeColors.text }]}>
                        {pickLang(language, 'इलाका / क्षेत्र', 'Locality', 'Area / Locality')}<Text style={styles.reqStar}> *</Text>
                      </Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.locality) && styles.inputError]}
                        placeholder={pickLang(language, 'जैसे मुख्य बाज़ार, कॉलोनी', 'e.g. Locality, Main Road', 'e.g. Locality, Main Road')}
                        placeholderTextColor={themeColors.textMuted}
                        value={locality}
                        onChangeText={(v) => {
                          setLocality(v);
                          if (fieldErrors.locality) setFieldErrors((p) => ({ ...p, locality: '' }));
                        }}
                      />
                      {fieldErrors.locality ? <Text style={styles.inlineErrorText}>{fieldErrors.locality}</Text> : null}
                    </View>
                  </View>
                </View>

                {/* Optional Backup Email / Password / PIN Accordion */}
                <TouchableOpacity
                  onPress={() => setShowOptionalBackup((p) => !p)}
                  style={[styles.collapsiblePill, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}
                >
                  <Text style={[styles.collapsiblePillText, { color: themeColors.textMuted }]}>
                    {showOptionalBackup ? '▲ ' : '+ '}
                    {pickLang(
                      language,
                      'ईमेल बैकअप, पासवर्ड व पिनकोड जोड़ें (ऐच्छिक)',
                      'Add Backup Email, Password & PIN Code (Optional)',
                      'Backup Email, Password & PIN Code Jodein (Optional)'
                    )}
                  </Text>
                </TouchableOpacity>

                {showOptionalBackup && (
                  <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                    <View style={styles.row}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.label, { color: themeColors.text, marginTop: 2 }]}>
                          {pickLang(language, 'ईमेल (ऐच्छिक):', 'Email (Optional):', 'Email (Optional):')}
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.optionalEmail) && styles.inputError]}
                          placeholder="partner@email.com"
                          placeholderTextColor={themeColors.textMuted}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          value={optionalEmail}
                          onChangeText={(v) => {
                            setOptionalEmail(v);
                            if (fieldErrors.optionalEmail) setFieldErrors((p) => ({ ...p, optionalEmail: '' }));
                          }}
                        />
                        {fieldErrors.optionalEmail ? <Text style={styles.inlineErrorText}>{fieldErrors.optionalEmail}</Text> : null}
                      </View>
                      <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
                        <Text style={[styles.label, { color: themeColors.text, marginTop: 2 }]}>
                          {pickLang(language, 'पासवर्ड (ऐच्छिक):', 'Password (Optional):', 'Password (Optional):')}
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.optionalPassword) && styles.inputError]}
                          placeholder={pickLang(language, 'कम से कम 6 अक्षर', 'Min 6 chars', 'Min 6 chars')}
                          placeholderTextColor={themeColors.textMuted}
                          secureTextEntry
                          value={optionalPassword}
                          onChangeText={(v) => {
                            setOptionalPassword(v);
                            if (fieldErrors.optionalPassword) setFieldErrors((p) => ({ ...p, optionalPassword: '' }));
                          }}
                        />
                        {fieldErrors.optionalPassword ? <Text style={styles.inlineErrorText}>{fieldErrors.optionalPassword}</Text> : null}
                      </View>
                    </View>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'पिन कोड (6 अंक - ऐच्छिक):', 'PIN Code (6 digits - Optional):', 'PIN Code (6 digits - Optional):')}
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.pinCode) && styles.inputError]}
                      value={pinCode}
                      keyboardType="numeric"
                      maxLength={6}
                      placeholder="462011"
                      placeholderTextColor={themeColors.textMuted}
                      onChangeText={(v) => {
                        setPinCode(v.replace(/\D/g, '').slice(0, 6));
                        if (fieldErrors.pinCode) setFieldErrors((p) => ({ ...p, pinCode: '' }));
                      }}
                    />
                    {fieldErrors.pinCode ? <Text style={styles.inlineErrorText}>{fieldErrors.pinCode}</Text> : null}
                  </View>
                )}
              </View>
            )}

            {/* ================= STEP 2: RATE / DELIVERY + REAL PHOTOS ================= */}
            {currentStep === 2 && (
              <View style={{ gap: 12 }}>
                {partnerTier === 'TURNKEY_CONTRACTOR' && roleMode === 'GIVER' ? (
                  <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                    <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                      {pickLang(language, 'आपको कैसी टीम हायर करनी है?', 'Hiring Requirement (Client Scope)', 'Aapko Kaunsi Team Chahiye?')}
                      <Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text, minHeight: 84, textAlignVertical: 'top', paddingTop: 10 }, Boolean(fieldErrors.neededWorkersScope) && styles.inputError]}
                      multiline
                      placeholder={pickLang(
                        language,
                        'उदा. हमें भोपाल और इंदौर में इलेक्ट्रिकल व फिट-आउट टीम चाहिए...',
                        'e.g. Need civil & electrical fit-out teams in Bhopal & Indore...',
                        'Example: Bhopal me civil & electrical team chahiye...'
                      )}
                      placeholderTextColor={themeColors.textMuted}
                      value={neededWorkersScope}
                      onChangeText={(v) => {
                        setNeededWorkersScope(v);
                        if (fieldErrors.neededWorkersScope) setFieldErrors((p) => ({ ...p, neededWorkersScope: '' }));
                      }}
                    />
                    {fieldErrors.neededWorkersScope ? <Text style={styles.inlineErrorText}>{fieldErrors.neededWorkersScope}</Text> : null}
                  </View>
                ) : partnerType === 'CONTRACTOR' ? (
                  <>
                    {/* Compact Experience + Solo/Team Card */}
                    <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.label, { color: themeColors.text, marginTop: 0 }]}>
                            {pickLang(language, 'अनुभव (साल)', 'Experience (Yrs)', 'Experience (Yrs)')}
                          </Text>
                          <TextInput
                            style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                            placeholder="5"
                            placeholderTextColor={themeColors.textMuted}
                            keyboardType="numeric"
                            value={experienceYears}
                            onChangeText={setExperienceYears}
                          />
                        </View>
                        <View style={{ flex: 1.5, minWidth: 0 }}>
                          <Text style={[styles.label, { color: themeColors.text, marginTop: 0 }]}>
                            {pickLang(language, 'कार्य मोड', 'Work Setup', 'Kaam Setup')}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity
                              onPress={() => setIsTeamThekedar(false)}
                              style={{
                                flex: 1,
                                height: 40,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: !isTeamThekedar ? themeColors.trustBlue : themeColors.cardBorder,
                                backgroundColor: !isTeamThekedar ? themeColors.trustBlue : themeColors.surface,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: !isTeamThekedar ? '#FFFFFF' : themeColors.text }} numberOfLines={1}>
                                {pickLang(language, '👤 अकेले', '👤 Solo', '👤 Akela')}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setIsTeamThekedar(true)}
                              style={{
                                flex: 1,
                                height: 40,
                                borderRadius: 8,
                                borderWidth: 1,
                                borderColor: isTeamThekedar ? themeColors.trustBlue : themeColors.cardBorder,
                                backgroundColor: isTeamThekedar ? themeColors.trustBlue : themeColors.surface,
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: isTeamThekedar ? '#FFFFFF' : themeColors.text }} numberOfLines={1}>
                                {pickLang(language, '👥 टीम सहित', '👥 With Team', '👥 Team Hai')}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                      {isTeamThekedar && (
                        <View style={{ marginTop: 8 }}>
                          <Text style={[styles.label, { color: themeColors.text, marginTop: 0 }]}>
                            {pickLang(language, 'टीम में कितने लोग हैं?', 'How many people in your team?', 'Team me kitne log hain?')}
                          </Text>
                          <TextInput
                            style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                            placeholder="6"
                            placeholderTextColor={themeColors.textMuted}
                            keyboardType="numeric"
                            value={teamSize}
                            onChangeText={setTeamSize}
                          />
                        </View>
                      )}
                    </View>

                    {/* Focused Digital Rate Card (Only Mandatory Fields Upfront!) */}
                    <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                      <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                        💰 {pickLang(language, `${activeTradeProfile.nameHindi} — मुख्य दर कार्ड *`, 'Primary Rate Card *', 'Mukhya Rate Card *')}
                      </Text>

                      <View style={styles.modeChipsWrap}>
                        {activeTradeProfile.rateModes.map((mode) => {
                          const isSelected = selectedPrimaryModeId === mode.id;
                          return (
                            <TouchableOpacity
                              key={mode.id}
                              style={[
                                styles.modeChip,
                                { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                                isSelected && { backgroundColor: themeColors.trustBlue, borderColor: themeColors.trustBlue },
                              ]}
                              onPress={() => {
                                setSelectedPrimaryModeId(mode.id);
                                setThekaUnitLabel(mode.unitHi);
                              }}
                            >
                              <Text style={[styles.modeChipText, { color: isSelected ? '#FFFFFF' : themeColors.text }]}>
                                {mode.labelHi}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {fieldErrors.rateMode ? <Text style={styles.inlineErrorText}>{fieldErrors.rateMode}</Text> : null}

                      {(() => {
                        const selMode =
                          activeTradeProfile.rateModes.find((m) => m.id === selectedPrimaryModeId) || activeTradeProfile.rateModes[0];
                        return (
                          <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.trustBlue, marginBottom: 6 }}>
                            📊 {pickLang(language, 'बाजार मानक:', 'Market Benchmark:', 'Market Rate:')} {selMode.fairRangeHi}
                          </Text>
                        );
                      })()}

                      {activeTradeProfile.contractorFields
                        .filter((field) =>
                          Boolean(field.alwaysMandatory || (field.mandatoryWhenModes && field.mandatoryWhenModes.includes(selectedPrimaryModeId)))
                        )
                        .map((field) => {
                          const val = tradeFieldValues[field.key] || '';
                          const fErr = fieldErrors[field.key];
                          return (
                            <View key={field.key} style={styles.dynamicRateFieldWrap}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Text style={[styles.rateFieldLabel, { color: themeColors.text }]}>
                                  {field.labelHi.replace(' *', '')}<Text style={styles.reqStar}> *</Text>
                                </Text>
                                <Text style={styles.rateUnitPill}>{field.unitHi}</Text>
                              </View>
                              <TextInput
                                style={[
                                  styles.rateInput,
                                  { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
                                  Boolean(fErr) && styles.inputError,
                                ]}
                                placeholder={field.placeholder ? (String(field.placeholder).startsWith('उदा.') ? field.placeholder : `e.g. ${field.placeholder}`) : '500'}
                                placeholderTextColor={themeColors.textMuted}
                                keyboardType={field.isNumeric ? 'numeric' : 'default'}
                                value={val}
                                onChangeText={(txt) => {
                                  handleTradeFieldChange(field.key, txt, field.mapsToColumn);
                                  if (fErr) setFieldErrors((p) => ({ ...p, [field.key]: '' }));
                                }}
                              />
                              {fErr ? <Text style={styles.inlineErrorText}>{fErr}</Text> : null}
                            </View>
                          );
                        })}

                      {/* Progressive Disclosure for Bio, Entity, Quotation Style, Sample & Optional Rates */}
                      <TouchableOpacity
                        onPress={() => setShowMoreStep2((p) => !p)}
                        style={[styles.collapsiblePill, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, marginTop: 10 }]}
                      >
                        <Text style={[styles.collapsiblePillText, { color: themeColors.textMuted }]}>
                          {showMoreStep2 ? '▲ ' : '+ '}
                          {pickLang(
                            language,
                            'प्रोफाइल बायो, कोटेशन, उदाहरण व अन्य दरें (ऐच्छिक)',
                            'Add Bio, Quotation Style, Sample & Extra Rates (Optional)',
                            'Bio, Quotation Style, Sample & Extra Rates (Optional)'
                          )}
                        </Text>
                      </TouchableOpacity>

                      {showMoreStep2 && (
                        <View style={{ marginTop: 10, gap: 8 }}>
                          {activeTradeProfile.contractorFields
                            .filter(
                              (field) =>
                                !Boolean(
                                  field.alwaysMandatory || (field.mandatoryWhenModes && field.mandatoryWhenModes.includes(selectedPrimaryModeId))
                                )
                            )
                            .map((field) => {
                              const val = tradeFieldValues[field.key] || '';
                              const fErr = fieldErrors[field.key];
                              return (
                                <View key={field.key}>
                                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Text style={[styles.rateFieldLabel, { color: themeColors.text }]}>
                                      {field.labelHi.replace(' *', '')}
                                    </Text>
                                    <Text style={styles.rateUnitPill}>{field.unitHi}</Text>
                                  </View>
                                  <TextInput
                                    style={[styles.rateInput, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fErr) && styles.inputError]}
                                    placeholder={field.placeholder ? String(field.placeholder) : 'Optional'}
                                    placeholderTextColor={themeColors.textMuted}
                                    keyboardType={field.isNumeric ? 'numeric' : 'default'}
                                    value={val}
                                    onChangeText={(txt) => {
                                      handleTradeFieldChange(field.key, txt, field.mapsToColumn);
                                      if (fErr) setFieldErrors((p) => ({ ...p, [field.key]: '' }));
                                    }}
                                  />
                                  {fErr ? <Text style={styles.inlineErrorText}>{fErr}</Text> : null}
                                </View>
                              );
                            })}

                          <Text style={[styles.label, { color: themeColors.text }]}>{archetypeSchema.entityLabelHi}:</Text>
                          <View style={styles.chipWrapRow}>
                            {archetypeSchema.entityOptions.map((opt) => {
                              const active = selectedEntityType === opt;
                              return (
                                <TouchableOpacity
                                  key={opt}
                                  style={[styles.archetypeChip, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }, active && styles.archetypeChipActive]}
                                  onPress={() => setEntityType(opt)}
                                >
                                  <Text style={[styles.archetypeChipText, { color: active ? '#FFFFFF' : themeColors.text }]}>{opt}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>

                          <Text style={[styles.label, { color: themeColors.text }]}>
                            {pickLang(language, 'कोटेशन / बिलिंग तरीका:', 'Quotation / Billing Mode:', 'Quotation Mode:')}
                          </Text>
                          <View style={styles.chipWrapRow}>
                            {archetypeSchema.quotationModes.map((qMode) => {
                              const active = selectedQuotationMethod === qMode;
                              return (
                                <TouchableOpacity
                                  key={qMode}
                                  style={[styles.archetypeChip, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }, active && styles.archetypeChipActive]}
                                  onPress={() => setQuotationMethod(qMode)}
                                >
                                  <Text style={[styles.archetypeChipText, { color: active ? '#FFFFFF' : themeColors.text }]}>{qMode}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>

                          {archetypeSchema.extraFields.map((ef) => {
                            const currentVal = extraArchetypeFields[ef.key] || '';
                            if (ef.type === 'select' && ef.options && ef.options.length > 0) {
                              const activeOpt = currentVal || ef.options[0];
                              return (
                                <View key={ef.key}>
                                  <Text style={[styles.label, { color: themeColors.text }]}>{pickLang(language, ef.labelHi, (ef as any).labelEn || ef.labelHi, (ef as any).labelEn || ef.labelHi)}:</Text>
                                  <View style={styles.chipWrapRow}>
                                    {ef.options.map((opt) => {
                                      const active = activeOpt === opt;
                                      return (
                                        <TouchableOpacity
                                          key={opt}
                                          style={[styles.archetypeChip, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }, active && styles.archetypeChipActive]}
                                          onPress={() => setExtraArchetypeFields((prev) => ({ ...prev, [ef.key]: opt }))}
                                        >
                                          <Text style={[styles.archetypeChipText, { color: active ? '#FFFFFF' : themeColors.text }]}>{opt}</Text>
                                        </TouchableOpacity>
                                      );
                                    })}
                                  </View>
                                </View>
                              );
                            }
                            return (
                              <View key={ef.key}>
                                <Text style={[styles.label, { color: themeColors.text }]}>{ef.labelHi}:</Text>
                                <TextInput
                                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                                  placeholder={ef.placeholderHi}
                                  placeholderTextColor={themeColors.textMuted}
                                  keyboardType={ef.type === 'number' ? 'numeric' : 'default'}
                                  value={currentVal}
                                  onChangeText={(txt) => setExtraArchetypeFields((prev) => ({ ...prev, [ef.key]: txt }))}
                                />
                              </View>
                            );
                          })}

                          <Text style={[styles.label, { color: themeColors.text }]}>
                            {pickLang(language, 'संक्षिप्त परिचय (Bio):', 'Short Bio / Experience Note:', 'Short Bio:')}
                          </Text>
                          <TextInput
                            style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text, minHeight: 60, textAlignVertical: 'top', paddingTop: 8 }]}
                            multiline
                            placeholder={archetypeSchema.sampleProfile.sampleBio}
                            placeholderTextColor={themeColors.textMuted}
                            value={workBioText}
                            onChangeText={setWorkBioText}
                          />

                          <TouchableOpacity
                            style={[styles.sampleToggleBtn, { alignSelf: 'flex-start' }]}
                            onPress={() => setShowSampleProfilePreview((prev) => !prev)}
                          >
                            <Text style={styles.sampleToggleBtnText}>
                              {showSampleProfilePreview
                                ? pickLang(language, 'उदाहरण छिपाएं ▲', 'Hide Sample ▲', 'Hide Sample ▲')
                                : pickLang(language, '👁️ आदर्श उदाहरण प्रोफाइल देखें ▼', '👁️ View Sample Profile ▼', '👁️ Sample Profile Dekhein ▼')}
                            </Text>
                          </TouchableOpacity>

                          {showSampleProfilePreview && (
                            <View style={[styles.sampleCardBox, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
                              <Text style={[styles.sampleRowText, { color: themeColors.text }]}>
                                {archetypeSchema.sampleProfile.samplePersonOrFirm} • {archetypeSchema.sampleProfile.rateBreakdown}
                              </Text>
                              <Text style={[styles.sampleRowText, { color: themeColors.textMuted }]}>
                                {archetypeSchema.sampleProfile.sampleBio}
                              </Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  </>
                ) : (
                  /* SUPPLIER DELIVERY & SHOP MODE CARD */
                  <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                    <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                      🚚 {pickLang(language, 'डिलीवरी दायरा व दुकान प्रकार', 'Delivery Radius & Shop Mode', 'Delivery Radius & Shop Type')}
                    </Text>

                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'डिलीवरी दायरा (km)', 'Max Delivery Radius (km)', 'Delivery Range (km)')}<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      {['0', '5', '10', '25', '50'].map((kmVal) => {
                        const active = deliveryRadiusKm.trim() === kmVal;
                        return (
                          <TouchableOpacity
                            key={kmVal}
                            onPress={() => {
                              setDeliveryRadiusKm(kmVal);
                              if (fieldErrors.deliveryRadiusKm) setFieldErrors((p) => ({ ...p, deliveryRadiusKm: '' }));
                            }}
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 8,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: active ? '#0F766E' : themeColors.cardBorder,
                              backgroundColor: active ? '#0F766E' : themeColors.surface,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : themeColors.text }}>
                              {kmVal === '0' ? pickLang(language, '0 km (पिकअप)', '0 km (Pickup)', '0 km (Pickup)') : `${kmVal} km`}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                      <TextInput
                        style={[styles.input, { width: 78, backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.deliveryRadiusKm) && styles.inputError]}
                        placeholder="km"
                        placeholderTextColor={themeColors.textMuted}
                        keyboardType="numeric"
                        value={deliveryRadiusKm}
                        onChangeText={(v) => {
                          setDeliveryRadiusKm(v.replace(/\D/g, ''));
                          if (fieldErrors.deliveryRadiusKm) setFieldErrors((p) => ({ ...p, deliveryRadiusKm: '' }));
                        }}
                      />
                    </View>
                    {fieldErrors.deliveryRadiusKm ? <Text style={styles.inlineErrorText}>{fieldErrors.deliveryRadiusKm}</Text> : null}

                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'व्यवसाय प्रकार:', 'Business Type:', 'Business Mode:')}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {([
                        { id: 'RETAILER', label: pickLang(language, 'रिटेलर', 'Retailer', 'Retailer') },
                        { id: 'WHOLESALER', label: pickLang(language, 'थोक', 'Wholesaler', 'Wholesaler') },
                        { id: 'DISTRIBUTOR', label: pickLang(language, 'डिस्ट्रीब्यूटर', 'Distributor', 'Distributor') },
                        { id: 'MANUFACTURER', label: pickLang(language, 'निर्माता', 'Manufacturer', 'Manufacturer') },
                        { id: 'RENTAL', label: pickLang(language, 'रेंटल', 'Rental', 'Rental') },
                      ] as const).map((bt) => {
                        const active = supplierBusinessType === bt.id;
                        return (
                          <TouchableOpacity
                            key={bt.id}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: active ? '#0F766E' : themeColors.cardBorder,
                              backgroundColor: active ? '#0F766E' : themeColors.surface,
                            }}
                            onPress={() => setSupplierBusinessType(bt.id)}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : themeColors.text }}>
                              {bt.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <TouchableOpacity
                      onPress={() => setShowMoreStep2((p) => !p)}
                      style={[styles.collapsiblePill, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, marginTop: 10 }]}
                    >
                      <Text style={[styles.collapsiblePillText, { color: themeColors.textMuted }]}>
                        {showMoreStep2 ? '▲ ' : '+ '}
                        {pickLang(language, 'दुकान समय, MOQ व फ्री डिलीवरी (ऐच्छिक)', 'Shop Hours, MOQ & Free Delivery (Optional)', 'Shop Hours & Free Delivery Limit (Optional)')}
                      </Text>
                    </TouchableOpacity>

                    {showMoreStep2 && (
                      <View style={{ marginTop: 8, gap: 6 }}>
                        <Text style={[styles.label, { color: themeColors.text }]}>
                          {pickLang(language, 'फ्री डिलीवरी न्यूनतम आर्डर (₹):', 'Free Delivery Min Order (₹):', 'Free Delivery Min Order (₹):')}
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          placeholder="3000"
                          placeholderTextColor={themeColors.textMuted}
                          keyboardType="numeric"
                          value={minFreeDeliveryAmount}
                          onChangeText={(v) => setMinFreeDeliveryAmount(v.replace(/\D/g, ''))}
                        />
                        <View style={styles.row}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[styles.label, { color: themeColors.text }]}>
                              {pickLang(language, 'खुलने का समय:', 'Store Hours:', 'Store Hours:')}
                            </Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                              value={supplierWorkingHours}
                              onChangeText={setSupplierWorkingHours}
                              placeholder="09:00 AM - 08:00 PM"
                              placeholderTextColor={themeColors.textMuted}
                            />
                          </View>
                          <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
                            <Text style={[styles.label, { color: themeColors.text }]}>MOQ:</Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                              keyboardType="numeric"
                              value={supplierDefaultMoq}
                              onChangeText={(v) => {
                                setSupplierDefaultMoq(v.replace(/\D/g, ''));
                                if (fieldErrors.supplierDefaultMoq) setFieldErrors((p) => ({ ...p, supplierDefaultMoq: '' }));
                              }}
                              placeholder="1"
                              placeholderTextColor={themeColors.textMuted}
                            />
                            {fieldErrors.supplierDefaultMoq ? <Text style={styles.inlineErrorText}>{fieldErrors.supplierDefaultMoq}</Text> : null}
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                )}

                {/* Unified Clean Photos Card (Merged old Step 4 + Selfie here!) */}
                <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                  <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                    📷 {pickLang(
                      language,
                      partnerType === 'VENDOR' ? 'प्रोफाइल व दुकान की फोटो (ऐच्छिक)' : 'सेल्फी व पिछले काम की फोटो (ऐच्छिक)',
                      partnerType === 'VENDOR' ? 'Logo & Shop Photos (Optional — 3x Orders)' : 'Selfie & Past Work Photos (Optional — 3x Bookings)',
                      'Profile Selfie & Kaam Ki Photos (Optional)'
                    )}
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: themeColors.surface,
                        borderWidth: 1,
                        borderColor: themeColors.trustBlue,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 10,
                        minHeight: 42,
                      }}
                      onPress={() => handlePickImage('avatar')}
                      disabled={isUploading}
                    >
                      <Ionicons name="person-circle-outline" size={18} color={themeColors.trustBlue} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>
                        {avatarUrl
                          ? pickLang(language, '✓ सेल्फी बदलें', '✓ Change Selfie', '✓ Selfie Badlein')
                          : pickLang(language, 'प्रोफाइल सेल्फी', 'Add Selfie / Logo', 'Profile Selfie')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        backgroundColor: themeColors.surface,
                        borderWidth: 1,
                        borderColor: themeColors.verified,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 10,
                        minHeight: 42,
                      }}
                      onPress={() => handlePickImage('work', false)}
                      disabled={isUploading}
                    >
                      <Ionicons name="images-outline" size={16} color={themeColors.verified} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.verified }}>
                        {pickLang(language, 'काम की फोटो (गैलरी)', 'Work Photo (Gallery)', 'Work Photo (Gallery)')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        backgroundColor: themeColors.surface,
                        borderWidth: 1,
                        borderColor: themeColors.cardBorder,
                        paddingHorizontal: 10,
                        paddingVertical: 10,
                        borderRadius: 10,
                        minHeight: 42,
                      }}
                      onPress={() => handlePickImage('work', true)}
                      disabled={isUploading}
                    >
                      <Ionicons name="camera-outline" size={16} color={themeColors.text} />
                      <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.text }}>
                        {pickLang(language, 'कैमरा', 'Camera', 'Camera')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {isUploading && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                      <ActivityIndicator size="small" color={themeColors.trustBlue} />
                      <Text style={{ fontSize: 12, color: themeColors.textMuted }}>
                        {pickLang(language, 'फोटो अपलोड हो रही है...', 'Uploading photo...', 'Uploading...')}
                      </Text>
                    </View>
                  )}

                  {(avatarUrl || extraPortfolioPhotos.length > 0) && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
                      {avatarUrl ? (
                        <Image
                          source={{ uri: avatarUrl }}
                          style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: themeColors.verified }}
                        />
                      ) : null}
                      {extraPortfolioPhotos.map((ph) => (
                        <View key={ph.id} style={{ width: 80, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: themeColors.verified }}>
                          <Image source={{ uri: ph.imageUrl }} style={{ width: 80, height: 58, backgroundColor: '#E2E8F0' }} resizeMode="cover" />
                        </View>
                      ))}
                    </View>
                  )}

                  {extraPortfolioPhotos.length > 0 && (
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text, marginTop: 8 }]}
                      placeholder={pickLang(language, 'काम का शीर्षक (जैसे मॉड्यूलर किचन)', 'Project caption (optional)', 'Project title (optional)')}
                      placeholderTextColor={themeColors.textMuted}
                      value={workPhotoTitle}
                      onChangeText={setWorkPhotoTitle}
                    />
                  )}
                  {fieldErrors.workPhotoUrl ? <Text style={styles.inlineErrorText}>{fieldErrors.workPhotoUrl}</Text> : null}
                </View>
              </View>
            )}

            {/* ================= STEP 3: SMART MANDATORY KYC + UPI-FIRST PAYOUT + 1-TAP SUBMIT ================= */}
            {currentStep === 3 && (() => {
              const kycRules =
                partnerTier === 'SUPPLIER'
                  ? getSellerScaleMeta(sellerScale).rules
                  : partnerTier === 'TURNKEY_CONTRACTOR'
                  ? getEntityKycRuleForContractor(legalEntityType, roleMode)
                  : { aadhaar: 'MANDATORY' as const, pan: 'OPTIONAL' as const, gstin: 'OPTIONAL' as const, regNo: 'NA' as const, bank: 'OPTIONAL' as const };
              const isBankMandatory = kycRules.bank === 'MANDATORY';

              return (
                <View style={{ gap: 12 }}>
                  {/* Card 1: Mandatory KYC First, Optional IDs Collapsible */}
                  <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                    <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                      🛡️ {pickLang(language, '1. सुरक्षा पहचान सत्यापन (KYC)', '1. Identity Verification (KYC)', '1. Govt ID KYC')}
                    </Text>

                    {kycRules.aadhaar === 'MANDATORY' && (
                      <>
                        <Text style={[styles.label, { color: themeColors.text }]}>
                          {pickLang(language, '12-अंकीय आधार नंबर (Verhoeff सत्यापित)', '12-Digit Aadhaar Number', '12-Digit Aadhaar Number')}
                          <Text style={styles.reqStar}> *</Text>
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.aadhaarNumber) && styles.inputError]}
                          placeholder={pickLang(language, '12 अंकों का आधार नंबर', '12-digit valid Aadhaar number', '12-digit Aadhaar number')}
                          placeholderTextColor={themeColors.textMuted}
                          keyboardType="numeric"
                          maxLength={14}
                          value={aadhaarNumber}
                          onChangeText={(v) => {
                            setAadhaarNumber(v);
                            if (fieldErrors.aadhaarNumber) setFieldErrors((p) => ({ ...p, aadhaarNumber: '' }));
                          }}
                        />
                        {fieldErrors.aadhaarNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.aadhaarNumber}</Text> : null}

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                          <TouchableOpacity
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: themeColors.surface, borderWidth: 1, borderColor: themeColors.trustBlue, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
                            onPress={() => handlePickImage('aadhaar')}
                          >
                            <Ionicons name="camera" size={16} color={themeColors.trustBlue} />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>
                              {aadhaarPhotoUrl
                                ? pickLang(language, '✓ आधार फोटो बदलें', '✓ Change ID Photo', '✓ ID Photo Badlein')
                                : pickLang(language, 'आधार फोटो अपलोड (ऐच्छिक)', 'Upload ID Photo (Optional)', 'ID Photo Upload (Optional)')}
                            </Text>
                          </TouchableOpacity>
                          {aadhaarPhotoUrl ? (
                            <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.verified }}>
                              🔒 {pickLang(language, 'सुरक्षित अपलोड', 'Uploaded', 'Uploaded')}
                            </Text>
                          ) : null}
                        </View>
                      </>
                    )}

                    {kycRules.pan === 'MANDATORY' && (
                      <>
                        <Text style={[styles.label, { color: themeColors.text }]}>
                          {pickLang(language, 'पैन कार्ड नंबर (PAN)', 'PAN Card Number', 'PAN Number')}<Text style={styles.reqStar}> *</Text>
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.panNumber) && styles.inputError]}
                          placeholder="ABCDE1234F"
                          placeholderTextColor={themeColors.textMuted}
                          autoCapitalize="characters"
                          maxLength={10}
                          value={panNumber}
                          onChangeText={(v) => {
                            setPanNumber(v.toUpperCase());
                            if (fieldErrors.panNumber) setFieldErrors((p) => ({ ...p, panNumber: '' }));
                          }}
                        />
                        {fieldErrors.panNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.panNumber}</Text> : null}
                      </>
                    )}

                    {kycRules.gstin === 'MANDATORY' && (
                      <>
                        <Text style={[styles.label, { color: themeColors.text }]}>
                          {pickLang(language, 'GSTIN नंबर (15 अंक)', 'GSTIN (15-digit)', 'GSTIN (15-digit)')}<Text style={styles.reqStar}> *</Text>
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.gstin) && styles.inputError]}
                          placeholder="27AABCU9603R1ZM"
                          placeholderTextColor={themeColors.textMuted}
                          autoCapitalize="characters"
                          maxLength={15}
                          value={gstNumber}
                          onChangeText={(v) => {
                            setGstNumber(v.toUpperCase());
                            if (fieldErrors.gstin) setFieldErrors((p) => ({ ...p, gstin: '' }));
                          }}
                        />
                        {fieldErrors.gstin ? <Text style={styles.inlineErrorText}>{fieldErrors.gstin}</Text> : null}
                      </>
                    )}

                    {kycRules.regNo === 'MANDATORY' && (
                      <>
                        <Text style={[styles.label, { color: themeColors.text }]}>
                          {partnerTier === 'SUPPLIER'
                            ? language === 'hi'
                              ? getSellerScaleMeta(sellerScale).rules.regLabelHi || 'CIN / LLPIN / Registration No.'
                              : sellerScale === 'NGO_TRUST_SOCIETY'
                              ? 'Trust Deed / 12A-80G / Reg No.'
                              : sellerScale === 'PROPRIETORSHIP_PARTNERSHIP'
                              ? 'Udyam / Shop Act Reg No. (Optional)'
                              : 'CIN / LLPIN Number'
                            : pickLang(language, 'CIN / संस्था पंजीयन नं.', 'CIN / Registration No.', 'CIN / Reg No.')}
                          <Text style={styles.reqStar}> *</Text>
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.registrationNumber) && styles.inputError]}
                          placeholder="U12345MP2023PTC123456"
                          placeholderTextColor={themeColors.textMuted}
                          autoCapitalize="characters"
                          value={registrationNumber}
                          onChangeText={(v) => {
                            setRegistrationNumber(v.toUpperCase());
                            if (fieldErrors.registrationNumber) setFieldErrors((p) => ({ ...p, registrationNumber: '' }));
                          }}
                        />
                        {fieldErrors.registrationNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.registrationNumber}</Text> : null}
                      </>
                    )}

                    <TouchableOpacity
                      onPress={() => setShowOptionalKyc((p) => !p)}
                      style={[styles.collapsiblePill, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, marginTop: 10 }]}
                    >
                      <Text style={[styles.collapsiblePillText, { color: themeColors.trustBlue }]}>
                        {showOptionalKyc ? '▲ ' : '+ '}
                        {pickLang(
                          language,
                          'PAN / GSTIN / ITI प्रमाणपत्र जोड़ें (ऐच्छिक — ब्लू टिक)',
                          'Add PAN / GSTIN / ITI Certificate (Optional — Blue Tick)',
                          'PAN / GSTIN / ITI Certificate Jodein (Optional — Blue Tick)'
                        )}
                      </Text>
                    </TouchableOpacity>

                    {showOptionalKyc && (
                      <View style={{ marginTop: 8, gap: 6 }}>
                        {kycRules.aadhaar === 'OPTIONAL' && (
                          <>
                            <Text style={[styles.label, { color: themeColors.text }]}>
                              {pickLang(language, 'आधार नंबर (वैकल्पिक):', 'Aadhaar (Optional):', 'Aadhaar (Optional):')}
                            </Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.aadhaarNumber) && styles.inputError]}
                              placeholder="12-digit Aadhaar"
                              placeholderTextColor={themeColors.textMuted}
                              keyboardType="numeric"
                              maxLength={14}
                              value={aadhaarNumber}
                              onChangeText={(v) => {
                                setAadhaarNumber(v);
                                if (fieldErrors.aadhaarNumber) setFieldErrors((p) => ({ ...p, aadhaarNumber: '' }));
                              }}
                            />
                            {fieldErrors.aadhaarNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.aadhaarNumber}</Text> : null}
                          </>
                        )}

                        {kycRules.pan !== 'MANDATORY' && (
                          <>
                            <Text style={[styles.label, { color: themeColors.text }]}>
                              {pickLang(language, 'पैन कार्ड (PAN - वैकल्पिक):', 'PAN Card (Optional):', 'PAN Card (Optional):')}
                            </Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.panNumber) && styles.inputError]}
                              placeholder="ABCDE1234F"
                              placeholderTextColor={themeColors.textMuted}
                              autoCapitalize="characters"
                              maxLength={10}
                              value={panNumber}
                              onChangeText={(v) => {
                                setPanNumber(v.toUpperCase());
                                if (fieldErrors.panNumber) setFieldErrors((p) => ({ ...p, panNumber: '' }));
                              }}
                            />
                            {fieldErrors.panNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.panNumber}</Text> : null}
                          </>
                        )}

                        {kycRules.gstin !== 'MANDATORY' && (
                          <>
                            <Text style={[styles.label, { color: themeColors.text }]}>
                              {pickLang(language, 'GSTIN नंबर (वैकल्पिक):', 'GSTIN (Optional):', 'GSTIN (Optional):')}
                            </Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.gstin) && styles.inputError]}
                              placeholder="27AABCU9603R1ZM"
                              placeholderTextColor={themeColors.textMuted}
                              autoCapitalize="characters"
                              maxLength={15}
                              value={gstNumber}
                              onChangeText={(v) => {
                                setGstNumber(v.toUpperCase());
                                if (fieldErrors.gstin) setFieldErrors((p) => ({ ...p, gstin: '' }));
                              }}
                            />
                            {fieldErrors.gstin ? <Text style={styles.inlineErrorText}>{fieldErrors.gstin}</Text> : null}
                          </>
                        )}

                        {kycRules.regNo === 'OPTIONAL' && (
                          <>
                            <Text style={[styles.label, { color: themeColors.text }]}>
                              {pickLang(language, 'Udyam / संस्था पंजीयन (वैकल्पिक):', 'Udyam / Reg No. (Optional):', 'Udyam / Reg No. (Optional):')}
                            </Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.registrationNumber) && styles.inputError]}
                              placeholder="UDYAM-XX-00-0000000"
                              placeholderTextColor={themeColors.textMuted}
                              autoCapitalize="characters"
                              value={registrationNumber}
                              onChangeText={(v) => {
                                setRegistrationNumber(v.toUpperCase());
                                if (fieldErrors.registrationNumber) setFieldErrors((p) => ({ ...p, registrationNumber: '' }));
                              }}
                            />
                            {fieldErrors.registrationNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.registrationNumber}</Text> : null}
                          </>
                        )}

                        {partnerType === 'CONTRACTOR' && (
                          <TouchableOpacity
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: themeColors.surface, borderWidth: 1, borderColor: themeColors.trustBlue, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start', marginTop: 4 }}
                            onPress={() => handlePickImage('license')}
                          >
                            <Ionicons name="ribbon-outline" size={16} color={themeColors.trustBlue} />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>
                              {tradeLicenseUrl
                                ? pickLang(language, '✓ ITI / लाइसेंस जुड़ा', '✓ Certificate Attached', '✓ Certificate Uploaded')
                                : pickLang(language, 'ITI / लाइसेंस अपलोड (ऐच्छिक)', 'Upload ITI / License (Optional)', 'Upload ITI / License')}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>

                  {/* Card 2: Instant UPI-First Payout Setup */}
                  <View style={[styles.sectionCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                    <Text style={[styles.sectionCardTitle, { color: themeColors.text }]}>
                      💳 {pickLang(
                        language,
                        isBankMandatory ? '2. कंपनी बैंक खाता * व UPI' : '2. पेमेंट रिसीव विकल्प (UPI / बैंक - ऐच्छिक)',
                        isBankMandatory ? '2. Company Bank Settlement *' : '2. Payout Option (UPI Recommended - Optional)',
                        isBankMandatory ? '2. Company Bank Account *' : '2. Payout Option (UPI / Bank - Optional)'
                      )}
                    </Text>

                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'UPI ID (तुरंत पेमेंट - ऐच्छिक):', 'UPI ID (Fastest Payout - Optional):', 'UPI ID (Instant Payout - Optional):')}
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.upiId) && styles.inputError]}
                      placeholder="name@okaxis"
                      placeholderTextColor={themeColors.textMuted}
                      autoCapitalize="none"
                      value={upiId}
                      onChangeText={(v) => {
                        setUpiId(v);
                        if (fieldErrors.upiId) setFieldErrors((p) => ({ ...p, upiId: '' }));
                      }}
                    />
                    {fieldErrors.upiId ? <Text style={styles.inlineErrorText}>{fieldErrors.upiId}</Text> : null}

                    {!isBankMandatory && (
                      <TouchableOpacity
                        onPress={() => setShowBankForm((p) => !p)}
                        style={[styles.collapsiblePill, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, marginTop: 10 }]}
                      >
                        <Text style={[styles.collapsiblePillText, { color: themeColors.textMuted }]}>
                          {showBankForm ? '▲ ' : '+ '}
                          {pickLang(language, 'या बैंक खाता व IFSC जोड़ें (ऐच्छिक)', 'Or Add Bank Account & IFSC (Optional)', 'Ya Bank Account & IFSC Jodein (Optional)')}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {(isBankMandatory || showBankForm) && (
                      <View style={{ marginTop: 8, gap: 4 }}>
                        <Text style={[styles.label, { color: themeColors.text }]}>
                          {pickLang(language, 'खाताधारक का नाम', 'Account Holder Name', 'Account Holder Name')}
                          {isBankMandatory ? <Text style={styles.reqStar}> *</Text> : ''}
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.accountHolderName) && styles.inputError]}
                          placeholder={pickLang(language, 'खाताधारक या फर्म का नाम', 'Account holder / firm name', 'Account holder name')}
                          placeholderTextColor={themeColors.textMuted}
                          value={accountHolderName}
                          onChangeText={(v) => {
                            setAccountHolderName(v);
                            if (fieldErrors.accountHolderName) setFieldErrors((p) => ({ ...p, accountHolderName: '' }));
                          }}
                        />
                        {fieldErrors.accountHolderName ? <Text style={styles.inlineErrorText}>{fieldErrors.accountHolderName}</Text> : null}

                        <View style={styles.row}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[styles.label, { color: themeColors.text }]}>
                              {pickLang(language, 'खाता नंबर', 'Account No.', 'Account No.')}
                              {isBankMandatory ? <Text style={styles.reqStar}> *</Text> : ''}
                            </Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.bankAccount) && styles.inputError]}
                              placeholder="9-18 digits"
                              placeholderTextColor={themeColors.textMuted}
                              keyboardType="numeric"
                              value={bankAccountNumber}
                              onChangeText={(v) => {
                                setBankAccountNumber(v.replace(/\D/g, '').slice(0, 18));
                                if (fieldErrors.bankAccount) setFieldErrors((p) => ({ ...p, bankAccount: '' }));
                              }}
                            />
                            {fieldErrors.bankAccount ? <Text style={styles.inlineErrorText}>{fieldErrors.bankAccount}</Text> : null}
                          </View>
                          <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
                            <Text style={[styles.label, { color: themeColors.text }]}>
                              {pickLang(language, 'दोबारा दर्ज करें', 'Confirm A/c', 'Confirm A/c')}
                            </Text>
                            <TextInput
                              style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.confirmBankAccount) && styles.inputError]}
                              placeholder="Repeat A/c"
                              placeholderTextColor={themeColors.textMuted}
                              keyboardType="numeric"
                              value={confirmBankAccount}
                              onChangeText={(v) => {
                                setConfirmBankAccount(v.replace(/\D/g, '').slice(0, 18));
                                if (fieldErrors.confirmBankAccount) setFieldErrors((p) => ({ ...p, confirmBankAccount: '' }));
                              }}
                            />
                            {fieldErrors.confirmBankAccount ? <Text style={styles.inlineErrorText}>{fieldErrors.confirmBankAccount}</Text> : null}
                          </View>
                        </View>

                        <Text style={[styles.label, { color: themeColors.text }]}>
                          IFSC{isBankMandatory ? <Text style={styles.reqStar}> *</Text> : ''}
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.ifscCode) && styles.inputError]}
                          placeholder="SBIN0001234"
                          placeholderTextColor={themeColors.textMuted}
                          autoCapitalize="characters"
                          maxLength={11}
                          value={ifscCode}
                          onChangeText={(v) => {
                            setIfscCode(v.toUpperCase());
                            if (fieldErrors.ifscCode) setFieldErrors((p) => ({ ...p, ifscCode: '' }));
                          }}
                        />
                        {fieldErrors.ifscCode ? <Text style={styles.inlineErrorText}>{fieldErrors.ifscCode}</Text> : null}
                      </View>
                    )}
                  </View>

                  {/* Unified Truthfulness + SLA Declaration Switch */}
                  <View style={[styles.declarationBox, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder, marginTop: 2 }, Boolean(fieldErrors.acceptedPartnerTerms) && { borderColor: '#DC2626', backgroundColor: '#FEF2F2' }]}>
                    <Switch
                      value={acceptedPartnerTerms}
                      onValueChange={(v) => {
                        setAcceptedPartnerTerms(v);
                        setNoCriminalRecord(v);
                        if (fieldErrors.acceptedPartnerTerms) setFieldErrors((p) => ({ ...p, acceptedPartnerTerms: '' }));
                        if (fieldErrors.noCriminalRecord) setFieldErrors((p) => ({ ...p, noCriminalRecord: '' }));
                      }}
                      trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                      thumbColor={acceptedPartnerTerms ? themeColors.verified : '#94A3B8'}
                    />
                    <Text style={[styles.declarationText, { color: themeColors.text }]}>
                      {pickLang(
                        language,
                        'मैं सत्यता व स्वच्छ आचरण की पुष्टि करता हूँ और SETU पार्टनर नियम (प्रथम 30 दिन ₹0 शुल्क, बाद में फ्लैट ₹35 / 1% (अधिकतम ₹35) प्लेटफ़ॉर्म फीस व एंटी-फ्रॉड) से सहमत हूँ।',
                        'I confirm honest conduct / genuine details and agree to SETU Partner SLA, Fee Policy (₹0 first 30 days, 1% capped at ₹35 after), and Anti-Fraud Terms.',
                        'Main apni sahi jankari ki pushti karta hoon aur SETU Partner SLA, Fee Policy (30 din ₹0) aur Anti-Fraud niyamo se sahmat hoon.'
                      )}
                      <Text style={styles.reqStar}> *</Text>
                    </Text>
                  </View>
                  {fieldErrors.acceptedPartnerTerms ? <Text style={styles.inlineErrorText}>{fieldErrors.acceptedPartnerTerms}</Text> : null}

                  <View style={[styles.escrowPayoutNote, { marginTop: 2 }]}>
                    <Ionicons name="shield-checkmark" size={18} color="#059669" />
                    <Text style={styles.escrowPayoutText}>
                      {pickLang(
                        language,
                        '🔒 आपका KYC सुरक्षित है — एडमिन सत्यापन के बाद ब्लू टिक व सीधी ग्राहक बुकिंग शुरू होंगी।',
                        '🔒 Encrypted KYC — Verified Blue Tick & direct bookings unlock after Admin approval.',
                        '🔒 Aapka KYC safe hai — Admin approval ke baad Blue Tick & bookings shuru hongi.'
                      )}
                    </Text>
                  </View>
                </View>
              );
            })()}

            <View style={{ height: 20 }} />
            </>
            )}
          </ScrollView>

          {/* Bottom Navigation Buttons */}
          {!submittedSuccessInfo && (
          <View style={[styles.bottomBar, { backgroundColor: themeColors.surface, borderTopColor: themeColors.cardBorder }]}>
            {currentStep > 1 && (
              <TouchableOpacity
                style={[styles.prevBtn, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}
                onPress={() => {
                  setCurrentStep(currentStep - 1);
                  scrollViewRef.current?.scrollTo({ y: 0, animated: false });
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <SetuIcon name="arrow-left" size={14} color={themeColors.text} />
                  <Text style={[styles.prevBtnText, { color: themeColors.text }]}>{pickLang(language, 'पिछला', 'Back', 'Pichla')}</Text>
                </View>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={[styles.nextBtn, { backgroundColor: themeColors.goldCta }]} onPress={handleNext} activeOpacity={0.85} disabled={isSubmitting}>
              {isSubmitting ? (
                <ActivityIndicator color="#111827" size="small" />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.nextBtnText, { color: '#111827' }]}>
                    {currentStep === totalSteps
                      ? pickLang(language, 'आवेदन सबमिट करें', 'Submit Registration', 'Submit Application')
                      : pickLang(language, 'अगला चरण', 'Next Step', 'Agla Step')}
                  </Text>
                  <SetuIcon name={currentStep === totalSteps ? 'check' : 'arrow-right'} size={15} color="#111827" />
                </View>
              )}
            </TouchableOpacity>
          </View>
          )}
        </View>
      </View>
    </FullPageOverlay>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  fullPageShell: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  fullPageInner: {
    flex: 1,
    width: '100%',
    maxWidth: 780,
    backgroundColor: '#FFFFFF',
  },
  inputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  inlineErrorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 4,
  },
  container: {
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '92%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 16,
    flexShrink: 0,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '500',
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  typeToggleRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexShrink: 0,
    backgroundColor: '#F8FAFC',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  typeBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  typeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  typeBtnTextActive: {
    color: '#FFFFFF',
  },
  progressTrack: {
    height: 3,
    backgroundColor: '#E2E8F0',
  },
  progressBar: {
    height: 3,
    backgroundColor: COLORS.secondary,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 24,
    flex: 1,
  },
  stepHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  stepHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 8,
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  phoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  prefix: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginRight: 6,
  },
  phoneInput: {
    flex: 1,
    height: 40,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  tradeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tradePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tradePillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tradePillText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  tradePillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    marginTop: 4,
  },
  declarationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 12,
    gap: 10,
  },
  declarationText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 16,
  },
  kycSecurityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginTop: 14,
    gap: 8,
  },
  kycSecurityText: {
    fontSize: 12,
    color: '#15803D',
    flex: 1,
    lineHeight: 15,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 8,
  },
  toggleTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  toggleSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  rateCardInputBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginTop: 14,
  },
  rateBoxTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
    marginBottom: 8,
  },
  rateRow: {
    flexDirection: 'row',
  },
  rateFieldLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginBottom: 4,
  },
  rateInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 38,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  thekaRow: {
    flexDirection: 'row',
  },
  photoTipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    marginTop: 14,
  },
  photoTipTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4338CA',
  },
  photoTipSub: {
    fontSize: 12,
    color: '#4338CA',
    marginTop: 2,
  },
  escrowPayoutNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginTop: 14,
    gap: 8,
  },
  escrowPayoutText: {
    fontSize: 12,
    color: '#065F46',
    flex: 1,
    fontWeight: '600',
  },
  bottomBar: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  prevBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
    minHeight: 48,
    justifyContent: 'center',
  },
  prevBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  nextBtn: {
    flex: 1,
    backgroundColor: '#EAB308',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  nextBtnText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '700',
  },
  reqStar: {
    color: '#DC2626',
    fontWeight: '700',
  },
  researchTipBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 10,
  },
  researchTipText: {
    flex: 1,
    fontSize: 12,
    color: '#78350F',
    lineHeight: 15,
    fontWeight: '600',
  },
  modeChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  modeChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  modeChipActive: {
    backgroundColor: '#1E40AF',
    borderColor: '#1E40AF',
  },
  modeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  modeChipTextActive: {
    color: '#FFFFFF',
  },
  modeFairHintBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#0284C7',
    marginBottom: 10,
  },
  modeFairRangeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369A1',
  },
  modeResearchSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  dynamicRateFieldWrap: {
    marginTop: 10,
  },
  rateUnitPill: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E40AF',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  rateFieldSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 4,
  },
  rateInputMandatoryHighlight: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FFFBFB',
  },
  turnkeyInfoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  turnkeyInfoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#4C1D95',
    lineHeight: 16,
  },
  turnkeyCatCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
  },
  turnkeyCatTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  turnkeyCatScope: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
    lineHeight: 15,
  },
  turnkeyCatRate: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369A1',
    marginTop: 4,
  },
  supplierPreviewBox: {
    marginTop: 8,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 8,
    padding: 9,
  },
  supplierPreviewTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#9A3412',
  },
  supplierPreviewSub: {
    fontSize: 12,
    color: '#7C2D12',
    marginTop: 2,
  },
  archetypePreviewBanner: {
    marginTop: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
  },
  archetypeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0369A1',
    textTransform: 'uppercase',
  },
  archetypeTitleText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  archetypeHintText: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
    lineHeight: 16,
  },
  sampleToggleBtn: {
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#7DD3FC',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sampleToggleBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0369A1',
  },
  sampleCardBox: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 8,
    padding: 10,
    gap: 4,
  },
  sampleCardHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0C4A6E',
    marginBottom: 4,
  },
  sampleRowText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 16,
  },
  sampleRowLabel: {
    fontWeight: '600',
    color: '#0F172A',
  },
  archetypeStep3Card: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  archetypeStep3Title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  archetypeSubLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 8,
    marginBottom: 5,
  },
  chipWrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  archetypeChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  archetypeChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  archetypeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  archetypeChipTextActive: {
    color: '#FFFFFF',
  },
  stepperRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
    borderBottomWidth: 1,
    flexShrink: 0,
  },
  stepperPill: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBadge: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  sectionCardTitle: {
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 6,
  },
  collapsiblePill: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  collapsiblePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
