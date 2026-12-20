import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Image,
  ActivityIndicator,
  RefreshControl,
  Linking,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Contractor, JobPostItem, JobRequest, PortfolioPhoto } from '../data/mockData';
import { COLORS } from '../theme/colors';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert, showAppToast } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme } from '../theme/ThemeContext';
import { getTradeRateProfile } from '../data/tradeRateConfig';
import { pickImageFromGallery, capturePhotoFromCamera, pickVideoFromGallery } from '../utils/mediaPicker';
import { detectLiveGpsLocation } from '../utils/liveLocation';
import { RATE_UNIT_CATALOG, computeLocalUnitConversions } from '../../shared/rateUnits';
import { PartnerChatModal } from '../components/PartnerChatModal';
import { JobBidsModal, OpenJobsTabType } from '../components/JobBidsModal';
import { doesJobMatchSpecialist, doesSpecialistMatchTurnkey } from '../utils/skillMatching';
import { triggerSetuBuzz, isSoundMuted, setSoundMuted } from '../utils/soundHaptics';

interface ContractorDashboardProps {
  contractor: Contractor;
  allContractors?: Contractor[];
  onUpdateContractorProfile: (updated: Partial<Contractor>) => void;
  jobRequests: JobRequest[];
  onUpdateJobRequestStatus: (
    jobId: string,
    newStatus: JobRequest['status'],
    scheduledSlot?: { date?: string; window?: string; inspectionDate?: string; etaText?: string }
  ) => void;
  onRefreshBookings?: () => void;
  onRefreshData?: () => Promise<void> | void;
  isRefreshing?: boolean;
  currentUser?: any;
  language?: Language;
}

export const ContractorDashboard: React.FC<ContractorDashboardProps> = ({
  contractor,
  allContractors = [],
  onUpdateContractorProfile,
  jobRequests,
  onUpdateJobRequestStatus,
  onRefreshBookings,
  onRefreshData,
  isRefreshing = false,
  currentUser,
  language = 'hi',
}) => {
  const tr = (hi: string, en: string, hg: string) => pickLang(language, hi, en, hg);
  const { colors: themeColors } = useTheme();
  const tradeProfile = getTradeRateProfile(contractor.category);
  const initialModeObj =
    tradeProfile.rateModes.find((m) => m.primaryRateTypeLabel === contractor.primaryRateType) ||
    tradeProfile.rateModes[0];

  const [selectedModeId, setSelectedModeId] = useState<string>(
    (contractor.tradeRateSpec?.primaryModeId as string) || initialModeObj.id
  );
  const [tradeFieldValues, setTradeFieldValues] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = {};
    const spec = contractor.tradeRateSpec || {};
    for (const f of tradeProfile.contractorFields) {
      if (spec[f.key] !== undefined && spec[f.key] !== null) {
        base[f.key] = String(spec[f.key]);
      } else if (f.mapsToColumn === 'dailyWageRate' && contractor.dailyWageRate) {
        base[f.key] = String(contractor.dailyWageRate);
      } else if (f.mapsToColumn === 'helperRate' && contractor.helperRate) {
        base[f.key] = String(contractor.helperRate);
      } else if (f.mapsToColumn === 'contractUnitRate' && contractor.contractUnitRate) {
        base[f.key] = String(contractor.contractUnitRate);
      } else {
        base[f.key] = '';
      }
    }
    return base;
  });

  const [dailyRate, setDailyRate] = useState(
    contractor.dailyWageRate !== null && contractor.dailyWageRate !== undefined
      ? contractor.dailyWageRate.toString()
      : ''
  );
  const [helperRate, setHelperRate] = useState(
    contractor.helperRate !== null && contractor.helperRate !== undefined
      ? contractor.helperRate.toString()
      : ''
  );
  const [thekaRate, setThekaRate] = useState(
    contractor.contractUnitRate !== null && contractor.contractUnitRate !== undefined
      ? contractor.contractUnitRate.toString()
      : ''
  );
  const [primaryRateType, setPrimaryRateType] = useState(contractor.primaryRateType);
  const [syncedContractorId, setSyncedContractorId] = useState(contractor.id);

  if (syncedContractorId !== contractor.id) {
    setSyncedContractorId(contractor.id);
    const tp = getTradeRateProfile(contractor.category);
    const modeObj = tp.rateModes.find((m) => m.primaryRateTypeLabel === contractor.primaryRateType) || tp.rateModes[0];
    setSelectedModeId((contractor.tradeRateSpec?.primaryModeId as string) || modeObj.id);
    const base: Record<string, string> = {};
    const spec = contractor.tradeRateSpec || {};
    for (const f of tp.contractorFields) {
      if (spec[f.key] !== undefined && spec[f.key] !== null) {
        base[f.key] = String(spec[f.key]);
      } else if (f.mapsToColumn === 'dailyWageRate' && contractor.dailyWageRate) {
        base[f.key] = String(contractor.dailyWageRate);
      } else if (f.mapsToColumn === 'helperRate' && contractor.helperRate) {
        base[f.key] = String(contractor.helperRate);
      } else if (f.mapsToColumn === 'contractUnitRate' && contractor.contractUnitRate) {
        base[f.key] = String(contractor.contractUnitRate);
      } else {
        base[f.key] = '';
      }
    }
    setTradeFieldValues(base);
    setDailyRate(contractor.dailyWageRate !== null && contractor.dailyWageRate !== undefined ? contractor.dailyWageRate.toString() : '');
    setHelperRate(contractor.helperRate !== null && contractor.helperRate !== undefined ? contractor.helperRate.toString() : '');
    setThekaRate(contractor.contractUnitRate !== null && contractor.contractUnitRate !== undefined ? contractor.contractUnitRate.toString() : '');
    setPrimaryRateType(contractor.primaryRateType);
  }
  const [isAvailable, setIsAvailable] = useState(contractor.available);
  const [isEditingRate, setIsEditingRate] = useState(false);

  // New Photo Upload Form state
  const [showAddPhotoModal, setShowAddPhotoModal] = useState(false);
  const [newPhotoTitle, setNewPhotoTitle] = useState('');
  const [newPhotoDesc, setNewPhotoDesc] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [isUploadingWorkPhoto, setIsUploadingWorkPhoto] = useState(false);
  const [showAddVideoModal, setShowAddVideoModal] = useState(false);
  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [isUploadingWorkVideo, setIsUploadingWorkVideo] = useState(false);
  const [nearbyQuickLeads, setNearbyQuickLeads] = useState<any[]>([]);
  const [loadingNearbyLeads, setLoadingNearbyLeads] = useState(false);

  // Editable Profile & Optional Bank Info state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState(contractor.name || '');
  const [editSpecialty, setEditSpecialty] = useState(contractor.specialtyHindi || '');
  const [editBio, setEditBio] = useState(contractor.bio || '');
  const [editExperience, setEditExperience] = useState(String(contractor.experienceYears || 0));
  const [editCity, setEditCity] = useState((contractor as any).city || '');
  const [editLocality, setEditLocality] = useState((contractor as any).locality || '');
  const [editAvatar, setEditAvatar] = useState(contractor.avatar || '');
  const [editAccHolder, setEditAccHolder] = useState((contractor as any).accountHolderName || '');
  const [editBankAcc, setEditBankAcc] = useState((contractor as any).bankAccount || '');
  const [editIfsc, setEditIfsc] = useState((contractor as any).ifscCode || '');
  const [editUpi, setEditUpi] = useState((contractor as any).upiId || '');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isDetectingProGps, setIsDetectingProGps] = useState(false);

  // P3: Calendar, Quick ETA, Multi-Rate Matrix (28 units), Lead Inbox Tabs, Open Jobs Bids, OTP Completion, Chat
  const [leadTab, setLeadTab] = useState<'DIRECT' | 'OPEN_BIDS' | 'ACTIVE' | 'CLOSED'>('DIRECT');
  const [isQuickAvail, setIsQuickAvail] = useState(Boolean(contractor.isQuickAvailable));
  const [etaMins, setEtaMins] = useState(String(contractor.etaMinutes || 20));
  const [workingHoursStr, setWorkingHoursStr] = useState(contractor.workingHours || '08:00 AM - 07:00 PM');
  const [serviceRadius, setServiceRadius] = useState(String(contractor.serviceRadiusKm || 15));
  const [blockedDateInput, setBlockedDateInput] = useState('');
  const [blockedDates, setBlockedDates] = useState<string[]>(contractor.blockedDates || []);
  const [newMatrixUnitId, setNewMatrixUnitId] = useState(RATE_UNIT_CATALOG[0].id);
  const [newMatrixService, setNewMatrixService] = useState('');
  const [newMatrixRate, setNewMatrixRate] = useState('');
  const [newMatrixMinCharge, setNewMatrixMinCharge] = useState('');
  const [rateMatrix, setRateMatrix] = useState<any[]>(contractor.rateMatrix || []);

  const [openJobs, setOpenJobs] = useState<JobPostItem[]>([]);
  const [loadingOpenJobs, setLoadingOpenJobs] = useState(false);
  const [bidDrafts, setBidDrafts] = useState<Record<string, { amount: string; days: string; scope: string; warranty: string; matInc: boolean }>>({});
  const [bidAnswers, setBidAnswers] = useState<Record<string, Record<string, string>>>({});
  const [showJobBidsPortal, setShowJobBidsPortal] = useState(false);
  const [jobBidsPortalTab, setJobBidsPortalTab] = useState<OpenJobsTabType>('OPEN_JOBS');
  const [quoteInputs, setQuoteInputs] = useState<Record<string, { labor: string; mat: string; note: string }>>({});
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [slotInputs, setSlotInputs] = useState<Record<string, string>>({});
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, { title: string; planned: string; actual: string }>>({});
  const [chatJob, setChatJob] = useState<{ scopeType: 'BOOKING' | 'JOB'; id: string; name: string } | null>(null);

  const loadOpenJobs = async () => {
    setLoadingOpenJobs(true);
    try {
      const res = await ApiService.getJobs({ category: 'all' });
      if (res?.success && Array.isArray(res.data)) setOpenJobs(res.data);
    } finally {
      setLoadingOpenJobs(false);
    }
  };

  useEffect(() => {
    let alive = true;
    if (contractor?.id || leadTab === 'OPEN_BIDS') {
      ApiService.getJobs({ category: 'all' }).then((res) => {
        if (alive && res?.success && Array.isArray(res.data)) setOpenJobs(res.data);
      }).catch(() => {});
    }
    return () => { alive = false; };
  }, [contractor?.id, leadTab]);

  const handleSaveCalendarAndAvailability = async () => {
    const res = await ApiService.updateContractorCalendar(contractor.id, {
      available: isAvailable,
      isQuickAvailable: isQuickAvail,
      etaMinutes: Math.max(5, Number(etaMins) || 20),
      workingHours: workingHoursStr.trim(),
      serviceRadiusKm: Math.max(1, Number(serviceRadius) || 15),
      blockedDates,
    });
    if (res?.success) {
      onUpdateContractorProfile({
        available: isAvailable,
        isQuickAvailable: isQuickAvail,
        etaMinutes: Math.max(5, Number(etaMins) || 20),
        workingHours: workingHoursStr.trim(),
        serviceRadiusKm: Math.max(1, Number(serviceRadius) || 15),
        blockedDates,
      });
      showAppToast('✅ कैलेंडर व उपलब्धता अपडेट', 'आपका स्लॉट और ब्लॉक तिथियां सेव हो गईं।', 'success');
    } else {
      showAppAlert('त्रुटि', res?.error || 'कैलेंडर सेव नहीं हो सका।');
    }
  };

  const handleAddMatrixRate = async () => {
    const rateNum = Number(newMatrixRate.trim());
    if (!newMatrixService.trim() || !Number.isFinite(rateNum) || rateNum <= 0) {
      showAppAlert('विवरण भरें', 'कृपया सेवा का नाम और वैध दर (> 0) दर्ज करें।');
      return;
    }
    const nextMatrix = [
      ...rateMatrix,
      {
        serviceName: newMatrixService.trim(),
        unitId: newMatrixUnitId,
        rate: Math.round(rateNum),
        minCharge: Number(newMatrixMinCharge) || 0,
      },
    ];
    setRateMatrix(nextMatrix);
    setNewMatrixService('');
    setNewMatrixRate('');
    setNewMatrixMinCharge('');
    await ApiService.updateContractorProfile(contractor.id, { rateMatrix: nextMatrix });
    onUpdateContractorProfile({ rateMatrix: nextMatrix });
    showAppToast('✅ यूनिट रेट जुड़ा', 'नया मल्टी-यूनिट रेट कार्ड लाइव सेव हो गया।', 'success');
  };

  const handleUploadProAvatar = async () => {
    setIsUploadingAvatar(true);
    try {
      const picked = await pickImageFromGallery();
      if (!picked || !picked.base64) {
        setIsUploadingAvatar(false);
        return;
      }
      const res = await ApiService.uploadFile(picked.base64, picked.name || 'avatar.jpg', 'avatar', false);
      setIsUploadingAvatar(false);
      if (res && res.success) {
        const finalUrl = res.fullUrl || res.url;
        setEditAvatar(finalUrl);
        showAppAlert('✅ प्रोफाइल फोटो अपलोड हुई', 'प्रोफाइल सेव करते ही नई फोटो लाइव हो जाएगी।');
      } else {
        showAppAlert('त्रुटि', res?.error || 'फोटो अपलोड विफल रही।');
      }
    } catch (e: any) {
      setIsUploadingAvatar(false);
      showAppAlert('त्रुटि', 'फोटो अपलोड में समस्या: ' + e.message);
    }
  };

  const handleDetectProGps = async () => {
    setIsDetectingProGps(true);
    const res = await detectLiveGpsLocation();
    setIsDetectingProGps(false);
    if (res.ok) {
      if (res.city) setEditCity(res.city);
      if (res.area) setEditLocality(res.area);
      showAppAlert('📍 लाइव GPS पहचाना गया', `लोकेशन: ${res.formattedLocation}`);
    } else {
      showAppAlert('GPS लोकेशन', res.error || 'GPS लोकेशन नहीं मिल सकी।');
    }
  };

  const handleSaveProfileInfo = async () => {
    if (editName.trim().length < 2) {
      showAppAlert('अनिवार्य जानकारी (*)', 'कृपया अपना वैध नाम (कम से कम 2 अक्षर) दर्ज करें।');
      return;
    }
    if (editSpecialty.trim().length < 2) {
      showAppAlert('अनिवार्य जानकारी (*)', 'कृपया अपनी कार्य विशेषज्ञता (Specialty) दर्ज करें।');
      return;
    }
    if (editUpi.trim() && (!editUpi.trim().includes('@') || editUpi.trim().length < 5)) {
      showAppAlert('अमान्य UPI ID', 'सही UPI ID डालें (उदा. name@okaxis) या खाली छोड़ें।');
      return;
    }
    if (editIfsc.trim() && editIfsc.trim().length !== 11) {
      showAppAlert('अमान्य IFSC कोड', 'IFSC कोड 11 अक्षर/अंकों का होता है (या खाली छोड़ें)।');
      return;
    }

    const updates: any = {
      name: editName.trim(),
      specialtyHindi: editSpecialty.trim(),
      bio: editBio.trim(),
      experienceYears: Math.max(0, Math.min(70, parseInt(editExperience, 10) || 0)),
      city: editCity.trim(),
      locality: editLocality.trim(),
      avatar: editAvatar.trim(),
      accountHolderName: editAccHolder.trim(),
      bankAccount: editBankAcc.trim(),
      ifscCode: editIfsc.trim().toUpperCase(),
      upiId: editUpi.trim(),
    };

    const res = await ApiService.updateContractorProfile(contractor.id, updates);
    if (res && res.success === false) {
      showAppAlert('अपडेट विफल', res.error || 'प्रोफाइल सर्वर पर अपडेट नहीं हो सकी।');
      return;
    }
    onUpdateContractorProfile(updates);
    setIsEditingProfile(false);
    showAppAlert('✅ प्रोफाइल अपडेट हुई', 'आपकी फोटो, नाम, पता व भुगतान विवरण सफलतापूर्वक सेव हो गए हैं।');
  };

  const handleFieldUpdate = (key: string, val: string, mapsTo?: string) => {
    setTradeFieldValues((prev) => ({ ...prev, [key]: val }));
    if (mapsTo === 'dailyWageRate' || key === 'dailyWageRate') setDailyRate(val);
    if (mapsTo === 'helperRate' || key === 'helperRate') setHelperRate(val);
    if (mapsTo === 'contractUnitRate' || key === 'contractUnitRate') setThekaRate(val);
  };

  const parseRateField = (raw: string): number | null | 'INVALID' => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n <= 0) return 'INVALID';
    return Math.round(n);
  };

  const handleSaveRates = async () => {
    for (const f of tradeProfile.contractorFields) {
      const isMandatory =
        Boolean(f.alwaysMandatory) ||
        Boolean(f.mandatoryWhenModes && f.mandatoryWhenModes.includes(selectedModeId));
      const rawVal = (tradeFieldValues[f.key] || '').trim();
      if (isMandatory && !rawVal) {
        showAppAlert('अनिवार्य दर (*)', `कृपया "${f.labelHi.replace(' *', '')}" अवश्य भरें।`);
        return;
      }
      if (rawVal && f.isNumeric) {
        const n = Number(rawVal);
        if (!Number.isFinite(n) || n <= 0) {
          showAppAlert('अमान्य दर', `"${f.labelHi.replace(' *', '')}" केवल धनात्मक संख्या (> 0) होनी चाहिए।`);
          return;
        }
        if (f.min !== undefined && n < f.min) {
          showAppAlert('दर सीमा जाँच', `"${f.labelHi.replace(' *', '')}" कम से कम ${f.min} होनी चाहिए।`);
          return;
        }
        if (f.max !== undefined && n > f.max) {
          showAppAlert('दर सीमा जाँच', `"${f.labelHi.replace(' *', '')}" अधिकतम ${f.max} हो सकती है।`);
          return;
        }
      }
    }

    const parsedDaily = parseRateField(dailyRate);
    const parsedHelper = parseRateField(helperRate);
    const parsedTheka = parseRateField(thekaRate);

    if (parsedDaily === 'INVALID' || parsedHelper === 'INVALID' || parsedTheka === 'INVALID') {
      showAppAlert('अमान्य दर', 'दर केवल धनात्मक संख्या (> 0) होनी चाहिए।');
      return;
    }

    const selMode = tradeProfile.rateModes.find((m) => m.id === selectedModeId) || tradeProfile.rateModes[0];
    const updatedCards: { title: string; rate: string }[] = [];
    for (const f of tradeProfile.contractorFields) {
      const val = (tradeFieldValues[f.key] || '').trim();
      if (!val || !f.cardTitleHi) continue;
      if (f.key === 'materialBillPercent') {
        updatedCards.push({ title: f.cardTitleHi, rate: `${val}% (बिल अनुसार)` });
      } else if (f.isNumeric && !f.unitHi.includes('₹')) {
        updatedCards.push({ title: f.cardTitleHi, rate: `${val} ${f.unitHi}` });
      } else if (f.isNumeric) {
        updatedCards.push({ title: f.cardTitleHi, rate: `₹${val} ${f.unitHi.replace('₹ ', '')}` });
      } else {
        updatedCards.push({ title: f.cardTitleHi, rate: val });
      }
    }

    const updates = {
      dailyWageRate: parsedDaily,
      helperRate: parsedHelper,
      contractUnitRate: parsedTheka,
      primaryRateType: selMode.primaryRateTypeLabel || primaryRateType,
      unitLabel: selMode.unitHi,
      tradeRateSpec: {
        primaryModeId: selectedModeId,
        ...tradeFieldValues,
      },
      additionalRateCards: updatedCards.length > 0 ? updatedCards : contractor.additionalRateCards,
      available: isAvailable,
      strictValidation: true,
    };

    const res = await ApiService.updateContractorProfile(contractor.id, updates);
    if (res && res.success === false) {
      showAppAlert('अपडेट विफल', res.error || 'रेट कार्ड सर्वर पर सेव नहीं हो सका।');
      return;
    }

    onUpdateContractorProfile(updates);
    setIsEditingRate(false);

    showAppAlert(
      '✅ रेट-कार्ड अपडेट हुआ',
      `ग्राहकों को अब ${tradeProfile.nameHindi} के नए मानक दर कार्ड दिखाई देंगे।`
    );
  };

  const handleToggleAvailability = async (val: boolean) => {
    const prev = isAvailable;
    setIsAvailable(val);
    const updates = { available: val };
    const res = await ApiService.updateContractorProfile(contractor.id, updates);
    if (res && res.success === false) {
      setIsAvailable(prev);
      showAppAlert('त्रुटि', res.error || 'उपलब्धता स्थिति अपडेट नहीं हो सकी।');
      return;
    }
    onUpdateContractorProfile(updates);
  };

  const loadNearbyQuickLeads = async () => {
    if (!ApiService.getAuthToken()) return;
    setLoadingNearbyLeads(true);
    try {
      const res = await ApiService.getPartnerNearbyLeads((contractor as any).city || '');
      if (res?.success && Array.isArray(res.quickLeads)) {
        setNearbyQuickLeads(res.quickLeads);
        if (res.quickLeads.length > 0) {
          const topId = res.quickLeads[0].customId || res.quickLeads[0].id || 'latest';
          triggerSetuBuzz('urgent_lead', { eventId: `quick_alert_${topId}` });
        }
      }
    } finally {
      setLoadingNearbyLeads(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void loadNearbyQuickLeads();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contractor.id]);

  const handleUploadWorkImage = async (fromCamera: boolean) => {
    setIsUploadingWorkPhoto(true);
    try {
      const picked = fromCamera ? await capturePhotoFromCamera() : await pickImageFromGallery();
      if (!picked || !picked.base64) {
        setIsUploadingWorkPhoto(false);
        return;
      }
      const res = await ApiService.uploadFile(picked.base64, picked.name || 'work-photo.jpg', 'portfolio', false);
      setIsUploadingWorkPhoto(false);
      if (res?.success) {
        setNewPhotoUrl(res.fullUrl || res.url);
        showAppToast(
          tr('✅ फोटो अपलोड हुई', '✅ Photo Uploaded', '✅ Photo Upload Hui'),
          tr('अब शीर्षक लिखें और पब्लिश करें।', 'Now enter title and publish.', 'Ab title likhein aur publish karein.'),
          'success'
        );
      } else {
        showAppAlert(tr('अपलोड त्रुटि', 'Upload Error', 'Upload Error'), res?.error || tr('फोटो अपलोड नहीं हो सकी।', 'Could not upload photo.', 'Photo upload nahi ho saki.'));
      }
    } catch (e: any) {
      setIsUploadingWorkPhoto(false);
      showAppAlert(tr('त्रुटि', 'Error', 'Error'), e?.message || 'Upload failed');
    }
  };

  const handleAddWorkPhoto = async () => {
    if (!newPhotoTitle.trim()) {
      showAppAlert(tr('अधूरी जानकारी', 'Missing Title', 'Title Zaroori Hai'), tr('कृपया फोटो का शीर्षक (Title) अवश्य लिखें।', 'Please enter a project title for this photo.', 'Please project ka title likhein.'));
      return;
    }

    const candidateUrl = newPhotoUrl.trim();
    if (!candidateUrl) {
      showAppAlert(tr('फोटो आवश्यक', 'Photo Required', 'Photo Chahiye'), tr('कृपया गैलरी या कैमरा से अपने काम की असली फोटो अपलोड करें।', 'Please pick or snap a real work photo first.', 'Please gallery ya camera se real photo upload karein.'));
      return;
    }

    const newPhoto: PortfolioPhoto = {
      id: 'photo_' + Date.now(),
      title: newPhotoTitle.trim(),
      imageUrl: candidateUrl,
      date: new Date().toLocaleDateString('hi-IN'),
      description: newPhotoDesc.trim() || 'साइट पर किया गया कार्य।',
    };

    const updatedList = [newPhoto, ...(contractor.portfolioPhotos || [])];
    const res = await ApiService.updateContractorProfile(contractor.id, { portfolioPhotos: updatedList });
    if (res && res.success === false) {
      showAppAlert('अपडेट विफल', res.error || 'कार्य फोटो सर्वर पर सेव नहीं हो सकी।');
      return;
    }

    onUpdateContractorProfile({ portfolioPhotos: updatedList });
    setShowAddPhotoModal(false);
    setNewPhotoTitle('');
    setNewPhotoDesc('');
    setNewPhotoUrl('');

    showAppAlert(
      tr('🎉 फोटो लाइव हो गई!', '🎉 Photo Published!', '🎉 Photo Live Ho Gayi!'),
      tr('यह फोटो अब ग्राहकों को आपकी प्रोफाइल और सर्च में दिखेगी।', 'This photo is now visible on your profile.', 'Ye photo ab aapki profile me dikhegi.')
    );
  };

  const handleUploadWorkVideo = async () => {
    setIsUploadingWorkVideo(true);
    try {
      const picked = await pickVideoFromGallery();
      if (!picked || !picked.base64) {
        setIsUploadingWorkVideo(false);
        return;
      }
      const res = await ApiService.uploadFile(picked.base64, picked.name || 'work-video.mp4', 'video', false);
      setIsUploadingWorkVideo(false);
      if (res?.success) {
        setNewVideoUrl(res.fullUrl || res.url);
        showAppToast(
          tr('✅ वीडियो अपलोड हुआ', '✅ Video Uploaded', '✅ Video Upload Hua'),
          tr('अब शीर्षक लिखें और प्रोफ़ाइल पर जोड़ें।', 'Now enter a title and publish.', 'Ab title daalein aur publish karein.'),
          'success'
        );
      } else {
        showAppAlert(tr('अपलोड त्रुटि', 'Upload Error', 'Upload Error'), res?.error || tr('वीडियो अपलोड नहीं हो सका।', 'Could not upload video.', 'Video upload nahi ho saka.'));
      }
    } catch (e: any) {
      setIsUploadingWorkVideo(false);
      showAppAlert(tr('त्रुटि', 'Error', 'Error'), e?.message || 'Video upload failed');
    }
  };

  const handleAddWorkVideo = async () => {
    if (!newVideoUrl.trim()) {
      showAppAlert(tr('वीडियो आवश्यक', 'Video Required', 'Video Chahiye'), tr('कृपया पहले गैलरी से काम का छोटा वीडियो (< 25MB) चुनें।', 'Please pick a short work video (< 25MB) first.', 'Please gallery se video upload karein.'));
      return;
    }
    const existingVideos: any[] = Array.isArray((contractor as any).videos) ? (contractor as any).videos : [];
    const newVid = {
      id: 'vid_' + Date.now(),
      title: newVideoTitle.trim() || `${contractor.category || 'Site'} Work Reel`,
      videoUrl: newVideoUrl.trim(),
      url: newVideoUrl.trim(),
      date: new Date().toLocaleDateString('hi-IN'),
    };
    const updatedVideos = [newVid, ...existingVideos];
    const res = await ApiService.updateContractorProfile(contractor.id, { videos: updatedVideos });
    if (res && res.success === false) {
      showAppAlert('अपडेट विफल', res.error || 'वीडियो सर्वर पर सेव नहीं हो सका।');
      return;
    }
    onUpdateContractorProfile({ videos: updatedVideos } as any);
    setShowAddVideoModal(false);
    setNewVideoTitle('');
    setNewVideoUrl('');
    showAppToast(
      tr('🎬 वीडियो लाइव हुआ!', '🎬 Video Published!', '🎬 Video Live Hua!'),
      tr('ग्राहक अब आपकी प्रोफाइल पर काम का वीडियो देख सकते हैं।', 'Customers can now view your work video on your profile.', 'Customers ab aapka kaam video dekh sakte hain.'),
      'success'
    );
  };

  const handleDeleteWorkVideo = async (vidId: string) => {
    const existingVideos: any[] = Array.isArray((contractor as any).videos) ? (contractor as any).videos : [];
    const updatedVideos = existingVideos.filter((v: any) => (v.id || v.url) !== vidId);
    const res = await ApiService.updateContractorProfile(contractor.id, { videos: updatedVideos });
    if (res?.success !== false) {
      onUpdateContractorProfile({ videos: updatedVideos } as any);
      showAppToast(tr('वीडियो हटाया गया', 'Video Removed', 'Video Removed'), '', 'info');
    }
  };

  const escrowTotal = jobRequests
    .filter((j) => (!j.contractorId || j.contractorId === contractor.id) && j.status === 'ACCEPTED')
    .reduce((sum, j) => sum + (Number(j.budgetOffer) || 0), 0);
  const walletBalance = (contractor as any).walletBalance ?? 0;
  const { dashboardTwoCol, horizontalPadding, shellStyle } = useResponsive();
  const modStatus = String((contractor as any).moderationStatus || (contractor.verified ? 'APPROVED' : 'PENDING')).toUpperCase();
  const isTurnkeyPartner = Boolean(
    String(contractor.partnerTier || currentUser?.partnerTier || '').toUpperCase() === 'TURNKEY_CONTRACTOR' ||
      String(contractor.category || '').toLowerCase() === 'turnkey_builder' ||
      ['GIVER', 'BOTH'].includes(String((contractor as any).roleMode || currentUser?.roleMode || '').toUpperCase()) ||
      String(currentUser?.role || '').toUpperCase() === 'ADMIN'
  );
  const matchedJobs = openJobs.filter((j) => doesJobMatchSpecialist(j, contractor));
  const matchedSpecialists = isTurnkeyPartner
    ? allContractors.filter((p) => doesSpecialistMatchTurnkey(p, contractor)).slice(0, 6)
    : [];

  return (
    <ScrollView keyboardShouldPersistTaps="handled"
      style={[styles.container, { backgroundColor: themeColors.bg }]}
      contentContainerStyle={{ padding: horizontalPadding, paddingBottom: 48 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={Boolean(isRefreshing)}
          onRefresh={() => {
            void onRefreshData?.();
            onRefreshBookings?.();
          }}
          tintColor={COLORS.primary}
          colors={[COLORS.primary]}
        />
      }
    >
      <View style={shellStyle}>
      {/* Strict Admin Approval Status Banner */}
      {(!contractor.verified || modStatus !== 'APPROVED') && (
        <View
          style={{
            backgroundColor: modStatus === 'SUSPENDED' ? '#FEF2F2' : '#FFFBEB',
            borderWidth: 1.5,
            borderColor: modStatus === 'SUSPENDED' ? '#FCA5A5' : '#FCD34D',
            borderRadius: 14,
            padding: 13,
            marginBottom: 12,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '900', color: modStatus === 'SUSPENDED' ? '#991B1B' : '#92400E' }}>
            {modStatus === 'SUSPENDED'
              ? tr('⚠️ आपकी प्रोफाइल एडमिन समीक्षा में रोकी गई है', '⚠️ Profile Suspended / Needs Correction', '⚠️ Profile Review Me Roki Gayi Hai')
              : tr('⏳ एडमिन अनुमोदन प्रतीक्षित (Pending Admin Approval)', '⏳ Pending Admin Approval', '⏳ Admin Approval Pending Hai')}
          </Text>
          <Text style={{ fontSize: 12, color: modStatus === 'SUSPENDED' ? '#7F1D1D' : '#78350F', lineHeight: 17 }}>
            {tr(
              'जब तक एडमिन आपके KYC दस्तावेज़ व प्रोफाइल को सत्यापित (Approve) नहीं करते, आपकी प्रोफाइल ग्राहकों की खोज में लाइव नहीं दिखेगी। तब तक आप अपनी फोटो, वीडियो और दरें तैयार कर सकते हैं।',
              'Your profile stays hidden from customers until Super Admin verifies your KYC & approves your account. Meanwhile you can update your rates, photos, and videos.',
              'Jab tak Admin aapka KYC verify karke Approve nahi karte, profile customers ko nahi dikhegi. Tab tak aap rates aur work photos/videos set kar sakte hain.'
            )}
          </Text>
        </View>
      )}

      {/* Role-Specific Hub Banner: Exclusively gives Turnkey Companies the Job + Custom Form Builder */}
      {(() => {
        const rm = String((contractor as any).roleMode || currentUser?.roleMode || '').toUpperCase();
        const legal = (contractor as any).legalEntityType || currentUser?.legalEntityType || '';
        const ind = (contractor as any).industry || currentUser?.industry || '';
        if (!isTurnkeyPartner && !rm && !legal) return null;
        const rmLabel = isTurnkeyPartner
          ? tr(
              '🏢 टर्नकी कंपनी डैशबोर्ड — वैकेंसी व कस्टम फॉर्म बिल्डर',
              '🏢 Turnkey Company Hub — Vacancy & Custom Form Builder',
              '🏢 Turnkey Company Hub — Job & Form Builder'
            )
          : tr(
              '🛠️ कुशल कारीगर / विशेषज्ञ डैशबोर्ड',
              '🛠️ Skilled Pro / Specialist Hub',
              '🛠️ Skilled Karigar Hub'
            );
        return (
          <View
            style={{
              backgroundColor: isTurnkeyPartner ? '#EEF2FF' : '#ECFEFF',
              borderWidth: 1.5,
              borderColor: isTurnkeyPartner ? '#818CF8' : '#A5F3FC',
              borderRadius: 14,
              padding: 13,
              marginBottom: 12,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <View style={{ flex: 1, minWidth: 220 }}>
              <Text style={{ fontSize: 13, fontWeight: '900', color: '#0F172A' }}>
                {rmLabel}
              </Text>
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                {isTurnkeyPartner
                  ? tr(
                      `श्रेणी: ${contractor.subCategory || contractor.specialtyHindi || ind || 'टर्नकी प्रोजेक्ट'} • अपनी श्रेणी में जॉब निकालें व कस्टम आवेदन फॉर्म बनाएं।`,
                      `Domain: ${contractor.subCategory || ind || 'Turnkey Company'} • Post category vacancies & screen applicants cleanly.`,
                      `Category: ${contractor.subCategory || ind || 'Turnkey'} • Vacancy aur custom form yahan se banayein.`
                    )
                  : [legal, ind].filter(Boolean).join(' • ') ||
                    tr(
                      'टर्नकी कंपनियों की खुली वैकेंसी में सीधे आवेदन करें व ग्राहक बुकिंग संभालें।',
                      'Apply directly to Turnkey Company vacancies or manage customer bookings.',
                      'Turnkey companies ki jobs me apply karein ya customer bookings dekhein.'
                    )}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              {isTurnkeyPartner && (
                <>
                  <TouchableOpacity
                    style={{ backgroundColor: '#4338CA', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }}
                    onPress={() => {
                      setJobBidsPortalTab('CREATE');
                      setShowJobBidsPortal(true);
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#FFFFFF' }}>
                      📝 + {tr('नई जॉब / वैकेंसी + फॉर्म बनाएं', 'Post Job / Vacancy + Form', 'Post Job + Custom Form')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#4338CA', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 8 }}
                    onPress={() => {
                      setJobBidsPortalTab('MY_POSTS');
                      setShowJobBidsPortal(true);
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#4338CA' }}>
                      📋 {tr('मेरे पोस्ट व आवेदन', 'My Posts & Applicants', 'My Posts & Applicants')}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
              <TouchableOpacity
                style={{ backgroundColor: '#0F172A', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 8 }}
                onPress={() => {
                  setJobBidsPortalTab('OPEN_JOBS');
                  setShowJobBidsPortal(true);
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#FACC15' }}>
                  💼 {isTurnkeyPartner ? tr('ओपन कॉन्ट्रैक्ट देखें', 'Browse Contracts / Bids', 'Open Jobs / Bids') : tr('कंपनी जॉब्स में आवेदन करें', 'Apply to Company Jobs', 'Company Jobs Me Apply Karein')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })()}

      {/* Dedicated Skill/Tag Cross-Match Hub: Turnkey sees Matched Specialists; Karigar/Specialist sees Matched SETU Jobs */}
      {isTurnkeyPartner ? (
        <View
          style={{
            backgroundColor: themeColors.surface,
            borderWidth: 1.5,
            borderColor: '#4F46E5',
            borderRadius: 14,
            padding: 13,
            marginBottom: 12,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: '900', color: themeColors.text }}>
              🎯 {tr(
                `आपके प्रोजेक्ट क्षेत्र के मैचिंग विशेषज्ञ / कारीगर (${matchedSpecialists.length})`,
                `Matched Specialists & Karigars for Your Domain (${matchedSpecialists.length})`,
                `Aapke Kaam Ke Matched Specialists (${matchedSpecialists.length})`
              )}
            </Text>
            <View style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#4338CA' }}>
                {tr('स्किल व टैग से ऑटो-मैच', 'Auto Skill & Tag Match', 'Skill & Tag Match')}
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: themeColors.textMuted }}>
            {tr(
              'आपकी कंपनी की श्रेणी (जैसे ऑडिट, निर्माण, सोलर या डिजिटल) से मेल खाने वाले सत्यापित विशेषज्ञ यहाँ तुरंत दिखते हैं।',
              'Verified specialists whose skills & tags match your Turnkey company domain appear here automatically.',
              'Aapki category aur tags se match karne wale verified specialists yahan dikhte hain.'
            )}
          </Text>
          {matchedSpecialists.length === 0 ? (
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#4338CA' }}>
              {tr(
                'अभी इस क्षेत्र में कोई अतिरिक्त कारीगर सूचीबद्ध नहीं है — आप ऊपर "+ नई जॉब / वैकेंसी" निकालकर विशेषज्ञों को आमंत्रित कर सकते हैं।',
                'No standalone specialists matched yet — use "+ Post Job / Vacancy + Form" above to hire specialists in your domain.',
                'Upar "+ Post Job + Form" se vacancy banakar specialists ko aamantrit karein.'
              )}
            </Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {matchedSpecialists.map((sp) => (
                <View
                  key={sp.id}
                  style={{
                    width: 210,
                    backgroundColor: themeColors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: themeColors.cardBorder,
                    borderRadius: 12,
                    padding: 10,
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: themeColors.text }} numberOfLines={1}>
                    {sp.name}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#4338CA' }} numberOfLines={1}>
                    {sp.specialtyHindi || sp.subCategory || sp.category}
                  </Text>
                  <Text style={{ fontSize: 12, color: themeColors.textMuted }} numberOfLines={1}>
                    📍 {sp.locality || sp.city} • {sp.experienceYears || 2}+ {tr('साल', 'yrs', 'yrs')}
                  </Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: themeColors.verified }}>
                      {sp.dailyWageRate && sp.dailyWageRate > 0
                        ? `₹${sp.dailyWageRate}/दिन`
                        : sp.contractUnitRate && sp.contractUnitRate > 0
                        ? `₹${sp.contractUnitRate}`
                        : sp.rateRangeHi || tr('दर चर्चा पर', 'Rate on Call', 'Rate on Call')}
                    </Text>
                    {Boolean(sp.phone) && (
                      <TouchableOpacity
                        style={{ backgroundColor: '#16A34A', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}
                        onPress={() => void Linking.openURL(`tel:${sp.phone}`)}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                          📞 {tr('संपर्क', 'Call', 'Call')}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      ) : (
        <View
          style={{
            backgroundColor: themeColors.surface,
            borderWidth: 1.5,
            borderColor: '#7C3AED',
            borderRadius: 14,
            padding: 13,
            marginBottom: 12,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: '900', color: themeColors.text }}>
              💼 {tr(
                'कंपनी नौकरियाँ व काम (SETU Jobs — आपके कौशल अनुसार)',
                'Company Vacancies & Work (Matched to Your Skills)',
                'Company Jobs & Work (Skill Matched)'
              )}
            </Text>
            <View style={{ backgroundColor: matchedJobs.length > 0 ? '#DCFCE7' : '#F3E8FF', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 }}>
              <Text style={{ fontSize: 12, fontWeight: '900', color: matchedJobs.length > 0 ? '#15803D' : '#6D28D9' }}>
                🎯 {matchedJobs.length} {tr('मैचिंग जॉब्स लाइव', 'Matched Jobs', 'Matched Jobs')}
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: themeColors.textMuted, lineHeight: 17 }}>
            {tr(
              'बड़ी कंपनियाँ व टर्नकी ठेकेदार आपकी स्किल (जैसे ऑडिट, बिजली, पलंबर, निर्माण, IT या इवेंट) के अनुसार सीधे भर्ती निकालते हैं। आवेदन बहुत आसान है — नीचे बटन दबाएँ और अपनी दर भेजें।',
              'Verified Turnkey Companies post open vacancies tailored to your trade & tags. Tap below to inspect matched roles and apply directly.',
              'Turnkey companies aapki skill aur tags ke hisab se vacancies nikalti hain. Niche tap karke seedhe apply karein.'
            )}
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: '#7C3AED', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center' }}
            onPress={() => {
              setJobBidsPortalTab('OPEN_JOBS');
              setShowJobBidsPortal(true);
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
              💼 {tr(
                `मैचिंग जॉब्स देखें व आवेदन करें (${matchedJobs.length || openJobs.length}) →`,
                `Browse & Apply to Matched Jobs (${matchedJobs.length || openJobs.length}) →`,
                `Matched Jobs Dekhein & Apply Karein (${matchedJobs.length || openJobs.length}) →`
              )}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Dedicated Karigar Live Nearby Quick Service Alerts (Alert Crimson #DC2626 ONLY for 15-min urgent leads) */}
      <View style={[styles.sectionContainer, { marginBottom: 12, borderWidth: 1.5, borderColor: '#DC2626', backgroundColor: themeColors.surface }]}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Ionicons name="flash" size={18} color="#DC2626" />
            <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
              {tr(
                `⚡ पास की क्विक सर्विस अलर्ट (${nearbyQuickLeads.length})`,
                `⚡ Urgent 15m Quick Leads (${nearbyQuickLeads.length})`,
                `⚡ Urgent 15m Quick Alerts (${nearbyQuickLeads.length})`
              )}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <TouchableOpacity
              onPress={() => {
                const next = !isSoundMuted();
                setSoundMuted(next);
                showAppToast(next ? '🔕 Sound Muted' : '🔔 Urgent Buzz Active', '', 'info');
              }}
              style={[styles.addPhotoBtn, { minHeight: 36, justifyContent: 'center' }]}
            >
              <Text style={styles.addPhotoBtnText}>{isSoundMuted() ? '🔕' : '🔔'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => void loadNearbyQuickLeads()} style={[styles.addPhotoBtn, { minHeight: 36, justifyContent: 'center' }]}>
              <Text style={styles.addPhotoBtnText}>
                {loadingNearbyLeads ? '...' : tr('रिफ्रेश', 'Refresh', 'Refresh')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        {nearbyQuickLeads.length === 0 ? (
          <Text style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
            {tr(
              'आपके क्षेत्र में अभी कोई नई 15-मिनट क्विक सर्विस रिक्वेस्ट प्रतीक्षित नहीं है। उपलब्धता चालू रखें ताकि नया ग्राहक मिलते ही अलर्ट आए।',
              'No pending 15-min Quick Service requests nearby right now. Keep Quick Mode ON to receive instant pings.',
              'Abhi aas-pass koi Quick Service request nahi hai. Alert paane ke liye Quick Mode ON rakhein.'
            )}
          </Text>
        ) : (
          <View style={{ gap: 8, marginTop: 6 }}>
            {nearbyQuickLeads.map((lead: any) => {
              const lid = lead.customId || lead.id;
              const ttlSec = Number(lead.remainingTtlSeconds || 180);
              return (
                <View key={lid} style={{ backgroundColor: '#FEF2F2', borderRadius: 12, padding: 11, borderWidth: 1.5, borderColor: '#FCA5A5', gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#111827' }}>{lead.workType || lead.category}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: '#DC2626' }}>₹{lead.grandTotal || 199}</Text>
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#B91C1C' }}>
                    ⏱️ {tr(`उत्तर समय शेष: ${ttlSec}s (180s में स्वतः अगले कारीगर को जाएगा)`, `Auto-reassigns in ${ttlSec}s if unaccepted`, `Auto-reassign in ${ttlSec}s`)}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#334155' }}>📍 {lead.workAddress} • 👤 {lead.customerName || 'ग्राहक'}</Text>
                  <TouchableOpacity
                    style={{ backgroundColor: '#059669', borderRadius: 10, paddingVertical: 9, alignItems: 'center', marginTop: 4 }}
                    onPress={async () => {
                      if (!contractor.verified) {
                        showAppAlert(
                          tr('सत्यापन आवश्यक', 'Approval Required', 'Approval Zaroori'),
                          tr('क्विक सर्विस स्वीकार करने के लिए पहले एडमिन KYC अनुमोदन आवश्यक है।', 'Admin KYC approval is required before accepting live customer leads.', 'Lead accept karne ke liye pehle Admin approval zaroori hai.')
                        );
                        return;
                      }
                      const r = await ApiService.acceptQuickBooking(lid);
                      if (r?.success) {
                        showAppToast('✅ काम स्वीकार किया गया!', 'ग्राहक को आपकी सूचना भेज दी गई है।', 'success');
                        void loadNearbyQuickLeads();
                        onRefreshBookings?.();
                      } else {
                        showAppAlert('त्रुटि', r?.error || 'रिक्वेस्ट स्वीकार नहीं हो सकी।');
                      }
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                      ✓ {tr('तुरंत स्वीकार करें (Accept Visit)', 'Accept Quick Visit Now', 'Turant Accept Karein')}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </View>
      {/* Contractor Profile Summary & Live Editor Card */}
      <View style={styles.profileCard}>
        <View style={styles.profileHeader}>
          {contractor.avatar ? (
            <Image
              source={{ uri: contractor.avatar }}
              style={{ width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: COLORS.primary }}
            />
          ) : (
            <View style={styles.avatarBox}>
              <Text style={styles.avatarInitials}>{(contractor.name || 'S').trim().charAt(0)}</Text>
            </View>
          )}
          <View style={styles.profileInfo}>
            <View style={styles.titleRow}>
              <Text style={styles.nameText}>{contractor.name}</Text>
              {contractor.verified && <MaterialIcons name="verified" size={16} color="#0284C7" />}
            </View>
            <Text style={styles.specialtyText}>{contractor.specialtyHindi}</Text>
            <View style={styles.badgeRow}>
              <View style={[styles.proBadge, !contractor.verified && { backgroundColor: '#D97706' }]}>
                <Ionicons name={contractor.verified ? 'shield-checkmark' : 'time'} size={11} color="#FFFFFF" />
                <Text style={styles.proBadgeText}>
                  {contractor.verified ? 'SETU प्रो कारीगर' : 'KYC समीक्षाधीन'}
                </Text>
              </View>
              <Text style={styles.ratingText}>
                ⭐ {Number(contractor.rating || 0).toFixed(1)} ({contractor.jobsCompleted || 0} काम पूरे)
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => setIsEditingProfile(!isEditingProfile)}
          >
            <Text style={styles.editBtnText}>
              {isEditingProfile ? 'बंद करें' : 'प्रोफाइल एडिट ✎'}
            </Text>
          </TouchableOpacity>
        </View>

        {isEditingProfile && (
          <View style={{ backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginTop: 10, borderWidth: 1, borderColor: '#E2E8F0' }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.primary, marginBottom: 8 }}>
              ✏️ अपनी जानकारी, फोटो व बैंक विवरण अपडेट करें
            </Text>

            {/* Profile Photo Upload */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              {editAvatar ? (
                <Image source={{ uri: editAvatar }} style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: '#10B981' }} />
              ) : null}
              <TouchableOpacity
                style={[styles.addPhotoBtn, { paddingVertical: 8, paddingHorizontal: 12 }]}
                onPress={handleUploadProAvatar}
                disabled={isUploadingAvatar}
              >
                {isUploadingAvatar ? (
                  <ActivityIndicator size="small" color="#4338CA" />
                ) : (
                  <Text style={styles.addPhotoBtnText}>
                    📷 {editAvatar ? 'प्रोफाइल फोटो बदलें' : 'असली प्रोफाइल फोटो अपलोड करें'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>नाम <Text style={styles.reqStar}>*</Text></Text>
            <TextInput placeholderTextColor="#94A3B8" style={styles.textInput} value={editName} onChangeText={setEditName} placeholder="आपका नाम" />

            <Text style={styles.inputLabel}>विशेषज्ञता / काम का शीर्षक <Text style={styles.reqStar}>*</Text></Text>
            <TextInput placeholderTextColor="#94A3B8" style={styles.textInput} value={editSpecialty} onChangeText={setEditSpecialty} placeholder="उदा. मॉड्यूलर किचन & वॉर्डरोब" />

            <Text style={styles.inputLabel}>कार्य अनुभव (वर्ष) व परिचय (Bio):</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput placeholderTextColor="#94A3B8"
                style={[styles.textInput, { width: 80 }]}
                value={editExperience}
                onChangeText={setEditExperience}
                keyboardType="numeric"
                placeholder="वर्ष"
              />
              <TextInput placeholderTextColor="#94A3B8"
                style={[styles.textInput, { flex: 1 }]}
                value={editBio}
                onChangeText={setEditBio}
                placeholder="आपके टूल्स व कार्य गुणवत्ता का संक्षिप्त विवरण"
              />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
              <Text style={styles.inputLabel}>शहर & इलाका:</Text>
              <TouchableOpacity onPress={handleDetectProGps} disabled={isDetectingProGps}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: COLORS.primary }}>
                  {isDetectingProGps ? 'GPS खोज रहा है...' : '📍 लाइव GPS भरें'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput placeholderTextColor="#94A3B8" style={[styles.textInput, { flex: 1 }]} value={editCity} onChangeText={setEditCity} placeholder="शहर (उदा. इंदौर, जयपुर, भोपाल)" />
              <TextInput placeholderTextColor="#94A3B8" style={[styles.textInput, { flex: 1 }]} value={editLocality} onChangeText={setEditLocality} placeholder="इलाका (उदा. अरेरा)" />
            </View>

            <Text style={[styles.inputLabel, { marginTop: 10, color: '#065F46' }]}>
              🏦 बैंक & UPI विवरण (वैकल्पिक — डायरेक्ट पेमेंट हेतु):
            </Text>
            <TextInput placeholderTextColor="#94A3B8" style={[styles.textInput, { marginTop: 4 }]} value={editAccHolder} onChangeText={setEditAccHolder} placeholder="खाताधारक का नाम (वैकल्पिक)" />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <TextInput placeholderTextColor="#94A3B8" style={[styles.textInput, { flex: 1 }]} value={editBankAcc} onChangeText={setEditBankAcc} placeholder="बैंक खाता नंबर" keyboardType="numeric" />
              <TextInput placeholderTextColor="#94A3B8" style={[styles.textInput, { width: 115 }]} value={editIfsc} onChangeText={setEditIfsc} placeholder="IFSC कोड" autoCapitalize="characters" />
            </View>
            <TextInput placeholderTextColor="#94A3B8" style={[styles.textInput, { marginTop: 6 }]} value={editUpi} onChangeText={setEditUpi} placeholder="UPI ID (जैसे name@okaxis)" autoCapitalize="none" />

            <TouchableOpacity style={styles.publishPhotoBtn} onPress={handleSaveProfileInfo}>
              <Text style={styles.publishPhotoBtnText}>सभी बदलाव सेव करें ✓</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Availability Switch */}
        <View style={styles.availabilityRow}>
          <View>
            <Text style={styles.availabilityTitle}>
              {isAvailable ? '🟢 अभी काम के लिए उपलब्ध हैं' : '🔴 अभी व्यस्त / छुट्टी पर हैं'}
            </Text>
            <Text style={styles.availabilitySub}>
              {isAvailable ? 'ग्राहक आपको सर्च में सीधे देख सकते हैं' : 'नये कॉल्स नहीं आएंगे'}
            </Text>
          </View>
          <Switch
            value={isAvailable}
            onValueChange={handleToggleAvailability}
            trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
            thumbColor={isAvailable ? COLORS.accent : '#94A3B8'}
          />
        </View>
      </View>

      {/* Wallet / Earnings Summary */}
      <View style={styles.walletGrid}>
        <View style={styles.walletCard}>
          <Text style={styles.walletLabel}>एक्टिव एस्क्रो कार्य मूल्य</Text>
          <Text style={styles.walletValue}>₹{escrowTotal.toLocaleString('en-IN')}</Text>
          <Text style={styles.walletHint}>कार्य पूर्ण OTP सत्यापन पर रिलीज</Text>
        </View>
        <View style={styles.walletCard}>
          <Text style={styles.walletLabel}>वॉलेट बैलेंस / नेट पेआउट</Text>
          <Text style={[styles.walletValue, { color: COLORS.accent }]}>₹{walletBalance.toLocaleString('en-IN')}</Text>
          <Text style={styles.walletHint}>
            {contractor.jobsCompleted || 0} प्रोजेक्ट्स • फीस ₹35 कैश / 5% एस्क्रो कटौती बाद शुद्ध आय
          </Text>
        </View>
      </View>

      {/* P3: Service Calendar, Quick ETA & Blocked Dates Card */}
      <View style={[styles.sectionContainer, { marginBottom: 14 }]}>
        <Text style={styles.sectionTitle}>📅 सेवा कैलेंडर, क्विक ETA व ब्लॉक तिथियाँ</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>⚡ 15-30 मिनट SETU Quick उपलब्ध:</Text>
          <Switch value={isQuickAvail} onValueChange={setIsQuickAvail} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>ETA (मिनट):</Text>
            <TextInput style={[styles.rateInput, { textAlign: 'left', marginTop: 4 }]} keyboardType="numeric" value={etaMins} onChangeText={setEtaMins} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>दायरा (km):</Text>
            <TextInput style={[styles.rateInput, { textAlign: 'left', marginTop: 4 }]} keyboardType="numeric" value={serviceRadius} onChangeText={setServiceRadius} />
          </View>
          <View style={{ flex: 1.5 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>कार्य समय:</Text>
            <TextInput style={[styles.rateInput, { textAlign: 'left', marginTop: 4 }]} value={workingHoursStr} onChangeText={setWorkingHoursStr} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, alignItems: 'center' }}>
          <TextInput placeholderTextColor="#94A3B8"
            style={[styles.rateInput, { flex: 1, textAlign: 'left' }]}
            value={blockedDateInput}
            onChangeText={setBlockedDateInput}
            placeholder="छुट्टी तिथि जोड़ें (2026-12-15)"
          />
          <TouchableOpacity
            style={styles.addPhotoBtn}
            onPress={() => {
              if (!blockedDateInput.trim()) return;
              setBlockedDates((prev) => Array.from(new Set([...prev, blockedDateInput.trim()])));
              setBlockedDateInput('');
            }}
          >
            <Text style={styles.addPhotoBtnText}>+ तिथि जोड़ें</Text>
          </TouchableOpacity>
        </View>
        {blockedDates.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            {blockedDates.map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => setBlockedDates((p) => p.filter((x) => x !== d))}
                style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#B91C1C' }}>🚫 {d} ✕</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <TouchableOpacity style={[styles.publishPhotoBtn, { marginTop: 10 }]} onPress={handleSaveCalendarAndAvailability}>
          <Text style={styles.publishPhotoBtnText}>📅 कैलेंडर व स्लॉट सेव करें ✓</Text>
        </TouchableOpacity>
      </View>

      {/* Responsive Workbench: Left Column (Portfolio + Rate Card) | Right Column (Job Requests) */}
      <View style={dashboardTwoCol ? styles.workbenchRow : undefined}>
        <View style={dashboardTwoCol ? styles.workbenchLeftCol : undefined}>
          {/* NEW FEATURE: WORK PORTFOLIO PHOTO UPLOADER */}
          <View style={styles.sectionContainer}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="images" size={18} color="#4338CA" />
            <Text style={styles.sectionTitle}>
              मेरे काम की तस्वीरें ({contractor.portfolioPhotos?.length || 0})
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addPhotoBtn}
            onPress={() => setShowAddPhotoModal(!showAddPhotoModal)}
            activeOpacity={0.8}
          >
            <Text style={styles.addPhotoBtnText}>
              {showAddPhotoModal ? 'बंद करें' : '+ नई फोटो जोड़ें'}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.sectionSub}>
          जितनी अच्छी तस्वीरें होंगी, ग्राहक उतने ही ज्यादा आर्डर और बड़े ठेके देंगे।
        </Text>

        {/* Add photo form (Real Cloudinary Upload — NO raw URL input!) */}
        {showAddPhotoModal && (
          <View style={styles.addPhotoFormBox}>
            <Text style={styles.formHeader}>
              📸 {tr('नए काम की असली फोटो अपलोड करें', 'Upload Real Work Photo', 'Kaam Ki Asli Photo Upload Karein')}
            </Text>

            <Text style={styles.inputLabel}>{tr('प्रोजेक्ट का नाम (शीर्षक):', 'Project Title:', 'Project Ka Naam:')}</Text>
            <TextInput placeholderTextColor="#94A3B8"
              style={styles.textInput}
              placeholder={tr('उदा. लक्ज़री मॉड्यूलर किचन - सिविल लाइन्स', 'e.g. Modular Kitchen - Arera Colony', 'e.g. Modular Kitchen Work')}
              value={newPhotoTitle}
              onChangeText={setNewPhotoTitle}
            />

            <Text style={styles.inputLabel}>{tr('काम का विवरण (छोटा नोट):', 'Short Work Note:', 'Kaam Ka Vivran:')}</Text>
            <TextInput placeholderTextColor="#94A3B8"
              style={styles.textInput}
              placeholder={tr('उदा. 10x8 ft का किचन, 5 दिन में पूरा किया।', 'e.g. Completed 10x8 ft kitchen in 5 days', 'e.g. 5 din me complete kiya')}
              value={newPhotoDesc}
              onChangeText={setNewPhotoDesc}
            />

            <Text style={styles.inputLabel}>{tr('अपने मोबाइल से फोटो चुनें / खींचें:', 'Pick or Snap Work Photo:', 'Gallery ya Camera se Photo Upload Karein:')}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 8 }}>
              <TouchableOpacity
                style={[styles.addPhotoBtn, { flex: 1, alignItems: 'center', paddingVertical: 10 }]}
                onPress={() => void handleUploadWorkImage(false)}
                disabled={isUploadingWorkPhoto}
              >
                <Text style={styles.addPhotoBtnText}>
                  {isUploadingWorkPhoto ? '...' : tr('📷 गैलरी से चुनें', '📷 Pick Gallery', '📷 Gallery')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.addPhotoBtn, { flex: 1, alignItems: 'center', paddingVertical: 10, backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}
                onPress={() => void handleUploadWorkImage(true)}
                disabled={isUploadingWorkPhoto}
              >
                <Text style={[styles.addPhotoBtnText, { color: '#166534' }]}>
                  {tr('📸 कैमरा से लें', '📸 Camera', '📸 Camera')}
                </Text>
              </TouchableOpacity>
            </View>

            {Boolean(newPhotoUrl) && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#ECFDF5', padding: 8, borderRadius: 10, marginBottom: 8 }}>
                <Image source={{ uri: newPhotoUrl }} style={{ width: 56, height: 48, borderRadius: 8, backgroundColor: '#E2E8F0' }} resizeMode="cover" />
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '800', color: '#065F46' }}>
                  ✓ {tr('फोटो अपलोड हो गई — अब पब्लिश करें', 'Photo uploaded — ready to publish', 'Photo upload ho gayi!')}
                </Text>
              </View>
            )}

            <TouchableOpacity style={styles.publishPhotoBtn} onPress={handleAddWorkPhoto}>
              <Text style={styles.publishPhotoBtnText}>
                {tr('प्रोफ़ाइल पर पब्लिश करें ✓', 'Publish to Profile ✓', 'Profile Par Publish Karein ✓')}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Horizontal photo preview list */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosScroll}>
          {contractor.portfolioPhotos?.map((p) => (
            <View key={p.id} style={styles.photoThumbCard}>
              <Image source={{ uri: p.imageUrl }} style={styles.photoThumbImg} />
              <View style={styles.photoThumbInfo}>
                <Text style={styles.photoThumbTitle} numberOfLines={1}>
                  {p.title}
                </Text>
                <Text style={styles.photoThumbDate}>{p.date}</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        {/* FE-27: Work Portfolio Video / Reel Uploader */}
        <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 12 }}>
          <View style={styles.sectionHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="videocam" size={18} color="#EA580C" />
              <Text style={styles.sectionTitle}>
                {tr('काम के वीडियो / रील्स', 'Work Portfolio Videos', 'Kaam Ke Videos')} ({Array.isArray((contractor as any).videos) ? (contractor as any).videos.length : 0})
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.addPhotoBtn, { backgroundColor: '#FFF7ED', borderColor: '#FDBA74' }]}
              onPress={() => setShowAddVideoModal(!showAddVideoModal)}
              activeOpacity={0.8}
            >
              <Text style={[styles.addPhotoBtnText, { color: '#C2410C' }]}>
                {showAddVideoModal ? tr('बंद करें', 'Close', 'Band Karein') : tr('+ वीडियो जोड़ें', '+ Add Video', '+ Video Jodein')}
              </Text>
            </TouchableOpacity>
          </View>

          {showAddVideoModal && (
            <View style={[styles.addPhotoFormBox, { marginTop: 8, borderColor: '#FDBA74' }]}>
              <Text style={styles.inputLabel}>{tr('वीडियो का शीर्षक:', 'Video Title:', 'Video Title:')}</Text>
              <TextInput placeholderTextColor="#94A3B8"
                style={styles.textInput}
                placeholder={tr('उदा. वॉर्डरोब फिनिशिंग वॉकथ्रू', 'e.g. Wardrobe & Ceiling Walkthrough', 'e.g. Work Demo Video')}
                value={newVideoTitle}
                onChangeText={setNewVideoTitle}
              />
              <TouchableOpacity
                style={[styles.addPhotoBtn, { alignItems: 'center', paddingVertical: 10, marginTop: 8, marginBottom: 8, backgroundColor: '#FFF7ED' }]}
                onPress={() => void handleUploadWorkVideo()}
                disabled={isUploadingWorkVideo}
              >
                <Text style={[styles.addPhotoBtnText, { color: '#C2410C' }]}>
                  {isUploadingWorkVideo
                    ? tr('वीडियो अपलोड हो रहा है...', 'Uploading video...', 'Uploading...')
                    : tr('🎬 गैलरी से काम का वीडियो चुनें (< 25MB)', '🎬 Pick Work Video (< 25MB)', '🎬 Video Chunein (< 25MB)')}
                </Text>
              </TouchableOpacity>
              {Boolean(newVideoUrl) && (
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857', marginBottom: 8 }}>
                  ✓ {tr('वीडियो तैयार है — पब्लिश बटन दबाएं', 'Video uploaded — click Publish below', 'Video ready!')}
                </Text>
              )}
              <TouchableOpacity style={[styles.publishPhotoBtn, { backgroundColor: '#EA580C' }]} onPress={() => void handleAddWorkVideo()}>
                <Text style={styles.publishPhotoBtnText}>
                  {tr('वीडियो प्रोफ़ाइल पर पब्लिश करें ✓', 'Publish Video to Profile ✓', 'Video Publish Karein ✓')}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {Array.isArray((contractor as any).videos) && (contractor as any).videos.length > 0 && (
            <View style={{ gap: 6, marginTop: 8 }}>
              {(contractor as any).videos.map((v: any, vi: number) => (
                <View
                  key={v.id || vi}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#FFF7ED',
                    borderRadius: 10,
                    padding: 10,
                    borderWidth: 1,
                    borderColor: '#FED7AA',
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                      🎬 {v.title || `Work Video ${vi + 1}`}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#64748B' }}>{v.date || ''}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => void handleDeleteWorkVideo(v.id || v.url)}
                    style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#FEE2E2' }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#B91C1C' }}>🗑️</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* Live Self-Priced Rate Card Editor */}
      <View style={styles.sectionContainer}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="card-outline" size={16} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>मेरा ट्रेड-विशिष्ट रेट-कार्ड</Text>
          </View>
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => {
              if (isEditingRate) {
                handleSaveRates();
              } else {
                setIsEditingRate(true);
              }
            }}
          >
            <Text style={styles.editBtnText}>{isEditingRate ? 'सेव करें ✓' : 'एडिट करें ✎'}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.sectionSub}>
          आप अपनी दिहाड़ी और अपनी फील्ड के अनुसार ठेका दरें खुद तय कर सकते हैं:
        </Text>

        <View style={styles.ratesBox}>
          {/* Trade Market Research Hint */}
          <View style={styles.tradeResearchBanner}>
            <Ionicons name="stats-chart" size={14} color="#0369A1" />
            <Text style={styles.tradeResearchText}>{tradeProfile.researchSummaryHi}</Text>
          </View>

          {/* Trade-Specific Priority Rate Mode Selector */}
          <View style={{ marginBottom: 8 }}>
            <Text style={styles.fieldLabel}>
              आपकी श्रेणी ({tradeProfile.nameHindi}) का मुख्य दर तरीका <Text style={styles.reqStar}>*</Text>
            </Text>
            <View style={styles.rateTypeChipsRow}>
              {tradeProfile.rateModes.map((mode) => {
                const isSelected = selectedModeId === mode.id;
                return (
                  <TouchableOpacity
                    key={mode.id}
                    disabled={!isEditingRate}
                    style={[
                      styles.rateTypeChip,
                      isSelected && styles.rateTypeChipActive,
                      !isEditingRate && { opacity: 0.9 },
                    ]}
                    onPress={() => {
                      setSelectedModeId(mode.id);
                      setPrimaryRateType(mode.primaryRateTypeLabel);
                    }}
                  >
                    <Text
                      style={[
                        styles.rateTypeChipText,
                        isSelected && styles.rateTypeChipTextActive,
                      ]}
                    >
                      {mode.labelHi}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Dynamic Trade-Specific Rate Fields */}
          {tradeProfile.contractorFields.map((field) => {
            const isMandatory =
              Boolean(field.alwaysMandatory) ||
              Boolean(field.mandatoryWhenModes && field.mandatoryWhenModes.includes(selectedModeId));
            const val = tradeFieldValues[field.key] || '';
            return (
              <View key={field.key} style={styles.rateFieldRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.fieldLabel}>
                    {field.labelHi.replace(' *', '')}
                    {isMandatory && <Text style={styles.reqStar}> *</Text>}
                  </Text>
                  <Text style={styles.fieldSub}>{field.subLabelHi}</Text>
                </View>
                <View style={[styles.fieldInputWrapper, !field.isNumeric && { minWidth: 150 }]}>
                  {field.isNumeric && field.unitHi.includes('₹') && (
                    <Text style={styles.currencySymbol}>₹</Text>
                  )}
                  <TextInput placeholderTextColor="#94A3B8"
                    style={[
                      styles.rateInput,
                      !field.isNumeric && { minWidth: 130, textAlign: 'left', fontSize: 12 },
                      !isEditingRate && styles.rateInputDisabled,
                    ]}
                    value={val}
                    placeholder={field.placeholder}
                    onChangeText={(txt) => handleFieldUpdate(field.key, txt, field.mapsToColumn)}
                    keyboardType={field.isNumeric ? 'numeric' : 'default'}
                    editable={isEditingRate}
                  />
                  {field.isNumeric && (
                    <Text style={styles.inputUnit}>{field.unitHi.replace('₹ ', '')}</Text>
                  )}
                </View>
              </View>
            );
          })}

          {/* P3: 28-Unit Flexible Multi-Rate Builder + Local Conversions */}
          <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 6 }}>
              🧮 मल्टी-रेट कार्ड बिल्डर (28 मानक यूनिट्स व लोकल कन्वर्ज़न)
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 8 }}>
              {RATE_UNIT_CATALOG.slice(0, 14).map((u) => (
                <TouchableOpacity
                  key={u.id}
                  onPress={() => setNewMatrixUnitId(u.id)}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    borderRadius: 12,
                    backgroundColor: newMatrixUnitId === u.id ? '#0F172A' : '#F1F5F9',
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: newMatrixUnitId === u.id ? '#FFFFFF' : '#334155' }}>
                    {u.labelHi}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TextInput placeholderTextColor="#94A3B8" style={[styles.rateInput, { flex: 1.5, textAlign: 'left' }]} value={newMatrixService} onChangeText={setNewMatrixService} placeholder="सेवा (जैसे: पुट्टी + पेंट)" />
              <TextInput placeholderTextColor="#94A3B8" style={[styles.rateInput, { flex: 0.8 }]} keyboardType="numeric" value={newMatrixRate} onChangeText={setNewMatrixRate} placeholder="₹ दर" />
              <TextInput placeholderTextColor="#94A3B8" style={[styles.rateInput, { flex: 0.7 }]} keyboardType="numeric" value={newMatrixMinCharge} onChangeText={setNewMatrixMinCharge} placeholder="Min ₹" />
            </View>
            {Number(newMatrixRate) > 0 && (
              <Text style={{ fontSize: 12, color: '#0369A1', fontWeight: '700', marginTop: 4 }}>
                कन्वर्ज़न: {computeLocalUnitConversions(Number(newMatrixRate), newMatrixUnitId).map((c) => `${c.label}: ₹${c.value}`).join(' • ') || 'सीधा फिक्स्ड यूनिट रेट'}
              </Text>
            )}
            <TouchableOpacity style={[styles.publishPhotoBtn, { marginTop: 8 }]} onPress={handleAddMatrixRate}>
              <Text style={styles.publishPhotoBtnText}>+ मल्टी-रेट कार्ड जोड़ें</Text>
            </TouchableOpacity>
            {rateMatrix.map((rm, rIdx) => (
              <View key={rIdx} style={{ backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8, marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{rm.serviceName} ({rm.unitId})</Text>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857' }}>₹{rm.rate}{rm.minCharge ? ` (Min ₹${rm.minCharge})` : ''}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
        </View>

        {/* Customer Job Requests + P3 Open Jobs Multi-Bid + Lifecycle OTP + Progress Photos */}
        <View style={[styles.sectionContainer, dashboardTwoCol && styles.workbenchRightCol]}>
        {(() => {
          const directJobs = jobRequests.filter((j) => j.contractorId === contractor.id);
          const pendingLeads = directJobs.filter((j) => ['PENDING', 'REQUESTED', 'QUOTED'].includes(j.status));
          const activeLeads = directJobs.filter((j) => ['ACCEPTED', 'APPROVED', 'AGREED', 'SCHEDULED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETION_APPROVAL'].includes(j.status));
          const closedLeads = directJobs.filter((j) => ['COMPLETED', 'SETTLED', 'REJECTED', 'CANCELLED', 'DISPUTED'].includes(j.status));
          const displayedJobs = leadTab === 'ACTIVE' ? activeLeads : leadTab === 'CLOSED' ? closedLeads : pendingLeads;

          return (
            <>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>
                  🔔 लीड इनबॉक्स व खुले टेंडर ({directJobs.length} सीधी / {openJobs.length} ओपन)
                </Text>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
                {([
                  { id: 'DIRECT', label: `नए लीड (${pendingLeads.length})` },
                  { id: 'OPEN_BIDS', label: `📢 खुले जॉब बोलियाँ (${openJobs.length})` },
                  { id: 'ACTIVE', label: `सक्रिय कार्य (${activeLeads.length})` },
                  { id: 'CLOSED', label: `पूर्ण / बंद (${closedLeads.length})` },
                ] as const).map((tb) => (
                  <TouchableOpacity
                    key={tb.id}
                    onPress={() => setLeadTab(tb.id)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                      borderRadius: 16,
                      backgroundColor: leadTab === tb.id ? '#0F172A' : '#F1F5F9',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: leadTab === tb.id ? '#FFFFFF' : '#334155' }}>
                      {tb.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {leadTab === 'OPEN_BIDS' ? (
                loadingOpenJobs ? (
                  <ActivityIndicator color={COLORS.primary} />
                ) : openJobs.length === 0 ? (
                  <View style={styles.emptyJobsCard}>
                    <Text style={styles.emptyJobsText}>अभी कोई नया खुला जॉब उपलब्ध नहीं है।</Text>
                  </View>
                ) : (
                  [...openJobs]
                    .sort((a, b) => (doesJobMatchSpecialist(b, contractor) ? 1 : 0) - (doesJobMatchSpecialist(a, contractor) ? 1 : 0))
                    .map((oj) => {
                    const isSkillMatch = doesJobMatchSpecialist(oj, contractor);
                    const bd = bidDrafts[oj.id] || {
                      amount: String(oj.budget || ''),
                      days: String(oj.durationDays || '5'),
                      scope: '',
                      warranty: '1 वर्ष कारीगरी वारंटी',
                      matInc: false,
                    };
                    const jobAnswers = bidAnswers[oj.id] || {};
                    const myBid = (oj.bids || []).find((b) => b.contractorId === contractor.id);
                    const isTurnkeyHiring = oj.postKind === 'TURNKEY_HIRING';
                    return (
                      <View
                        key={oj.id}
                        style={[
                          styles.jobItemCard,
                          isSkillMatch && { borderColor: '#16A34A', borderWidth: 1.5 },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
                          {isSkillMatch && (
                            <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                              <Text style={{ fontSize: 12, fontWeight: '900', color: '#15803D' }}>
                                🎯 {tr('आपके कौशल से मैच', 'Skill Matched', 'Skill Match')}
                              </Text>
                            </View>
                          )}
                          <View
                            style={{
                              backgroundColor: isTurnkeyHiring ? '#EDE9FE' : '#DBEAFE',
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                              borderRadius: 6,
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: isTurnkeyHiring ? '#5B21B6' : '#1D4ED8' }}>
                              {isTurnkeyHiring
                                ? tr('👷 टर्नकी हायरिंग', '👷 Turnkey Hiring', '👷 Turnkey Hiring')
                                : tr('🏠 ग्राहक ठेका', '🏠 Client Contract', '🏠 Client Contract')}
                            </Text>
                          </View>
                          {!!oj.posterCompany && (
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>
                              🏢 {oj.posterCompany}
                            </Text>
                          )}
                        </View>
                        <Text style={styles.jobWorkTitle}>📢 {oj.title}</Text>
                        <Text style={styles.jobLocation}>
                          📍 {oj.locality || oj.city} • {oj.rateDisplay || (oj.budget ? `₹${oj.budget.toLocaleString('en-IN')}` : tr('खुला भाव', 'Open Rate', 'Open Rate'))} • {oj.status}
                        </Text>
                        {(oj.workVolume || oj.durationDays || oj.workersNeeded) && (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, marginBottom: 4 }}>
                            {!!oj.workVolume && (
                              <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>📐 {oj.workVolume}</Text>
                              </View>
                            )}
                            {!!oj.durationDays && (
                              <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>⏳ {oj.durationDays} {tr('दिन', 'Days', 'Days')}</Text>
                              </View>
                            )}
                            {!!oj.workersNeeded && (
                              <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 }}>
                                <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>👥 {oj.workersNeeded} {tr('कर्मी', 'Workers', 'Team')}</Text>
                              </View>
                            )}
                          </View>
                        )}
                        {!!oj.description && <Text style={styles.jobDesc}>{oj.description}</Text>}
                        {myBid ? (
                          <View style={[styles.statusPill, { backgroundColor: '#EFF6FF', marginTop: 6 }]}>
                            <Text style={[styles.statusPillText, { color: '#1D4ED8' }]}>
                              ✓ {tr('आपकी बोली/आवेदन भेजा जा चुका है:', 'Your quote/application sent:', 'Aapki quote bheji ja chuki hai:')} ₹{myBid.amount} ({myBid.status})
                            </Text>
                          </View>
                        ) : (
                          <View style={{ marginTop: 8, gap: 6 }}>
                            <View style={{ flexDirection: 'row', gap: 6 }}>
                              <TextInput placeholderTextColor="#94A3B8"
                                style={[styles.rateInput, { flex: 1, textAlign: 'left' }]}
                                keyboardType="numeric"
                                placeholder={tr('आपकी बोली ₹', 'Your Quote ₹', 'Aapki Boli ₹')}
                                value={bd.amount}
                                onChangeText={(v) => setBidDrafts((p) => ({ ...p, [oj.id]: { ...bd, amount: v } }))}
                              />
                              <TextInput placeholderTextColor="#94A3B8"
                                style={[styles.rateInput, { width: 70 }]}
                                keyboardType="numeric"
                                placeholder={tr('दिन', 'Days', 'Days')}
                                value={bd.days}
                                onChangeText={(v) => setBidDrafts((p) => ({ ...p, [oj.id]: { ...bd, days: v } }))}
                              />
                            </View>
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { textAlign: 'left' }]}
                              placeholder={tr('स्कोप, टीम व वारंटी सारांश...', 'Scope, team & warranty note...', 'Scope, team aur warranty...')}
                              value={bd.scope}
                              onChangeText={(v) => setBidDrafts((p) => ({ ...p, [oj.id]: { ...bd, scope: v } }))}
                            />
                            {Array.isArray(oj.customFormFields) && oj.customFormFields.length > 0 && (
                              <View style={{ backgroundColor: '#F8FAFC', borderRadius: 8, padding: 8, borderWidth: 1, borderColor: '#CBD5E1', gap: 6 }}>
                                <Text style={{ fontSize: 12, fontWeight: '800', color: '#4338CA' }}>
                                  📋 {tr('हायरिंग आवश्यकता फॉर्म (सवाल भरें)', 'Requirement Form Questions', 'Requirement Form Sawal')}
                                </Text>
                                {oj.customFormFields.map((fld) => {
                                  const fVal = jobAnswers[fld.id] || '';
                                  return (
                                    <View key={fld.id} style={{ gap: 4 }}>
                                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                                        {fld.label} {fld.required ? '*' : ''}
                                      </Text>
                                      {fld.fieldType === 'SELECT' && Array.isArray(fld.options) && fld.options.length > 0 ? (
                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                                          {fld.options.map((opt) => {
                                            const picked = fVal === opt;
                                            return (
                                              <TouchableOpacity
                                                key={opt}
                                                onPress={() =>
                                                  setBidAnswers((prev) => ({
                                                    ...prev,
                                                    [oj.id]: { ...(prev[oj.id] || {}), [fld.id]: opt },
                                                  }))
                                                }
                                                style={{
                                                  paddingHorizontal: 9,
                                                  paddingVertical: 5,
                                                  borderRadius: 6,
                                                  backgroundColor: picked ? '#4338CA' : '#FFFFFF',
                                                  borderWidth: 1,
                                                  borderColor: picked ? '#4338CA' : '#CBD5E1',
                                                }}
                                              >
                                                <Text style={{ fontSize: 12, fontWeight: '700', color: picked ? '#FFFFFF' : '#0F172A' }}>{opt}</Text>
                                              </TouchableOpacity>
                                            );
                                          })}
                                        </View>
                                      ) : (
                                        <TextInput placeholderTextColor="#94A3B8"
                                          style={[styles.rateInput, { textAlign: 'left', backgroundColor: '#FFFFFF' }]}
                                          keyboardType={fld.fieldType === 'NUMBER' ? 'numeric' : 'default'}
                                          placeholder={tr('उत्तर लिखें...', 'Enter answer...', 'Jawab likhein...')}
                                          value={fVal}
                                          onChangeText={(txt) =>
                                            setBidAnswers((prev) => ({
                                              ...prev,
                                              [oj.id]: { ...(prev[oj.id] || {}), [fld.id]: txt },
                                            }))
                                          }
                                        />
                                      )}
                                    </View>
                                  );
                                })}
                              </View>
                            )}
                            <TouchableOpacity
                              style={styles.acceptBtn}
                              onPress={async () => {
                                const amt = Number(bd.amount);
                                if (!Number.isFinite(amt) || amt <= 0) {
                                  showAppAlert(tr('बोली राशि भरें', 'Enter Quote Amount', 'Rate Bharein'), tr('कृपया वैध बोली राशि (₹ > 0) दर्ज करें।', 'Please enter a valid quote amount.', 'Valid quote ₹ > 0 darj karein.'));
                                  return;
                                }
                                if (Array.isArray(oj.customFormFields)) {
                                  const missing = oj.customFormFields.find((f) => f.required && !(jobAnswers[f.id] || '').trim());
                                  if (missing) {
                                    showAppAlert(tr('आवश्यक जानकारी', 'Required Question', 'Form Required'), `${missing.label}`);
                                    return;
                                  }
                                }
                                const answersPayload: Record<string, string> = {};
                                (oj.customFormFields || []).forEach((f) => {
                                  if ((jobAnswers[f.id] || '').trim()) {
                                    answersPayload[f.label] = jobAnswers[f.id].trim();
                                  }
                                });
                                const r = await ApiService.submitJobBid(oj.id, {
                                  contractorId: contractor.id,
                                  amount: amt,
                                  estimatedDays: Math.max(1, Number(bd.days) || 3),
                                  scopeSummary: bd.scope.trim() || 'मानक स्कोप व गुणवत्तापूर्ण कार्य',
                                  warrantyText: bd.warranty,
                                  materialIncluded: bd.matInc,
                                  applicantRole: contractor.partnerTier || 'CONTRACTOR',
                                  applicantAnswers: answersPayload,
                                });
                                if (r?.success) {
                                  await loadOpenJobs();
                                  showAppToast('✅ बोली / आवेदन जमा हुआ!', 'पोस्टर को आपका कोटेशन व विवरण दिख गया है।', 'success');
                                } else {
                                  showAppAlert('त्रुटि', r?.error || 'बोली भेजी नहीं जा सकी।');
                                }
                              }}
                            >
                              <Text style={styles.acceptBtnText}>
                                📨 {isTurnkeyHiring ? tr('टीम/जॉब के लिए आवेदन भेजें', 'Apply for Turnkey Job', 'Job Apply Karein') : tr('कोटेशन / बोली भेजें', 'Send Quote / Bid', 'Quote Bhejein')}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })
                )
              ) : displayedJobs.length === 0 ? (
                <View style={styles.emptyJobsCard}>
                  <Text style={styles.emptyJobsText}>
                    इस सेक्शन में अभी कोई कार्य अनुरोध नहीं है।
                  </Text>
                </View>
              ) : (
                displayedJobs.map((job) => {
                  const qi = quoteInputs[job.id] || { labor: String(job.totalLaborAmount || job.budgetOffer || ''), mat: String(job.finalMaterialAmount || 0), note: '' };
                  const msDraft = milestoneInputs[job.id] || { title: '', planned: '', actual: '' };
                  const canCompleteOtp = ['ACCEPTED', 'APPROVED', 'AGREED', 'SCHEDULED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETION_APPROVAL'].includes(job.status);

                  return (
                    <View key={job.id} style={styles.jobItemCard}>
                      <View style={styles.jobItemTop}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.jobCustomerName}>{job.customerName} ({job.status})</Text>
                          <Text style={styles.jobLocation}>📍 {job.location} • 📅 {job.scheduledSlot?.date || job.date}</Text>
                        </View>
                        <View style={styles.jobTypeBadge}>
                          <Text style={styles.jobTypeBadgeText}>{job.hiringType}</Text>
                        </View>
                      </View>

                      <Text style={styles.jobWorkTitle}>{job.workType}</Text>
                      <Text style={styles.jobDesc}>{job.description}</Text>

                      <View style={styles.jobBudgetRow}>
                        <Text style={styles.jobBudgetLabel}>कुल / कोटेशन राशि:</Text>
                        <Text style={styles.jobBudgetValue}>
                          {(job.grandTotal ?? job.budgetOffer) > 0 ? `₹${Number(job.grandTotal ?? job.budgetOffer).toLocaleString('en-IN')}` : 'भाव पूछें'}
                        </Text>
                      </View>

                      {/* Formal Quote Builder for PENDING / REQUESTED */}
                      {(job.status === 'PENDING' || job.status === 'REQUESTED') && (
                        <View style={{ backgroundColor: '#F8FAFC', padding: 8, borderRadius: 8, marginTop: 6, gap: 6 }}>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { flex: 1, textAlign: 'left' }]}
                              keyboardType="numeric"
                              value={qi.labor}
                              onChangeText={(v) => setQuoteInputs((p) => ({ ...p, [job.id]: { ...qi, labor: v } }))}
                              placeholder="लेबर ₹"
                            />
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { flex: 1, textAlign: 'left' }]}
                              keyboardType="numeric"
                              value={qi.mat}
                              onChangeText={(v) => setQuoteInputs((p) => ({ ...p, [job.id]: { ...qi, mat: v } }))}
                              placeholder="सामग्री ₹"
                            />
                          </View>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity
                              style={[styles.acceptBtn, { backgroundColor: '#6D28D9' }]}
                              onPress={async () => {
                                const r = await ApiService.sendQuotation(job.id, {
                                  quotedLaborTotal: Number(qi.labor) || 0,
                                  quotedMaterialTotal: Number(qi.mat) || 0,
                                  scopeNotes: qi.note || 'मानक कोटेशन',
                                });
                                if (r?.success) {
                                  onRefreshBookings?.();
                                  showAppToast('📜 औपचारिक कोटेशन भेजा गया', 'ग्राहक के अनुमोदन का इंतजार है।', 'success');
                                }
                              }}
                            >
                              <Text style={styles.acceptBtnText}>📜 कोटेशन भेजें</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.acceptBtn}
                              onPress={() => onUpdateJobRequestStatus(job.id, 'ACCEPTED')}
                            >
                              <Text style={styles.acceptBtnText}>✓ स्वीकार</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.rejectBtn}
                              onPress={() => onUpdateJobRequestStatus(job.id, 'REJECTED')}
                            >
                              <Text style={styles.rejectBtnText}>✗</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}

                      {/* Active Lifecycle Actions: Schedule Slot, Status Transitions, Turnkey Milestone, Progress Photo, OTP & Chat */}
                      {canCompleteOtp && (
                        <View style={{ marginTop: 8, gap: 6, borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 8 }}>
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { flex: 1, textAlign: 'left' }]}
                              value={slotInputs[job.id] || ''}
                              onChangeText={(v) => setSlotInputs((p) => ({ ...p, [job.id]: v }))}
                              placeholder="स्लॉट (उदा. कल 11 AM)"
                            />
                            <TouchableOpacity
                              style={{ backgroundColor: '#1D4ED8', paddingHorizontal: 10, borderRadius: 8, justifyContent: 'center' }}
                              onPress={() => onUpdateJobRequestStatus(job.id, 'SCHEDULED', { date: slotInputs[job.id] || 'कल सुबह', window: '10:00 AM - 01:00 PM' })}
                            >
                              <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '800' }}>📅 तय करें</Text>
                            </TouchableOpacity>
                          </View>

                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                            <TouchableOpacity
                              style={{ backgroundColor: '#FEF9C3', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 }}
                              onPress={() => onUpdateJobRequestStatus(job.id, 'ON_THE_WAY')}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#854D0E' }}>🛵 रास्ते में</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={{ backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 }}
                              onPress={() => onUpdateJobRequestStatus(job.id, 'IN_PROGRESS')}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#0369A1' }}>🛠️ कार्य चालू</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 }}
                              onPress={async () => {
                                const p = await pickImageFromGallery();
                                if (!p) return;
                                const u = await ApiService.uploadFile(p.base64 || p.uri, p.name, 'progress', true, job.id);
                                if (u?.success && u.fullUrl) {
                                  await ApiService.addBookingProgressPhoto(job.id, { url: u.fullUrl, caption: 'साइट कार्य प्रगति', stage: job.status });
                                  onRefreshBookings?.();
                                  showAppToast('📸 प्रगति फोटो जुड़ी', 'ग्राहक की टाइमलाइन में फोटो सहेज दी गई है।', 'success');
                                }
                              }}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857' }}>📸 प्रगति फोटो</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={{ backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 }}
                              onPress={() => setChatJob({ scopeType: 'BOOKING', id: job.id, name: job.customerName })}
                            >
                              <Text style={{ fontSize: 12, fontWeight: '800', color: '#1D4ED8' }}>💬 चैट</Text>
                            </TouchableOpacity>
                          </View>

                          {/* Turnkey Planned vs Actual Milestone */}
                          <View style={{ flexDirection: 'row', gap: 4 }}>
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { flex: 1.3, textAlign: 'left' }]}
                              placeholder="चरण (जैसे: फाउंडेशन)"
                              value={msDraft.title}
                              onChangeText={(v) => setMilestoneInputs((p) => ({ ...p, [job.id]: { ...msDraft, title: v } }))}
                            />
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { flex: 0.7 }]}
                              keyboardType="numeric"
                              placeholder="Plan ₹"
                              value={msDraft.planned}
                              onChangeText={(v) => setMilestoneInputs((p) => ({ ...p, [job.id]: { ...msDraft, planned: v } }))}
                            />
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { flex: 0.7 }]}
                              keyboardType="numeric"
                              placeholder="Act ₹"
                              value={msDraft.actual}
                              onChangeText={(v) => setMilestoneInputs((p) => ({ ...p, [job.id]: { ...msDraft, actual: v } }))}
                            />
                            <TouchableOpacity
                              style={{ backgroundColor: '#4F46E5', paddingHorizontal: 8, borderRadius: 6, justifyContent: 'center' }}
                              onPress={async () => {
                                if (!msDraft.title.trim()) return;
                                await ApiService.upsertBookingMilestone(job.id, {
                                  title: msDraft.title.trim(),
                                  plannedAmount: Number(msDraft.planned) || 0,
                                  actualAmount: Number(msDraft.actual) || 0,
                                  status: 'IN_PROGRESS',
                                });
                                setMilestoneInputs((p) => ({ ...p, [job.id]: { title: '', planned: '', actual: '' } }));
                                onRefreshBookings?.();
                                showAppToast('📊 माइलस्टोन सेव', 'Planned vs Actual प्रगति जुड़ गई।', 'success');
                              }}
                            >
                              <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '800' }}>+</Text>
                            </TouchableOpacity>
                          </View>

                          {/* 4-Digit Completion OTP Verification */}
                          <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
                            <TextInput placeholderTextColor="#94A3B8"
                              style={[styles.rateInput, { flex: 1, textAlign: 'left' }]}
                              keyboardType="numeric"
                              maxLength={4}
                              placeholder="ग्राहक का 4-अंकीय OTP डालें"
                              value={otpInputs[job.id] || ''}
                              onChangeText={(v) => setOtpInputs((p) => ({ ...p, [job.id]: v.replace(/\D/g, '').slice(0, 4) }))}
                            />
                            <TouchableOpacity
                              style={{ backgroundColor: '#047857', paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' }}
                              onPress={async () => {
                                const code = otpInputs[job.id] || '';
                                if (code.length !== 4) {
                                  showAppAlert('OTP आवश्यक', 'कृपया ग्राहक से मिला 4-अंकीय सुरक्षा OTP दर्ज करें।');
                                  return;
                                }
                                const r = await ApiService.completeBooking(job.id, code);
                                if (r?.success) {
                                  onRefreshBookings?.();
                                  showAppAlert('✅ कार्य पूर्ण व OTP सत्यापित!', 'भुगतान सेटलमेंट और सत्यापित समीक्षा अनलॉक हो गई है।');
                                } else {
                                  showAppAlert('OTP त्रुटि', r?.error || 'गलत OTP — कृपया ग्राहक से दोबारा जांचें।');
                                }
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>🔐 पूर्ण करें</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </>
          );
        })()}
      </View>
      </View>

      <View style={{ height: 40 }} />
      <PartnerChatModal
        visible={Boolean(chatJob)}
        scopeType={chatJob?.scopeType || 'BOOKING'}
        scopeId={chatJob?.id || ''}
        peerName={chatJob?.name || 'Customer'}
        onClose={() => setChatJob(null)}
        currentUser={currentUser}
      />
      <JobBidsModal
        visible={showJobBidsPortal}
        onClose={() => {
          setShowJobBidsPortal(false);
          void loadOpenJobs();
        }}
        currentLocation={[contractor.locality, contractor.city].filter(Boolean).join(', ') || 'Bhopal'}
        currentUser={currentUser}
        language={language}
        initialTab={isTurnkeyPartner ? jobBidsPortalTab : 'OPEN_JOBS'}
        initialPostKind="TURNKEY_HIRING"
        canCreateJob={isTurnkeyPartner}
        contractorProfile={contractor}
        specialistContractor={isTurnkeyPartner ? undefined : contractor}
        onJobAwarded={() => {
          void loadOpenJobs();
          onRefreshBookings?.();
        }}
      />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  workbenchRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  workbenchLeftCol: {
    flex: 1.05,
  },
  workbenchRightCol: {
    flex: 0.95,
  },
  profileCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBox: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primary,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  nameText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  specialtyText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0284C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 3,
  },
  proBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  ratingText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
  },
  availabilityTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  availabilitySub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  walletGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  walletCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  walletLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  walletValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primary,
    marginTop: 4,
  },
  walletHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  sectionContainer: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 10,
  },
  addPhotoBtn: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  addPhotoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338CA',
  },
  addPhotoFormBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    marginBottom: 12,
  },
  formHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: '#4338CA',
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 6,
    marginBottom: 2,
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 36,
    fontSize: 12,
  },
  publishPhotoBtn: {
    backgroundColor: '#4338CA',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 10,
  },
  publishPhotoBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  photosScroll: {
    flexDirection: 'row',
    marginTop: 4,
  },
  photoThumbCard: {
    width: 140,
    marginRight: 10,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
  },
  photoThumbImg: {
    width: '100%',
    height: 90,
    backgroundColor: '#E2E8F0',
  },
  photoThumbInfo: {
    padding: 6,
  },
  photoThumbTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  photoThumbDate: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  editBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  ratesBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    gap: 10,
  },
  rateTypeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  rateTypeChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  rateTypeChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  rateTypeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rateTypeChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  rateFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  fieldSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  fieldInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 36,
  },
  currencySymbol: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginRight: 2,
  },
  rateInput: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    minWidth: 45,
    textAlign: 'center',
  },
  rateInputDisabled: {
    color: COLORS.textPrimary,
  },
  inputUnit: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginLeft: 2,
  },
  emptyJobsCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyJobsText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  jobItemCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  jobItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  jobCustomerName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  jobLocation: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  jobTypeBadge: {
    backgroundColor: COLORS.secondaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  jobTypeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C2410C',
  },
  jobWorkTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
    marginTop: 6,
  },
  jobDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  jobBudgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  jobBudgetLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  jobBudgetValue: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.accent,
  },
  jobActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  rejectBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.danger,
    alignItems: 'center',
  },
  rejectBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.danger,
  },
  acceptBtn: {
    flex: 1,
    backgroundColor: COLORS.accent,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  acceptBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  statusPill: {
    marginTop: 8,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  directBookingBadge: {
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  directBookingBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4F46E5',
  },
  reqStar: {
    color: '#DC2626',
    fontWeight: '700',
  },
  tradeResearchBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#E0F2FE',
    borderRadius: 6,
    padding: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  tradeResearchText: {
    flex: 1,
    fontSize: 12,
    color: '#0C4A6E',
    lineHeight: 15,
    fontWeight: '600',
  },
});
