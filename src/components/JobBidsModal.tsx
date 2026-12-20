import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  Pressable,
  Platform,
  Switch,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiService } from '../services/api';
import { Contractor, JobCustomFormField, JobPostItem } from '../data/mockData';
import { Language, pickLang } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme } from '../theme/ThemeContext';
import { useCategoryVisibility } from '../utils/categoryConfigStore';
import { pushBackHandler } from '../utils/webBackHandler';
import { pickImageFromGallery } from '../utils/mediaPicker';
import { showAppAlert, showAppToast } from '../utils/appAlert';
import { doesJobMatchSpecialist } from '../utils/skillMatching';
import { SetuIcon } from './SetuIcon';

export type OpenJobsTabType = 'OPEN_JOBS' | 'CREATE' | 'MY_POSTS';

interface JobBidsModalProps {
  visible: boolean;
  onClose: () => void;
  currentLocation: string;
  currentUser?: any;
  language?: Language;
  initialTab?: OpenJobsTabType;
  initialPostKind?: 'CLIENT_WORK' | 'TURNKEY_HIRING';
  canCreateJob?: boolean;
  contractorProfile?: any;
  specialistContractor?: Contractor;
  initialDomainFilter?: string;
  onJobAwarded?: () => void;
  onRequestLogin?: () => void;
}

const TURNKEY_VACANCY_DOMAINS: {
  id: string;
  catKey: string;
  hi: string;
  en: string;
  roles: string[];
}[] = [
  {
    id: 'audit_research',
    catKey: 'audit_research',
    hi: '📋 ऑडिट, TPI व असेसर (Audit / Assessor)',
    en: '📋 Audit, TPI & Assessor',
    roles: ['Assessor (ToA Certified)', 'Field Auditor', 'Mystery Shopper', 'Market Survey Enumerator', 'KYC / Stock Verifier', 'TPI Site QA Engineer', 'MIS Coordinator'],
  },
  {
    id: 'building',
    catKey: 'mason',
    hi: '🏗️ निर्माण व इंटीरियर (Building / Civil)',
    en: '🏗️ Building & Interiors',
    roles: ['Site Engineer', 'Mason / राजमिस्त्री', 'Interior Carpenter', 'Painter / पुट्टी', 'Tile & Marble Layer', 'Waterproofing Specialist', 'Site Supervisor'],
  },
  {
    id: 'engineering',
    catKey: 'electrician',
    hi: '⚡ इलेक्ट्रिकल, सोलर व HVAC',
    en: '⚡ Electrical, Solar & HVAC',
    roles: ['Solar PV Installer', 'Licensed Electrician', 'Plumber & Pipe Fitter', 'HVAC / AC Tech', 'Substation / DG Tech'],
  },
  {
    id: 'digital',
    catKey: 'digital',
    hi: '💻 IT, सॉफ्टवेयर व डिजिटल',
    en: '💻 IT & Digital Services',
    roles: ['Web / App Developer', 'UI/UX Designer', 'Video Editor / Reel Maker', 'Digital Marketer', 'Data / MIS Analyst', 'Telecaller / Support'],
  },
  {
    id: 'events',
    catKey: 'events',
    hi: '🎉 इवेंट, शादी व हॉस्पिटैलिटी',
    en: '🎉 Events & Weddings',
    roles: ['Event Coordinator', 'Stage & Pandal Decorator', 'Sound / DJ Technician', 'LED Lighting Crew', 'Photographer / Videographer'],
  },
  {
    id: 'industrial',
    catKey: 'welder',
    hi: '🏭 इंडस्ट्रियल व फैब्रिकेशन',
    en: '🏭 Industrial & Fabrication',
    roles: ['PEB / Welder Fitter', 'Fabrication Foreman', 'Plant Commissioning Tech', 'Safety Officer (EHS)'],
  },
  {
    id: 'managed',
    catKey: 'managed',
    hi: '🛡️ फैसिलिटी, सिक्योरिटी व लॉजिस्टिक्स',
    en: '🛡️ Facility, Security & Fleet',
    roles: ['Facility Supervisor', 'Security Guard', 'Housekeeping Crew', 'Delivery / Fleet Driver', 'Warehouse Loader'],
  },
  {
    id: 'infrastructure',
    catKey: 'infrastructure',
    hi: '🛣️ रोड, पाइपलाइन व इन्फ्रास्ट्रक्चर',
    en: '🛣️ Infrastructure & Pipelines',
    roles: ['Total Station Surveyor', 'Pipeline Fitter', 'Highway Supervisor', 'Heavy Machine Operator'],
  },
  {
    id: 'farm',
    catKey: 'farm',
    hi: '🌱 कृषि, ड्रिप व पॉलीहाउस',
    en: '🌱 Agriculture & Irrigation',
    roles: ['Drip Irrigation Tech', 'Polyhouse Installer', 'Solar Pump Tech', 'Agri Field Supervisor'],
  },
];

const QUICK_FORM_TEMPLATES: { id: string; labelHi: string; labelEn: string; fieldType: 'TEXT' | 'NUMBER' | 'SELECT'; options?: string[] }[] = [
  { id: 'exp', labelHi: 'कार्य अनुभव (साल)', labelEn: 'Work Experience (Years)', fieldType: 'NUMBER' },
  { id: 'cert', labelHi: 'प्रमाणपत्र / लाइसेंस (जैसे ToA / ITI / डिग्री)', labelEn: 'Certification / License No. (e.g. ToA / ITI)', fieldType: 'TEXT' },
  { id: 'tools', labelHi: 'क्या अपने औज़ार / लैपटॉप / बाइक उपलब्ध हैं?', labelEn: 'Own Tools / Laptop / Bike Available?', fieldType: 'SELECT', options: ['Yes / हाँ', 'No / नहीं'] },
  { id: 'districts', labelHi: 'आप किन जिलों / शहरों में काम कर सकते हैं?', labelEn: 'Preferred Cities / Districts', fieldType: 'TEXT' },
  { id: 'team', labelHi: 'आपके साथ कितने लोग काम करेंगे?', labelEn: 'Team Size Available', fieldType: 'NUMBER' },
  { id: 'start', labelHi: 'कब से काम शुरू कर सकते हैं?', labelEn: 'Earliest Joining Date', fieldType: 'TEXT' },
];

export const JobBidsModal: React.FC<JobBidsModalProps> = ({
  visible,
  onClose,
  currentLocation,
  currentUser,
  language = 'hi',
  initialTab = 'OPEN_JOBS',
  initialPostKind = 'TURNKEY_HIRING',
  canCreateJob = false,
  contractorProfile,
  specialistContractor,
  initialDomainFilter,
  onJobAwarded,
  onRequestLogin,
}) => {
  const { getModalStyles } = useResponsive();
  const { isDark, colors: themeColors } = useTheme();
  const { visibleTurnkeyCategories } = useCategoryVisibility();
  const activeTurnkeyDomains = useMemo(() => {
    const visibleDomainIds = new Set(visibleTurnkeyCategories.map((c) => c.id.replace(/^project_/, '')));
    return TURNKEY_VACANCY_DOMAINS.filter(
      (d) => visibleDomainIds.size === 0 || visibleDomainIds.has(d.id)
    );
  }, [visibleTurnkeyCategories]);
  const tr = (hi: string, en: string, hg: string) => pickLang(language, hi, en, hg);
  const { overlayStyle, containerStyle } = getModalStyles({ maxWidth: 880 });

  const isTurnkeyCreator = Boolean(
    canCreateJob &&
      (String(currentUser?.role || '').toUpperCase() === 'ADMIN' ||
        String(contractorProfile?.partnerTier || currentUser?.partnerTier || '').toUpperCase() === 'TURNKEY_CONTRACTOR' ||
        String(contractorProfile?.category || '').toLowerCase() === 'turnkey_builder' ||
        ['GIVER', 'BOTH'].includes(String(contractorProfile?.roleMode || currentUser?.roleMode || '').toUpperCase()))
  );

  const activeSpecialist = specialistContractor || (!isTurnkeyCreator ? contractorProfile : undefined);

  const resolveInitialDomain = useCallback(() => {
    const rawHints = [
      contractorProfile?.industry,
      contractorProfile?.category,
      contractorProfile?.mainCategory,
      contractorProfile?.subCategory,
      currentUser?.industry,
      currentUser?.subCategory,
      currentUser?.tradeOrShop,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (/audit|tpi|assess|survey|mystery|research|pmc/.test(rawHints)) return 'audit_research';
    if (/it|web|software|digital|marketing|design/.test(rawHints)) return 'digital';
    if (/solar|elec|power|ev|hvac|plumb/.test(rawHints)) return 'engineering';
    if (/event|wedding|decor|cater/.test(rawHints)) return 'events';
    if (/indus|peb|steel|factory|cold/.test(rawHints)) return 'industrial';
    if (/manag|facility|staff|security|logis/.test(rawHints)) return 'managed';
    if (/infra|road|water|bridge/.test(rawHints)) return 'infrastructure';
    if (/farm|agri|drip|poly/.test(rawHints)) return 'farm';
    return 'building';
  }, [contractorProfile, currentUser]);

  const [tab, setTab] = useState<OpenJobsTabType>(isTurnkeyCreator ? initialTab : 'OPEN_JOBS');
  const [openDomainFilter, setOpenDomainFilter] = useState<string>(
    initialDomainFilter || (activeSpecialist && !isTurnkeyCreator ? 'MATCHED' : 'ALL')
  );
  const [openJobs, setOpenJobs] = useState<JobPostItem[]>([]);
  const [myJobs, setMyJobs] = useState<JobPostItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create Requirement / Hiring Post State (Turnkey Dashboard Exclusive)
  const [selectedDomainId, setSelectedDomainId] = useState<string>(() => resolveInitialDomain());
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('mason');
  const [workVolume, setWorkVolume] = useState('');
  const [durationDays, setDurationDays] = useState('');
  const [workersNeeded, setWorkersNeeded] = useState('2');
  const [rateType, setRateType] = useState<'FIXED' | 'DAILY' | 'PER_UNIT' | 'MONTHLY'>('DAILY');
  const [budget, setBudget] = useState('');
  const [rateDisplay, setRateDisplay] = useState('');
  const [schedulePreference, setSchedulePreference] = useState('');
  const [materialNeeds, setMaterialNeeds] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  // Custom Requirement Form Builder State
  const [customFormFields, setCustomFormFields] = useState<JobCustomFormField[]>([]);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<'TEXT' | 'NUMBER' | 'SELECT'>('TEXT');
  const [newFieldRequired, setNewFieldRequired] = useState(true);

  // Inline Apply / Bid Drawer per Open Job
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [applyAmount, setApplyAmount] = useState('');
  const [applyDays, setApplyDays] = useState('5');
  const [applyNote, setApplyNote] = useState('');
  const [applyAnswers, setApplyAnswers] = useState<Record<string, string>>({});
  const [sendingApply, setSendingApply] = useState(false);

  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const loadJobsData = useCallback(async () => {
    setLoading(true);
    try {
      const hasAuth = Boolean(ApiService.getAuthToken());
      const [publicRes, mineRes] = await Promise.all([
        ApiService.getJobs({ mine: false }),
        hasAuth ? ApiService.getJobs({ mine: true }) : Promise.resolve(null),
      ]);
      if (publicRes?.success && Array.isArray(publicRes.data)) {
        setOpenJobs(publicRes.data);
      }
      if (mineRes?.success && Array.isArray(mineRes.data)) {
        setMyJobs(mineRes.data);
      } else if (!hasAuth) {
        setMyJobs([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setTab(isTurnkeyCreator ? initialTab : 'OPEN_JOBS');
      setOpenDomainFilter(initialDomainFilter || (activeSpecialist && !isTurnkeyCreator ? 'MATCHED' : 'ALL'));
      const domId = resolveInitialDomain();
      setSelectedDomainId(domId);
      const matchedDom = activeTurnkeyDomains.find((d) => d.id === domId) || TURNKEY_VACANCY_DOMAINS.find((d) => d.id === domId);
      if (matchedDom) setCategory(matchedDom.catKey);
      void loadJobsData();
    });
    const unsubBack = pushBackHandler(
      'job_bids',
      () => {
        onCloseRef.current();
        return true;
      },
      'jobs'
    );
    return () => {
      cancelled = true;
      if (typeof unsubBack === 'function') unsubBack();
    };
  }, [visible, initialTab, initialPostKind, initialDomainFilter, activeSpecialist, isTurnkeyCreator, resolveInitialDomain, loadJobsData, activeTurnkeyDomains]);

  const handleAddPhoto = async () => {
    const picked = await pickImageFromGallery();
    if (!picked) return;
    if (!ApiService.getAuthToken()) {
      showAppAlert(tr('लॉगिन आवश्यक', 'Login Required', 'Login Required'), tr('फोटो अपलोड करने के लिए कृपया लॉगिन करें।', 'Please login to upload a site photo.', 'Photo upload ke liye login karein.'));
      return;
    }
    const up = await ApiService.uploadFile(picked.base64 || picked.uri, picked.name, 'booking', true, 'job_post');
    if (up?.success && up.fullUrl) {
      setPhotos((prev) => [...prev, up.fullUrl]);
    } else {
      showAppAlert(tr('अपलोड त्रुटि', 'Upload Error', 'Upload Error'), up?.error || tr('फोटो अपलोड नहीं हो सकी।', 'Could not upload photo.', 'Photo upload nahi hui.'));
    }
  };

  const addCustomField = (
    labelText: string,
    fieldType: 'TEXT' | 'NUMBER' | 'SELECT',
    required: boolean,
    options?: string[]
  ) => {
    const clean = labelText.trim();
    if (!clean) return;
    if (customFormFields.length >= 10) {
      showAppToast(tr('सीमा पूर्ण', 'Limit Reached', 'Max 10 Questions'), tr('अधिकतम 10 प्रश्न जोड़ सकते हैं।', 'You can add up to 10 form questions.', 'Max 10 questions allowed.'), 'info');
      return;
    }
    setCustomFormFields((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${prev.length + 1}`,
        label: clean,
        fieldType,
        required,
        options: options || (fieldType === 'SELECT' ? ['Yes / हाँ', 'No / नहीं'] : []),
      },
    ]);
  };

  const handleCreateJob = async () => {
    if (!ApiService.getAuthToken()) {
      showAppAlert(
        tr('🔒 लॉगिन आवश्यक', 'Login Required', 'Login Required'),
        tr('जॉब या हायरिंग पोस्ट करने के लिए कृपया लॉगिन करें।', 'Please login first to publish a hiring or project post.', 'Post karne ke liye login karein.'),
        [
          { text: tr('लॉगिन करें', 'Login', 'Login'), onPress: () => { onClose(); onRequestLogin?.(); } },
          { text: tr('बंद करें', 'Close', 'Close'), style: 'cancel' },
        ]
      );
      return;
    }
    if (title.trim().length < 3) {
      showAppAlert(
        tr('शीर्षक आवश्यक', 'Valid Title Required', 'Title Required'),
        tr('कृपया कम से कम 3 अक्षरों का स्पष्ट जॉब/प्रोजेक्ट शीर्षक लिखें।', 'Please enter a clear job title (min 3 characters).', 'Kam se kam 3 letters ka clear job title likhein.')
      );
      return;
    }
    const rawNum = budget.trim().replace(/[^0-9]/g, '');
    if (budget.trim() && (!rawNum || Number(rawNum) <= 0)) {
      showAppAlert(
        tr('अमान्य बजट', 'Invalid Budget', 'Invalid Budget'),
        tr('कृपया वैध धनात्मक बजट (₹ > 0) दर्ज करें या खाली छोड़ें।', 'Enter a valid positive budget (> 0) or leave blank.', 'Valid budget (> 0) daalein.')
      );
      return;
    }
    setSubmitting(true);
    try {
      const cityPart = String(currentLocation || 'भोपाल').split(',')[0].trim();
      const numericBudget = budget.trim() ? Number(budget.replace(/[^0-9]/g, '')) : null;
      const res = await ApiService.createJobPost({
        title: title.trim(),
        category,
        projectDomainId: selectedDomainId,
        requiredSkills,
        city: cityPart,
        locality: currentLocation,
        postKind: initialPostKind || 'TURNKEY_HIRING',
        posterCompany: contractorProfile?.name || currentUser?.tradeOrShop || currentUser?.name || '',
        workVolume: workVolume.trim(),
        durationDays: durationDays.trim() ? Number(durationDays.replace(/[^0-9]/g, '')) : null,
        workersNeeded: Math.max(1, Number(workersNeeded.replace(/[^0-9]/g, '')) || 1),
        rateType,
        rateDisplay:
          rateDisplay.trim() ||
          (numericBudget
            ? `₹${numericBudget.toLocaleString('en-IN')}${
                rateType === 'DAILY'
                  ? '/day'
                  : rateType === 'PER_UNIT'
                  ? '/unit'
                  : rateType === 'MONTHLY'
                  ? '/month'
                  : ' Fixed'
              }`
            : ''),
        budget: numericBudget,
        schedulePreference: schedulePreference.trim(),
        measurements: workVolume.trim(),
        materialNeeds: materialNeeds.trim(),
        description: description.trim(),
        photos,
        customFormFields,
      });
      if (res?.success && res.job) {
        setMyJobs((prev) => [res.job, ...prev]);
        setTitle('');
        setRequiredSkills([]);
        setWorkVolume('');
        setDurationDays('');
        setWorkersNeeded('2');
        setBudget('');
        setRateDisplay('');
        setSchedulePreference('');
        setMaterialNeeds('');
        setDescription('');
        setPhotos([]);
        setCustomFormFields([]);
        setTab('MY_POSTS');
        showAppToast(
          tr('📝 पोस्ट Admin समीक्षा के लिए भेजा गया!', 'Submitted for Admin Approval!', 'Admin Approval Ke Liye Bheja!'),
          tr(
            'Admin Dashboard से स्वीकृत होते ही यह SETU Open Jobs में लाइव दिखने लगेगा।',
            'Once approved in Admin Dashboard, it goes live inside SETU Open Jobs.',
            'Admin approve karte hi yeh SETU Open Jobs me live ho jayega.'
          ),
          'success'
        );
      } else {
        showAppAlert(tr('त्रुटि', 'Error', 'Error'), res?.error || tr('कार्य पोस्ट नहीं हो सका।', 'Could not post job.', 'Post nahi ho saka.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitApplication = async (job: JobPostItem) => {
    if (!ApiService.getAuthToken()) {
      showAppAlert(
        tr('🔒 लॉगिन आवश्यक', 'Login Required', 'Login Required'),
        tr('आवेदन या कोटेशन भेजने के लिए कृपया लॉगिन करें।', 'Please login to submit your application or quote.', 'Apply karne ke liye login karein.'),
        [
          { text: tr('लॉगिन करें', 'Login', 'Login'), onPress: () => { onClose(); onRequestLogin?.(); } },
          { text: tr('बंद करें', 'Close', 'Close'), style: 'cancel' },
        ]
      );
      return;
    }
    const amt = Number(applyAmount.replace(/[^0-9]/g, '')) || Number(job.budget) || 0;
    if (amt <= 0) {
      showAppAlert(tr('दर / राशि आवश्यक', 'Rate Required', 'Rate Required'), tr('कृपया अपनी अपेक्षित दर या बोली राशि (₹) दर्ज करें।', 'Please enter your rate or bid amount (₹).', 'Apni rate / bid ₹ dalein.'));
      return;
    }
    for (const qf of job.customFormFields || []) {
      if (qf.required && !String(applyAnswers[qf.label] || '').trim()) {
        showAppAlert(
          tr('अनिवार्य प्रश्न', 'Required Question', 'Required Field'),
          tr(`कृपया "${qf.label}" का उत्तर भरें।`, `Please answer "${qf.label}".`, `"${qf.label}" bharna zaroori hai.`)
        );
        return;
      }
    }
    setSendingApply(true);
    try {
      const res = await ApiService.submitJobBid(job.id, {
        amount: amt,
        estimatedDays: Math.max(1, Number(applyDays.replace(/[^0-9]/g, '')) || Number(job.durationDays) || 3),
        scopeSummary: applyNote.trim() || tr('अनुभवी कार्य — तुरंत उपलब्ध', 'Experienced & ready to start', 'Ready to start'),
        contractorName: currentUser?.tradeOrShop || currentUser?.name || 'SETU Applicant',
        unitType: job.rateType || 'package',
        applicantAnswers: applyAnswers,
      });
      if (res?.success) {
        setApplyingJobId(null);
        setApplyAnswers({});
        setApplyNote('');
        await loadJobsData();
        showAppToast(
          tr('✅ आवेदन भेजा गया!', '✅ Application Submitted!', '✅ Application Sent!'),
          tr('आपका फॉर्म व कोटेशन पोस्टर को भेज दिया गया है।', 'Your answers and quote have been sent to the poster.', 'Aapka form aur quote pahunch gaya hai.'),
          'success'
        );
      } else {
        showAppAlert(tr('विफल', 'Failed', 'Failed'), res?.error || tr('आवेदन भेजा नहीं जा सका।', 'Could not submit application.', 'Submit nahi ho saka.'));
      }
    } finally {
      setSendingApply(false);
    }
  };

  const handleBidAction = async (
    jobId: string,
    bidId: string,
    action: 'ASK_QUESTION' | 'SHORTLIST' | 'REJECT' | 'ACCEPT'
  ) => {
    const qText = questionDrafts[bidId]?.trim() || '';
    if (action === 'ASK_QUESTION' && !qText) {
      showAppAlert(tr('सवाल लिखें', 'Enter Question', 'Enter Question'), tr('कृपया पहले प्रश्न लिखें।', 'Please type a question first.', 'Pehle sawal likhein.'));
      return;
    }
    const res = await ApiService.actOnJobBid(jobId, bidId, action, qText);
    if (res?.success) {
      if (action === 'ASK_QUESTION') {
        setQuestionDrafts((prev) => ({ ...prev, [bidId]: '' }));
      }
      await loadJobsData();
      if (action === 'ACCEPT') {
        onJobAwarded?.();
        showAppAlert(
          tr('✅ चयन पक्का & बुकिंग बनी!', '✅ Hired / Awarded!', '✅ Bid Awarded!'),
          tr('चयनित पार्टनर/आवेदक की बुकिंग आपकी "मेरी बुकिंग" सूची में जुड़ गई है।', 'Booking has been created cleanly in My Bookings.', 'Booking My Bookings me save ho gayi.')
        );
      } else {
        showAppToast(tr('अपडेट हुआ', 'Updated', 'Updated'), action, 'info');
      }
    } else {
      showAppAlert(tr('विफल', 'Error', 'Error'), res?.error || tr('कार्रवाई पूरी नहीं हो सकी।', 'Action failed.', 'Failed.'));
    }
  };

  const visibleOpenJobs = openJobs
    .filter((j) => {
      if (openDomainFilter === 'MATCHED') {
        return activeSpecialist ? doesJobMatchSpecialist(j, activeSpecialist) : true;
      }
      if (openDomainFilter === 'ALL') return true;
      const domId = String(j.projectDomainId || '').toLowerCase();
      const cat = String(j.category || '').toLowerCase();
      const txt = `${j.title || ''} ${j.posterCompany || ''} ${(j.requiredSkills || []).join(' ')}`.toLowerCase();
      if (openDomainFilter === 'audit_research') {
        return domId === 'audit_research' || cat === 'audit_research' || /audit|assessor|survey|mystery|tpi|kyc/.test(txt);
      }
      if (openDomainFilter === 'building') {
        return domId === 'building' || ['mason', 'carpenter', 'painter', 'tiling'].includes(cat);
      }
      if (openDomainFilter === 'engineering') {
        return domId === 'engineering' || ['electrician', 'plumber', 'solar', 'ac'].includes(cat);
      }
      if (openDomainFilter === 'digital') {
        return domId === 'digital' || cat === 'digital' || /web|app|developer|video|design|it/.test(txt);
      }
      if (openDomainFilter === 'events') {
        return domId === 'events' || domId === 'managed' || ['events', 'managed'].includes(cat);
      }
      return domId === openDomainFilter || cat === openDomainFilter;
    })
    .sort((a, b) => {
      if (!activeSpecialist) return 0;
      const aMatch = doesJobMatchSpecialist(a, activeSpecialist) ? 1 : 0;
      const bMatch = doesJobMatchSpecialist(b, activeSpecialist) ? 1 : 0;
      return bMatch - aMatch;
    });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.overlay, overlayStyle]}
        onPress={(e) => {
          if (Platform.OS !== 'web' || e.target === e.currentTarget) onClose();
        }}
      >
        <View
          style={[
            styles.card,
            containerStyle,
            { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, borderWidth: 1 },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { backgroundColor: themeColors.surfaceAlt, borderBottomColor: themeColors.cardBorder }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: themeColors.text }]}>
                💼 {isTurnkeyCreator
                  ? tr('टर्नकी जॉब पोर्टल व कस्टम फॉर्म बिल्डर', 'Turnkey Vacancy & Custom Form Hub', 'Turnkey Vacancy & Form Builder')
                  : tr('SETU ओपन जॉब्स व कंपनी रिक्तियाँ (Apply Now)', 'SETU Jobs & Turnkey Company Vacancies', 'SETU Jobs & Vacancies')}
              </Text>
              <Text style={[styles.subtitle, { color: themeColors.textMuted }]}>
                {isTurnkeyCreator
                  ? tr(
                      'अपनी कंपनी की श्रेणी में वैकेंसी निकालें, कस्टम सवाल जोड़ें और आवेदनों की जांच करें',
                      'Publish category-matched vacancies with custom applicant forms & review candidates',
                      'Apni category me vacancy aur custom form banakar candidates hire karein'
                    )
                  : tr(
                      'पंजीकृत टर्नकी कंपनियों व एजेंसियों की लाइव वैकेंसी देखें और सीधे फॉर्म भरकर आवेदन करें',
                      'Browse Admin-approved vacancies from registered Turnkey Companies & apply cleanly',
                      'Registered Turnkey companies ki verified jobs me direct apply karein'
                    )}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 6 }} accessibilityLabel="Close Open Jobs">
              <SetuIcon name="x" size={20} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          {/* Systematic Role-Aware Tabs (Create + My Posts ONLY for Turnkey Partners) */}
          <View style={[styles.tabs, { borderBottomColor: themeColors.cardBorder }]}>
            {(isTurnkeyCreator
              ? [
                  {
                    id: 'OPEN_JOBS' as const,
                    label: tr(`💼 ओपन जॉब्स (${openJobs.length})`, `💼 Live Jobs (${openJobs.length})`, `💼 Live Jobs (${openJobs.length})`),
                  },
                  {
                    id: 'CREATE' as const,
                    label: tr('📝 वैकेंसी व फॉर्म बनाएं', '📝 Post Job + Form', '📝 Post Vacancy + Form'),
                  },
                  {
                    id: 'MY_POSTS' as const,
                    label: tr(`📋 मेरे पोस्ट (${myJobs.length})`, `📋 My Posts (${myJobs.length})`, `📋 My Posts (${myJobs.length})`),
                  },
                ]
              : [
                  {
                    id: 'OPEN_JOBS' as const,
                    label: tr(`💼 सभी लाइव जॉब्स व वैकेंसी (${openJobs.length})`, `💼 Live Company Vacancies (${openJobs.length})`, `💼 Live Company Jobs (${openJobs.length})`),
                  },
                ]
            ).map((tOpt) => {
              const active = tab === tOpt.id;
              return (
                <TouchableOpacity
                  key={tOpt.id}
                  style={[
                    styles.tabBtn,
                    active && {
                      borderBottomWidth: 3,
                      borderBottomColor: themeColors.goldCta,
                      backgroundColor: isDark ? 'rgba(250, 204, 21, 0.12)' : '#FEFCE8',
                    },
                  ]}
                  onPress={() => setTab(tOpt.id)}
                >
                  <Text style={[styles.tabText, { color: active ? themeColors.text : themeColors.textMuted }, active && { fontWeight: '900' }]}>
                    {tOpt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 12 }}>
            {/* TAB 1: SETU OPEN JOBS BOARD */}
            {tab === 'OPEN_JOBS' && (
              <>
                {!isTurnkeyCreator && (
                  <View
                    style={{
                      backgroundColor: isDark ? 'rgba(124, 58, 237, 0.16)' : '#F5F3FF',
                      borderWidth: 1,
                      borderColor: isDark ? 'rgba(167, 139, 250, 0.35)' : '#DDD6FE',
                      borderRadius: 12,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '900', color: isDark ? '#EDE9FE' : '#5B21B6' }}>
                      💼 {tr(
                        'कारीगर व विशेषज्ञ जॉब गाइड (आसान हिंदी निर्देश):',
                        'Skilled Karigar & Specialist Job Guide:',
                        'Karigar & Specialist Job Guide:'
                      )}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: isDark ? '#DDD6FE' : '#4C1D95', lineHeight: 17 }}>
                      {tr(
                        '1️⃣ ऊपर "🎯 मेरे कौशल से मैच" चुनें — यहाँ वही काम दिखते हैं जो आपकी स्किल व श्रेणी से जुड़ते हैं।\n2️⃣ किसी भी पोस्ट पर "आवेदन करें (Apply)" दबाकर अपनी दर व अनुभव भरें — कंपनी आपसे सीधे संपर्क करेगी।',
                        '1️⃣ Select "Matched to My Skills" to view vacancies tailored to your trade & tags.\n2️⃣ Tap Apply on any post to submit your rate and answers directly to the hiring Turnkey Company.',
                        '1️⃣ "Matched to My Skills" chunein.\n2️⃣ Kisi bhi post par Apply dabakar apni rate aur sawalon ka jawab bhejein.'
                      )}
                    </Text>
                  </View>
                )}

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingVertical: 2 }}>
                  {([
                    ...(activeSpecialist
                      ? [{ id: 'MATCHED', label: tr('🎯 मेरे कौशल से मैच', '🎯 Matched to My Skills', '🎯 Skill Matched') }]
                      : []),
                    { id: 'ALL', label: tr('सभी श्रेणियाँ', 'All Categories', 'All Jobs') },
                    { id: 'audit_research', label: tr('📋 ऑडिट व असेसर', '📋 Audit & Assessor', '📋 Audit / Assessor') },
                    { id: 'building', label: tr('🏗️ निर्माण व कारीगर', '🏗️ Building & Civil', '🏗️ Building / Civil') },
                    { id: 'engineering', label: tr('⚡ सोलर / बिजली / AC', '⚡ Solar & Electrical', '⚡ Solar / Elec') },
                    { id: 'digital', label: tr('💻 IT व डिजिटल', '💻 IT & Digital', '💻 IT & Digital') },
                    { id: 'events', label: tr('🎉 इवेंट व फैसिलिटी', '🎉 Events & Facility', '🎉 Events / Staff') },
                  ]).map((f) => {
                    const act = openDomainFilter === f.id;
                    return (
                      <TouchableOpacity
                        key={f.id}
                        onPress={() => setOpenDomainFilter(f.id)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 999,
                          backgroundColor: act ? '#0F172A' : themeColors.surfaceAlt,
                          borderWidth: 1,
                          borderColor: act ? '#0F172A' : themeColors.cardBorder,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: act ? '#FFFFFF' : themeColors.text }}>
                          {f.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {loading ? (
                  <ActivityIndicator size="large" color={themeColors.goldCta} style={{ marginVertical: 28 }} />
                ) : visibleOpenJobs.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <SetuIcon name="briefcase" size={32} color={themeColors.textMuted} />
                    <Text style={[styles.emptyTitle, { color: themeColors.text }]}>
                      {tr('इस श्रेणी में अभी कोई लाइव वैकेंसी नहीं है', 'No live company vacancies in this category yet', 'Abhi koi approved vacancy nahi hai')}
                    </Text>
                    <Text style={{ fontSize: 12, color: themeColors.textMuted, textAlign: 'center', marginTop: 4 }}>
                      {tr(
                        'जैसे ही टर्नकी कंपनियाँ नई भर्ती पोस्ट करेंगी और Admin अनुमोदित करेगा, वे तुरंत यहाँ दिखेंगी।',
                        'New Turnkey Company vacancies appear here immediately after Admin approval.',
                        'Turnkey companies ke post Admin approve hote hi yahan dikhenge.'
                      )}
                    </Text>
                    {isTurnkeyCreator && (
                      <TouchableOpacity
                        style={[styles.submitBtn, { backgroundColor: themeColors.goldCta, marginTop: 10 }]}
                        onPress={() => setTab('CREATE')}
                      >
                        <Text style={[styles.submitBtnText, { color: themeColors.goldCtaText }]}>
                          + {tr('अपनी कंपनी की वैकेंसी पोस्ट करें', 'Post Company Vacancy + Form', 'Company Vacancy Post Karein')}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ) : (
                  visibleOpenJobs.map((job) => {
                    const isTurnkeyHiring = job.postKind === 'TURNKEY_HIRING';
                    const isApplyingHere = applyingJobId === job.id;
                    const customFields = Array.isArray(job.customFormFields) ? job.customFormFields : [];
                    const isSkillMatch = Boolean(activeSpecialist && doesJobMatchSpecialist(job, activeSpecialist));
                    return (
                      <View
                        key={job.id}
                        style={[
                          styles.jobCard,
                          {
                            backgroundColor: themeColors.surfaceAlt,
                            borderColor: isSkillMatch ? '#16A34A' : themeColors.cardBorder,
                            borderWidth: isSkillMatch ? 1.5 : 1,
                          },
                        ]}
                      >
                        <View style={styles.jobHeader}>
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                              <View
                                style={{
                                  paddingHorizontal: 8,
                                  paddingVertical: 3,
                                  borderRadius: 6,
                                  backgroundColor: isTurnkeyHiring ? '#7C3AED' : '#2563EB',
                                }}
                              >
                                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                                  {isTurnkeyHiring
                                    ? tr('🏢 टर्नकी हायरिंग', '🏢 Turnkey Hiring', '🏢 Turnkey Hiring')
                                    : tr('🏠 ग्राहक कार्य', '🏠 Client Contract', '🏠 Client Work')}
                                </Text>
                              </View>
                              {isSkillMatch && (
                                <View style={{ backgroundColor: isDark ? 'rgba(22,163,74,0.22)' : '#DCFCE7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#15803D' }}>
                                    🎯 {tr('आपके कौशल से मैच', 'Skill Matched', 'Skill Match')}
                                  </Text>
                                </View>
                              )}
                              {customFields.length > 0 && (
                                <View style={{ backgroundColor: isDark ? 'rgba(59,130,246,0.2)' : '#EFF6FF', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                                  <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>
                                    📝 {customFields.length} {tr('फॉर्म प्रश्न', 'Form Qs', 'Form Qs')}
                                  </Text>
                                </View>
                              )}
                            </View>
                            <Text style={[styles.jobTitle, { color: themeColors.text }]}>{job.title}</Text>
                            <Text style={[styles.jobMeta, { color: themeColors.textMuted }]}>
                              👤 {job.posterCompany || job.customerName} • 📍 {job.locality || job.city}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 14, fontWeight: '900', color: themeColors.verified }}>
                            {job.rateDisplay || (job.budget ? `₹${job.budget.toLocaleString('en-IN')}` : tr('चर्चा योग्य', 'Negotiable', 'Negotiable'))}
                          </Text>
                        </View>

                        {/* Structured Metrics Chips: Kitna Kaam, Kitne Din, Kitne Log */}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          {Boolean(job.workVolume || job.measurements) && (
                            <View style={[styles.metricBadge, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.text }}>
                                📐 {tr('कितना काम:', 'Work:', 'Kaam:')} {job.workVolume || job.measurements}
                              </Text>
                            </View>
                          )}
                          {Boolean(job.durationDays) && (
                            <View style={[styles.metricBadge, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.text }}>
                                📅 {job.durationDays} {tr('दिन', 'Days', 'Din')}
                              </Text>
                            </View>
                          )}
                          {Boolean(job.workersNeeded && job.workersNeeded > 1) && (
                            <View style={[styles.metricBadge, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.text }}>
                                👥 {job.workersNeeded} {tr('पद / लोग', 'Needed', 'Workers Chahiye')}
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Required Specialist Roles / Multi-Skills Chips */}
                        {Array.isArray(job.requiredSkills) && job.requiredSkills.length > 0 && (
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                            {job.requiredSkills.map((sk, idx) => (
                              <View
                                key={`${sk}_${idx}`}
                                style={{
                                  backgroundColor: isDark ? 'rgba(250,204,21,0.16)' : '#FEF9C3',
                                  borderColor: isDark ? 'rgba(250,204,21,0.35)' : '#FDE047',
                                  borderWidth: 1,
                                  paddingHorizontal: 7,
                                  paddingVertical: 2,
                                  borderRadius: 999,
                                }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '800', color: isDark ? '#FACC15' : '#854D0E' }}>
                                  ✦ {sk}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}

                        {Boolean(job.description) && (
                          <Text style={[styles.jobDesc, { color: themeColors.textSecondary }]}>{job.description}</Text>
                        )}

                        {!isApplyingHere ? (
                          <TouchableOpacity
                            style={[
                              styles.submitBtn,
                              { backgroundColor: themeColors.goldCta, marginTop: 10, paddingVertical: 10 },
                            ]}
                            onPress={() => {
                              setApplyingJobId(job.id);
                              setApplyAmount(job.budget ? String(job.budget) : '');
                              setApplyDays(job.durationDays ? String(job.durationDays) : '5');
                              setApplyAnswers({});
                            }}
                          >
                            <Text style={[styles.submitBtnText, { color: themeColors.goldCtaText, fontSize: 13 }]}>
                              {customFields.length > 0
                                ? tr('📝 फॉर्म भरें व आवेदन/बोली भेजें', '📝 Fill Form & Apply / Bid', '📝 Form Bharein & Apply Karein')
                                : tr('📨 आवेदन / कोटेशन भेजें', '📨 Apply / Send Quote', '📨 Apply / Quote Bhejein')}
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <View
                            style={{
                              marginTop: 10,
                              padding: 12,
                              borderRadius: 12,
                              backgroundColor: themeColors.surface,
                              borderWidth: 1,
                              borderColor: themeColors.goldCta,
                              gap: 8,
                            }}
                          >
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Text style={{ fontSize: 13, fontWeight: '900', color: themeColors.text }}>
                                📝 {tr('आवेदन व रिक्वायरमेंट फॉर्म', 'Application & Custom Form', 'Application Form')}
                              </Text>
                              <TouchableOpacity onPress={() => setApplyingJobId(null)}>
                                <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.danger }}>
                                  {tr('रद्द करें', 'Cancel', 'Cancel')}
                                </Text>
                              </TouchableOpacity>
                            </View>

                            {customFields.map((qf) => (
                              <View key={qf.id} style={{ gap: 4 }}>
                                <Text style={[styles.label, { color: themeColors.text }]}>
                                  {qf.label} {qf.required ? <Text style={{ color: themeColors.danger }}>*</Text> : null}
                                </Text>
                                {qf.fieldType === 'SELECT' && Array.isArray(qf.options) && qf.options.length > 0 ? (
                                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                                    {qf.options.map((opt) => {
                                      const picked = applyAnswers[qf.label] === opt;
                                      return (
                                        <TouchableOpacity
                                          key={opt}
                                          onPress={() => setApplyAnswers((p) => ({ ...p, [qf.label]: opt }))}
                                          style={{
                                            paddingHorizontal: 10,
                                            paddingVertical: 6,
                                            borderRadius: 8,
                                            backgroundColor: picked ? '#2563EB' : themeColors.surfaceAlt,
                                            borderWidth: 1,
                                            borderColor: picked ? '#2563EB' : themeColors.cardBorder,
                                          }}
                                        >
                                          <Text style={{ fontSize: 12, fontWeight: '700', color: picked ? '#FFFFFF' : themeColors.text }}>
                                            {opt}
                                          </Text>
                                        </TouchableOpacity>
                                      );
                                    })}
                                  </View>
                                ) : (
                                  <TextInput
                                    style={[
                                      styles.input,
                                      { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
                                    ]}
                                    keyboardType={qf.fieldType === 'NUMBER' ? 'numeric' : 'default'}
                                    value={applyAnswers[qf.label] || ''}
                                    onChangeText={(v) => setApplyAnswers((p) => ({ ...p, [qf.label]: v }))}
                                    placeholder={tr('उत्तर लिखें...', 'Enter answer...', 'Answer likhein...')}
                                    placeholderTextColor={themeColors.textMuted}
                                  />
                                )}
                              </View>
                            ))}

                            <View style={styles.twoCol}>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.label, { color: themeColors.text }]}>
                                  {tr('आपकी दर / बोली (₹) *', 'Your Rate / Quote (₹) *', 'Aapki Rate (₹) *')}
                                </Text>
                                <TextInput
                                  style={[
                                    styles.input,
                                    { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
                                  ]}
                                  keyboardType="numeric"
                                  value={applyAmount}
                                  onChangeText={setApplyAmount}
                                  placeholder="800"
                                  placeholderTextColor={themeColors.textMuted}
                                />
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.label, { color: themeColors.text }]}>
                                  {tr('कितने दिन?', 'Days Needed', 'Kitne Din?')}
                                </Text>
                                <TextInput
                                  style={[
                                    styles.input,
                                    { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
                                  ]}
                                  keyboardType="numeric"
                                  value={applyDays}
                                  onChangeText={setApplyDays}
                                  placeholder="5"
                                  placeholderTextColor={themeColors.textMuted}
                                />
                              </View>
                            </View>

                            <TextInput
                              style={[
                                styles.input,
                                { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text },
                              ]}
                              value={applyNote}
                              onChangeText={setApplyNote}
                              placeholder={tr('अपना अनुभव या काम का संक्षिप्त विवरण...', 'Short note on your experience or team...', 'Experience likhein...')}
                              placeholderTextColor={themeColors.textMuted}
                            />

                            <TouchableOpacity
                              style={[styles.submitBtn, { backgroundColor: '#16A34A' }, sendingApply && { opacity: 0.65 }]}
                              disabled={sendingApply}
                              onPress={() => void handleSubmitApplication(job)}
                            >
                              {sendingApply ? (
                                <ActivityIndicator color="#FFFFFF" />
                              ) : (
                                <Text style={styles.submitBtnText}>
                                  ✓ {tr('आवेदन व कोटेशन सबमिट करें', 'Submit Application', 'Application Bhejein')}
                                </Text>
                              )}
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </>
            )}

            {/* TAB 2: CREATE VACANCY + CUSTOM FORM BUILDER (TURNKEY DASHBOARD EXCLUSIVE) */}
            {tab === 'CREATE' && isTurnkeyCreator && (
              <View style={styles.formCard}>
                {/* 1. Company Domain Selection */}
                <Text style={[styles.label, { color: themeColors.text }]}>
                  1. {tr('कंपनी की मुख्य कार्य श्रेणी (Domain / Category)', 'Select Job Category / Domain', 'Category / Domain Chunein')}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
                  {(activeTurnkeyDomains.length > 0 ? activeTurnkeyDomains : TURNKEY_VACANCY_DOMAINS).map((dom) => {
                    const active = selectedDomainId === dom.id;
                    return (
                      <TouchableOpacity
                        key={dom.id}
                        style={[
                          styles.catChip,
                          { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                          active && { backgroundColor: '#6D28D9', borderColor: '#6D28D9' },
                        ]}
                        onPress={() => {
                          setSelectedDomainId(dom.id);
                          setCategory(dom.catKey);
                        }}
                      >
                        <Text style={[styles.catChipText, { color: active ? '#FFFFFF' : themeColors.text }]}>
                          {language === 'en' ? dom.en : dom.hi}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* 2. Dynamic Role & Multi-Skill Presets for Chosen Domain */}
                {(() => {
                  const activeDom =
                    activeTurnkeyDomains.find((d) => d.id === selectedDomainId) ||
                    activeTurnkeyDomains[0] ||
                    TURNKEY_VACANCY_DOMAINS.find((d) => d.id === selectedDomainId) ||
                    TURNKEY_VACANCY_DOMAINS[0];
                  return (
                    <View style={{ gap: 6 }}>
                      <Text style={[styles.label, { color: themeColors.text }]}>
                        2. {tr('कौन-कौन से विशेषज्ञ / पद चाहिए? (Multiple Choice)', 'Select Roles / Skills Needed (Multi-Choice)', 'Kaunse Specialist Chahiye? (Multiple)')}
                      </Text>
                      <View style={styles.chipGrid}>
                        {activeDom.roles.map((roleOpt) => {
                          const picked = requiredSkills.includes(roleOpt);
                          return (
                            <TouchableOpacity
                              key={roleOpt}
                              style={[
                                styles.catChip,
                                { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                                picked && { backgroundColor: '#EAB308', borderColor: '#EAB308' },
                              ]}
                              onPress={() => {
                                setRequiredSkills((prev) =>
                                  prev.includes(roleOpt) ? prev.filter((x) => x !== roleOpt) : [...prev, roleOpt]
                                );
                                if (!title.trim()) {
                                  setTitle(
                                    language === 'en'
                                      ? `Hiring: ${roleOpt}`
                                      : `आवश्यकता: ${roleOpt}`
                                  );
                                }
                              }}
                            >
                              <Text style={[styles.catChipText, { color: picked ? '#111827' : themeColors.text }]}>
                                {picked ? '✓ ' : '+ '}{roleOpt}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  );
                })()}

                <Text style={[styles.label, { color: themeColors.text }]}>
                  3. {tr('वैकेंसी / कार्य का शीर्षक *', 'Vacancy / Project Title *', 'Vacancy Title *')}
                </Text>
                <TextInput
                  style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                  value={title}
                  onChangeText={setTitle}
                  placeholder={
                    selectedDomainId === 'audit_research'
                      ? tr('जैसे: 15 जिलों में Skill Center ऑडिट के लिए 10 ToA असेसर चाहिए', 'e.g. Hiring 10 Certified Assessors for District Audits', 'e.g. Audit drive ke liye 10 Assessors chahiye')
                      : tr('जैसे: 3 मंजिला प्रोजेक्ट के लिए साइट इंजीनियर व 4 राजमिस्त्री चाहिए', 'e.g. Need Site Engineer & 4 Masons for Turnkey Site', 'e.g. Site Engineer aur 4 Mistri chahiye')
                  }
                  placeholderTextColor={themeColors.textMuted}
                />

                {/* Kitna Kaam, Kitne Din, Kitne Log */}
                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {tr('कितना काम है? (Size/Qty)', 'Work Quantity / Size', 'Kitna Kaam Hai?')}
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      value={workVolume}
                      onChangeText={setWorkVolume}
                      placeholder={tr('जैसे: 2000 sq.ft / 3 कमरा', 'e.g. 2,000 sq.ft', 'e.g. 2000 sq.ft')}
                      placeholderTextColor={themeColors.textMuted}
                    />
                  </View>
                  <View style={{ width: 92 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {tr('कितने दिन?', 'Days', 'Kitne Din?')}
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      value={durationDays}
                      onChangeText={setDurationDays}
                      keyboardType="numeric"
                      placeholder="15"
                      placeholderTextColor={themeColors.textMuted}
                    />
                  </View>
                  <View style={{ width: 88 }}>
                    <Text style={[styles.label, { color: themeColors.text }]}>
                      {tr('कितने लोग?', 'Vacancies', 'Vacancies')}
                    </Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      value={workersNeeded}
                      onChangeText={setWorkersNeeded}
                      keyboardType="numeric"
                      placeholder="2"
                      placeholderTextColor={themeColors.textMuted}
                    />
                  </View>
                </View>

                {/* Kitne Rs Se Hai + Unit */}
                <Text style={[styles.label, { color: themeColors.text }]}>
                  {tr('कितने ₹ से है? (Pay Rate / Budget)', 'Pay Rate / Budget (₹)', 'Kitne ₹ Se Hai?')}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                  {([
                    { id: 'DAILY' as const, label: tr('प्रति दिन ₹/day', 'Daily ₹/day', '₹/day') },
                    { id: 'PER_UNIT' as const, label: tr('प्रति ऑडिट / यूनिट', 'Per Audit / Unit', 'Per Audit / Unit') },
                    { id: 'MONTHLY' as const, label: tr('मासिक वेतन ₹/mo', 'Monthly ₹/mo', 'Monthly ₹') },
                    { id: 'FIXED' as const, label: tr('कुल पैकेज ₹ Fixed', 'Fixed Contract', 'Fixed ₹') },
                  ]).map((rt) => {
                    const act = rateType === rt.id;
                    return (
                      <TouchableOpacity
                        key={rt.id}
                        onPress={() => setRateType(rt.id)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 8,
                          backgroundColor: act ? '#059669' : themeColors.surfaceAlt,
                          borderWidth: 1,
                          borderColor: act ? '#059669' : themeColors.cardBorder,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: act ? '#FFFFFF' : themeColors.text }}>
                          {rt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      value={budget}
                      onChangeText={setBudget}
                      keyboardType="numeric"
                      placeholder={rateType === 'DAILY' ? '750' : '25000'}
                      placeholderTextColor={themeColors.textMuted}
                    />
                  </View>
                  <View style={{ flex: 1.2 }}>
                    <TextInput
                      style={[styles.input, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      value={rateDisplay}
                      onChangeText={setRateDisplay}
                      placeholder={tr('जैसे: ₹750-₹900/दिन + रहना फ्री', 'e.g. ₹750-₹900/day', 'e.g. ₹750-₹900/day')}
                      placeholderTextColor={themeColors.textMuted}
                    />
                  </View>
                </View>

                <Text style={[styles.label, { color: themeColors.text }]}>{tr('विवरण व शर्तें', 'Site Details & Requirements', 'Poora Vivaran')}</Text>
                <TextInput
                  style={[styles.input, { minHeight: 68, textAlignVertical: 'top', backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  placeholder={tr('साइट स्थान, सुरक्षा नियम, औज़ार या सामग्री की शर्तें लिखें...', 'Site details, shift timing, material or tool expectations...', 'Site details likhein...')}
                  placeholderTextColor={themeColors.textMuted}
                />

                {/* Custom Requirement Form Builder */}
                <View
                  style={{
                    marginTop: 6,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: isDark ? 'rgba(59, 130, 246, 0.1)' : '#EFF6FF',
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(96, 165, 250, 0.35)' : '#BFDBFE',
                    gap: 8,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: themeColors.trustBlue }}>
                    🧩 {tr('अपना रिक्वायरमेंट फॉर्म बनाएं (Custom Application Form)', 'Custom Requirement Form Builder', 'Apna Requirement Form Banayein')}
                  </Text>
                  <Text style={{ fontSize: 12, color: themeColors.textMuted }}>
                    {tr('जो भी जानकारी आप आवेदकों से पूछना चाहते हैं, नीचे 1-टैप से या लिखकर जोड़ें:', 'Add questions applicants must answer when applying to this post:', 'Applicants se jo sawal puchne hain yahan add karein:')}
                  </Text>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {QUICK_FORM_TEMPLATES.map((qt) => (
                      <TouchableOpacity
                        key={qt.id}
                        style={{
                          paddingHorizontal: 9,
                          paddingVertical: 5,
                          borderRadius: 999,
                          backgroundColor: themeColors.surface,
                          borderWidth: 1,
                          borderColor: themeColors.cardBorder,
                        }}
                        onPress={() =>
                          addCustomField(
                            language === 'en' ? qt.labelEn : qt.labelHi,
                            qt.fieldType,
                            true,
                            qt.options
                          )
                        }
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.text }}>
                          + {language === 'en' ? qt.labelEn : qt.labelHi}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <TextInput
                      style={[styles.input, { flex: 1, backgroundColor: themeColors.surface, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                      value={newFieldLabel}
                      onChangeText={setNewFieldLabel}
                      placeholder={tr('अपना नया प्रश्न लिखें...', 'Type custom question label...', 'Naya sawal likhein...')}
                      placeholderTextColor={themeColors.textMuted}
                    />
                    <TouchableOpacity
                      style={{
                        backgroundColor: '#2563EB',
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 10,
                      }}
                      onPress={() => {
                        addCustomField(newFieldLabel, newFieldType, newFieldRequired);
                        setNewFieldLabel('');
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>+ Add</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {(['TEXT', 'NUMBER', 'SELECT'] as const).map((ft) => (
                        <TouchableOpacity
                          key={ft}
                          onPress={() => setNewFieldType(ft)}
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            borderRadius: 6,
                            backgroundColor: newFieldType === ft ? '#0F172A' : themeColors.surface,
                            borderWidth: 1,
                            borderColor: themeColors.cardBorder,
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '800', color: newFieldType === ft ? '#FFFFFF' : themeColors.text }}>
                            {ft === 'SELECT' ? 'Yes/No' : ft}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.text }}>
                        {tr('अनिवार्य', 'Required', 'Required')}
                      </Text>
                      <Switch value={newFieldRequired} onValueChange={setNewFieldRequired} />
                    </View>
                  </View>

                  {customFormFields.map((f, idx) => (
                    <View
                      key={f.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: themeColors.surface,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: themeColors.cardBorder,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.text, flex: 1 }}>
                        {idx + 1}. {f.label} ({f.fieldType === 'SELECT' ? 'Yes/No' : f.fieldType}){f.required ? ' *' : ''}
                      </Text>
                      <TouchableOpacity onPress={() => setCustomFormFields((prev) => prev.filter((x) => x.id !== f.id))}>
                        <Ionicons name="trash-outline" size={16} color={themeColors.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>

                <View style={styles.photoBar}>
                  <TouchableOpacity style={styles.photoBtn} onPress={handleAddPhoto}>
                    <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
                    <Text style={styles.photoBtnText}>{tr('साइट फोटो जोड़ें', 'Attach Site Photo', 'Photo Jodein')}</Text>
                  </TouchableOpacity>
                  {photos.length > 0 && <Text style={styles.photoCount}>📸 {photos.length} attached</Text>}
                </View>

                <View
                  style={{
                    backgroundColor: isDark ? 'rgba(217, 119, 6, 0.14)' : '#FFFBEB',
                    borderColor: isDark ? 'rgba(245, 158, 11, 0.4)' : '#FDE68A',
                    borderWidth: 1,
                    borderRadius: 10,
                    padding: 9,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: themeColors.amber }}>
                    🛡️ {tr('सुरक्षा नियम: आपका पोस्ट Admin Dashboard से स्वीकृत होते ही SETU Open Jobs में लाइव दिखेगा।', 'Note: Posts go live in SETU Open Jobs after quick Admin Dashboard approval.', 'Note: Admin Dashboard approval ke baad yeh SETU Open Jobs me live hoga.')}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: themeColors.goldCta }, submitting && { opacity: 0.6 }]}
                  disabled={submitting}
                  onPress={handleCreateJob}
                >
                  {submitting ? (
                    <ActivityIndicator color={themeColors.goldCtaText} />
                  ) : (
                    <Text style={[styles.submitBtnText, { color: themeColors.goldCtaText }]}>
                      📢 {tr('अप्रूवल व पब्लिश के लिए भेजें', 'Submit for Admin Approval & Publish', 'Submit Karein (Admin Approval)')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* TAB 3: MY POSTS, APPROVAL STATUS & APPLICANTS (TURNKEY DASHBOARD EXCLUSIVE) */}
            {tab === 'MY_POSTS' && isTurnkeyCreator && (
              <>
                {loading ? (
                  <ActivityIndicator size="large" color={themeColors.goldCta} style={{ marginVertical: 24 }} />
                ) : myJobs.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={[styles.emptyTitle, { color: themeColors.text }]}>
                      {tr('आपने अभी कोई जॉब या हायरिंग पोस्ट नहीं बनाया है', 'You have not posted any jobs yet', 'Abhi aapka koi job post nahi hai')}
                    </Text>
                    <TouchableOpacity
                      style={[styles.submitBtn, { backgroundColor: themeColors.goldCta }]}
                      onPress={() => setTab('CREATE')}
                    >
                      <Text style={[styles.submitBtnText, { color: themeColors.goldCtaText }]}>
                        + {tr('नया पोस्ट व फॉर्म बनाएं', '+ Create Requirement Post', '+ Naya Post Banayein')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  myJobs.map((job) => {
                    const bids = Array.isArray(job.bids) ? job.bids : [];
                    const mod = job.moderationStatus || 'APPROVED';
                    const modColor = mod === 'APPROVED' ? '#15803D' : mod === 'REJECTED' ? '#B91C1C' : '#B45309';
                    const modBg = mod === 'APPROVED' ? '#DCFCE7' : mod === 'REJECTED' ? '#FEE2E2' : '#FEF3C7';
                    return (
                      <View key={job.id} style={[styles.jobCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}>
                        <View style={styles.jobHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.jobTitle, { color: themeColors.text }]}>{job.title}</Text>
                            <Text style={[styles.jobMeta, { color: themeColors.textMuted }]}>
                              📍 {job.locality || job.city} • 💰 {job.rateDisplay || (job.budget ? `₹${job.budget.toLocaleString('en-IN')}` : tr('खुला', 'Open', 'Open'))}
                              {job.durationDays ? ` • 📅 ${job.durationDays}d` : ''}
                            </Text>
                          </View>
                          <View style={[styles.statusBadge, { backgroundColor: modBg }]}>
                            <Text style={{ fontSize: 12, fontWeight: '900', color: modColor }}>
                              {mod === 'APPROVED'
                                ? '✓ Approved Live'
                                : mod === 'REJECTED'
                                ? '✗ Rejected'
                                : '⏳ Pending Admin'}
                            </Text>
                          </View>
                        </View>
                        {Boolean(job.adminReviewerNotes) && (
                          <Text style={{ fontSize: 12, fontWeight: '700', color: modColor, marginTop: 4 }}>
                            Admin Note: {job.adminReviewerNotes}
                          </Text>
                        )}
                        {Boolean(job.description) && <Text style={[styles.jobDesc, { color: themeColors.textSecondary }]}>{job.description}</Text>}
                        {Array.isArray(job.photos) && job.photos.length > 0 && (
                          <ScrollView horizontal style={{ marginTop: 6 }}>
                            {job.photos.map((p, idx) => (
                              <Image key={idx} source={{ uri: p }} style={styles.thumb} />
                            ))}
                          </ScrollView>
                        )}

                        <Text style={[styles.bidsHeading, { color: themeColors.text, borderTopColor: themeColors.cardBorder }]}>
                          {tr(`प्राप्त आवेदन व बोलियाँ (${bids.length})`, `Applicants & Quotes (${bids.length})`, `Applicants (${bids.length})`)}
                        </Text>

                        {bids.length === 0 ? (
                          <Text style={[styles.noBidsText, { color: themeColors.textMuted }]}>
                            {mod !== 'APPROVED'
                              ? tr('Admin स्वीकृति के बाद आवेदक जुड़ेंगे।', 'Applications will appear after Admin approval.', 'Admin approval ke baad applicants dikhenge.')
                              : tr('अभी तक कोई आवेदन नहीं आया है।', 'Waiting for applicants or contractor bids...', 'Abhi koi applicant nahi aaya hai.')}
                          </Text>
                        ) : (
                          bids.map((bid) => (
                            <View key={bid.id} style={[styles.bidCard, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
                              <View style={styles.bidTop}>
                                <View style={{ flex: 1 }}>
                                  <Text style={[styles.bidName, { color: themeColors.text }]}>{bid.contractorName}</Text>
                                  <Text style={[styles.bidSub, { color: themeColors.textMuted }]}>
                                    ⏱ {bid.estimatedDays} {tr('दिन', 'days', 'days')} • {bid.status}
                                  </Text>
                                </View>
                                <Text style={[styles.bidAmt, { color: themeColors.verified }]}>₹{Number(bid.amount || 0).toLocaleString('en-IN')}</Text>
                              </View>
                              <Text style={[styles.bidScope, { color: themeColors.textSecondary }]}>{bid.scopeSummary}</Text>

                              {bid.applicantAnswers && Object.keys(bid.applicantAnswers).length > 0 && (
                                <View style={[styles.qaBox, { backgroundColor: themeColors.surfaceAlt }]}>
                                  <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue, marginBottom: 2 }}>
                                    📝 {tr('फॉर्म उत्तर:', 'Form Responses:', 'Form Answers:')}
                                  </Text>
                                  {Object.entries(bid.applicantAnswers).map(([q, ans]) => (
                                    <Text key={q} style={[styles.qaLine, { color: themeColors.text }]}>
                                      • {q}: <Text style={{ fontWeight: '800' }}>{String(ans)}</Text>
                                    </Text>
                                  ))}
                                </View>
                              )}

                              {Array.isArray(bid.questions) && bid.questions.length > 0 && (
                                <View style={[styles.qaBox, { backgroundColor: themeColors.surfaceAlt }]}>
                                  {bid.questions.map((q, qi) => (
                                    <Text key={qi} style={[styles.qaLine, { color: themeColors.textSecondary }]}>• {q.senderName}: {q.text}</Text>
                                  ))}
                                </View>
                              )}

                              {job.status !== 'AWARDED' && bid.status !== 'REJECTED' && (
                                <View style={{ marginTop: 8, gap: 6 }}>
                                  <View style={styles.qInputRow}>
                                    <TextInput
                                      style={[styles.qInput, { borderColor: themeColors.inputBorder, color: themeColors.text, backgroundColor: themeColors.inputBg }]}
                                      value={questionDrafts[bid.id] || ''}
                                      onChangeText={(val) => setQuestionDrafts((p) => ({ ...p, [bid.id]: val }))}
                                      placeholder={tr('सवाल पूछें...', 'Ask question...', 'Sawal puchein...')}
                                      placeholderTextColor={themeColors.textMuted}
                                    />
                                    <TouchableOpacity
                                      style={styles.askBtn}
                                      onPress={() => handleBidAction(job.id, bid.id, 'ASK_QUESTION')}
                                    >
                                      <Text style={styles.askBtnText}>{tr('पूछें', 'Ask', 'Ask')}</Text>
                                    </TouchableOpacity>
                                  </View>
                                  <View style={styles.bidActions}>
                                    <TouchableOpacity
                                      style={[styles.actChip, { backgroundColor: '#FEF3C7' }]}
                                      onPress={() => handleBidAction(job.id, bid.id, 'SHORTLIST')}
                                    >
                                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400E' }}>
                                        ⭐ {bid.status === 'SHORTLISTED' ? 'Shortlisted' : tr('शॉर्टलिस्ट', 'Shortlist', 'Shortlist')}
                                      </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      style={[styles.actChip, { backgroundColor: '#DCFCE7' }]}
                                      onPress={() => handleBidAction(job.id, bid.id, 'ACCEPT')}
                                    >
                                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857' }}>
                                        ✅ {tr('चुनें / हायर करें', 'Hire & Lock', 'Hire Karein')}
                                      </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                      style={[styles.actChip, { backgroundColor: '#FEE2E2' }]}
                                      onPress={() => handleBidAction(job.id, bid.id, 'REJECT')}
                                    >
                                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#B91C1C' }}>
                                        {tr('हटाएं', 'Decline', 'Reject')}
                                      </Text>
                                    </TouchableOpacity>
                                  </View>
                                </View>
                              )}
                            </View>
                          ))
                        )}
                      </View>
                    );
                  })
                )}
              </>
            )}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.65)', justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, maxHeight: '92%', width: '95%', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  title: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabBtn: { flex: 1, paddingVertical: 11, paddingHorizontal: 6, alignItems: 'center' },
  tabText: { fontSize: 12, fontWeight: '700' },
  formCard: { gap: 8 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, fontSize: 13 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  catChipText: { fontSize: 12, fontWeight: '700' },
  twoCol: { flexDirection: 'row', gap: 8 },
  photoBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  photoBtnText: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },
  photoCount: { fontSize: 12, color: '#047857', fontWeight: '700' },
  submitBtn: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', marginTop: 6 },
  submitBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  emptyBox: { alignItems: 'center', paddingVertical: 30, gap: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
  jobCard: { borderWidth: 1, borderRadius: 14, padding: 12 },
  jobHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  jobTitle: { fontSize: 15, fontWeight: '800' },
  jobMeta: { fontSize: 12, marginTop: 2 },
  metricBadge: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  jobDesc: { fontSize: 12, marginTop: 7, lineHeight: 17 },
  thumb: { width: 64, height: 48, borderRadius: 6, marginRight: 6, backgroundColor: '#E2E8F0' },
  bidsHeading: { fontSize: 13, fontWeight: '800', marginTop: 10, paddingTop: 8, borderTopWidth: 1 },
  noBidsText: { fontSize: 12, marginTop: 4 },
  bidCard: { borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 6 },
  bidTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  bidName: { fontSize: 14, fontWeight: '800' },
  bidSub: { fontSize: 12 },
  bidAmt: { fontSize: 15, fontWeight: '700' },
  bidScope: { fontSize: 12, marginTop: 4 },
  qaBox: { padding: 7, borderRadius: 8, marginTop: 6, gap: 2 },
  qaLine: { fontSize: 12 },
  qInputRow: { flexDirection: 'row', gap: 6 },
  qInput: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, fontSize: 12 },
  askBtn: { backgroundColor: '#334155', paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  askBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  bidActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
});
