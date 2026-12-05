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
} from 'react-native';
import { MaterialIcons, Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { pickImageFromGallery, capturePhotoFromCamera } from '../utils/mediaPicker';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { detectLiveGpsLocation } from '../utils/liveLocation';
import { pushBackHandler } from '../utils/webBackHandler';
import { FullPageOverlay } from './FullPageOverlay';
import { AIVoiceFormAssistant, ParsedAiFormFields } from './AIVoiceFormAssistant';
import { SetuIcon } from './SetuIcon';
import {
  ORDERED_15_TRADES,
  getTradeRateProfile,
} from '../data/tradeRateConfig';
import {
  SERVICE_CATEGORIES,
  PROJECT_SERVICE_CATEGORIES,
  TURNKEY_ATOZ_CATEGORIES,
  SUPPLIER_STORE_CATEGORIES,
  PartnerTierType,
  MainServiceCategory,
  ServiceSubcategoryItem,
  TurnkeyProjectCategory,
} from '../data/serviceCatalog';
import { CascadingCategoryDropdowns } from './CascadingCategoryDropdowns';
import { SupplyCategoryPicker } from './SupplyCategoryPicker';
import { findProjectItemById } from '../data/projectCatalog';
import {
  resolvePartnerArchetype,
  ARCHETYPE_FORM_SCHEMAS,
} from '../data/partnerFormProfiles';

const PARTNER_DRAFT_KEY = 'setu_partner_reg_draft_v1';

interface PartnerRegDraft {
  partnerTier?: PartnerTierType;
  currentStep?: number;
  fullName?: string;
  phone?: string;
  avatarUrl?: string;
  selectedMainCatId?: string;
  selectedSubCatId?: string;
  selectedTurnkeyId?: string;
  customSkillText?: string;
  vendorCategoryId?: string;
  storeName?: string;
  city?: string;
  locality?: string;
  includesMaterialSupply?: boolean;
  minProjectBudget?: string;
  experienceYears?: string;
  isTeamThekedar?: boolean;
  teamSize?: string;
  deliveryRadiusKm?: string;
  minFreeDeliveryAmount?: string;
  selectedPrimaryModeId?: string;
  tradeFieldValues?: Record<string, string>;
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
  onRegistrationComplete: (partnerData: any) => Promise<boolean> | boolean | void;
}

export const PartnerRegistrationModal: React.FC<PartnerRegistrationModalProps> = ({
  visible,
  initialType = 'CONTRACTOR',
  initialTier,
  language = 'hi',
  onClose,
  onRegistrationComplete,
}) => {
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

  // STEP 1: Basic Info & Hierarchical Main/Subcategory Trade / Turnkey / Store
  const [fullName, setFullName] = useState(initialMatchedDraft?.fullName || '');
  const [phone, setPhone] = useState(initialMatchedDraft?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(initialMatchedDraft?.avatarUrl || '');
  const [selectedMainCatId, setSelectedMainCatId] = useState<string>(
    initialMatchedDraft?.selectedMainCatId || SERVICE_CATEGORIES[0].id
  );
  const [selectedSubCatId, setSelectedSubCatId] = useState<string>(
    initialMatchedDraft?.selectedSubCatId || SERVICE_CATEGORIES[0].subcategories[0].id
  );
  const [selectedTurnkeyId, setSelectedTurnkeyId] = useState<string>(
    initialMatchedDraft?.selectedTurnkeyId || TURNKEY_ATOZ_CATEGORIES[0].id
  );
  const [selectedTurnkeyMainId, setSelectedTurnkeyMainId] = useState<string>(() => {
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
  const [city, setCity] = useState(initialMatchedDraft?.city || 'भोपाल');
  const [locality, setLocality] = useState(initialMatchedDraft?.locality || 'एमपी नगर');
  const [pinCode, setPinCode] = useState('');
  const [selectedExtraServices, setSelectedExtraServices] = useState<string[]>([]);
  const [quickServiceEnabled, setQuickServiceEnabled] = useState(resolvedIncomingTier === 'SKILLED_WORKER');
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  // STEP 2: Identity & KYC Verification (SETU Verified Pro)
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [noCriminalRecord, setNoCriminalRecord] = useState(true);
  const [aadhaarPhotoUrl, setAadhaarPhotoUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // STEP 3: Experience, Tools & Dynamic Trade Rate Card
  const activeTradeProfile = getTradeRateProfile(
    partnerTier === 'TURNKEY_CONTRACTOR' ? 'turnkey_builder' : resolvedCanonicalCat || selectedTrade
  );
  const activeArchetype = resolvePartnerArchetype(
    partnerTier,
    partnerTier === 'TURNKEY_CONTRACTOR' ? selectedTurnkeyMainId : selectedMainCatId,
    partnerTier === 'TURNKEY_CONTRACTOR' ? selectedTurnkeyId : selectedSubCatId
  );
  const archetypeSchema = ARCHETYPE_FORM_SCHEMAS[activeArchetype];
  const [entityType, setEntityType] = useState<string>('');
  const [quotationMethod, setQuotationMethod] = useState<string>('');
  const [extraArchetypeFields, setExtraArchetypeFields] = useState<Record<string, string>>({});
  const [workBioText, setWorkBioText] = useState<string>('');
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
  const [dailyRate, setDailyRate] = useState('');
  const [helperRate, setHelperRate] = useState('');
  const [thekaRate, setThekaRate] = useState('');
  const [thekaUnitLabel, setThekaUnitLabel] = useState(
    resolvedIncomingTier === 'TURNKEY_CONTRACTOR'
      ? getTradeRateProfile('turnkey_builder').rateModes[0].unitHi
      : ORDERED_15_TRADES[0].rateModes[0].unitHi
  );
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState(initialMatchedDraft?.deliveryRadiusKm || '10');
  const [minFreeDeliveryAmount, setMinFreeDeliveryAmount] = useState(
    initialMatchedDraft?.minFreeDeliveryAmount || '3000'
  );
  const [supplierBusinessType, setSupplierBusinessType] = useState<'RETAILER' | 'WHOLESALER' | 'MANUFACTURER' | 'DISTRIBUTOR' | 'RENTAL'>('RETAILER');
  const [supplierWorkingHours, setSupplierWorkingHours] = useState('09:00 AM - 08:00 PM');
  const [supplierDefaultMoq, setSupplierDefaultMoq] = useState('1');

  const applySelectedTurnkey = useCallback((tk: TurnkeyProjectCategory) => {
    setSelectedTurnkeyId(tk.id);
    setResolvedCanonicalCat('turnkey_builder');
    setSelectedTrade(`${tk.nameHi} (${tk.nameEn})`);
    const prof = getTradeRateProfile('turnkey_builder');
    const firstMode = prof.rateModes[0];
    setSelectedPrimaryModeId(firstMode.id);
    setThekaUnitLabel(firstMode.unitHi);
    setIncludesMaterialSupply(true);
    setIsTeamThekedar(true);
    if (teamSize === '1') setTeamSize('8');
    setTradeFieldValues({});
  }, [teamSize]);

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
  }, []);

  const switchPartnerTier = useCallback((nextTier: PartnerTierType, resetStep = true) => {
    setPartnerTier(nextTier);
    if (resetStep) setCurrentStep(1);
    if (nextTier === 'TURNKEY_CONTRACTOR') {
      const tk = TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === selectedTurnkeyId) || TURNKEY_ATOZ_CATEGORIES[0];
      applySelectedTurnkey(tk);
    } else if (nextTier === 'SKILLED_WORKER') {
      const main = SERVICE_CATEGORIES.find((m) => m.id === selectedMainCatId) || SERVICE_CATEGORIES[0];
      const sub = main.subcategories.find((s) => s.id === selectedSubCatId) || main.subcategories[0];
      applySelectedSubcategory(main, sub);
      setIncludesMaterialSupply(false);
    } else {
      setIncludesMaterialSupply(true);
    }
  }, [applySelectedSubcategory, applySelectedTurnkey, selectedMainCatId, selectedSubCatId, selectedTurnkeyId]);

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
    if (!canKeepStep && !fullName.trim()) {
      const timer = setTimeout(() => {
        switchPartnerTier(resolvedIncomingTier, true);
      }, 0);
      return () => clearTimeout(timer);
    } else if (tierChanged && !canKeepStep) {
      const timer = setTimeout(() => {
        setPartnerTier(resolvedIncomingTier);
        setCurrentStep(1);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [visible, resolvedIncomingTier, switchPartnerTier, fullName]);

  useEffect(() => {
    if (!visible) return;
    try {
      if (typeof window !== 'undefined') {
        const snapshot: PartnerRegDraft = {
          partnerTier,
          currentStep,
          fullName,
          phone,
          avatarUrl,
          selectedMainCatId,
          selectedSubCatId,
          selectedTurnkeyId,
          customSkillText,
          vendorCategoryId,
          storeName,
          city,
          locality,
          includesMaterialSupply,
          minProjectBudget,
          experienceYears,
          isTeamThekedar,
          teamSize,
          deliveryRadiusKm,
          minFreeDeliveryAmount,
          selectedPrimaryModeId,
          tradeFieldValues,
        };
        const jsonStr = JSON.stringify(snapshot);
        window.localStorage?.setItem(PARTNER_DRAFT_KEY, jsonStr);
        window.sessionStorage?.setItem(PARTNER_DRAFT_KEY, jsonStr);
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
    avatarUrl,
    selectedMainCatId,
    selectedSubCatId,
    selectedTurnkeyId,
    customSkillText,
    vendorCategoryId,
    storeName,
    city,
    locality,
    includesMaterialSupply,
    minProjectBudget,
    experienceYears,
    isTeamThekedar,
    teamSize,
    deliveryRadiusKm,
    minFreeDeliveryAmount,
    selectedPrimaryModeId,
    tradeFieldValues,
  ]);

  const handleManualClose = useCallback(() => {
    clearPartnerDraft();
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

  // STEP 4: Bank Account & UPI Setup for Instant Escrow Payouts
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');

  // STEP 5: Portfolio Photos
  const [workPhotoTitle, setWorkPhotoTitle] = useState('');
  const [workPhotoUrl, setWorkPhotoUrl] = useState('');
  const [extraPortfolioPhotos, setExtraPortfolioPhotos] = useState<{ id: string; title: string; imageUrl: string }[]>([]);

  const handlePickImage = async (type: 'avatar' | 'aadhaar' | 'work', fromCamera = false) => {
    setIsUploading(true);
    try {
      const picked = fromCamera ? await capturePhotoFromCamera() : await pickImageFromGallery();
      if (!picked || !picked.base64) {
        setIsUploading(false);
        return;
      }

      const isKyc = type === 'aadhaar';
      const folder = isKyc ? 'kyc' : type === 'avatar' ? 'avatar' : 'portfolio';
      const uploadRes = await ApiService.uploadFile(
        picked.base64,
        picked.name || (isKyc ? 'kyc_document.jpg' : type === 'avatar' ? 'profile_photo.jpg' : 'work_photo.jpg'),
        folder,
        isKyc
      );

      setIsUploading(false);
      if (uploadRes && uploadRes.success) {
        const fileRef = isKyc ? (uploadRes.privateRef || uploadRes.filename) : (uploadRes.fullUrl || uploadRes.url);
        if (isKyc) {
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

  const totalSteps = partnerType === 'CONTRACTOR' ? 5 : 4;

  const parseSafeOptionalRate = (raw: string): number | null | 'INVALID' => {
    if (!raw.trim()) return null;
    const num = Number(raw.trim());
    if (!Number.isFinite(num) || num <= 0) return 'INVALID';
    return Math.round(num);
  };

  const handleApplyVoiceFields = (f: ParsedAiFormFields) => {
    setFieldErrors({});
    if (f.name) {
      setFullName(f.name);
      if (partnerTier === 'SUPPLIER' && !storeName.trim()) setStoreName(f.name);
    }
    if (f.phone) setPhone(f.phone);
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

    const effectiveTier =
      f.partnerTier === 'TURNKEY_CONTRACTOR' || f.partnerTier === 'SKILLED_WORKER' || f.partnerTier === 'SUPPLIER'
        ? (f.partnerTier as PartnerTierType)
        : partnerTier;
    if (effectiveTier !== partnerTier) {
      switchPartnerTier(effectiveTier, false);
    }

    let nextProfile = activeTradeProfile;
    if (effectiveTier === 'TURNKEY_CONTRACTOR') {
      const tk = TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === f.subCategoryId) || TURNKEY_ATOZ_CATEGORIES[0];
      applySelectedTurnkey(tk);
      nextProfile = getTradeRateProfile('turnkey_builder');
    } else if (effectiveTier === 'SKILLED_WORKER' && f.mainCategoryId && f.subCategoryId) {
      const m = SERVICE_CATEGORIES.find((x) => x.id === f.mainCategoryId);
      const s = m?.subcategories.find((y) => y.id === f.subCategoryId);
      if (m && s) {
        applySelectedSubcategory(m, s);
        nextProfile = getTradeRateProfile(s.canonicalTradeId);
      }
    } else if (effectiveTier === 'SUPPLIER' && f.supplyCategoryId) {
      setVendorCategoryId(f.supplyCategoryId);
    }

    if (Array.isArray(f.services) && f.services.length > 0) {
      const subIds = Array.from(new Set(f.services.map((sv) => sv.subId).filter(Boolean)));
      setSelectedExtraServices(subIds);
    }

    // Sync rate BOTH to top-level state AND directly to Step 3 tradeFieldValues so mandatory rate validation passes!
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
              (f.rateUnit !== 'sqft' && tf.mapsToColumn === 'dailyWageRate') ||
              tf.isNumeric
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
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
    } else if (currentStep === 2) {
      if (partnerType === 'CONTRACTOR') {
        const aadhaarDigits = aadhaarNumber.replace(/\D/g, '');
        if (aadhaarDigits.length !== 12) {
          errs.aadhaarNumber = pickLang(language, 'सही 12 अंकों का आधार नंबर दर्ज करें।', 'Enter valid 12-digit Aadhaar number.', '12-digit Aadhaar number daalein.');
        }
        if (!noCriminalRecord) {
          errs.noCriminalRecord = pickLang(language, 'स्वच्छ पृष्ठभूमि घोषणा स्वीकार करना अनिवार्य है।', 'Please accept the self-declaration.', 'Self declaration tick karein.');
        }
      } else {
        const gstClean = gstNumber.trim().toUpperCase();
        const panClean = panNumber.trim().toUpperCase();
        const panValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panClean);
        const gstValid = /^[0-9A-Z]{15}$/.test(gstClean);
        if (!gstValid && !panValid) {
          errs.gstPan = pickLang(language, 'वैध 15-अंकीय GSTIN अथवा 10-अंकीय PAN नंबर दर्ज करें।', 'Enter valid 15-char GSTIN or 10-char PAN.', 'Valid GSTIN ya PAN daalein.');
        }
      }
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }
    } else if (currentStep === 3) {
      if (partnerType === 'CONTRACTOR') {
        if (!selectedPrimaryModeId) {
          setFieldErrors({ rateMode: pickLang(language, 'कृपया मुख्य दर तरीका चुनें।', 'Select primary rate mode.', 'Rate mode chunein.') });
          return;
        }
        for (const field of activeTradeProfile.contractorFields) {
          const isMandatory =
            Boolean(field.alwaysMandatory) ||
            Boolean(field.mandatoryWhenModes && field.mandatoryWhenModes.includes(selectedPrimaryModeId));
          const rawVal = (tradeFieldValues[field.key] || '').trim();

          if (isMandatory && !rawVal) {
            setFieldErrors({ [field.key]: `"${field.labelHi.replace(' *', '')}" अनिवार्य है।` });
            showAppAlert('अनिवार्य दर जानकारी (*)', `"${field.labelHi.replace(' *', '')}" भरना इस श्रेणी के लिए अनिवार्य है।`);
            return;
          }

          if (rawVal && field.isNumeric) {
            const num = Number(rawVal);
            if (!Number.isFinite(num) || num <= 0) {
              setFieldErrors({ [field.key]: 'केवल धनात्मक संख्या (> 0) दर्ज करें।' });
              return;
            }
            if (field.min !== undefined && num < field.min) {
              setFieldErrors({ [field.key]: `न्यूनतम ${field.min} (${field.unitHi}) आवश्यक है।` });
              return;
            }
            if (field.max !== undefined && num > field.max) {
              setFieldErrors({ [field.key]: `अधिकतम ${field.max} (${field.unitHi}) तक मान्य है।` });
              return;
            }
          }
        }
      } else {
        const radiusNum = Number(deliveryRadiusKm);
        if (!Number.isFinite(radiusNum) || radiusNum <= 0) {
          showAppAlert('अनिवार्य जानकारी (*)', 'कृपया डिलीवरी दायरा (Km > 0) दर्ज करें।');
          return;
        }
      }
    } else if (currentStep === 4 && partnerType === 'CONTRACTOR') {
      // Work photo & title are optional during fast onboarding; validate URL if entered
      const candidateUrl = workPhotoUrl.trim();
      if (candidateUrl && !candidateUrl.startsWith('/uploads/') && !/^https:\/\//i.test(candidateUrl)) {
        showAppAlert('अमान्य फोटो लिंक', 'कृपया वैध HTTPS इमेज URL डालें अथवा ऊपर बटन से असली फोटो अपलोड करें।');
        return;
      }
    } else if (currentStep === totalSteps) {
      // Bank details & UPI are OPTIONAL now — only validate format if user partially entered them
      if (upiId.trim() && (!upiId.trim().includes('@') || upiId.trim().length < 5)) {
        showAppAlert('अमान्य UPI ID', 'यदि आप UPI जोड़ रहे हैं तो सही UPI ID (उदा. name@okaxis) दर्ज करें या खाली छोड़ दें।');
        return;
      }
      if (ifscCode.trim() && ifscCode.trim().length !== 11) {
        showAppAlert('अमान्य IFSC कोड', 'IFSC कोड ठीक 11 अक्षर/अंकों का होता है (या इसे अभी खाली छोड़ें)।');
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

    const newPartner = {
      name: fullName.trim(),
      phone: cleanPhone,
      role: partnerType,
      partnerTier,
      includesMaterialSupply:
        partnerTier === 'SUPPLIER' ? true : partnerTier === 'TURNKEY_CONTRACTOR' ? includesMaterialSupply : false,
      minProjectBudget: partnerTier === 'TURNKEY_CONTRACTOR' ? parsedMinBudget || 50000 : 0,
      category: partnerType === 'VENDOR' ? vendorCategoryId : resolvedCategory,
      services: Array.from(new Set([resolvedCategory, ...selectedExtraServices].filter(Boolean))),
      subCategories: Array.from(new Set([displaySubLabel, ...selectedExtraServices].filter(Boolean))),
      quickServiceEnabled: partnerType === 'CONTRACTOR' ? quickServiceEnabled : false,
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
      city: city.trim() || 'भोपाल',
      locality: locality.trim() || 'एमपी नगर',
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
      const ok = await onRegistrationComplete(newPartner);
      if (ok === false) return;
      clearPartnerDraft();
      setCurrentStep(1);
      onClose();
      showAppAlert(
        '🎉 आवेदन सफलतापूर्वक सबमिट हुआ!',
        `बधाई हो ${fullName}! आपका ${
          partnerTier === 'TURNKEY_CONTRACTOR'
            ? 'टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर'
            : partnerTier === 'SUPPLIER'
            ? 'मटेरियल सप्लायर'
            : 'सिंगल कारीगर / ठेकेदार'
        } पंजीकरण सबमिट हो गया है और आप अपने डैशबोर्ड में प्रवेश कर रहे हैं।`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FullPageOverlay visible={visible} onRequestClose={handleManualClose} zIndex={9020} backgroundColor="#F8FAFC">
      <View style={styles.fullPageShell}>
        <View style={[styles.container, styles.fullPageInner]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.headerTitle}>
                {partnerTier === 'TURNKEY_CONTRACTOR'
                  ? pickLang(language, 'टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर व एजेंसी पंजीकरण', 'Turnkey Contractor & Agency Onboarding', 'Turnkey Contractor Onboarding')
                  : partnerTier === 'SUPPLIER'
                  ? pickLang(language, 'सामग्री, मशीनरी व सप्लाई स्टोर पंजीकरण', 'Material & Rental Supplier Onboarding', 'Material Supplier Onboarding')
                  : pickLang(language, 'विशेषज्ञ, कारीगर एवं सलाहकार पंजीकरण', 'Skilled Karigar & Specialist Onboarding', 'Skilled Karigar Onboarding')}
              </Text>
              <Text style={styles.headerSub}>
                {pickLang(
                  language,
                  `चरण ${currentStep} / ${totalSteps} • 3-टियर पार्टनर नेटवर्क`,
                  `Step ${currentStep} of ${totalSteps} • 3-Tier Partner Network`,
                  `Step ${currentStep} of ${totalSteps} • 3-Tier Partner Network`
                )}
              </Text>
            </View>
            <TouchableOpacity onPress={handleManualClose} style={styles.closeBtn}>
              <SetuIcon name="x" size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* 3-Tier Partner Role Toggle */}
          <View style={styles.typeToggleRow}>
            <TouchableOpacity
              style={[styles.typeBtn, partnerTier === 'SKILLED_WORKER' && styles.typeBtnActive]}
              onPress={() => switchPartnerTier('SKILLED_WORKER', true)}
            >
              <FontAwesome5
                name="hammer"
                size={12}
                color={partnerTier === 'SKILLED_WORKER' ? '#FFFFFF' : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  partnerTier === 'SKILLED_WORKER' && styles.typeBtnTextActive,
                ]}
                numberOfLines={1}
              >
                1. विशेषज्ञ / कारीगर
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeBtn,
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
                color={partnerTier === 'TURNKEY_CONTRACTOR' ? '#FFFFFF' : '#6D28D9'}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: partnerTier === 'TURNKEY_CONTRACTOR' ? '#FFFFFF' : '#5B21B6' },
                ]}
                numberOfLines={1}
              >
                2. टर्नकी एजेंसी
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeBtn,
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
                color={partnerTier === 'SUPPLIER' ? '#FFFFFF' : '#C2410C'}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: partnerTier === 'SUPPLIER' ? '#FFFFFF' : '#C2410C' },
                ]}
                numberOfLines={1}
              >
                3. सप्लायर / रेंटल
              </Text>
            </TouchableOpacity>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressBar,
                { width: `${(currentStep / totalSteps) * 100}%` },
              ]}
            />
          </View>

          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* ================= STEP 1: BASIC INFO & TRADE ================= */}
            {currentStep === 1 && (
              <View>
                <AIVoiceFormAssistant
                  formType="onboarding"
                  partnerTier={partnerTier}
                  language={language}
                  onApplyFields={handleApplyVoiceFields}
                />
                <Text style={styles.stepHeader}>
                  {pickLang(
                    language,
                    'चरण 1: परिचय, कार्य श्रेणी एवं प्रोफाइल प्रकार',
                    'Step 1: Basic Info & Trade Selection',
                    'Step 1: Basic Info & Category'
                  )}
                </Text>
                <Text style={styles.stepHint}>
                  {pickLang(
                    language,
                    'हर पेशे की अपनी कार्य-प्रणाली होती है — श्रेणी चुनते ही आपका फॉर्म और कोटेशन प्रारूप उसी अनुसार ढल जाएगा।',
                    'Your quotation fields adapt automatically once you pick your trade category.',
                    'Category select karte hi aapka quotation format adjust ho jayega.'
                  )}
                </Text>

                <Text style={styles.label}>
                  {pickLang(language, archetypeSchema.nameFieldLabelHi, 'Full Name / Business Name', 'Poora Naam / Firm Name')}<Text style={styles.reqStar}> *</Text>
                </Text>
                <TextInput
                  style={[styles.input, Boolean(fieldErrors.fullName) && styles.inputError]}
                  placeholder={pickLang(language, archetypeSchema.namePlaceholderHi, 'e.g. Ramesh Sharma', 'Example: Ramesh Sharma')}
                  value={fullName}
                  onChangeText={(txt) => {
                    setFullName(txt);
                    if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
                  }}
                />
                {fieldErrors.fullName ? <Text style={styles.inlineErrorText}>{fieldErrors.fullName}</Text> : null}

                <Text style={styles.label}>
                  {pickLang(language, 'मोबाइल नंबर (WhatsApp/OTP)', 'Mobile Number (WhatsApp/OTP)', 'Mobile Number (WhatsApp/OTP)')}<Text style={styles.reqStar}> *</Text>
                </Text>
                <View style={[styles.phoneBox, Boolean(fieldErrors.phone) && styles.inputError]}>
                  <Text style={styles.prefix}>+91</Text>
                  <TextInput
                    style={styles.phoneInput}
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

                {/* Profile Photo / Selfie Upload */}
                <Text style={styles.label}>आपकी असली प्रोफाइल फोटो / सेल्फी (ऐच्छिक):</Text>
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
                        🏢 टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर व एजेंसी: ग्राहक आपको योजना से अंतिम हैंडओवर (सामग्री, टीम व गुणवत्ता नियंत्रण) तक संपूर्ण कार्य जिम्मेदारी सौंपते हैं।
                      </Text>
                    </View>

                    <Text style={styles.label}>
                      अपनी टर्नकी प्रोजेक्ट श्रेणी व कार्य प्रकार चुनें<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <CascadingCategoryDropdowns
                      selectedMainId={selectedTurnkeyMainId}
                      selectedSubId={selectedTurnkeyId}
                      customWorkText={customSkillText}
                      categories={PROJECT_SERVICE_CATEGORIES}
                      language={language}
                      onChangeMain={(main, defaultSub) => {
                        setSelectedTurnkeyMainId(main.id);
                        const matchTk = TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === defaultSub.id);
                        if (matchTk) applySelectedTurnkey(matchTk);
                      }}
                      onChangeSub={(sub) => {
                        const matchTk = TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === sub.id);
                        if (matchTk) applySelectedTurnkey(matchTk);
                      }}
                      onChangeCustomWork={setCustomSkillText}
                    />

                    {(() => {
                      const activeTk =
                        TURNKEY_ATOZ_CATEGORIES.find((t) => t.id === selectedTurnkeyId) ||
                        TURNKEY_ATOZ_CATEGORIES[0];
                      return (
                        <View style={[styles.turnkeyCatCard, { borderColor: activeTk.color || '#6D28D9', backgroundColor: '#F5F3FF', marginTop: 8 }]}>
                          <Text style={[styles.turnkeyCatTitle, { color: '#4C1D95' }]}>{activeTk.nameHi}</Text>
                          <Text style={styles.turnkeyCatScope}>{activeTk.scopeSummaryHi}</Text>
                          <Text style={styles.turnkeyCatRate}>बेंचमार्क दर: {activeTk.benchmarkRateHi}</Text>
                        </View>
                      );
                    })()}

                    <View style={[styles.toggleCard, { marginTop: 10 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>सामग्री (Material) सहित पूर्ण टर्नकी ठेका लेते हैं?</Text>
                        <Text style={styles.toggleSub}>
                          {includesMaterialSupply
                            ? 'हाँ — सभी सामग्री, कारीगर टीम व गुणवत्ता प्रबंधन मेरी जिम्मेदारी'
                            : 'केवल निष्पादन, लेबर टीम व सुपरविज़न अनुबंध'}
                        </Text>
                      </View>
                      <Switch
                        value={includesMaterialSupply}
                        onValueChange={setIncludesMaterialSupply}
                        trackColor={{ false: '#CBD5E1', true: '#C4B5FD' }}
                        thumbColor={includesMaterialSupply ? '#6D28D9' : '#94A3B8'}
                      />
                    </View>

                    <Text style={styles.label}>न्यूनतम प्रोजेक्ट बजट (₹ जिसमें आप ठेका लेते हैं):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="उदा. 50000"
                      keyboardType="numeric"
                      value={minProjectBudget}
                      onChangeText={setMinProjectBudget}
                    />
                  </View>
                ) : partnerType === 'CONTRACTOR' ? (
                  <View style={{ marginTop: 4 }}>
                    <CascadingCategoryDropdowns
                      selectedMainId={selectedMainCatId}
                      selectedSubId={selectedSubCatId}
                      customWorkText={customSkillText}
                      language={language}
                      onChangeMain={(main, defaultSub) => applySelectedSubcategory(main, defaultSub)}
                      onChangeSub={(sub) => {
                        const main = SERVICE_CATEGORIES.find((m) => m.id === selectedMainCatId) || SERVICE_CATEGORIES[0];
                        applySelectedSubcategory(main, sub);
                      }}
                      onChangeCustomWork={setCustomSkillText}
                    />

                    {/* Multi-Service Support: Add Multiple Services + 15m Quick Visit Opt-In */}
                    <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', marginTop: 8, gap: 6 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                        {pickLang(
                          language,
                          'अतिरिक्त सेवाएं चुनें (1 से अधिक काम चुन सकते हैं):',
                          'Select Additional Services (Multi-Service):',
                          'Aur Kaam Chunein (Multiple Services):'
                        )}
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {[
                          { id: 'plumber', label: pickLang(language, 'प्लंबर', 'Plumber', 'Plumber') },
                          { id: 'electrician', label: pickLang(language, 'इलेक्ट्रीशियन', 'Electrician', 'Electrician') },
                          { id: 'ac_repair', label: pickLang(language, 'AC व फ्रिज रिपेयर', 'AC & Appliance', 'AC Repair') },
                          { id: 'carpenter', label: pickLang(language, 'बढ़ई (फर्नीचर)', 'Carpenter', 'Carpenter') },
                          { id: 'painter', label: pickLang(language, 'पेंटर व पुट्टी', 'Painter', 'Painter') },
                          { id: 'mason', label: pickLang(language, 'राजमिस्त्री', 'Mason', 'Rajmistri') },
                          { id: 'tiling', label: pickLang(language, 'टाइल्स व मार्बल', 'Tiling', 'Tiles') },
                          { id: 'waterproofing', label: pickLang(language, 'वॉटरप्रूफिंग', 'Waterproofing', 'Waterproofing') },
                          { id: 'welder', label: pickLang(language, 'वेल्डिंग व ग्रिल', 'Welder', 'Welding') },
                        ].map((opt) => {
                          const checked = selectedExtraServices.includes(opt.id);
                          return (
                            <TouchableOpacity
                              key={opt.id}
                              onPress={() =>
                                setSelectedExtraServices((prev) =>
                                  prev.includes(opt.id) ? prev.filter((x) => x !== opt.id) : [...prev, opt.id]
                                )
                              }
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 999,
                                borderWidth: 1,
                                borderColor: checked ? '#EA580C' : '#CBD5E1',
                                backgroundColor: checked ? '#EA580C' : '#FFFFFF',
                              }}
                            >
                              <Text style={{ fontSize: 11.5, fontWeight: '700', color: checked ? '#FFFFFF' : '#334155' }}>
                                {checked ? '✓ ' : '+ '}{opt.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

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
                    </View>
                  </View>
                ) : (
                  <>
                    <Text style={styles.label}>
                      प्रतिष्ठान / स्टोर का पूरा नाम (Shop / Agency Name)<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, Boolean(fieldErrors.storeName) && styles.inputError]}
                      placeholder={pickLang(language, 'उदा. विंध्य बिल्डमार्ट एवं निर्माण ट्रेडर्स', 'e.g. Malwa Building Traders', 'Example: Malwa Building Traders')}
                      value={storeName}
                      onChangeText={(v) => {
                        setStoreName(v);
                        if (fieldErrors.storeName) setFieldErrors((p) => ({ ...p, storeName: '' }));
                      }}
                    />
                    {fieldErrors.storeName ? <Text style={styles.inlineErrorText}>{fieldErrors.storeName}</Text> : null}

                    <Text style={styles.label}>
                      {pickLang(language, 'सामग्री, उपकरण या रेंटल श्रेणी चुनें:', 'Select Material / Rental Category:', 'Supply Category Chunein:')}
                    </Text>
                    <SupplyCategoryPicker
                      value={vendorCategoryId}
                      onChange={setVendorCategoryId}
                      language={language}
                    />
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
                    <Text style={styles.label}>
                      {pickLang(language, 'शहर (City)', 'City', 'City')}<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, Boolean(fieldErrors.city) && styles.inputError]}
                      value={city}
                      onChangeText={(v) => {
                        setCity(v);
                        if (fieldErrors.city) setFieldErrors((p) => ({ ...p, city: '' }));
                      }}
                    />
                    {fieldErrors.city ? <Text style={styles.inlineErrorText}>{fieldErrors.city}</Text> : null}
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.label}>
                      {pickLang(language, 'कार्य क्षेत्र / इलाका', 'Locality / Area', 'Locality / Area')}<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, Boolean(fieldErrors.locality) && styles.inputError]}
                      value={locality}
                      onChangeText={(v) => {
                        setLocality(v);
                        if (fieldErrors.locality) setFieldErrors((p) => ({ ...p, locality: '' }));
                      }}
                    />
                    {fieldErrors.locality ? <Text style={styles.inlineErrorText}>{fieldErrors.locality}</Text> : null}
                  </View>
                </View>

                <Text style={styles.label}>
                  {pickLang(language, 'पिन कोड (6-अंकीय PIN Code):', 'PIN Code (6 digits):', 'PIN Code (6 digits):')}
                </Text>
                <TextInput
                  style={styles.input}
                  value={pinCode}
                  keyboardType="numeric"
                  maxLength={6}
                  placeholder="462011"
                  onChangeText={(v) => setPinCode(v.replace(/\D/g, '').slice(0, 6))}
                />
              </View>
            )}

            {/* ================= STEP 2: IDENTITY & KYC ================= */}
            {currentStep === 2 && (
              <View>
                <Text style={styles.stepHeader}>चरण 2: सरकारी पहचान & सुरक्षा सत्यापन (KYC)</Text>
                <Text style={styles.stepHint}>
                  सुरक्षित भुगतानों और ग्राहकों के भरोसे के लिए लाल * वाले फील्ड अनिवार्य हैं।
                </Text>

                {partnerType === 'CONTRACTOR' ? (
                  <>
                    <Text style={styles.label}>
                      12 अंकों का आधार नंबर (Aadhaar Number)<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, Boolean(fieldErrors.aadhaarNumber) && styles.inputError]}
                      placeholder="XXXX-XXXX-XXXX"
                      keyboardType="numeric"
                      maxLength={14}
                      value={aadhaarNumber}
                      onChangeText={(v) => {
                        setAadhaarNumber(v);
                        if (fieldErrors.aadhaarNumber) setFieldErrors((p) => ({ ...p, aadhaarNumber: '' }));
                      }}
                    />
                    {fieldErrors.aadhaarNumber ? <Text style={styles.inlineErrorText}>{fieldErrors.aadhaarNumber}</Text> : null}

                    {/* Real Aadhaar Document Photo Upload */}
                    <Text style={styles.label}>📷 असली आधार कार्ड फोटो (Front / Back):</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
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
                        onPress={() => handlePickImage('aadhaar')}
                      >
                        <Ionicons name="camera" size={16} color="#4F46E5" />
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#4F46E5' }}>
                          {aadhaarPhotoUrl ? '✓ आधार फोटो बदलें' : 'आधार फोटो चुनें'}
                        </Text>
                      </TouchableOpacity>

                      {isUploading ? (
                        <ActivityIndicator size="small" color="#4F46E5" />
                      ) : aadhaarPhotoUrl ? (
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#059669' }} numberOfLines={1}>
                          🔒 आधार अपलोड हुआ: {aadhaarPhotoUrl}
                        </Text>
                      ) : (
                        <Text style={{ fontSize: 11, color: '#64748B', fontStyle: 'italic' }}>
                          फोटो जरूरी है (ब्लू टिक हेतु)
                        </Text>
                      )}
                    </View>

                    <Text style={styles.label}>पैन कार्ड नंबर (PAN - टैक्स & TDS हेतु):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="ABCDE1234F (Optional)"
                      autoCapitalize="characters"
                      value={panNumber}
                      onChangeText={setPanNumber}
                    />

                    {/* Police Clear Declaration */}
                    <View style={styles.declarationBox}>
                      <Switch
                        value={noCriminalRecord}
                        onValueChange={setNoCriminalRecord}
                        trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                        thumbColor={noCriminalRecord ? COLORS.accent : '#94A3B8'}
                      />
                      <Text style={styles.declarationText}>
                        मैं प्रमाणित करता हूँ कि मेरे विरुद्ध कोई आपराधिक मामला लंबित नहीं है और मेरा
                        व्यवहार स्वच्छ है। (Self Declaration)<Text style={styles.reqStar}> * अनिवार्य</Text>
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.label}>
                      GSTIN नंबर (15 अंक) अथवा नीचे PAN दर्ज करें<Text style={styles.reqStar}> *</Text>
                    </Text>
                    <TextInput
                      style={[styles.input, Boolean(fieldErrors.gstPan) && styles.inputError]}
                      placeholder="09AAACG1234F1Z5 (यदि कम्पोजिट है तो पैन दें)"
                      autoCapitalize="characters"
                      value={gstNumber}
                      onChangeText={(v) => {
                        setGstNumber(v);
                        if (fieldErrors.gstPan) setFieldErrors((p) => ({ ...p, gstPan: '' }));
                      }}
                    />

                    <Text style={styles.label}>दुकानदार / प्रोपराइटर का पैन कार्ड:</Text>
                    <TextInput
                      style={[styles.input, Boolean(fieldErrors.gstPan) && styles.inputError]}
                      placeholder="ABCDE1234F"
                      autoCapitalize="characters"
                      value={panNumber}
                      onChangeText={(v) => {
                        setPanNumber(v);
                        if (fieldErrors.gstPan) setFieldErrors((p) => ({ ...p, gstPan: '' }));
                      }}
                    />
                    {fieldErrors.gstPan ? <Text style={styles.inlineErrorText}>{fieldErrors.gstPan}</Text> : null}
                  </>
                )}

                <View style={styles.kycSecurityBadge}>
                  <Ionicons name="shield-checkmark" size={18} color="#059669" />
                  <Text style={styles.kycSecurityText}>
                    आपका डेटा सुरक्षित है। SETU एडमिन सत्यापन के बाद आपको &apos;वेरीफाइड प्रो&apos; ब्लू टिक मिलेगा।
                  </Text>
                </View>
              </View>
            )}

            {/* ================= STEP 3: PROFESSION-ADAPTIVE WORKFLOW, QUOTATION & RATES ================= */}
            {currentStep === 3 && (
              <View>
                <Text style={styles.stepHeader}>
                  चरण 3: {archetypeSchema.badgeHi} — कार्य प्रणाली व कोटेशन
                </Text>
                <Text style={styles.stepHint}>{archetypeSchema.hintHi}</Text>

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
                          style={styles.input}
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
                    style={[styles.input, { minHeight: 68, textAlignVertical: 'top' }]}
                    multiline
                    placeholder={archetypeSchema.sampleProfile.sampleBio}
                    value={workBioText}
                    onChangeText={setWorkBioText}
                  />
                </View>

                {partnerType === 'CONTRACTOR' ? (
                  <>
                    <Text style={styles.stepHeader}>ट्रेड अनुभव, टीम एवं डिजिटल रेट-कार्ड</Text>
                    <Text style={styles.stepHint}>
                      SETU पर आप अपनी दरें और कार्य का दायरा पूरी पारदर्शिता से खुद तय करते हैं।
                    </Text>

                    <Text style={styles.label}>काम का कुल अनुभव (Years):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="उदा. 8 वर्ष"
                      keyboardType="numeric"
                      value={experienceYears}
                      onChangeText={setExperienceYears}
                    />

                    {/* Solo vs Team */}
                    <View style={styles.toggleCard}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.toggleTitle}>क्या आपके पास अपनी लेबर टीम है? (ठेकेदार)</Text>
                        <Text style={styles.toggleSub}>
                          {isTeamThekedar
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
                        <Text style={styles.label}>आपकी टीम में कितने कारीगर/लेबर हैं?</Text>
                        <TextInput
                          style={styles.input}
                          placeholder="उदा. 4-6 लोग"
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
                      <Text style={styles.rateFieldLabel}>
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
                        const isMandatory =
                          Boolean(field.alwaysMandatory) ||
                          Boolean(
                            field.mandatoryWhenModes &&
                              field.mandatoryWhenModes.includes(selectedPrimaryModeId)
                          );
                        const val = tradeFieldValues[field.key] || '';
                        return (
                          <View key={field.key} style={styles.dynamicRateFieldWrap}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                              <Text style={styles.rateFieldLabel}>
                                {field.labelHi.replace(' *', '')}
                                {isMandatory && <Text style={styles.reqStar}> * अनिवार्य</Text>}
                              </Text>
                              <Text style={styles.rateUnitPill}>{field.unitHi}</Text>
                            </View>
                            <Text style={styles.rateFieldSub}>{field.subLabelHi}</Text>
                            <TextInput
                              style={[
                                styles.rateInput,
                                isMandatory && !val.trim() && styles.rateInputMandatoryHighlight,
                              ]}
                              placeholder={field.placeholder}
                              keyboardType={field.isNumeric ? 'numeric' : 'default'}
                              value={val}
                              onChangeText={(txt) =>
                                handleTradeFieldChange(field.key, txt, field.mapsToColumn)
                              }
                            />
                          </View>
                        );
                      })}
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={styles.stepHeader}>चरण 3: दुकान की डिलीवरी दायरा & शर्तें</Text>
                    <Text style={styles.stepHint}>
                      तय करें कि आप कितने किलोमीटर तक निर्माण सामग्री डिलीवर करेंगे।
                    </Text>

                    <Text style={styles.label}>अधिकतम डिलीवरी दायरा (Kilometers):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="उदा. 10 km"
                      keyboardType="numeric"
                      value={deliveryRadiusKm}
                      onChangeText={setDeliveryRadiusKm}
                    />

                    <Text style={styles.label}>फ्री डिलीवरी की न्यूनतम आर्डर सीमा (₹):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="उदा. 3000"
                      keyboardType="numeric"
                      value={minFreeDeliveryAmount}
                      onChangeText={setMinFreeDeliveryAmount}
                    />

                    <Text style={styles.label}>व्यवसाय प्रकार (Supplier Business Mode):</Text>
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
                        <Text style={styles.label}>दुकान खुलने का समय:</Text>
                        <TextInput
                          style={styles.input}
                          value={supplierWorkingHours}
                          onChangeText={setSupplierWorkingHours}
                          placeholder="09:00 AM - 08:00 PM"
                        />
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.label}>डिफ़ॉल्ट न्यूनतम मात्रा (MOQ):</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          value={supplierDefaultMoq}
                          onChangeText={setSupplierDefaultMoq}
                          placeholder="1"
                        />
                      </View>
                    </View>
                  </>
                )}
              </View>
            )}

            {/* ================= STEP 4: WORK PHOTOS (Contractor) OR BANK (Vendor) ================= */}
            {currentStep === 4 && partnerType === 'CONTRACTOR' && (
              <View>
                <Text style={styles.stepHeader}>चरण 4: पिछले काम की तस्वीरें (ऐच्छिक / Portfolio)</Text>
                <Text style={styles.stepHint}>
                  अपने बेहतरीन कार्यों की वास्तविक तस्वीरें जोड़ने पर ग्राहकों का भरोसा कई गुना बढ़ जाता है।
                </Text>

                <Text style={styles.label}>
                  हाल ही में किए गए प्रोजेक्ट का नाम (वैकल्पिक):
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="उदा. लक्ज़री 10x8 मॉड्यूलर किचन - सिविल लाइन्स"
                  value={workPhotoTitle}
                  onChangeText={setWorkPhotoTitle}
                />

                <Text style={styles.label}>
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

            {/* ================= STEP 4 (Vendor) OR STEP 5 (Contractor): BANK SETTLEMENT ================= */}
            {((currentStep === 4 && partnerType === 'VENDOR') ||
              (currentStep === 5 && partnerType === 'CONTRACTOR')) && (
              <View>
                <Text style={styles.stepHeader}>
                  {partnerType === 'CONTRACTOR' ? 'चरण 5' : 'चरण 4'}: बैंक खाता & UPI (वैकल्पिक — बाद में भी जोड़ सकते हैं)
                </Text>
                <Text style={styles.stepHint}>
                  यह विवरण अभी वैकल्पिक है। आप इसे खाली छोड़कर भी सबमिट कर सकते हैं और बाद में अपनी प्रोफाइल से जोड़/एडिट कर सकते हैं।
                </Text>

                <Text style={styles.label}>खाताधारक का नाम (वैकल्पिक):</Text>
                <TextInput
                  style={styles.input}
                  placeholder="खाताधारक का पूरा नाम"
                  value={accountHolderName}
                  onChangeText={setAccountHolderName}
                />

                <Text style={styles.label}>बैंक खाता संख्या (वैकल्पिक):</Text>
                <TextInput
                  style={styles.input}
                  placeholder="11-16 अंकों का खाता संख्या"
                  keyboardType="numeric"
                  value={bankAccountNumber}
                  onChangeText={setBankAccountNumber}
                />

                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>IFSC कोड (वैकल्पिक):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="SBIN0001234"
                      autoCapitalize="characters"
                      value={ifscCode}
                      onChangeText={setIfscCode}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.label}>UPI ID (वैकल्पिक):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="name@okaxis"
                      value={upiId}
                      onChangeText={setUpiId}
                    />
                  </View>
                </View>

                <View style={styles.escrowPayoutNote}>
                  <Ionicons name="shield-checkmark" size={20} color="#059669" />
                  <Text style={styles.escrowPayoutText}>
                    SETU भुगतान गारंटी: काम पूरा होते ही ग्राहक के सत्यापन के बाद तुरंत ट्रांसफर!
                  </Text>
                </View>
              </View>
            )}

            <View style={{ height: 20 }} />
          </ScrollView>

          {/* Bottom Navigation Buttons */}
          <View style={styles.bottomBar}>
            {currentStep > 1 && (
              <TouchableOpacity
                style={styles.prevBtn}
                onPress={() => setCurrentStep(currentStep - 1)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <SetuIcon name="arrow-left" size={14} color="#334155" />
                  <Text style={styles.prevBtnText}>{pickLang(language, 'पिछला', 'Back', 'Pichla')}</Text>
                </View>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.nextBtn} onPress={handleNext} activeOpacity={0.85} disabled={isSubmitting}>
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.nextBtnText}>
                    {currentStep === totalSteps
                      ? pickLang(language, 'आवेदन सबमिट करें', 'Submit Registration', 'Submit Application')
                      : pickLang(language, 'अगला चरण', 'Next Step', 'Agla Step')}
                  </Text>
                  <SetuIcon name={currentStep === totalSteps ? 'check' : 'arrow-right'} size={15} color="#FFFFFF" />
                </View>
              )}
            </TouchableOpacity>
          </View>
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
    paddingVertical: 8,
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
    paddingTop: 18,
    paddingBottom: 18,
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
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
  },
  prevBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  nextBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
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
