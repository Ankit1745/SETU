import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Switch,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { MaterialIcons, Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { pickImageFromGallery, capturePhotoFromCamera } from '../utils/mediaPicker';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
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
  const { colors: themeColors } = useTheme();
  const {
    visibleKarigarCategories,
    visibleTurnkeyCategories,
    visibleSupplyGroups,
  } = useCategoryVisibility();
  const _isEn = language === 'en';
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
  const [currentStep, setCurrentStep] = useState<number>(initialMatchedDraft?.currentStep || 1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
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

  // FE-11: All 3 tiers now include Photo Upload Step 4 + Bank Step 5 (totalSteps = 5)
  const totalSteps = 5;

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
    if (f.email) setOptionalEmail(f.email);
    if (f.panNumber) setPanNumber(f.panNumber);
    if (f.pinCode) setPinCode(f.pinCode);
    if (f.city) setCity(f.city);
    if (f.locality) setLocality(f.locality);
    if (f.experienceYears) setExperienceYears(f.experienceYears);
    if (f.upiId) setUpiId(f.upiId);
    if (f.gstin) setGstNumber(f.gstin);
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
      if (fullName.trim().length < 2) {
        errs.fullName = pickLang(language, 'कृपया पूरा नाम (कम से कम 2 अक्षर) दर्ज करें।', 'Please enter full name (min 2 chars).', 'Full name daalein (min 2 chars).');
      }
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        errs.phone = pickLang(language, 'मान्य 10-अंकीय भारतीय मोबाइल नंबर (6-9 से शुरू) दर्ज करें।', 'Enter valid 10-digit Indian mobile starting 6-9.', 'Valid 10-digit mobile (6-9 se shuru) daalein.');
      }
      if (optionalEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(optionalEmail.trim())) {
        errs.optionalEmail = pickLang(language, 'अमान्य ईमेल पता।', 'Invalid email format.', 'Email galat hai.');
      }
      if (optionalPassword && optionalPassword.length < 6) {
        errs.optionalPassword = pickLang(language, 'पासवर्ड कम से कम 6 अक्षरों का रखें।', 'Password must be at least 6 chars.', 'Password min 6 chars.');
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
      }
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
    } else if (currentStep === 2) {
      const kycCheck = validatePartnerKycFields({
        partnerTier,
        role: partnerType,
        legalEntityType,
        sellerScale,
        aadhaarNumber,
        panNumber,
        gstin: gstNumber,
        registrationNumber,
      });
      for (const k of ['aadhaarNumber', 'panNumber', 'gstin', 'registrationNumber']) {
        if (kycCheck.errors[k]) errs[k] = kycCheck.errors[k];
      }
      if (!noCriminalRecord) {
        errs.noCriminalRecord = pickLang(language, 'स्वच्छ पृष्ठभूमि एवं सत्यता घोषणा स्वीकार करना अनिवार्य है।', 'Please accept the integrity self-declaration.', 'Self declaration tick karein.');
      }
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
    } else if (currentStep === 3) {
      if (partnerType === 'CONTRACTOR') {
        if (partnerTier === 'TURNKEY_CONTRACTOR' && roleMode === 'GIVER') {
          if (neededWorkersScope.trim().length < 3) {
            setFieldErrors({ neededWorkersScope: 'कृपया बताएं आपको किस श्रेणी के कारीगर या एजेंसी की आवश्यकता है।' });
            scrollViewRef.current?.scrollTo({ y: 0, animated: true });
            return;
          }
        } else {
          if (!selectedPrimaryModeId) {
            setFieldErrors({ rateMode: pickLang(language, 'कृपया मुख्य दर तरीका चुनें।', 'Select primary rate mode.', 'Rate mode chunein.') });
            scrollViewRef.current?.scrollTo({ y: 0, animated: true });
            return;
          }
          // FE-14 & FE-07: Check BOTH alwaysMandatory and mandatoryWhenModes cleanly across all domain rate schemas
          for (const field of activeTradeProfile.contractorFields) {
            const matchesSelectedPrimary =
              Boolean(field.alwaysMandatory) ||
              Boolean(field.mandatoryWhenModes && field.mandatoryWhenModes.includes(selectedPrimaryModeId));
            const rawVal = (tradeFieldValues[field.key] || '').trim();

            if (matchesSelectedPrimary && !rawVal) {
              setFieldErrors({ [field.key]: `"${field.labelHi.replace(' *', '')}" भरना अनिवार्य है।` });
              scrollViewRef.current?.scrollTo({ y: 0, animated: true });
              return;
            }

            if (rawVal && field.isNumeric) {
              const num = Number(rawVal);
              if (!Number.isFinite(num) || num <= 0) {
                setFieldErrors({ [field.key]: '0 या नकारात्मक दर मान्य नहीं — कृपया ₹ > 0 दर्ज करें।' });
                scrollViewRef.current?.scrollTo({ y: 0, animated: true });
                return;
              }
              if (field.min !== undefined && num < field.min) {
                setFieldErrors({ [field.key]: `न्यूनतम ${field.min} (${field.unitHi}) आवश्यक है।` });
                scrollViewRef.current?.scrollTo({ y: 0, animated: true });
                return;
              }
              if (field.max !== undefined && num > field.max) {
                setFieldErrors({ [field.key]: `अधिकतम ${field.max} (${field.unitHi}) तक मान्य है।` });
                scrollViewRef.current?.scrollTo({ y: 0, animated: true });
                return;
              }
            }
          }
        }
      } else {
        const radiusNum = Number(deliveryRadiusKm);
        if (!Number.isFinite(radiusNum) || radiusNum <= 0) {
          setFieldErrors({ deliveryRadiusKm: 'कृपया डिलीवरी दायरा (Km > 0) दर्ज करें।' });
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
          return;
        }
      }
    } else if (currentStep === 4) {
      const candidateUrl = workPhotoUrl.trim();
      if (candidateUrl && !candidateUrl.startsWith('/uploads/') && !/^https:\/\//i.test(candidateUrl)) {
        setFieldErrors({ workPhotoUrl: 'कृपया वैध HTTPS इमेज URL डालें या ऊपर बटन से फोटो चुनें।' });
        return;
      }
    } else if (currentStep === totalSteps) {
      const bankCheck = validatePartnerKycFields({
        partnerTier,
        role: partnerType,
        legalEntityType,
        sellerScale,
        accountHolderName,
        bankAccount: bankAccountNumber,
        confirmBankAccount,
        ifscCode,
        upiId,
      });
      const bankErrs: Record<string, string> = {};
      for (const k of ['accountHolderName', 'bankAccount', 'confirmBankAccount', 'ifscCode', 'upiId']) {
        if (bankCheck.errors[k]) bankErrs[k] = bankCheck.errors[k];
      }
      if (!acceptedPartnerTerms) {
        bankErrs.acceptedPartnerTerms = pickLang(
          language,
          'कृपया SETU पार्टनर शर्तें, कमीशन नियम व एंटी-फ्रॉड सहमति स्वीकार करें।',
          'Please accept SETU Partner SLA, Fee Disclosure & Anti-Fraud Terms.',
          'Kripya SETU Partner Terms & SLA accept karein.'
        );
      }
      if (Object.keys(bankErrs).length > 0) {
        setFieldErrors(bankErrs);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
    }

    setFieldErrors({});
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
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
                  ? pickLang(language, 'टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर व एजेंसी पंजीकरण', 'Turnkey Contractor & Agency Onboarding', 'Turnkey Contractor Onboarding')
                  : partnerTier === 'SUPPLIER'
                  ? pickLang(language, 'सामग्री, मशीनरी व सप्लाई स्टोर पंजीकरण', 'Material & Rental Supplier Onboarding', 'Material Supplier Onboarding')
                  : pickLang(language, 'विशेषज्ञ, कारीगर एवं सलाहकार पंजीकरण', 'Skilled Karigar & Specialist Onboarding', 'Skilled Karigar Onboarding')}
              </Text>
              <Text style={[styles.headerSub, { color: themeColors.trustBlue }]}>
                {pickLang(
                  language,
                  `चरण ${currentStep} / ${totalSteps} • 3-टियर पार्टनर नेटवर्क`,
                  `Step ${currentStep} of ${totalSteps} • 3-Tier Partner Network`,
                  `Step ${currentStep} of ${totalSteps} • 3-Tier Partner Network`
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
              onPress={() => switchPartnerTier('SKILLED_WORKER', true)}
            >
              <FontAwesome5
                name="hammer"
                size={12}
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
                {pickLang(language, '1. कारीगर / विशेषज्ञ', '1. Karigar / Pro', '1. Karigar / Pro')}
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
              onPress={() => switchPartnerTier('TURNKEY_CONTRACTOR', true)}
            >
              <MaterialCommunityIcons
                name="office-building-cog"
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
                {pickLang(language, '2. टर्नकी एजेंसी', '2. Turnkey Agency', '2. Turnkey Agency')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeBtn,
                { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                partnerTier === 'SUPPLIER' && {
                  backgroundColor: '#EA580C',
                  borderColor: '#EA580C',
                },
              ]}
              onPress={() => switchPartnerTier('SUPPLIER', true)}
            >
              <MaterialIcons
                name="storefront"
                size={14}
                color={partnerTier === 'SUPPLIER' ? '#FFFFFF' : '#EA580C'}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: partnerTier === 'SUPPLIER' ? '#FFFFFF' : '#EA580C' },
                ]}
                numberOfLines={1}
              >
                {pickLang(language, '3. सप्लायर / रेंटल', '3. Supplier / Rental', '3. Supplier / Store')}
              </Text>
            </TouchableOpacity>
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
                <Text style={{ fontSize: 13.5, color: themeColors.textMuted, textAlign: 'center', lineHeight: 20 }}>
                  {submittedSuccessInfo.name} ({submittedSuccessInfo.tierLabel}) — {pickLang(
                    language,
                    'आपका आवेदन SETU एडमिन सत्यापन के लिए प्राप्त हो गया है।',
                    'Your application has been received for SETU Admin KYC verification.',
                    'Aapki application SETU Admin verification ke liye receive ho gayi hai.'
                  )}
                </Text>
                <View style={{ backgroundColor: themeColors.surfaceAlt, borderWidth: 1.5, borderColor: '#EA580C', borderRadius: 14, paddingHorizontal: 20, paddingVertical: 14, width: '100%', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#EA580C' }}>
                    {pickLang(language, 'आवेदन संदर्भ संख्या (Application Reference ID)', 'Application Reference ID', 'Application Reference ID')}
                  </Text>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: '#EA580C', letterSpacing: 0.6 }}>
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
            {/* ================= STEP 1: BASIC INFO & TRADE ================= */}
            {currentStep === 1 && (
              <View>
                <AIVoiceFormAssistant
                  formType="onboarding"
                  partnerTier={partnerTier}
                  language={language}
                  onApplyFields={handleApplyVoiceFields}
                />
                <Text style={[styles.stepHeader, { color: themeColors.text }]}>
                  {pickLang(
                    language,
                    'चरण 1: नाम, मोबाइल व श्रेणी',
                    'Step 1: Name, Phone & Trade',
                    'Step 1: Naam, Phone & Category'
                  )}
                </Text>
                <Text style={[styles.stepHint, { color: themeColors.textMuted }]}>
                  {pickLang(
                    language,
                    'श्रेणी चुनें — बाकी फॉर्म अपने आप सेट हो जाएगा।',
                    'Pick your work category — fields adjust automatically.',
                    'Category chunein — form khud adjust ho jayega.'
                  )}
                </Text>

                <Text style={[styles.label, { color: themeColors.text }]}>
                  {pickLang(language, archetypeSchema.nameFieldLabelHi, 'Full Name / Business Name', 'Poora Naam / Firm Name')}<Text style={styles.reqStar}> *</Text>
                </Text>
                <TextInput
                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.fullName) && styles.inputError]}
                  placeholder={pickLang(language, archetypeSchema.namePlaceholderHi, 'e.g. Ramesh Sharma', 'Example: Ramesh Sharma')}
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

                {/* BE-01: Optional Email + Password for direct backup login */}
                <View style={[styles.row, { marginTop: 4 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'ईमेल (लॉगिन बैकअप - ऐच्छिक):', 'Email (Login Backup - Optional):', 'Email (Backup - Optional):')}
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
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'पासवर्ड बनाएं (ऐच्छिक):', 'Create Password (Optional):', 'Password Banayein (Optional):')}
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.optionalPassword) && styles.inputError]}
                      placeholder={pickLang(language, 'कम से कम 6 अक्षर', 'Min 6 characters', 'Min 6 chars')}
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

                {/* Profile Photo / Selfie Upload */}
                <Text style={[styles.label, { color: themeColors.text }]}>
                  {pickLang(language, 'आपकी असली प्रोफाइल फोटो / सेल्फी (ऐच्छिक):', 'Real Profile Photo / Selfie (Optional):', 'Aapki Real Profile Photo / Selfie (Optional):')}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: '#EEF2FF',
                      borderWidth: 1,
                      borderColor: '#C7D2FE',
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 8,
                    }}
                    onPress={() => handlePickImage('avatar')}
                    disabled={isUploading}
                  >
                    <Ionicons name="person-circle-outline" size={18} color="#4F46E5" />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#4F46E5' }}>
                      {avatarUrl ? '✓ प्रोफाइल फोटो बदलें' : '📷 प्रोफाइल फोटो चुनें / खींचें'}
                    </Text>
                  </TouchableOpacity>

                  {isUploading ? (
                    <ActivityIndicator size="small" color="#4F46E5" />
                  ) : avatarUrl ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 1.5, borderColor: '#10B981' }}
                    />
                  ) : (
                    <Text style={{ fontSize: 11, color: '#64748B' }}>चेहरे की साफ फोटो से 3x बुकिंग्स</Text>
                  )}
                </View>

                {partnerTier === 'TURNKEY_CONTRACTOR' ? (
                  <View style={{ marginTop: 6 }}>
                    <View style={styles.turnkeyInfoBanner}>
                      <MaterialCommunityIcons name="crown-outline" size={18} color="#5B21B6" />
                      <Text style={styles.turnkeyInfoText}>
                        🏢 टर्नकी एजेंसी / कंपनी (आसान हिंदी गाइड): पहले बताएं आप काम लेंगे, टीम हायर करेंगे या दोनों — बाकी सवाल आपकी चुनी श्रेणी के अनुसार अपने आप सेट हो जाएंगे।
                      </Text>
                    </View>

                    {/* 1. Role Mode */}
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      1. आपकी कंपनी / एजेंसी SETU पर क्या करना चाहती है?<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <View style={{ gap: 6, marginBottom: 12 }}>
                      {CONTRACTOR_ROLE_MODES.map((rm) => {
                        const active = roleMode === rm.id;
                        return (
                          <TouchableOpacity
                            key={rm.id}
                            onPress={() => setRoleMode(rm.id)}
                            style={{
                              padding: 10,
                              borderRadius: 10,
                              borderWidth: 1.5,
                              borderColor: active ? '#6D28D9' : '#CBD5E1',
                              backgroundColor: active ? '#F5F3FF' : '#F8FAFC',
                            }}
                          >
                            <Text style={{ fontSize: 12.5, fontWeight: '800', color: active ? '#4C1D95' : '#0F172A' }}>
                              {rm.labelHi}
                            </Text>
                            <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{rm.descHi}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {/* 2. Legal Entity Type + Live KYC Requirement Guide */}
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      2. संस्था / फर्म का प्रकार चुनें (Company Type)<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      {LEGAL_ENTITY_TYPES.map((ent) => {
                        const active = legalEntityType === ent.id;
                        return (
                          <TouchableOpacity
                            key={ent.id}
                            onPress={() => setLegalEntityType(ent.id)}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: active ? '#6D28D9' : '#CBD5E1',
                              backgroundColor: active ? '#6D28D9' : '#FFFFFF',
                            }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? '#FFFFFF' : '#334155' }}>
                              {ent.labelHi}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {(() => {
                      const previewRule = getEntityKycRuleForContractor(legalEntityType);
                      return (
                        <View style={{ backgroundColor: '#ECFDF5', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#A7F3D0', marginBottom: 12 }}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#065F46' }}>
                            📋 अगले चरण (KYC) में आवश्यक:{' '}
                            {[
                              previewRule.aadhaar === 'MANDATORY' ? '12-अंक आधार *' : '',
                              previewRule.pan === 'MANDATORY' ? 'PAN कार्ड *' : '',
                              previewRule.gstin === 'MANDATORY' ? 'GSTIN *' : '',
                              previewRule.regNo === 'MANDATORY' ? 'CIN / कंपनी रजि. नं. *' : '',
                              previewRule.bank === 'MANDATORY' ? 'कंपनी बैंक खाता *' : '',
                            ]
                              .filter(Boolean)
                              .join(' • ') || 'केवल आधार कार्ड'}
                          </Text>
                        </View>
                      );
                    })()}

                    {/* 3. Single Unified A-to-Z Project Category Selector (Auto-syncs industry & Step 3 form!) */}
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      3. आपकी मुख्य श्रेणी व विशेषज्ञ क्षेत्र चुनें (A-to-Z Domain)<Text style={styles.reqStar}> *</Text>
                    </Text>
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

                    {(() => {
                      const activeTk =
                        TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === selectedTurnkeyId) ||
                        TURNKEY_ATOZ_CATEGORIES[0];
                      const activeTkGroup = visibleTurnkeyCategories.find((g) => g.id === selectedTurnkeyMainId) || visibleTurnkeyCategories[0];
                      const siblingProjects = (activeTkGroup?.subcategories || []).filter((s) => s.id !== selectedTurnkeyId);
                      return (
                        <>
                          <View style={[styles.turnkeyCatCard, { borderColor: activeTk.color || '#6D28D9', backgroundColor: '#F5F3FF', marginTop: 8 }]}>
                            <Text style={[styles.turnkeyCatTitle, { color: '#4C1D95' }]}>{activeTk.nameHi}</Text>
                            <Text style={styles.turnkeyCatScope}>{activeTk.scopeSummaryHi}</Text>
                            <Text style={styles.turnkeyCatRate}>बाजार मानक: {activeTk.benchmarkRateHi}</Text>
                          </View>

                          {siblingProjects.length > 0 && (
                            <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', marginTop: 8, gap: 6 }}>
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                                4. {pickLang(
                                  language,
                                  `अतिरिक्त प्रोजेक्ट व जॉब श्रेणियाँ चुनें (Multiple Choice${selectedExtraServices.length > 0 ? ` — ${selectedExtraServices.length} चुनी गईं` : ''}):`,
                                  `Select Additional Project Capabilities (Multi-Choice${selectedExtraServices.length > 0 ? ` — ${selectedExtraServices.length} selected` : ''}):`,
                                  `Aur Project / Services Chunein (Multiple Choice):`
                                )}
                              </Text>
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
                                        borderColor: checked ? '#6D28D9' : '#CBD5E1',
                                        backgroundColor: checked ? '#6D28D9' : '#FFFFFF',
                                      }}
                                    >
                                      <Text style={{ fontSize: 11, fontWeight: '800', color: checked ? '#FFFFFF' : '#1E293B' }}>
                                        {checked ? '✓ ' : '+ '}{chipLabel}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            </View>
                          )}
                        </>
                      );
                    })()}

                    {!['audit_research', 'digital'].includes(activeTurnkeyDomain) && roleMode !== 'GIVER' && (
                      <>
                        <View style={[styles.toggleCard, { marginTop: 10 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.toggleTitle}>क्या आप सामग्री (Material) सहित ठेका लेते हैं?</Text>
                            <Text style={styles.toggleSub}>
                              {includesMaterialSupply
                                ? 'हाँ — सभी सामग्री, कारीगर टीम व गुणवत्ता प्रबंधन मेरी जिम्मेदारी'
                                : 'केवल लेबर, तकनीकी निष्पादन व सुपरविज़न अनुबंध'}
                            </Text>
                          </View>
                          <Switch
                            value={includesMaterialSupply}
                            onValueChange={setIncludesMaterialSupply}
                            trackColor={{ false: '#CBD5E1', true: '#C4B5FD' }}
                            thumbColor={includesMaterialSupply ? '#6D28D9' : '#94A3B8'}
                          />
                        </View>

                        <Text style={[styles.label, { color: themeColors.text }]}>न्यूनतम प्रोजेक्ट बजट (₹ जिसमें आप काम लेते हैं — ऐच्छिक):</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          placeholder="उदा. 50000"
                          keyboardType="numeric"
                          value={minProjectBudget}
                          onChangeText={setMinProjectBudget}
                        />
                      </>
                    )}
                  </View>
                ) : partnerType === 'CONTRACTOR' ? (
                <>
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
                      onChangeCustomWork={setCustomSkillText}
                    />

                    {/* Dynamic Multi-Service Chips strictly matched to active Main Category */}
                    {(() => {
                      const activeMainObj =
                        visibleKarigarCategories.find((m) => m.id === selectedMainCatId) || visibleKarigarCategories[0] || SERVICE_CATEGORIES[0];
                      const dynamicSiblings = (activeMainObj?.subcategories || []).filter(
                        (sub) => sub.id !== selectedSubCatId
                      );
                      if (dynamicSiblings.length === 0) return null;
                      return (
                    <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', marginTop: 8, gap: 8 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                        {pickLang(
                          language,
                          `अतिरिक्त कौशल व सेवाएं चुनें (Multiple Choice${selectedExtraServices.length > 0 ? ` — ${selectedExtraServices.length} चयनित` : ''}):`,
                          `Select Additional Skills / Services (Multi-Choice${selectedExtraServices.length > 0 ? ` — ${selectedExtraServices.length} selected` : ''}):`,
                          `Aur Skills / Services Chunein (Multiple Choice):`
                        )}
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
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
                                borderColor: checked ? '#EAB308' : '#CBD5E1',
                                backgroundColor: checked ? '#EAB308' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#111827' }}>
                                {checked ? '✓ ' : '+ '}{chipLabel}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {/* Cross-category quick multi-skill chips — shown ONLY for hands-on construction/repair/industrial/energy/home-care trades */}
                      {['construction', 'repair', 'industrial', 'energy', 'home_care'].includes(selectedMainCatId) && (
                        <>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#475569', marginTop: 2 }}>
                        {pickLang(language, 'अन्य विभागों के लोकप्रिय कौशल (यदि लागू हों):', 'Other Popular Multi-Trade Skills:', 'Doosri Categories Ki Skills (Optional):')}
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                        {[
                          { id: 'rep_plumber', label: pickLang(language, 'प्लंबर', 'Plumber', 'Plumber') },
                          { id: 'rep_electrician', label: pickLang(language, 'इलेक्ट्रीशियन', 'Electrician', 'Electrician') },
                          { id: 'rep_ac_cooling', label: pickLang(language, 'AC / फ्रिज', 'AC & Appliance', 'AC / Fridge') },
                          { id: 'const_carpenter_new', label: pickLang(language, 'बढ़ई / फर्नीचर', 'Carpenter', 'Carpenter') },
                          { id: 'const_painter', label: pickLang(language, 'पेंटिंग / पुट्टी', 'Painter / Putty', 'Painter / Putty') },
                          { id: 'const_tile_marble', label: pickLang(language, 'राजमिस्त्री / टाइल्स', 'Mason & Tiles', 'Mistri / Tiles') },
                          { id: 'const_sariya_grill', label: pickLang(language, 'वेल्डर / ग्रिल', 'Welder & Metal', 'Welder') },
                          { id: 'energy_solar', label: pickLang(language, 'सोलर / CCTV', 'Solar & CCTV', 'Solar / CCTV') },
                        ]
                          .filter((ct) => ct.id !== selectedSubCatId)
                          .map((ct) => {
                            const picked = selectedExtraServices.includes(ct.id);
                            return (
                              <TouchableOpacity
                                key={ct.id}
                                onPress={() =>
                                  setSelectedExtraServices((prev) =>
                                    prev.includes(ct.id) ? prev.filter((x) => x !== ct.id) : [...prev, ct.id]
                                  )
                                }
                                style={{
                                  paddingHorizontal: 9,
                                  paddingVertical: 5,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderColor: picked ? '#0F766E' : '#CBD5E1',
                                  backgroundColor: picked ? '#CCFBF1' : '#FFFFFF',
                                }}
                              >
                                <Text style={{ fontSize: 10.5, fontWeight: '800', color: picked ? '#115E59' : '#334155' }}>
                                  {picked ? '✓ ' : '+ '}{ct.label}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                      </View>
                        </>
                      )}

                      {EMERGENCY_QUICK_TRADES.has(resolvedCanonicalCat) && (
                        <View style={[styles.toggleCard, { marginTop: 6, padding: 8 }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                              ⚡ {pickLang(language, '15-मिनट क्विक सर्विस अलर्ट प्राप्त करें?', 'Receive 15-min Quick Service Alerts?', '15-min Quick Service Alerts chahiye?')}
                            </Text>
                          </View>
                          <Switch
                            value={quickServiceEnabled}
                            onValueChange={setQuickServiceEnabled}
                            trackColor={{ false: '#CBD5E1', true: '#FDBA74' }}
                            thumbColor={quickServiceEnabled ? '#EA580C' : '#94A3B8'}
                          />
                        </View>
                      )}
                    </View>
                      );
                    })()}
                  </View>
                </>
                ) : (
                  <>
                    {/* FE-11 / Table A: Seller Legal Scale Selector for Conditional KYC */}
                    <Text style={[styles.label, { color: themeColors.text }, { marginTop: 12 }]}>
                      {pickLang(
                        language,
                        'दुकान / कंपनी का स्केल (Seller Legal Scale चुनें)',
                        'Store / Company Legal Scale',
                        'Shop / Company Scale Chunein'
                      )}
                      <Text style={styles.reqStar}> *</Text>
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                      {SELLER_SCALES.map((sc) => {
                        const active = sellerScale === sc.id;
                        return (
                          <TouchableOpacity
                            key={sc.id}
                            onPress={() => setSellerScale(sc.id)}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              borderRadius: 10,
                              borderWidth: 1,
                              borderColor: active ? '#EA580C' : '#CBD5E1',
                              backgroundColor: active ? '#FFF7ED' : '#F8FAFC',
                            }}
                          >
                            <Text style={{ fontSize: 11.5, fontWeight: '800', color: active ? '#C2410C' : '#334155' }}>
                              {sc.labelHi}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      प्रतिष्ठान / स्टोर का पूरा नाम (Shop / Agency Name)<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.storeName) && styles.inputError]}
                      placeholder={pickLang(language, 'उदा. विंध्य बिल्डमार्ट एवं निर्माण ट्रेडर्स', 'e.g. Malwa Building Traders', 'Example: Malwa Building Traders')}
                      value={storeName}
                      onChangeText={(v) => {
                        setStoreName(v);
                        if (fieldErrors.storeName) setFieldErrors((p) => ({ ...p, storeName: '' }));
                      }}
                    />
                    {fieldErrors.storeName ? <Text style={styles.inlineErrorText}>{fieldErrors.storeName}</Text> : null}

                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'सामग्री, उपकरण या रेंटल श्रेणी चुनें:', 'Select Material / Rental Category:', 'Supply Category Chunein:')}
                    </Text>
                    <SupplyCategoryPicker
                      value={vendorCategoryId}
                      onChange={setVendorCategoryId}
                      language={language}
                      groups={visibleSupplyGroups}
                    />
                    {(() => {
                      const activeSupGrp =
                        visibleSupplyGroups.find((g) => g.items.some((i) => i.id === vendorCategoryId)) ||
                        visibleSupplyGroups[0];
                      const extraSupItems = (activeSupGrp?.items || []).filter((i) => i.id !== vendorCategoryId);
                      if (extraSupItems.length === 0) return null;
                      return (
                        <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', marginTop: 8, gap: 6 }}>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                            {pickLang(
                              language,
                              `अतिरिक्त सामग्री श्रेणियाँ चुनें (Multiple Choice${selectedExtraServices.length > 0 ? ` — ${selectedExtraServices.length} चयनित` : ''}):`,
                              `Select Additional Supply Categories (Multi-Choice):`,
                              `Aur Supply Categories Chunein (Multiple):`
                            )}
                          </Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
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
                                    borderColor: picked ? '#0F766E' : '#CBD5E1',
                                    backgroundColor: picked ? '#0F766E' : '#FFFFFF',
                                  }}
                                >
                                  <Text style={{ fontSize: 11, fontWeight: '800', color: picked ? '#FFFFFF' : '#1E293B' }}>
                                    {picked ? '✓ ' : '+ '}{supLbl}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })()}
                  </>
                )}

                {/* Adaptive Archetype & Sample Profile Preview Card */}
                <View style={styles.archetypePreviewBanner}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.archetypeBadgeText}>{archetypeSchema.badgeHi}</Text>
                      <Text style={styles.archetypeTitleText}>{archetypeSchema.titleHi}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.sampleToggleBtn}
                      onPress={() => setShowSampleProfilePreview((prev) => !prev)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.sampleToggleBtnText}>
                        {showSampleProfilePreview ? 'उदाहरण छिपाएं ▲' : '👁️ उदाहरण प्रोफाइल देखें ▼'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.archetypeHintText}>{archetypeSchema.hintHi}</Text>

                  {showSampleProfilePreview && (
                    <View style={styles.sampleCardBox}>
                      <Text style={styles.sampleCardHeader}>
                        📋 भरा हुआ आदर्श प्रोफाइल उदाहरण ({archetypeSchema.badgeHi})
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>नाम / संस्था: </Text>
                        {archetypeSchema.sampleProfile.samplePersonOrFirm} ({archetypeSchema.sampleProfile.entityType})
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>कार्य क्षेत्र: </Text>
                        {archetypeSchema.sampleProfile.cityLocality}
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>कोटेशन प्रणाली: </Text>
                        {archetypeSchema.sampleProfile.quotationMethod}
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>दर विवरण: </Text>
                        {archetypeSchema.sampleProfile.rateBreakdown}
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>शर्तें व TA/DA: </Text>
                        {archetypeSchema.sampleProfile.termsAndTaDa}
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>प्रोफाइल परिचय: </Text>
                        {archetypeSchema.sampleProfile.sampleBio}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Single Clean Live GPS Quick Autofill */}
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: '#EFF6FF',
                    borderWidth: 1,
                    borderColor: '#BFDBFE',
                    borderRadius: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    marginTop: 12,
                  }}
                  onPress={handleDetectPartnerGps}
                  disabled={isDetectingGps}
                >
                  {isDetectingGps ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <MaterialIcons name="my-location" size={16} color={COLORS.primary} />
                  )}
                  <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                    {isDetectingGps
                      ? 'लाइव GPS लोकेशन खोजी जा रही है...'
                      : '📍 लाइव GPS से मेरा शहर व इलाका स्वतः भरें'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'शहर (City)', 'City', 'City')}<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.city) && styles.inputError]}
                      value={city}
                      onChangeText={(v) => {
                        setCity(v);
                        if (fieldErrors.city) setFieldErrors((p) => ({ ...p, city: '' }));
                      }}
                    />
                    {fieldErrors.city ? <Text style={styles.inlineErrorText}>{fieldErrors.city}</Text> : null}
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {pickLang(language, 'कार्य क्षेत्र / इलाका', 'Locality / Area', 'Locality / Area')}<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.locality) && styles.inputError]}
                      value={locality}
                      onChangeText={(v) => {
                        setLocality(v);
                        if (fieldErrors.locality) setFieldErrors((p) => ({ ...p, locality: '' }));
                      }}
                    />
                    {fieldErrors.locality ? <Text style={styles.inlineErrorText}>{fieldErrors.locality}</Text> : null}
                  </View>
                </View>

                <Text style={[styles.label, { color: themeColors.text }]}>
                  {pickLang(language, 'पिन कोड (6-अंकीय PIN Code):', 'PIN Code (6 digits):', 'PIN Code (6 digits):')}
                </Text>
                <TextInput
                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                  value={pinCode}
                  keyboardType="numeric"
                  maxLength={6}
                  placeholder="462011"
                  onChangeText={(v) => setPinCode(v.replace(/\D/g, '').slice(0, 6))}
                />
              </View>
            )}

                {/* ================= STEP 2: CONDITIONAL TIERED IDENTITY & KYC (Table A & Verhoeff Checksum) ================= */}
                {currentStep === 2 && (() => {
                  const kycRules =
                    partnerTier === 'SUPPLIER'
                      ? getSellerScaleMeta(sellerScale).rules
                      : partnerTier === 'TURNKEY_CONTRACTOR'
                      ? getEntityKycRuleForContractor(legalEntityType)
                      : { aadhaar: 'MANDATORY' as const, pan: 'OPTIONAL' as const, gstin: 'OPTIONAL' as const, regNo: 'NA' as const, bank: 'OPTIONAL' as const };
                  return (
                    <View>
                      <Text style={[styles.stepHeader, { color: themeColors.text }]}>
                        {pickLang(
                          language,
                          'चरण 2: सरकारी पहचान & सुरक्षा सत्यापन (KYC)',
                          'Step 2: Identity & Security Verification (KYC)',
                          'Step 2: Govt ID & Security KYC Verification'
                        )}
                      </Text>
                      <Text style={[styles.stepHint, { color: themeColors.textMuted }]}>
                        {pickLang(
                          language,
                          'आपके चुने गए स्केल / कानूनी प्रारूप के अनुसार * अनिवार्य दस्तावेज़ यहाँ दिखाए जा रहे हैं।',
                          'Mandatory (*) documents below adapt automatically to your chosen entity or seller tier.',
                          'Aapki chuni hui entity category ke hisaab se * zaroori KYC documents yahan dikhe hain.'
                        )}
                      </Text>

                      {kycRules.aadhaar !== 'NA' && (
                        <>
                          <Text style={[styles.label, { color: themeColors.text }]}>
                            {pickLang(language, '12 अंकों का आधार नंबर (Verhoeff सत्यापित)', '12-Digit Aadhaar Number (Verhoeff Checked)', '12-Digit Aadhaar Number')}
                            {kycRules.aadhaar === 'MANDATORY'
                              ? <Text style={styles.reqStar}> *</Text>
                              : pickLang(language, ' (वैकल्पिक — अधिकृत व्यक्ति)', ' (Optional — Authorized Person)', ' (Optional)')}
                          </Text>
                          <TextInput
                            style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.aadhaarNumber) && styles.inputError]}
                            placeholder={pickLang(language, 'उदा. 12 अंकों का सही आधार नंबर', 'e.g. 12-digit valid Aadhaar number', 'e.g. 12-digit Aadhaar number')}
                            placeholderTextColor="#94A3B8"
                            keyboardType="numeric"
                            maxLength={14}
                            value={aadhaarNumber}
                            onChangeText={(v) => {
                              setAadhaarNumber(v);
                              if (fieldErrors.aadhaarNumber) setFieldErrors((p) => ({ ...p, aadhaarNumber: '' }));
                            }}
                          />
                          {fieldErrors.aadhaarNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.aadhaarNumber}</Text> : null}

                          <Text style={[styles.label, { color: themeColors.text }]}>
                            📷 {pickLang(language, 'आधार / ID दस्तावेज़ फोटो (Front/Back):', 'Aadhaar / Govt ID Document Photo:', 'Aadhaar / ID Document Photo:')}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                            <TouchableOpacity
                              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
                              onPress={() => handlePickImage('aadhaar')}
                            >
                              <Ionicons name="camera" size={16} color="#2563EB" />
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#2563EB' }}>
                                {aadhaarPhotoUrl
                                  ? pickLang(language, '✓ दस्तावेज बदलें', '✓ Replace Document Photo', '✓ Photo Badlein')
                                  : pickLang(language, 'दस्तावेज फोटो चुनें', 'Upload ID Photo', 'Document Photo Chunein')}
                              </Text>
                            </TouchableOpacity>
                            {isUploading ? (
                              <ActivityIndicator size="small" color="#2563EB" />
                            ) : aadhaarPhotoUrl ? (
                              <Text style={{ fontSize: 11, fontWeight: '700', color: '#16A34A' }} numberOfLines={1}>
                                🔒 {pickLang(language, 'अपलोड हुआ', 'Uploaded', 'Uploaded')}
                              </Text>
                            ) : null}
                          </View>
                        </>
                      )}

                      <Text style={[styles.label, { color: themeColors.text }]}>
                        {pickLang(language, 'पैन कार्ड नंबर (PAN)', 'PAN Card Number', 'PAN Card Number')}
                        {kycRules.pan === 'MANDATORY'
                          ? <Text style={styles.reqStar}> *</Text>
                          : pickLang(language, ' (वैकल्पिक)', ' (Optional)', ' (Optional)')}
                      </Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.panNumber) && styles.inputError]}
                        placeholder={pickLang(language, 'उदा. ABCDE1234F', 'e.g. ABCDE1234F', 'e.g. ABCDE1234F')}
                        placeholderTextColor="#94A3B8"
                        autoCapitalize="characters"
                        maxLength={10}
                        value={panNumber}
                        onChangeText={(v) => {
                          setPanNumber(v.toUpperCase());
                          if (fieldErrors.panNumber) setFieldErrors((p) => ({ ...p, panNumber: '' }));
                        }}
                      />
                      {fieldErrors.panNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.panNumber}</Text> : null}

                      <Text style={[styles.label, { color: themeColors.text }]}>
                        {pickLang(language, 'GSTIN नंबर (15 अंक)', 'GSTIN Number (15-digit)', 'GSTIN Number (15-digit)')}
                        {kycRules.gstin === 'MANDATORY'
                          ? <Text style={styles.reqStar}> *</Text>
                          : pickLang(language, ' (वैकल्पिक)', ' (Optional)', ' (Optional)')}
                      </Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.gstin) && styles.inputError]}
                        placeholder={pickLang(language, 'उदा. 23AABCU9603R1ZM', 'e.g. 23AABCU9603R1ZM', 'e.g. 23AABCU9603R1ZM')}
                        placeholderTextColor="#94A3B8"
                        autoCapitalize="characters"
                        maxLength={15}
                        value={gstNumber}
                        onChangeText={(v) => {
                          setGstNumber(v.toUpperCase());
                          if (fieldErrors.gstin) setFieldErrors((p) => ({ ...p, gstin: '' }));
                        }}
                      />
                      {fieldErrors.gstin ? <Text style={styles.inlineErrorText}>{fieldErrors.gstin}</Text> : null}

                      {kycRules.regNo !== 'NA' && (
                        <>
                          <Text style={[styles.label, { color: themeColors.text }]}>
                            {partnerTier === 'SUPPLIER'
                              ? getSellerScaleMeta(sellerScale).rules.regLabelHi || pickLang(language, 'CIN / LLPIN / पंजीयन नंबर', 'CIN / LLPIN / Reg No.', 'CIN / LLPIN / Reg No.')
                              : pickLang(language, 'CIN / LLPIN / संस्था पंजीयन संख्या', 'CIN / LLPIN / Entity Registration Number', 'CIN / LLPIN / Registration No.')}
                            {kycRules.regNo === 'MANDATORY'
                              ? <Text style={styles.reqStar}> *</Text>
                              : pickLang(language, ' (वैकल्पिक)', ' (Optional)', ' (Optional)')}
                          </Text>
                          <TextInput
                            style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.registrationNumber) && styles.inputError]}
                            placeholder={pickLang(language, 'उदा. U12345MP2023PTC123456 या Udyam', 'e.g. U12345MP2023PTC123456 or Udyam', 'e.g. U12345MP2023PTC123456')}
                            placeholderTextColor="#94A3B8"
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
                        <View style={{ marginBottom: 10 }}>
                          <Text style={[styles.label, { color: themeColors.text }]}>
                            🎓 {pickLang(
                              language,
                              'ITI / कौशल प्रमाणपत्र / ट्रेड लाइसेंस (वैकल्पिक — भरोसेमंद बैज हेतु):',
                              'ITI / Skill Certificate / Trade License (Optional — earns Blue Trust Badge):',
                              'ITI / Skill Certificate / License (Optional):'
                            )}
                          </Text>
                          <TouchableOpacity
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#ECFEFF', borderWidth: 1, borderColor: '#A5F3FC', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start' }}
                            onPress={() => handlePickImage('license')}
                          >
                            <Ionicons name="ribbon-outline" size={16} color="#0E7490" />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0E7490' }}>
                              {tradeLicenseUrl
                                ? pickLang(language, '✓ प्रमाणपत्र जुड़ा (बदलें)', '✓ Certificate Attached (Replace)', '✓ Certificate Uploaded')
                                : pickLang(language, 'ITI / लाइसेंस अपलोड करें', 'Upload ITI / License', 'Upload ITI / License')}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}

                        <View style={[styles.declarationBox, Boolean(fieldErrors.noCriminalRecord) && { borderColor: '#DC2626', backgroundColor: '#FEF2F2' }]}>
                          <Switch
                            value={noCriminalRecord}
                            onValueChange={(v) => {
                              setNoCriminalRecord(v);
                              if (fieldErrors.noCriminalRecord) setFieldErrors((p) => ({ ...p, noCriminalRecord: '' }));
                            }}
                            trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                            thumbColor={noCriminalRecord ? COLORS.accent : '#94A3B8'}
                          />
                          <Text style={styles.declarationText}>
                            {partnerType === 'VENDOR'
                              ? pickLang(
                                  language,
                                  'मैं प्रमाणित करता हूँ कि मैं केवल असली व मानक गुणवत्ता का सामान बेचूंगा/बेचूंगी और कोई नकली या अवैध माल सप्लाई नहीं करूंगा। (Self Declaration)',
                                  'I solemnly declare that I will supply genuine standard materials with honest GST/billing conduct. (Self Declaration)',
                                  'Main confirm karta hoon ki sirf asli aur sahi quality ka maal supply karunga. (Self Declaration)'
                                )
                              : pickLang(
                                  language,
                                  'मैं प्रमाणित करता हूँ कि मेरे विरुद्ध कोई आपराधिक मामला लंबित नहीं है और मेरा व्यवहार स्वच्छ है। (Self Declaration)',
                                  'I solemnly declare that I have no pending criminal record and will uphold safe, ethical work conduct. (Self Declaration)',
                                  'Main confirm karta hoon ki mere khilaf koi criminal case nahi hai aur vyavahar swachh hai. (Self Declaration)'
                                )}
                            <Text style={styles.reqStar}> *</Text>
                          </Text>
                        </View>
                      {fieldErrors.noCriminalRecord ? <Text style={styles.inlineErrorText}>{fieldErrors.noCriminalRecord}</Text> : null}

                      <View style={styles.kycSecurityBadge}>
                        <Ionicons name="shield-checkmark" size={18} color="#16A34A" />
                        <Text style={styles.kycSecurityText}>
                          {pickLang(
                            language,
                            'आपका डेटा सुरक्षित है। SETU एडमिन सत्यापन के बाद आपको वेरीफाइड प्रो ब्लू टिक मिलेगा।',
                            'Your KYC data is encrypted. After Admin review, you receive the Verified Pro badge.',
                            'Aapka data safe hai. Admin verification ke baad Verified Badge milega.'
                          )}
                        </Text>
                      </View>
                    </View>
                  );
                })()}

            {/* ================= STEP 3: PROFESSION-ADAPTIVE WORKFLOW, QUOTATION & RATES ================= */}
            {currentStep === 3 && (
              <View>
                <Text style={[styles.stepHeader, { color: themeColors.text }]}>
                  चरण 3: {partnerTier === 'TURNKEY_CONTRACTOR' && roleMode === 'GIVER' ? 'हायरिंग आवश्यकता (Client Scope)' : `${archetypeSchema.badgeHi} — कार्य प्रणाली व कोटेशन`}
                </Text>
                <Text style={[styles.stepHint, { color: themeColors.textMuted }]}>
                  {partnerTier === 'TURNKEY_CONTRACTOR' && roleMode === 'GIVER'
                    ? 'चूँकि आपने "काम देना है" चुना है, इसलिए दर-कार्ड व लेबर टीम चरण छोड़ा गया है। बताएं आपको किस टीम की जरूरत है।'
                    : archetypeSchema.hintHi}
                </Text>

                {partnerTier === 'TURNKEY_CONTRACTOR' && roleMode === 'GIVER' ? (
                  <View style={{ backgroundColor: '#F5F3FF', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#DDD6FE', gap: 10 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      किस श्रेणी के कारीगर, सर्वेयर या टर्नकी एजेंसी की ज़रूरत है?<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, { minHeight: 86, textAlignVertical: 'top' }, Boolean(fieldErrors.neededWorkersScope) && styles.inputError]}
                      multiline
                      placeholder="उदा. हमें भोपाल और इंदौर में रिटेल स्टोर मिस्ट्री ऑडिट व इलेक्ट्रिकल फिट-आउट के लिए टीमें हायर करनी हैं..."
                      value={neededWorkersScope}
                      onChangeText={(v) => {
                        setNeededWorkersScope(v);
                        if (fieldErrors.neededWorkersScope) setFieldErrors((p) => ({ ...p, neededWorkersScope: '' }));
                      }}
                    />
                    {fieldErrors.neededWorkersScope ? <Text style={styles.inlineErrorText}>{fieldErrors.neededWorkersScope}</Text> : null}
                  </View>
                ) : (
                <>

                {/* Profession-Adaptive Identity & Quotation Schema Card */}
                <View style={styles.archetypeStep3Card}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <Text style={styles.archetypeStep3Title}>{archetypeSchema.titleHi}</Text>
                    <TouchableOpacity
                      style={styles.sampleToggleBtn}
                      onPress={() => setShowSampleProfilePreview((prev) => !prev)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.sampleToggleBtnText}>
                        {showSampleProfilePreview ? 'उदाहरण छिपाएं ▲' : '👁️ उदाहरण प्रोफाइल देखें'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {showSampleProfilePreview && (
                    <View style={[styles.sampleCardBox, { marginBottom: 10 }]}>
                      <Text style={styles.sampleCardHeader}>
                        📋 आदर्श भरा हुआ प्रोफाइल ({archetypeSchema.badgeHi})
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>नाम / संस्था: </Text>
                        {archetypeSchema.sampleProfile.samplePersonOrFirm} ({archetypeSchema.sampleProfile.entityType})
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>कोटेशन प्रणाली: </Text>
                        {archetypeSchema.sampleProfile.quotationMethod}
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>दर / शुल्क विवरण: </Text>
                        {archetypeSchema.sampleProfile.rateBreakdown}
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>शर्तें व TA/DA: </Text>
                        {archetypeSchema.sampleProfile.termsAndTaDa}
                      </Text>
                      <Text style={styles.sampleRowText}>
                        <Text style={styles.sampleRowLabel}>प्रोफाइल परिचय: </Text>
                        {archetypeSchema.sampleProfile.sampleBio}
                      </Text>
                    </View>
                  )}

                  {/* 1. Entity / Operating Type */}
                  <Text style={styles.archetypeSubLabel}>
                    {archetypeSchema.entityLabelHi}<Text style={styles.reqStar}> *</Text>
                  </Text>
                  <View style={styles.chipWrapRow}>
                    {archetypeSchema.entityOptions.map((opt) => {
                      const active = selectedEntityType === opt;
                      return (
                        <TouchableOpacity
                          key={opt}
                          style={[styles.archetypeChip, active && styles.archetypeChipActive]}
                          onPress={() => setEntityType(opt)}
                        >
                          <Text style={[styles.archetypeChipText, active && styles.archetypeChipTextActive]}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* 2. Quotation / Billing Methodology */}
                  <Text style={styles.archetypeSubLabel}>
                    ग्राहक को कोटेशन व बिलिंग कैसे देते हैं?<Text style={styles.reqStar}> *</Text>
                  </Text>
                  <View style={styles.chipWrapRow}>
                    {archetypeSchema.quotationModes.map((qMode) => {
                      const active = selectedQuotationMethod === qMode;
                      return (
                        <TouchableOpacity
                          key={qMode}
                          style={[styles.archetypeChip, active && styles.archetypeChipActive]}
                          onPress={() => setQuotationMethod(qMode)}
                        >
                          <Text style={[styles.archetypeChipText, active && styles.archetypeChipTextActive]}>
                            {qMode}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* 3. Domain-Specific Extra Fields */}
                  {archetypeSchema.extraFields.map((ef) => {
                    const currentVal = extraArchetypeFields[ef.key] || '';
                    if (ef.type === 'select' && ef.options && ef.options.length > 0) {
                      const activeOpt = currentVal || ef.options[0];
                      return (
                        <View key={ef.key} style={{ marginTop: 8 }}>
                          <Text style={styles.archetypeSubLabel}>{ef.labelHi}:</Text>
                          <View style={styles.chipWrapRow}>
                            {ef.options.map((opt) => {
                              const active = activeOpt === opt;
                              return (
                                <TouchableOpacity
                                  key={opt}
                                  style={[styles.archetypeChip, active && styles.archetypeChipActive]}
                                  onPress={() =>
                                    setExtraArchetypeFields((prev) => ({ ...prev, [ef.key]: opt }))
                                  }
                                >
                                  <Text style={[styles.archetypeChipText, active && styles.archetypeChipTextActive]}>
                                    {opt}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      );
                    }
                    return (
                      <View key={ef.key} style={{ marginTop: 8 }}>
                        <Text style={styles.archetypeSubLabel}>{ef.labelHi}:</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          placeholder={ef.placeholderHi}
                          keyboardType={ef.type === 'number' ? 'numeric' : 'default'}
                          value={currentVal}
                          onChangeText={(txt) =>
                            setExtraArchetypeFields((prev) => ({ ...prev, [ef.key]: txt }))
                          }
                        />
                      </View>
                    );
                  })}

                  {/* 4. Work Scope / Professional Bio */}
                  <Text style={styles.archetypeSubLabel}>
                    प्रोफाइल परिचय व कार्य का मुख्य दायरा (Bio & Deliverables):
                  </Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, { minHeight: 68, textAlignVertical: 'top' }]}
                    multiline
                    placeholder={archetypeSchema.sampleProfile.sampleBio}
                    value={workBioText}
                    onChangeText={setWorkBioText}
                  />
                </View>

                {partnerType === 'CONTRACTOR' ? (
                  <>
                    <Text style={[styles.stepHeader, { color: themeColors.text }]}>ट्रेड अनुभव, टीम एवं डिजिटल रेट-कार्ड</Text>
                    <Text style={[styles.stepHint, { color: themeColors.textMuted }]}>
                      SETU पर आप अपनी दरें और कार्य का दायरा पूरी पारदर्शिता से खुद तय करते हैं।
                    </Text>

                    <Text style={[styles.label, { color: themeColors.text }]}>काम का कुल अनुभव (Years):</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      placeholder="उदा. 8 वर्ष"
                      keyboardType="numeric"
                      value={experienceYears}
                      onChangeText={setExperienceYears}
                    />

                    {/* Solo vs Domain-Adapted Team */}
                    <View style={styles.toggleCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>
                          {partnerTier === 'TURNKEY_CONTRACTOR' && ['audit_research', 'digital'].includes(activeTurnkeyDomain)
                            ? 'क्या आपके पास प्रमाणित विशेषज्ञ / असेसर पैनल जुड़ा है?'
                            : 'क्या आपके पास अपनी काम करने वाली टीम है?'}
                        </Text>
                        <Text style={styles.toggleSub}>
                          {partnerTier === 'TURNKEY_CONTRACTOR' && ['audit_research', 'digital'].includes(activeTurnkeyDomain)
                            ? isTeamThekedar
                              ? 'हाँ, हमारे साथ कई प्रमाणित विशेषज्ञ / टीम सदस्य काम करते हैं'
                              : 'नहीं, हम मुख्य रूप से स्वतंत्र रूप से कार्य करते हैं'
                            : isTeamThekedar
                            ? 'हाँ, मैं टीम के साथ बड़े प्रोजेक्ट्स का ठेका लेता हूँ'
                            : 'नहीं, मैं मुख्य रूप से अकेले काम करता हूँ'}
                        </Text>
                      </View>
                      <Switch
                        value={isTeamThekedar}
                        onValueChange={setIsTeamThekedar}
                        trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                        thumbColor={isTeamThekedar ? COLORS.primary : '#94A3B8'}
                      />
                    </View>

                    {isTeamThekedar && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={[styles.label, { color: themeColors.text }]}>
                          {partnerTier === 'TURNKEY_CONTRACTOR' && ['audit_research', 'digital'].includes(activeTurnkeyDomain)
                            ? 'आपकी टीम / नेटवर्क में कितने विशेषज्ञ जुड़े हैं?'
                            : 'आपकी टीम में कितने कारीगर/सदस्य हैं?'}
                        </Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          placeholder="उदा. 4-10 लोग"
                          keyboardType="numeric"
                          value={teamSize}
                          onChangeText={setTeamSize}
                        />
                      </View>
                    )}

                    {/* Rates Inputs: Dynamic Trade-First Schema */}
                    <View style={styles.rateCardInputBox}>
                      <Text style={styles.rateBoxTitle}>
                        💰 {activeTradeProfile.nameHindi} — डिजिटल रेट-कार्ड (* अनिवार्य):
                      </Text>

                      {/* Research-backed Fair Benchmark Tip */}
                      <View style={styles.researchTipBanner}>
                        <Ionicons name="bulb-outline" size={14} color="#92400E" />
                        <Text style={styles.researchTipText}>
                          {activeTradeProfile.researchSummaryHi}
                        </Text>
                      </View>

                      {/* 1. First-visible Priority Rate Mode Selector */}
                      <Text style={[styles.rateFieldLabel, { color: themeColors.text }]}>
                        ग्राहक फॉर्म में सबसे पहले दिखने वाला आपका मुख्य दर विकल्प चुनें
                        <Text style={styles.reqStar}> *</Text>
                      </Text>
                      <View style={styles.modeChipsWrap}>
                        {activeTradeProfile.rateModes.map((mode) => {
                          const isSelected = selectedPrimaryModeId === mode.id;
                          return (
                            <TouchableOpacity
                              key={mode.id}
                              style={[styles.modeChip, isSelected && styles.modeChipActive]}
                              onPress={() => {
                                setSelectedPrimaryModeId(mode.id);
                                setThekaUnitLabel(mode.unitHi);
                              }}
                            >
                              <Text
                                style={[
                                  styles.modeChipText,
                                  isSelected && styles.modeChipTextActive,
                                ]}
                              >
                                {mode.labelHi}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {(() => {
                        const selMode =
                          activeTradeProfile.rateModes.find((m) => m.id === selectedPrimaryModeId) ||
                          activeTradeProfile.rateModes[0];
                        return (
                          <View style={styles.modeFairHintBox}>
                            <Text style={styles.modeFairRangeText}>
                              📊 बाजार मानक ({selMode.labelHi}): {selMode.fairRangeHi}
                            </Text>
                            <Text style={styles.modeResearchSub}>{selMode.researchNoteHi}</Text>
                          </View>
                        );
                      })()}

                      {/* Dynamic Trade-Specific Rate Entries */}
                      {activeTradeProfile.contractorFields.map((field) => {
                        const isMandatory = Boolean(
                          field.mandatoryWhenModes && field.mandatoryWhenModes.includes(selectedPrimaryModeId)
                        );
                        const val = tradeFieldValues[field.key] || '';
                        const fErr = fieldErrors[field.key];
                        return (
                          <View key={field.key} style={styles.dynamicRateFieldWrap}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                              <Text style={[styles.rateFieldLabel, { color: themeColors.text }]}>
                                {field.labelHi.replace(' *', '')}
                                {isMandatory && <Text style={styles.reqStar}> * अनिवार्य</Text>}
                              </Text>
                              <Text style={styles.rateUnitPill}>{field.unitHi}</Text>
                            </View>
                            <Text style={[styles.rateFieldSub, { color: themeColors.textMuted }]}>{field.subLabelHi}</Text>
                            <TextInput
                              style={[
                                styles.rateInput,
                                { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
                                isMandatory && !val.trim() && styles.rateInputMandatoryHighlight,
                                Boolean(fErr) && styles.inputError,
                              ]}
                              placeholder={field.placeholder ? (String(field.placeholder).startsWith('उदा.') ? field.placeholder : `उदा. ${field.placeholder}`) : 'उदा. 500'}
                              placeholderTextColor="#94A3B8"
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
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={[styles.stepHeader, { color: themeColors.text }]}>चरण 3: दुकान की डिलीवरी दायरा & शर्तें</Text>
                    <Text style={[styles.stepHint, { color: themeColors.textMuted }]}>
                      तय करें कि आप कितने किलोमीटर तक निर्माण सामग्री डिलीवर करेंगे।
                    </Text>

                    <Text style={[styles.label, { color: themeColors.text }]}>अधिकतम डिलीवरी दायरा (Kilometers):</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      placeholder="उदा. 10 km"
                      keyboardType="numeric"
                      value={deliveryRadiusKm}
                      onChangeText={setDeliveryRadiusKm}
                    />

                    <Text style={[styles.label, { color: themeColors.text }]}>फ्री डिलीवरी की न्यूनतम आर्डर सीमा (₹):</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      placeholder="उदा. 3000"
                      keyboardType="numeric"
                      value={minFreeDeliveryAmount}
                      onChangeText={setMinFreeDeliveryAmount}
                    />

                    <Text style={[styles.label, { color: themeColors.text }]}>व्यवसाय प्रकार (Supplier Business Mode):</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                      {([
                        { id: 'RETAILER', label: '🏪 रिटेलर' },
                        { id: 'WHOLESALER', label: '🏭 थोक विक्रेता' },
                        { id: 'DISTRIBUTOR', label: '🚚 डिस्ट्रीब्यूटर' },
                        { id: 'MANUFACTURER', label: '⚙️ निर्माता' },
                        { id: 'RENTAL', label: '🪜 उपकरण रेंटल' },
                      ] as const).map((bt) => (
                        <TouchableOpacity
                          key={bt.id}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: supplierBusinessType === bt.id ? '#EA580C' : '#CBD5E1',
                            backgroundColor: supplierBusinessType === bt.id ? '#FFF7ED' : '#F8FAFC',
                          }}
                          onPress={() => setSupplierBusinessType(bt.id)}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '700', color: supplierBusinessType === bt.id ? '#C2410C' : '#334155' }}>
                            {bt.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.label, { color: themeColors.text }]}>दुकान खुलने का समय:</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          value={supplierWorkingHours}
                          onChangeText={setSupplierWorkingHours}
                          placeholder="09:00 AM - 08:00 PM"
                        />
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.label, { color: themeColors.text }]}>डिफ़ॉल्ट न्यूनतम मात्रा (MOQ):</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          keyboardType="numeric"
                          value={supplierDefaultMoq}
                          onChangeText={setSupplierDefaultMoq}
                          placeholder="1"
                        />
                      </View>
                    </View>
                  </>
                )}
                </>
                )}
              </View>
            )}

            {/* ================= STEP 4: WORK / SHOP PHOTOS (All 3 Tiers) ================= */}
            {currentStep === 4 && (
              <View>
                <Text style={[styles.stepHeader, { color: themeColors.text }]}>
                  {pickLang(
                    language,
                    partnerType === 'VENDOR' ? 'चरण 4: दुकान व उत्पाद की तस्वीरें (Store Photos)' : 'चरण 4: पिछले काम की तस्वीरें (Portfolio)',
                    partnerType === 'VENDOR' ? 'Step 4: Store & Product Photos (Optional)' : 'Step 4: Past Work Portfolio Photos (Optional)',
                    partnerType === 'VENDOR' ? 'Step 4: Store & Product Photos' : 'Step 4: Kaam Ki Photos (Portfolio)'
                  )}
                </Text>
                <Text style={[styles.stepHint, { color: themeColors.textMuted }]}>
                  {pickLang(
                    language,
                    partnerType === 'VENDOR'
                      ? 'अपनी दुकान के काउंटर, गोदाम या मुख्य उत्पादों की असली तस्वीरें जोड़ें — ग्राहकों का भरोसा 3 गुना बढ़ता है।'
                      : 'अपने बेहतरीन कार्यों की वास्तविक तस्वीरें जोड़ने पर ग्राहकों का भरोसा कई गुना बढ़ जाता है।',
                    partnerType === 'VENDOR'
                      ? 'Add real photos of your shop, godown or stock — builds 3x customer trust.'
                      : 'Add genuine photos of finished projects — boosts customer booking trust 3x.',
                    partnerType === 'VENDOR'
                      ? 'Apni shop ya maal ki asli photos daalein — customer trust 3x badhta hai.'
                      : 'Apne kiye hue kaam ki asli photos upload karein — bookings 3x badhengi.'
                  )}
                </Text>

                <Text style={[styles.label, { color: themeColors.text }]}>
                  {pickLang(language, 'हाल ही में किए गए प्रोजेक्ट का नाम (वैकल्पिक):', 'Recent Project / Work Title (Optional):', 'Project / Work Title (Optional):')}
                </Text>
                <TextInput
                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                  placeholder={pickLang(language, 'उदा. लक्ज़री 10x8 मॉड्यूलर किचन - सिविल लाइन्स', 'e.g. 10x8 Modular Kitchen - Civil Lines', 'e.g. 10x8 Modular Kitchen')}
                  placeholderTextColor="#94A3B8"
                  value={workPhotoTitle}
                  onChangeText={setWorkPhotoTitle}
                />

                <Text style={[styles.label, { color: themeColors.text }]}>
                  {pickLang(language, 'काम की असली तस्वीरें अपलोड करें (1 से अधिक जोड़ें):', 'Upload Real Work Photos (Add 1 or more):', 'Apne Kaam Ki Asli Photos Upload Karein:')}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: '#EEF2FF',
                      borderWidth: 1,
                      borderColor: '#C7D2FE',
                      paddingHorizontal: 12,
                      paddingVertical: 9,
                      borderRadius: 8,
                    }}
                    onPress={() => handlePickImage('work', false)}
                    disabled={isUploading}
                  >
                    <Ionicons name="images" size={16} color="#4F46E5" />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#4F46E5' }}>
                      {isUploading ? '...' : pickLang(language, '📷 गैलरी से चुनें', '📷 Pick from Gallery', '📷 Gallery se Chunein')}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: '#ECFDF5',
                      borderWidth: 1,
                      borderColor: '#A7F3D0',
                      paddingHorizontal: 12,
                      paddingVertical: 9,
                      borderRadius: 8,
                    }}
                    onPress={() => handlePickImage('work', true)}
                    disabled={isUploading}
                  >
                    <Ionicons name="camera" size={16} color="#059669" />
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#059669' }}>
                      {pickLang(language, '📸 कैमरा से फोटो लें', '📸 Take Photo', '📸 Camera')}
                    </Text>
                  </TouchableOpacity>
                </View>

                {extraPortfolioPhotos.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                    {extraPortfolioPhotos.map((ph) => (
                      <View key={ph.id} style={{ width: 88, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#10B981' }}>
                        <Image source={{ uri: ph.imageUrl }} style={{ width: 88, height: 68, backgroundColor: '#E2E8F0' }} resizeMode="cover" />
                        <Text style={{ fontSize: 10, padding: 3, fontWeight: '700', color: '#065F46' }} numberOfLines={1}>{ph.title}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {fieldErrors.workPhotoUrl ? <Text style={styles.inlineErrorText}>{fieldErrors.workPhotoUrl}</Text> : null}

                <View style={styles.photoTipCard}>
                  <Ionicons name="camera" size={24} color="#4338CA" />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.photoTipTitle}>प्रो टिप: साफ और अच्छी लाइटिंग में फोटो लें</Text>
                    <Text style={styles.photoTipSub}>
                      फिनिशिंग की तस्वीरें देखकर ग्राहकों का भरोसा 3 गुना बढ़ जाता है।
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* ================= STEP 5 (All 3 Tiers): BANK SETTLEMENT + CONFIRM ACCOUNT ================= */}
            {currentStep === 5 && (() => {
              const bankRules =
                partnerTier === 'SUPPLIER'
                  ? getSellerScaleMeta(sellerScale).rules
                  : partnerTier === 'TURNKEY_CONTRACTOR'
                  ? getEntityKycRuleForContractor(legalEntityType)
                  : { bank: 'OPTIONAL' as const };
              const isBankMandatory = bankRules.bank === 'MANDATORY';
              return (
              <View>
                <Text style={[styles.stepHeader, { color: themeColors.text }]}>
                  चरण 5: बैंक खाता & UPI ({isBankMandatory ? 'अनिवार्य — कंपनी/संस्था खाता' : 'वैकल्पिक — बाद में भी जोड़ सकते हैं'})
                </Text>
                <Text style={[styles.stepHint, { color: themeColors.textMuted }]}>
                  {isBankMandatory
                    ? 'Pvt. Ltd. / LLP / NGO श्रेणी के लिए करंट/संस्थागत बैंक खाता + IFSC जोड़ना अनिवार्य है।'
                    : 'यह विवरण अभी वैकल्पिक है। आप इसे खाली छोड़कर भी सबमिट कर सकते हैं और बाद में अपनी प्रोफाइल से जोड़/एडिट कर सकते हैं।'}
                </Text>

                <Text style={[styles.label, { color: themeColors.text }]}>खाताधारक / कंपनी का नाम{isBankMandatory ? <Text style={styles.reqStar}> *</Text> : ' (वैकल्पिक)'}:</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                  placeholder="खाताधारक या फर्म का पूरा नाम"
                  value={accountHolderName}
                  onChangeText={setAccountHolderName}
                />

                <Text style={[styles.label, { color: themeColors.text }]}>बैंक खाता संख्या{isBankMandatory ? <Text style={styles.reqStar}> *</Text> : ' (वैकल्पिक)'}:</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.bankAccount) && styles.inputError]}
                  placeholder="9 से 18 अंकों का खाता नंबर"
                  keyboardType="numeric"
                  value={bankAccountNumber}
                  onChangeText={(v) => {
                    setBankAccountNumber(v.replace(/\D/g, '').slice(0, 18));
                    if (fieldErrors.bankAccount) setFieldErrors((p) => ({ ...p, bankAccount: '' }));
                  }}
                />
                {fieldErrors.bankAccount ? <Text style={styles.inlineErrorText}>{fieldErrors.bankAccount}</Text> : null}

                <Text style={[styles.label, { color: themeColors.text }]}>बैंक खाता संख्या दोबारा दर्ज करें (Confirm Account No.):</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.confirmBankAccount) && styles.inputError]}
                  placeholder="दोनों खाता संख्या समान होनी चाहिए"
                  keyboardType="numeric"
                  value={confirmBankAccount}
                  onChangeText={(v) => {
                    setConfirmBankAccount(v.replace(/\D/g, '').slice(0, 18));
                    if (fieldErrors.confirmBankAccount) setFieldErrors((p) => ({ ...p, confirmBankAccount: '' }));
                  }}
                />
                {fieldErrors.confirmBankAccount ? <Text style={styles.inlineErrorText}>{fieldErrors.confirmBankAccount}</Text> : null}

                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>IFSC कोड{isBankMandatory ? <Text style={styles.reqStar}> *</Text> : ' (वैकल्पिक)'}:</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.ifscCode) && styles.inputError]}
                      placeholder="SBIN0001234"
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
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>UPI ID (वैकल्पिक):</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }, Boolean(fieldErrors.upiId) && styles.inputError]}
                      placeholder="name@okaxis"
                      autoCapitalize="none"
                      value={upiId}
                      onChangeText={(v) => {
                        setUpiId(v);
                        if (fieldErrors.upiId) setFieldErrors((p) => ({ ...p, upiId: '' }));
                      }}
                    />
                    {fieldErrors.upiId ? <Text style={styles.inlineErrorText}>{fieldErrors.upiId}</Text> : null}
                  </View>
                </View>

                <View style={styles.escrowPayoutNote}>
                  <Ionicons name="shield-checkmark" size={20} color="#059669" />
                  <Text style={styles.escrowPayoutText}>
                    SETU भुगतान गारंटी: काम पूरा होते ही ग्राहक के OTP सत्यापन के बाद तुरंत ट्रांसफर!
                  </Text>
                </View>

                <View style={[styles.declarationBox, { marginTop: 12 }, Boolean(fieldErrors.acceptedPartnerTerms) && { borderColor: '#DC2626', backgroundColor: '#FEF2F2' }]}>
                  <Switch
                    value={acceptedPartnerTerms}
                    onValueChange={(v) => {
                      setAcceptedPartnerTerms(v);
                      if (fieldErrors.acceptedPartnerTerms) setFieldErrors((p) => ({ ...p, acceptedPartnerTerms: '' }));
                    }}
                    trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                    thumbColor={acceptedPartnerTerms ? COLORS.accent : '#94A3B8'}
                  />
                  <Text style={styles.declarationText}>
                    {pickLang(
                      language,
                      'मैं SETU पार्टनर नियम, SLA (समयबद्ध सेवा व तय रेट पालन), शुरुआती 30 दिन ₹0 शुल्क के बाद ₹35/5% एस्क्रो नीति तथा ज़ीरो-फ्रॉड शर्तों से सहमत हूँ।',
                      'I agree to SETU Partner SLA (punctuality & quote honor), Commission Terms (₹0 first 30 days, then ₹35 cash / 5% escrow), and Zero-Fraud Policy.',
                      'Main SETU Partner SLA, Fee Niyam (30 din ₹0, baad me ₹35/5% escrow) aur Anti-Fraud Policy se sahmat hoon.'
                    )}
                    <Text style={styles.reqStar}> *</Text>
                  </Text>
                </View>
                {fieldErrors.acceptedPartnerTerms ? <Text style={styles.inlineErrorText}>{fieldErrors.acceptedPartnerTerms}</Text> : null}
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
                onPress={() => setCurrentStep(currentStep - 1)}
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
    fontSize: 11.5,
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
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '700',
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
    fontSize: 11,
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
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 14,
  },
  label: {
    fontSize: 11,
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
    fontSize: 11,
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
    fontSize: 11,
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
    fontSize: 11,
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
    fontSize: 10,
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
    fontSize: 10,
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
    fontSize: 10,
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
    fontSize: 11,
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
    fontSize: 13.5,
    fontWeight: '900',
  },
  reqStar: {
    color: '#DC2626',
    fontWeight: '900',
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
    fontSize: 10.5,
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
    fontSize: 11,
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
    fontSize: 11,
    fontWeight: '800',
    color: '#0369A1',
  },
  modeResearchSub: {
    fontSize: 10,
    color: '#475569',
    marginTop: 2,
  },
  dynamicRateFieldWrap: {
    marginTop: 10,
  },
  rateUnitPill: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1E40AF',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  rateFieldSub: {
    fontSize: 9.5,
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
    fontSize: 11.5,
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
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  turnkeyCatScope: {
    fontSize: 11,
    color: '#475569',
    marginTop: 4,
    lineHeight: 15,
  },
  turnkeyCatRate: {
    fontSize: 10.5,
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
    fontSize: 11.5,
    fontWeight: '800',
    color: '#9A3412',
  },
  supplierPreviewSub: {
    fontSize: 10.5,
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
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0369A1',
    textTransform: 'uppercase',
  },
  archetypeTitleText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  archetypeHintText: {
    fontSize: 11,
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
    fontSize: 11,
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
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0C4A6E',
    marginBottom: 4,
  },
  sampleRowText: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 16,
  },
  sampleRowLabel: {
    fontWeight: '800',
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
    fontSize: 11.5,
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
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  archetypeChipTextActive: {
    color: '#FFFFFF',
  },
});
