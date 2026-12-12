import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Switch,
} from 'react-native';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert, showAppToast } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { SetuIcon } from '../components/SetuIcon';
import { PortalDialogBackdrop } from '../components/FullPageOverlay';
import { AdminAgentConsole } from '../components/AdminAgentConsole';
import { SERVICE_CATEGORIES, PROJECT_SERVICE_CATEGORIES } from '../data/serviceCatalog';
import { supplyGroups } from '../data/supplyCatalog';
import { buildDefaultCategoryConfig, PlatformCategoryConfig } from '../../shared/categoryPolicy';
import { setCategoryVisibilityConfig, getCategoryVisibilityConfig } from '../utils/categoryConfigStore';
import { JobPostItem } from '../data/mockData';

const renderFormattedHeroMarkdown = (rawText: string, baseStyle: any, boldColor = '#FFFFFF') => {
  const lines = String(rawText || '').split('\n');
  return lines.map((line, lineIdx) => {
    const trimmed = line.trim();
    const isHeading = /^#{1,3}\s+/.test(trimmed);
    const cleanLine = isHeading ? trimmed.replace(/^#{1,3}\s+/, '') : line;
    const segments = cleanLine.split(/(\*\*[^*]+\*\*)/g);
    return (
      <Text
        key={lineIdx}
        style={[
          baseStyle,
          isHeading && { fontWeight: '900', fontSize: 13.5, color: '#FDE68A', marginTop: 4, marginBottom: 2 },
          lineIdx < lines.length - 1 && { marginBottom: 3 },
        ]}
      >
        {segments.map((seg, segIdx) => {
          if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
            return (
              <Text key={segIdx} style={{ fontWeight: '900', color: boldColor }}>
                {seg.slice(2, -2)}
              </Text>
            );
          }
          return seg;
        })}
      </Text>
    );
  });
};

type AdminTab = 'OVERVIEW' | 'CATEGORIES' | 'OPERATIONS' | 'SYSTEM_APIS' | 'DIRECTORY' | 'HERO_AI';

interface HeroMessage {
  id: string;
  role: 'user' | 'hero';
  text: string;
  actions?: { id: string; label: string }[];
  score?: number;
}

interface KycApplication {
  id: string;
  name: string;
  role: 'CONTRACTOR' | 'VENDOR';
  partnerTier?: string;
  setuId?: string;
  tradeOrShop: string;
  phone: string;
  rawPhone?: string;
  docType?: string;
  docNumber: string;
  docFilePath?: string;
  reviewerNotes?: string;
  appliedDate: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  fullProfileData?: Record<string, any>;
}

interface DisputeCase {
  id: string;
  customerName: string;
  contractorName: string;
  jobTitle: string;
  escrowAmount: number;
  issueDescription: string;
  status: 'OPEN' | 'RESOLVED' | 'REFUNDED';
}

export const AdminDashboard: React.FC<{ language?: Language }> = ({ language = 'hi' }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    try {
      if (typeof window !== 'undefined') {
        const hash = window.location?.hash || '';
        if (hash.includes('admin-hero')) return 'HERO_AI';
        if (hash.includes('admin-categories')) return 'CATEGORIES';
        if (hash.includes('admin-apis')) return 'SYSTEM_APIS';
        if (hash.includes('admin-ops')) return 'OPERATIONS';
        if (hash.includes('admin-dir')) return 'DIRECTORY';
        const saved = window.sessionStorage?.getItem('setu_admin_active_tab');
        if (
          saved === 'HERO_AI' ||
          saved === 'CATEGORIES' ||
          saved === 'SYSTEM_APIS' ||
          saved === 'OPERATIONS' ||
          saved === 'DIRECTORY' ||
          saved === 'OVERVIEW'
        ) {
          return saved;
        }
      }
    } catch {}
    return 'OVERVIEW';
  });
  const [kycList, setKycList] = useState<KycApplication[]>([]);
  const [disputes, setDisputes] = useState<DisputeCase[]>([]);
  const [liveMetrics, setLiveMetrics] = useState<any>(null);
  const [systemControl, setSystemControl] = useState<any>(null);
  const [systemControlError, setSystemControlError] = useState<string>('');
  const [smsBalanceData, setSmsBalanceData] = useState<any>(null);
  const [loadingControl, setLoadingControl] = useState(false);
  const [sampleSeedState, setSampleSeedState] = useState<{ seeded: boolean; counts?: { contractors: number; materials: number } } | null>(null);
  const [seedToggling, setSeedToggling] = useState(false);

  // Admin RAG Sovereign & Teach New Rule state
  const [sovereignPending, setSovereignPending] = useState(false);
  const [teachTopic, setTeachTopic] = useState('');
  const [teachContent, setTeachContent] = useState('');
  const [teachRate, setTeachRate] = useState('');
  const [teachSaving, setTeachSaving] = useState(false);

    // Admin Partner & Service Category Visibility Editor State
  const [catSectionTab, setCatSectionTab] = useState<'SKILLS' | 'TURNKEY' | 'SUPPLY'>('SKILLS');
  const [catSearchQuery, setCatSearchQuery] = useState('');
  const [draftCatConfig, setDraftCatConfig] = useState<PlatformCategoryConfig>(() => getCategoryVisibilityConfig());
  const [savingCatConfig, setSavingCatConfig] = useState(false);

  const loadCategoryConfigFromServer = useCallback(async () => {
    try {
      const res = await ApiService.getCategoryConfig();
      if (res?.success && res.config) {
        const applied = setCategoryVisibilityConfig(res.config);
        setDraftCatConfig(applied);
      }
    } catch {
      // keep local cache
    }
  }, []);

  const handleSaveCategoryConfig = async (cfgToSave: PlatformCategoryConfig) => {
    setSavingCatConfig(true);
    try {
      const res = await ApiService.saveAdminCategoryConfig(cfgToSave);
      if (res?.success && res.config) {
        const applied = setCategoryVisibilityConfig(res.config);
        setDraftCatConfig(applied);
        showAppToast(
          pickLang(language, 'श्रेणियाँ लाइव अपडेट हुईं', 'Categories Updated Live', 'Categories Update Ho Gayi'),
          pickLang(
            language,
            'नए नियम होमपेज, जॉब पोस्ट और कारीगर फॉर्म पर तुरंत लागू हो गए हैं।',
            'Saved to server — Partner forms & Home updated immediately.',
            'Server par save ho gaya — forms aur home par turant laagu.'
          ),
          'success'
        );
      } else {
        setCategoryVisibilityConfig(cfgToSave);
        showAppAlert('Save Error', res?.error || 'Could not persist to server, applied locally.');
      }
    } finally {
      setSavingCatConfig(false);
    }
  };

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem('setu_admin_active_tab', activeTab);
      }
    } catch {}
    if (activeTab !== 'OVERVIEW') {
      const hashKey =
        activeTab === 'HERO_AI'
          ? 'admin-hero'
          : activeTab === 'CATEGORIES'
          ? 'admin-categories'
          : activeTab === 'SYSTEM_APIS'
          ? 'admin-apis'
          : activeTab === 'OPERATIONS'
          ? 'admin-ops'
          : 'admin-dir';
      return pushBackHandler(
        'admin_sub_tab',
        () => {
          setActiveTab('OVERVIEW');
          return true;
        },
        hashKey
      );
    }
  }, [activeTab]);

  // Admin Notification Broadcast state
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastTarget, setBroadcastTarget] = useState<'ALL' | 'CUSTOMER' | 'KARIGAR' | 'CONTRACTOR' | 'VENDOR'>('ALL');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastError, setBroadcastError] = useState('');

  // P3 Ops: KYC Filter/Notes/DocViewer, Dispute Notes, Moderation, Rate Overrides, Tickets, Reconciliation, Audit Logs
  const [kycFilter, setKycFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [kycRoleFilter, setKycRoleFilter] = useState<'ALL' | 'KARIGAR' | 'AGENCY' | 'SUPPLIER'>('ALL');
  const [kycActionLock, setKycActionLock] = useState<Record<string, boolean>>({});
  const [kycNotesMap, setKycNotesMap] = useState<Record<string, string>>({});
  const [kycDocViewer, setKycDocViewer] = useState<{ title: string; url: string } | null>(null);
  const [inspectedKyc, setInspectedKyc] = useState<KycApplication | null>(null);
  const [inspectedDocDataUrl, setInspectedDocDataUrl] = useState<string | null>(null);
  const [inspectedDocLoading, setInspectedDocLoading] = useState(false);
  const [adminJobs, setAdminJobs] = useState<JobPostItem[]>([]);
  const [adminJobFilter, setAdminJobFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [jobModNotesMap, setJobModNotesMap] = useState<Record<string, string>>({});
  const [jobModLock, setJobModLock] = useState<Record<string, boolean>>({});
  const [disputeNotesMap, setDisputeNotesMap] = useState<Record<string, string>>({});
  const [opsAuditLogs, setOpsAuditLogs] = useState<any[]>([]);
  const [opsReconcil, setOpsReconcil] = useState<any>(null);
  const [opsTickets, setOpsTickets] = useState<any[]>([]);
  const [opsRateOverrides, setOpsRateOverrides] = useState<any[]>([]);
  const [overrideItem, setOverrideItem] = useState('');
  const [overrideCity, setOverrideCity] = useState('भोपाल');
  const [overrideRate, setOverrideRate] = useState('');
  const [overrideUnit, setOverrideUnit] = useState('sq.ft');
  const [overrideSource, setOverrideSource] = useState('Admin Benchmark Override');
  const [rateOverrideError, setRateOverrideError] = useState('');

  const loadOperationsDesk = useCallback(async () => {
    const [aud, rec, tix, rOv] = await Promise.all([
      ApiService.getAdminAuditLogs(),
      ApiService.getAdminReconciliation(),
      ApiService.getSupportTickets(),
      ApiService.getAdminRateOverrides(),
    ]);
    if (aud?.success && Array.isArray(aud.data)) setOpsAuditLogs(aud.data);
    if (rec?.success) setOpsReconcil(rec);
    if (tix?.success && Array.isArray(tix.data)) setOpsTickets(tix.data);
    if (rOv?.success && Array.isArray(rOv.data)) setOpsRateOverrides(rOv.data);
  }, []);

  // Exclusive Private Admin Personal AI ("SETU-HERO") state
  const [heroInput, setHeroInput] = useState('');
  const [heroLoading, setHeroLoading] = useState(false);
  const [heroMessages, setHeroMessages] = useState<HeroMessage[]>([
    {
      id: 'hero_welcome',
      role: 'hero',
      text: '🛡️ नमस्ते बॉस (Super Admin)! मैं **SETU-HERO** हूँ — आपका व्यक्तिगत COO, कोड ऑडिटर और ऑटो-फिक्स कमांडर (केवल आपकी आज्ञा का पालन करने वाला)।\n\nमैं आपकी पूरी वेबसाइट का कोड पढ़ सकता हूँ, डेटाबेस/KYC ऑटो-फिक्स कर सकता हूँ, इन-हाउस RAG को नए रेट सिखा सकता हूँ और बिज़नेस को 10x बढ़ाने का ठोस प्लान दे सकता हूँ।',
    },
  ]);

  const applyAdminPayload = useCallback((data: any) => {
    setLiveMetrics(data.metrics || {});
    if (Array.isArray(data.kycApplications)) {
      const mapped: KycApplication[] = data.kycApplications.map((k: any) => ({
        id: k._id || k.id || k.customId,
        name: k.name,
        role: k.role || 'CONTRACTOR',
        partnerTier: k.partnerTier || k.fullProfileData?.partnerTier || (k.role === 'VENDOR' ? 'SUPPLIER' : 'SKILLED_WORKER'),
        setuId: k.setuId || k.fullProfileData?.setuId || '',
        tradeOrShop: k.tradeOrShop || 'पंजीकृत भागीदार',
        phone: k.phone ? `+91 ${k.phone}` : 'फोन उपलब्ध नहीं',
        rawPhone: k.phone || '',
        docType: k.docType || 'AADHAAR',
        docNumber: k.docNumber || 'पहचान पत्र विचाराधीन',
        docFilePath: k.docFilePath || '',
        reviewerNotes: k.reviewerNotes || '',
        appliedDate: k.createdAt ? new Date(k.createdAt).toLocaleDateString('hi-IN') : (k.appliedDate || 'आज'),
        status: k.status || 'PENDING',
        fullProfileData: k.fullProfileData || {},
      }));
      setKycList(mapped);
    }
    if (Array.isArray(data.disputes) && data.disputes.length > 0) {
      setDisputes(
        data.disputes.map((d: any) => ({
          id: d._id || d.id || d.customId,
          customerName: d.customerName,
          contractorName: d.contractorName,
          jobTitle: d.jobTitle,
          escrowAmount: Number(d.escrowAmount) || 0,
          issueDescription: d.issueDescription,
          status: d.status || 'OPEN',
        }))
      );
    }
  }, []);

  const loadLiveMetrics = useCallback(async () => {
    try {
      const [data, jobsRes] = await Promise.all([
        ApiService.getAdminMetrics(),
        ApiService.getAdminJobs().catch(() => null),
      ]);
      if (data && data.success) {
        applyAdminPayload(data);
      }
      if (jobsRes && jobsRes.success && Array.isArray(jobsRes.data)) {
        setAdminJobs(jobsRes.data);
      }
    } catch (err) {
      console.log('Error loading admin metrics:', err);
    }
  }, [applyAdminPayload]);

  const loadSystemControl = useCallback(async (showToast = false) => {
    setLoadingControl(true);
    setSystemControlError('');
    try {
      const [res, seedRes] = await Promise.all([
        ApiService.getAdminSystemControl(),
        ApiService.getAdminSampleSeedStatus().catch(() => null),
      ]);
      if (res && res.success) {
        setSystemControl(res);
        if (showToast) {
          showAppToast(
            pickLang(language, 'सिस्टम स्टेटस ताज़ा हो गया', 'System Health Updated', 'System Health Updated'),
            pickLang(language, 'सभी सेवाओं की स्थिति अपडेट की गई।', 'All services scanned cleanly.', 'Saari services scan ho gayi.'),
            'success'
          );
        }
      } else {
        setSystemControlError(res?.error || 'Unable to scan system control APIs.');
      }
      if (seedRes && seedRes.success) {
        setSampleSeedState(seedRes);
      }
    } catch (err: any) {
      setSystemControlError(err?.message || 'Network timeout scanning APIs.');
    } finally {
      setLoadingControl(false);
    }
  }, [language]);

  const handleToggleSampleSeed = async () => {
    const currentlySeeded = Boolean(sampleSeedState?.seeded);
    setSeedToggling(true);
    try {
      const res = await ApiService.toggleAdminSampleSeed(currentlySeeded ? 'CLEAR' : 'SEED');
      if (res && res.success) {
        setSampleSeedState(res);
        showAppToast(
          currentlySeeded
            ? pickLang(language, 'सैंपल डेटा हटाया गया', 'Sample Data Cleared', 'Sample Data Hataya Gaya')
            : pickLang(language, 'सैंपल डेटा लोड हो गया', 'Sample Data Seeded', 'Sample Data Load Ho Gaya'),
          currentlySeeded
            ? pickLang(language, 'केवल वास्तविक प्रोडक्शन एंट्री बची हैं।', 'Only real production entries remain.', 'Ab sirf real production data active hai.')
            : pickLang(language, 'भोपाल के सत्यापित कारीगर, ठेकेदार व सामग्री जोड़ी गई।', 'Verified Bhopal sample Pros, Contractors & Rates loaded.', 'Bhopal ke verified sample Pros & Rates load ho gaye.'),
          'success'
        );
        void loadSystemControl(false);
        void loadLiveMetrics();
      } else {
        showAppAlert('Seed Toggle Error', res?.error || 'Failed to update sample data.');
      }
    } finally {
      setSeedToggling(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const [data, ctrl, seedRes, jobsRes] = await Promise.all([
          ApiService.getAdminMetrics(),
          ApiService.getAdminSystemControl(),
          ApiService.getAdminSampleSeedStatus().catch(() => null),
          ApiService.getAdminJobs().catch(() => null),
        ]);
        if (!cancelled && data && data.success) {
          applyAdminPayload(data);
        }
        if (!cancelled && ctrl && ctrl.success) {
          setSystemControl(ctrl);
        }
        if (!cancelled && seedRes && seedRes.success) {
          setSampleSeedState(seedRes);
        }
        if (!cancelled && jobsRes && jobsRes.success && Array.isArray(jobsRes.data)) {
          setAdminJobs(jobsRes.data);
        }
      } catch {
        // non-fatal polling error
      }
    };
    void poll();
    const interval = setInterval(poll, 10000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [applyAdminPayload]);

  const handleCheckSmsBalance = async () => {
    const res = await ApiService.getAdminSmsStatus();
    setSmsBalanceData(res);
    if (res?.fast2sms?.balance !== null && res?.fast2sms?.balance !== undefined) {
      showAppToast('💰 Fast2SMS वॉलेट जांच', `वर्तमान बैलेंस: ₹${res.fast2sms.balance}`, 'success');
    } else if (res?.twoFactor?.balance !== null && res?.twoFactor?.balance !== undefined) {
      showAppToast('💰 2Factor SMS बैलेंस', `बैलेंस: ${res.twoFactor.balance}`, 'success');
    } else {
      showAppAlert('SMS गेटवे स्थिति', res?.fast2sms?.error || res?.twoFactor?.error || 'लाइव बैलेंस जांच पूरी हुई।');
    }
  };

  const handleResetAiCircuits = async () => {
    const res = await ApiService.resetAdminAiCircuits();
    if (res?.success) {
      showAppToast('⚡ AI सर्किट रीसेट', 'सभी बाहरी व इन-हाउस AI प्रोवाइडर व कैश रीसेट हुए।', 'success');
      void loadLiveMetrics();
      void loadSystemControl();
    } else {
      showAppAlert('त्रुटि', res?.error || 'AI सर्किट रीसेट नहीं हो सके।');
    }
  };

  const handleToggleSovereign = async () => {
    const currentlySovereign = Boolean(systemControl?.integrations?.ai?.sovereignOnly);
    setSovereignPending(true);
    try {
      const res = await ApiService.toggleAdminSovereignMode(!currentlySovereign);
      if (res?.success) {
        showAppToast(
          res.sovereignOnly ? '🔒 Sovereign Self-RAG ON' : '🌐 Hybrid AI Mode ON',
          res.message || 'AI मोड सफलतापूर्वक बदल गया।',
          'success'
        );
        void loadSystemControl();
      } else {
        showAppAlert('त्रुटि', res?.error || 'AI मोड नहीं बदला जा सका।');
      }
    } finally {
      setSovereignPending(false);
    }
  };

  const handleTeachRagRule = async () => {
    if (teachTopic.trim().length < 2 || teachContent.trim().length < 6) {
      showAppAlert('अधूरी जानकारी', 'कृपया नियम का विषय और कम से कम 6 अक्षरों की विस्तृत जानकारी लिखें।');
      return;
    }
    setTeachSaving(true);
    try {
      const res = await ApiService.teachAdminRagRule({
        topic: teachTopic.trim(),
        contentHi: teachContent.trim(),
        rateBenchmark: teachRate.trim() || undefined,
      });
      if (res?.success) {
        showAppToast('🧠 AI ने नया नियम सीख लिया!', `कुल RAG डॉक्यूमेंट्स: ${res.totalDocs || 'अपडेटेड'}`, 'success');
        setHeroMessages((prev) => [
          ...prev,
          {
            id: `teach_${Date.now()}`,
            role: 'hero',
            text: `✅ बॉस! मैंने नया नियम/रेट हमेशा के लिए RAG मेमोरी में सेव कर लिया है:\n• विषय: ${teachTopic.trim()}\n• विवरण: ${teachContent.trim()}${teachRate.trim() ? `\n• मानक रेट: ${teachRate.trim()}` : ''}\n\nअब SETU Customer AI और SETU-HERO दोनों इसी नियम के अनुसार जवाब देंगे।`,
          },
        ]);
        setTeachTopic('');
        setTeachContent('');
        setTeachRate('');
        void loadSystemControl();
      } else {
        showAppAlert('त्रुटि', res?.error || 'नया नियम सेव नहीं हो सका।');
      }
    } finally {
      setTeachSaving(false);
    }
  };

  const handleSendBroadcast = async () => {
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) {
      setBroadcastError(
        pickLang(
          language,
          'कृपया नोटिफिकेशन शीर्षक और संदेश दोनों भरें।',
          'Please enter both a notification title and message.',
          'Please notification title aur message dono bharein.'
        )
      );
      return;
    }
    setBroadcastError('');
    setSendingBroadcast(true);
    try {
      const res = await ApiService.broadcastAdminNotification({
        title: broadcastTitle.trim(),
        message: broadcastMsg.trim(),
        targetRole: broadcastTarget,
      });
      if (res?.success) {
        setBroadcastTitle('');
        setBroadcastMsg('');
        showAppToast(
          pickLang(language, 'ब्रॉडकास्ट भेजा गया', 'Broadcast Sent', 'Broadcast Bheja Gaya'),
          pickLang(language, `लक्ष्य: ${broadcastTarget} को लाइव नोटिफिकेशन जारी हुआ।`, `Live notification sent to ${broadcastTarget}.`, `${broadcastTarget} ko live alert bhej diya gaya.`),
          'success'
        );
      } else {
        showAppAlert(pickLang(language, 'त्रुटि', 'Error', 'Error'), res?.error || 'Unable to send notification.');
      }
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleAskHeroAI = async (queryText?: string, executeAction?: string) => {
    const cmd = (queryText ?? heroInput).trim();
    if (!cmd && !executeAction) return;
    if (executeAction === 'CHECK_SMS_BALANCE') {
      await handleCheckSmsBalance();
    }
    const userMsgText = cmd || `कार्रवाई: ${executeAction}`;
    setHeroMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: userMsgText },
    ]);
    if (!queryText) setHeroInput('');
    setHeroLoading(true);
    try {
      const res = await ApiService.askAdminHeroAI(cmd || 'system audit', executeAction);
      if (res?.success) {
        setHeroMessages((prev) => [
          ...prev,
          {
            id: `h_${Date.now()}`,
            role: 'hero',
            text: res.replyText,
            actions: res.actions || [],
            score: res.audit?.overallScore,
          },
        ]);
        if (
          executeAction === 'RESET_AI_CIRCUITS' ||
          executeAction === 'RUN_DEEP_AUDIT' ||
          executeAction === 'AUTO_FIX_DATABASE' ||
          executeAction === 'AUTO_APPROVE_VALID_KYC' ||
          executeAction === 'REBUILD_RAG_INDEX'
        ) {
          void loadSystemControl();
          void loadLiveMetrics();
        }
      } else {
        showAppAlert('SETU-HERO त्रुटि', res?.error || 'एडमिन AI से संपर्क नहीं हो सका।');
      }
    } catch (err: any) {
      setHeroMessages((prev) => [
        ...prev,
        {
          id: `h_err_${Date.now()}`,
          role: 'hero',
          text: err?.message || '⚠️ एडमिन AI सर्वर से अभी संपर्क नहीं हो सका — कृपया कनेक्शन जांचें और दोबारा प्रयास करें।',
        },
      ]);
    } finally {
      setHeroLoading(false);
    }
  };

  const handleDeleteDirectoryItem = (kind: 'contractor' | 'material' | 'user', id: string, label: string) => {
    showAppAlert(
      '🗑️ हटाने की पुष्टि',
      `क्या आप वाकई "${label}" को स्थायी रूप से हटाना चाहते हैं?`,
      [
        { text: 'रद्द करें', style: 'cancel' },
        {
          text: 'हटाएं',
          style: 'destructive',
          onPress: async () => {
            const res =
              kind === 'contractor'
                ? await ApiService.deleteAdminContractor(id)
                : kind === 'material'
                ? await ApiService.deleteAdminMaterial(id)
                : await ApiService.deleteAdminUser(id);
            if (res?.success) {
              showAppToast('हटाया गया', `${label} डेटाबेस से हटा दिया गया।`, 'success');
              void loadSystemControl();
              void loadLiveMetrics();
            } else {
              showAppAlert('त्रुटि', res?.error || 'आइटम नहीं हटाया जा सका।');
            }
          },
        },
      ]
    );
  };

  const handleOpenInspector = async (item: KycApplication) => {
    setInspectedKyc(item);
    setInspectedDocDataUrl(null);
    if (item.docFilePath) {
      setInspectedDocLoading(true);
      try {
        const dataUrl = await ApiService.getAdminKycDocumentDataUrl(item.id);
        setInspectedDocDataUrl(dataUrl);
      } finally {
        setInspectedDocLoading(false);
      }
    }
  };

  const handleApproveKyc = async (item: KycApplication) => {
    if (kycActionLock[item.id] || item.status === 'APPROVED') return;
    setKycActionLock((p) => ({ ...p, [item.id]: true }));
    try {
      const res = await ApiService.actionKyc(item.id, 'APPROVED', item.rawPhone, kycNotesMap[item.id] || '');
      if (!res || !res.success) {
        showAppAlert('KYC त्रुटि', res?.error || 'सर्वर से KYC स्वीकृति नहीं हो सकी।');
        return;
      }
      setKycList((prev) => prev.map((k) => (k.id === item.id ? { ...k, status: 'APPROVED' } : k)));
      setInspectedKyc((prev) => (prev && prev.id === item.id ? { ...prev, status: 'APPROVED' } : prev));
      void loadSystemControl();
      showAppAlert(
        pickLang(language, 'KYC स्वीकृत', 'KYC Approved', 'KYC Approved'),
        pickLang(
          language,
          `${item.name} को वेरीफाइड 'ब्लू टिक', लाइव आईडी कार्ड और SMS सूचना भेज दी गई है।`,
          `${item.name} is now verified and SMS confirmation has been dispatched.`,
          `${item.name} verify ho gaya aur SMS bhej diya gaya hai.`
        )
      );
    } finally {
      setKycActionLock((p) => ({ ...p, [item.id]: false }));
    }
  };

  const handleRejectKyc = async (item: KycApplication) => {
    if (kycActionLock[item.id]) return;
    setKycActionLock((p) => ({ ...p, [item.id]: true }));
    try {
      const res = await ApiService.actionKyc(item.id, 'REJECTED', item.rawPhone, kycNotesMap[item.id] || '');
      if (!res || !res.success) {
        showAppAlert('KYC Error', res?.error || 'Could not reject KYC application.');
        return;
      }
      setKycList((prev) => prev.map((k) => (k.id === item.id ? { ...k, status: 'REJECTED' } : k)));
      setInspectedKyc((prev) => (prev && prev.id === item.id ? { ...prev, status: 'REJECTED' } : prev));
      void loadSystemControl();
      showAppAlert(
        pickLang(language, 'KYC अस्वीकृत', 'KYC Rejected', 'KYC Rejected'),
        pickLang(
          language,
          `${item.name} का आवेदन अस्वीकृत किया गया और SMS अपडेट भेजा गया।`,
          `${item.name}'s application has been marked rejected and SMS sent.`,
          `${item.name} ka KYC reject hua aur SMS bheja gaya.`
        )
      );
    } finally {
      setKycActionLock((p) => ({ ...p, [item.id]: false }));
    }
  };

  const handleResolveDispute = async (id: string, outcome: 'RESOLVED' | 'REFUNDED' = 'RESOLVED') => {
    const notes = disputeNotesMap[id] || '';
    const res = await ApiService.resolveDispute(id, outcome, notes);
    if (res && res.success === false) {
      showAppAlert('त्रुटि', res.error || 'विवाद सर्वर पर अपडेट नहीं हो सका।');
      return;
    }
    setDisputes((prev) => prev.map((d) => (d.id === id ? { ...d, status: outcome } : d)));
    void loadLiveMetrics();
    showAppAlert(
      outcome === 'REFUNDED' ? '💸 ग्राहक को रिफंड जारी!' : '⚖️ विवाद मध्यस्थता पूर्ण!',
      outcome === 'REFUNDED'
        ? 'विवादित एस्क्रो राशि ग्राहक रिफंड व लिंक की गई बुकिंग REFUNDED दर्ज कर दी गई है।'
        : 'विवाद का निपटान, ऑडिट लॉग व बुकिंग अपडेट रिकॉर्ड हो गया है।'
    );
  };

  const gpv = liveMetrics?.grossPlatformVolume ?? 0;
  const commission = liveMetrics?.platformCommissionEarned ?? 0;
  const escrowHeld = liveMetrics?.escrowFundsHeld ?? 0;
  const totalUsersCount = liveMetrics?.totalUsers ?? 0;
  const totalBookingsCount = liveMetrics?.totalBookings ?? 0;
  const { isSplitDesktop, horizontalPadding, shellStyle } = useResponsive();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: horizontalPadding, paddingBottom: 48 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={shellStyle}>
        {/* Admin Super Badge Header */}
        <View style={styles.adminHeaderCard}>
          <View style={styles.adminTopRow}>
            <View style={styles.adminBadge}>
              <SetuIcon name="shield-check" size={18} color="#FFFFFF" />
              <Text style={styles.adminBadgeText}>
                {pickLang(language, 'SETU केंद्रीय एडमिन नियंत्रण कक्ष (Admin Hub)', 'SETU Central Admin Control Hub', 'SETU Admin Control Hub')}
              </Text>
            </View>
          </View>
          <Text style={styles.adminDesc}>
            {pickLang(
              language,
              'सभी API हेल्थ (MongoDB, Cloudinary, Firebase, Fast2SMS, SETU AI), KYC, एस्क्रो व SETU-HERO AI।',
              'API Health (MongoDB, Cloudinary, Firebase, Fast2SMS, SETU AI), KYC Desk, Escrow & SETU-HERO AI.',
              'API Health, KYC Desk, Escrow aur SETU-HERO AI.'
            )}
          </Text>
          {/* Exclusive 4-Tab Control Switcher */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
            <View style={styles.adminTabsRow}>
              {[
                { key: 'OVERVIEW' as AdminTab, label: '📊 अवलोकन & KYC' },
                { key: 'CATEGORIES' as AdminTab, label: '🗂️ कैटेगरी कंट्रोल' },
                { key: 'OPERATIONS' as AdminTab, label: '🛡️ मॉडरेशन, टिकट व लेज़र' },
                { key: 'SYSTEM_APIS' as AdminTab, label: '🔑 API व सिस्टम हब' },
                { key: 'DIRECTORY' as AdminTab, label: '🗃️ डेटाबेस व ब्रॉडकास्ट' },
                { key: 'HERO_AI' as AdminTab, label: '🤖 SETU-HERO AI' },
              ].map((tb) => {
                const isActive = activeTab === tb.key;
                return (
                  <TouchableOpacity
                    key={tb.key}
                    style={[
                      styles.adminTabBtn,
                      isActive && styles.adminTabBtnActive,
                      tb.key === 'HERO_AI' && !isActive && styles.adminTabBtnHero,
                    ]}
                    onPress={() => {
                      setActiveTab(tb.key);
                      if (tb.key === 'CATEGORIES') void loadCategoryConfigFromServer();
                      if (tb.key !== 'OVERVIEW' && tb.key !== 'CATEGORIES') void loadSystemControl();
                      if (tb.key === 'OPERATIONS') void loadOperationsDesk();
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.adminTabText, isActive && styles.adminTabTextActive]}>
                      {tb.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* TAB 1C: PARTNER & SERVICE CATEGORY VISIBILITY CONTROL (HIDE / UNHIDE / ASSIGN) */}
        {activeTab === 'CATEGORIES' && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>
                  🗂️ {pickLang(language, 'पार्टनर व होमपेज कैटेगरी कंट्रोल (Show / Hide)', 'Partner & Service Category Control', 'Category Visibility Control')}
                </Text>
                <Text style={styles.sectionSub}>
                  {pickLang(
                    language,
                    'यहाँ से तय करें कि कारीगर फॉर्म, टर्नकी फॉर्म और ग्राहक होमपेज पर कौन-सी श्रेणियाँ दिखें और कौन-सी छुपी रहें:',
                    'Toggle categories visible or hidden and pick where each category appears across forms & homepage:',
                    'Yahan se choose karein kaunsi category dikhani hai aur kaunsi hide rakhni hai:'
                  )}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.approveBtn, { paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }, savingCatConfig && { opacity: 0.6 }]}
                disabled={savingCatConfig}
                onPress={() => void handleSaveCategoryConfig(draftCatConfig)}
              >
                <Ionicons name="save-outline" size={15} color="#FFFFFF" />
                <Text style={styles.approveBtnText}>
                  {savingCatConfig
                    ? pickLang(language, 'सेव हो रहा...', 'Saving...', 'Saving...')
                    : pickLang(language, 'सेव व लाइव लागू करें', 'Save & Apply Live', 'Save & Apply Live')}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Sub-tabs for Karigar Skills (22) vs Turnkey (9) vs Supply (9) */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {([
                {
                  id: 'SKILLS' as const,
                  label: `👷 ${pickLang(language, 'कारीगर सेवाएं', 'Karigar Services', 'Karigar Services')} (${Object.values(draftCatConfig.skills || {}).filter((x) => x.visible).length}/${SERVICE_CATEGORIES.length})`,
                },
                {
                  id: 'TURNKEY' as const,
                  label: `🏢 ${pickLang(language, 'टर्नकी समूह', 'Turnkey Groups', 'Turnkey Groups')} (${Object.values(draftCatConfig.turnkey || {}).filter((x) => x.visible).length}/${PROJECT_SERVICE_CATEGORIES.length})`,
                },
                {
                  id: 'SUPPLY' as const,
                  label: `🏪 ${pickLang(language, 'सप्लायर श्रेणियाँ', 'Supply Groups', 'Supply Groups')} (${Object.values(draftCatConfig.supply || {}).filter((x) => x.visible).length}/${supplyGroups.length})`,
                },
              ]).map((st) => {
                const act = catSectionTab === st.id;
                return (
                  <TouchableOpacity
                    key={st.id}
                    onPress={() => setCatSectionTab(st.id)}
                    style={[
                      styles.targetChip,
                      act && { backgroundColor: '#0F172A', borderColor: '#0F172A' },
                    ]}
                  >
                    <Text style={[styles.targetChipText, act && { color: '#FFFFFF' }]}>{st.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Search + One-Tap Core-9 / Show All Actions */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
              <TextInput
                style={[styles.adminInput, { flex: 1, minWidth: 200, marginBottom: 0 }]}
                placeholder={pickLang(language, 'श्रेणी नाम खोजें...', 'Search category name...', 'Category search karein...')}
                value={catSearchQuery}
                onChangeText={setCatSearchQuery}
              />
              {catSectionTab === 'SKILLS' && (
                <>
                  <TouchableOpacity
                    style={[styles.targetChip, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}
                    onPress={() => {
                      const def = buildDefaultCategoryConfig();
                      setDraftCatConfig((prev) => ({ ...prev, skills: def.skills }));
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#92400E' }}>
                      🎯 {pickLang(language, 'डिफ़ॉल्ट 9 सक्रिय करें', 'Reset Core 9', 'Default 9 Rakhein')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.targetChip, { backgroundColor: '#DCFCE7', borderColor: '#16A34A' }]}
                    onPress={() => {
                      setDraftCatConfig((prev) => {
                        const nextSkills = { ...prev.skills };
                        Object.keys(nextSkills).forEach((k) => {
                          nextSkills[k] = { ...nextSkills[k], visible: true, inKarigar: true, inCustomerHome: true };
                        });
                        return { ...prev, skills: nextSkills };
                      });
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#166534' }}>
                      ✅ {pickLang(language, 'सभी 22 दिखाएँ', 'Show All 22', 'Sabhi 22 Dikhayein')}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* List of Categories */}
            <View style={{ gap: 10, marginTop: 12 }}>
              {catSectionTab === 'SKILLS' &&
                SERVICE_CATEGORIES.filter((c) => {
                  const q = catSearchQuery.trim().toLowerCase();
                  return !q || c.nameEn.toLowerCase().includes(q) || c.nameHi.toLowerCase().includes(q);
                }).map((cat) => {
                  const rule = draftCatConfig.skills?.[cat.id] || {
                    id: cat.id,
                    visible: true,
                    inKarigar: true,
                    inCustomerHome: true,
                    inTurnkey: false,
                    order: cat.number,
                  };
                  const updateSkillRule = (patch: Partial<typeof rule>) => {
                    setDraftCatConfig((prev) => ({
                      ...prev,
                      skills: {
                        ...prev.skills,
                        [cat.id]: { ...rule, ...patch },
                      },
                    }));
                  };
                  return (
                    <View
                      key={cat.id}
                      style={[
                        styles.kycCard,
                        {
                          backgroundColor: rule.visible ? '#FFFFFF' : '#F8FAFC',
                          borderColor: rule.visible ? '#A7F3D0' : '#E2E8F0',
                          opacity: rule.visible ? 1 : 0.78,
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.kycName}>
                            {cat.number}. {pickLang(language, cat.nameHi, cat.nameEn, cat.nameEn)}
                          </Text>
                          <Text style={styles.kycDate}>
                            {cat.nameEn} • {cat.subcategories.length} {pickLang(language, 'उप-कार्य', 'sub-skills', 'sub-skills')}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View
                            style={{
                              backgroundColor: rule.visible ? '#DCFCE7' : '#FEE2E2',
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              borderRadius: 6,
                            }}
                          >
                            <Text style={{ fontSize: 10.5, fontWeight: '800', color: rule.visible ? '#15803D' : '#B91C1C' }}>
                              {rule.visible
                                ? pickLang(language, 'दिख रही है', 'VISIBLE', 'VISIBLE')
                                : pickLang(language, 'छुपी है', 'HIDDEN', 'HIDDEN')}
                            </Text>
                          </View>
                          <Switch
                            value={rule.visible}
                            onValueChange={(v) => updateSkillRule({ visible: v, inKarigar: v, inCustomerHome: v })}
                            trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                            thumbColor={rule.visible ? '#16A34A' : '#64748B'}
                          />
                        </View>
                      </View>

                      {rule.visible && (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          {(
                            [
                              {
                                key: 'inKarigar' as const,
                                label: pickLang(language, '👷 कारीगर फॉर्म', 'Karigar Form', 'Karigar Form'),
                              },
                              {
                                key: 'inCustomerHome' as const,
                                label: pickLang(language, '🏠 होम & जॉब पोस्ट', 'Home & Post Job', 'Home & Post Job'),
                              },
                              {
                                key: 'inTurnkey' as const,
                                label: pickLang(language, '🏢 टर्नकी सूची', 'Turnkey Pool', 'Turnkey Pool'),
                              },
                            ] as const
                          ).map((pl) => {
                            const active = Boolean(rule[pl.key]);
                            return (
                              <TouchableOpacity
                                key={pl.key}
                                onPress={() => updateSkillRule({ [pl.key]: !active } as any)}
                                style={{
                                  paddingHorizontal: 10,
                                  paddingVertical: 5,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderColor: active ? '#2563EB' : '#CBD5E1',
                                  backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                                }}
                              >
                                <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#1D4ED8' : '#64748B' }}>
                                  {active ? '✓ ' : '+ '}{pl.label}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                })}

              {catSectionTab === 'TURNKEY' &&
                PROJECT_SERVICE_CATEGORIES.filter((c) => {
                  const q = catSearchQuery.trim().toLowerCase();
                  return !q || c.nameEn.toLowerCase().includes(q) || c.nameHi.toLowerCase().includes(q);
                }).map((cat) => {
                  const rule = draftCatConfig.turnkey?.[cat.id] || {
                    id: cat.id,
                    rawId: cat.id.replace(/^project_/, ''),
                    visible: true,
                    inTurnkey: true,
                    inCustomerHome: true,
                    order: cat.number,
                  };
                  const updateTk = (patch: Partial<typeof rule>) => {
                    setDraftCatConfig((prev) => ({
                      ...prev,
                      turnkey: { ...prev.turnkey, [cat.id]: { ...rule, ...patch } },
                    }));
                  };
                  return (
                    <View
                      key={cat.id}
                      style={[styles.kycCard, { backgroundColor: rule.visible ? '#FFFFFF' : '#F8FAFC', opacity: rule.visible ? 1 : 0.75 }]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.kycName}>{cat.number}. {pickLang(language, cat.nameHi, cat.nameEn, cat.nameEn)}</Text>
                          <Text style={styles.kycDate}>{cat.subcategories.length} Turnkey Projects</Text>
                        </View>
                        <Switch
                          value={rule.visible}
                          onValueChange={(v) => updateTk({ visible: v, inTurnkey: v, inCustomerHome: v })}
                          trackColor={{ false: '#CBD5E1', true: '#C4B5FD' }}
                          thumbColor={rule.visible ? '#6D28D9' : '#64748B'}
                        />
                      </View>
                    </View>
                  );
                })}

              {catSectionTab === 'SUPPLY' &&
                supplyGroups
                  .filter((g) => {
                    const q = catSearchQuery.trim().toLowerCase();
                    const gEn = String((g as any).nameEn || g.id || '');
                    return !q || gEn.toLowerCase().includes(q) || String(g.nameHi || '').toLowerCase().includes(q);
                  })
                  .map((grp) => {
                    const grpEnLabel = String((grp as any).nameEn || grp.id.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase()));
                    const rule = draftCatConfig.supply?.[grp.id] || {
                      id: grp.id,
                      visible: true,
                      inSupplier: true,
                      inCustomerHome: true,
                      order: 1,
                    };
                    const updateSup = (patch: Partial<typeof rule>) => {
                      setDraftCatConfig((prev) => ({
                        ...prev,
                        supply: { ...prev.supply, [grp.id]: { ...rule, ...patch } },
                      }));
                    };
                    return (
                      <View
                        key={grp.id}
                        style={[styles.kycCard, { backgroundColor: rule.visible ? '#FFFFFF' : '#F8FAFC', opacity: rule.visible ? 1 : 0.75 }]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.kycName}>{pickLang(language, grp.nameHi, grpEnLabel, grpEnLabel)}</Text>
                            <Text style={styles.kycDate}>{grp.items.length} Store Categories</Text>
                          </View>
                          <Switch
                            value={rule.visible}
                            onValueChange={(v) => updateSup({ visible: v, inSupplier: v, inCustomerHome: v })}
                            trackColor={{ false: '#CBD5E1', true: '#99F6E4' }}
                            thumbColor={rule.visible ? '#0F766E' : '#64748B'}
                          />
                        </View>
                      </View>
                    );
                  })}
            </View>
          </View>
        )}

        {/* TAB 1B: P3 MODERATION, RATE OVERRIDES, TICKETS, RECONCILIATION & AUDIT TRAIL */}
        {activeTab === 'OPERATIONS' && (
          <View style={{ gap: 14 }}>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>💳 पेमेंट रिकॉन्सिलिएशन व सेटलमेंट लेज़र (Demo Excluded)</Text>
                <TouchableOpacity style={styles.refreshPill} onPress={loadOperationsDesk}>
                  <Ionicons name="refresh" size={13} color="#FFFFFF" />
                  <Text style={styles.refreshPillText}>रिफ्रेश</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.sectionSub}>
                GPV: ₹{Number(opsReconcil?.totals?.grossBookingValue || 0).toLocaleString('en-IN')} • कैश लीड फीस: ₹{Number(opsReconcil?.totals?.totalCashLeadFees || 0).toLocaleString('en-IN')} • एस्क्रो होल्ड: ₹{Number(opsReconcil?.totals?.escrowHeld || 0).toLocaleString('en-IN')} • रिफंड: ₹{Number(opsReconcil?.totals?.refundedAmount || 0).toLocaleString('en-IN')}
              </Text>
              {(opsReconcil?.ledger || opsReconcil?.rows || []).slice(0, 8).map((row: any, idx: number) => (
                <View key={idx} style={styles.dirRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kycName}>{row.partnerName || row.kind} ({row.bookingStatus || row.paymentStatus})</Text>
                    <Text style={styles.kycDate}>{row.customerName} • {row.paymentMethod} • Fee ₹{row.platformFee}</Text>
                  </View>
                  <Text style={{ fontWeight: '900', color: '#047857' }}>₹{Number(row.grandTotal || 0).toLocaleString('en-IN')}</Text>
                </View>
              ))}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>
                {pickLang(language, 'शहर-वार मानक दर ओवरराइड (Rate Sources)', 'City Benchmark Rate Sources', 'City-Wise Rate Sources')}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                <TextInput
                  style={[styles.adminInput, { flex: 1.3 }, rateOverrideError && !overrideItem.trim() && { borderColor: '#DC2626', borderWidth: 1.5 }]}
                  value={overrideItem}
                  onChangeText={(v) => {
                    setOverrideItem(v);
                    if (rateOverrideError) setRateOverrideError('');
                  }}
                  placeholder={pickLang(language, 'आइटम (जैसे: टाइल फिटिंग)', 'Item (e.g. Tile Fitting)', 'Item (e.g. Tile Fitting)')}
                />
                <TextInput
                  style={[styles.adminInput, { flex: 1 }]}
                  value={overrideCity}
                  onChangeText={setOverrideCity}
                  placeholder={pickLang(language, 'शहर', 'City', 'City')}
                />
                <TextInput
                  style={[styles.adminInput, { width: 88 }, rateOverrideError && (!Number(overrideRate) || Number(overrideRate) <= 0) && { borderColor: '#DC2626', borderWidth: 1.5 }]}
                  keyboardType="numeric"
                  value={overrideRate}
                  onChangeText={(v) => {
                    setOverrideRate(v.replace(/[^0-9.]/g, ''));
                    if (rateOverrideError) setRateOverrideError('');
                  }}
                  placeholder={pickLang(language, '₹ दर', 'Rate ₹', 'Rate ₹')}
                />
                <TextInput style={[styles.adminInput, { width: 72 }]} value={overrideUnit} onChangeText={setOverrideUnit} placeholder="Unit" />
              </View>
              <TextInput
                style={styles.adminInput}
                value={overrideSource}
                onChangeText={setOverrideSource}
                placeholder="CPWD / MP SOR / Market Survey"
              />
              {rateOverrideError ? (
                <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
                  {rateOverrideError}
                </Text>
              ) : null}
              <TouchableOpacity
                style={styles.approveBtn}
                onPress={async () => {
                  const numericRate = Number(overrideRate);
                  if (!overrideItem.trim() || !Number.isFinite(numericRate) || numericRate <= 0) {
                    setRateOverrideError(
                      pickLang(
                        language,
                        'कृपया आइटम का नाम और सही दर (0 से अधिक) दर्ज करें।',
                        'Please enter an item name and valid positive rate.',
                        'Please item ka naam aur sahi rate daalein.'
                      )
                    );
                    return;
                  }
                  setRateOverrideError('');
                  const r = await ApiService.saveAdminRateOverride({
                    itemName: overrideItem.trim(),
                    city: overrideCity.trim() || 'Bhopal',
                    rate: numericRate,
                    unit: overrideUnit.trim() || 'sq.ft',
                    source: overrideSource.trim() || 'Admin Survey',
                  });
                  if (r?.success) {
                    setOverrideItem('');
                    setOverrideRate('');
                    await loadOperationsDesk();
                    showAppToast(
                      pickLang(language, 'दर ओवरराइड सेव', 'Rate Source Saved', 'Rate Source Save Ho Gaya'),
                      pickLang(language, 'अनुमान व कोटेशन संदर्भ अपडेट हो गया।', 'BOQ benchmark rate updated successfully.', 'Market benchmark update ho gaya.'),
                      'success'
                    );
                  } else {
                    setRateOverrideError(r?.error || 'Failed to save rate source.');
                  }
                }}
              >
                <Text style={styles.approveBtnText}>
                  {pickLang(language, 'दर ओवरराइड सहेजें', 'Save Rate Source', 'Save Rate Source')}
                </Text>
              </TouchableOpacity>
              {opsRateOverrides.map((ov: any, idx: number) => (
                <Text key={idx} style={[styles.kycDate, { marginTop: 4 }]}>
                  • {ov.itemName} ({ov.city}): ₹{ov.rate}/{ov.unit} [{ov.source}]
                </Text>
              ))}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>🚫 कैटलॉग व खाता मॉडरेशन (Approve / Suspend)</Text>
              {(systemControl?.contractors || []).slice(0, 6).map((c: any) => {
                const cid = c.customId || c.id || c._id;
                return (
                  <View key={cid} style={styles.dirRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.kycName}>{c.name} [{c.moderationStatus || 'APPROVED'}]</Text>
                      <Text style={styles.kycDate}>{c.category} • {c.city || 'भोपाल'}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.approveBtn, { paddingHorizontal: 12, paddingVertical: 7, flex: 0, flexShrink: 0, minWidth: 84 }]}
                      onPress={async () => {
                        await ApiService.moderateCatalogItem('CONTRACTOR', cid, c.moderationStatus === 'SUSPENDED' ? 'APPROVED' : 'SUSPENDED');
                        void loadSystemControl();
                      }}
                    >
                      <Text style={styles.approveBtnText}>{c.moderationStatus === 'SUSPENDED' ? 'चालू करें' : 'सस्पेंड'}</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>🎫 ग्राहक व पार्टनर सहायता टिकट ({opsTickets.length})</Text>
              {opsTickets.slice(0, 8).map((tk: any) => (
                <View key={tk.id || tk.customId} style={styles.dirRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kycName}>{tk.subject} ({tk.status})</Text>
                    <Text style={styles.kycDate}>{tk.description}</Text>
                  </View>
                  {tk.status !== 'RESOLVED' && (
                    <TouchableOpacity
                      style={[styles.approveBtn, { paddingHorizontal: 12, paddingVertical: 7, flex: 0, flexShrink: 0, minWidth: 84 }]}
                      onPress={async () => {
                        await ApiService.updateAdminSupportTicket(tk.id || tk.customId, 'RESOLVED', 'Admin द्वारा समाधान पूर्ण');
                        await loadOperationsDesk();
                      }}
                    >
                      <Text style={styles.approveBtnText}>✓ हल करें</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>📜 एडमिन ऑडिट लॉग ({opsAuditLogs.length})</Text>
              {opsAuditLogs.slice(0, 12).map((log: any, idx: number) => (
                <Text key={idx} style={[styles.kycDate, { marginBottom: 4 }]}>
                  • [{log.action}] {log.targetType} #{String(log.targetId || '').slice(-6)} — {log.note || ''} ({log.createdAt ? new Date(log.createdAt).toLocaleString() : ''})
                </Text>
              ))}
            </View>
          </View>
        )}

        {/* TAB 2: COMPLETE API & SYSTEM CONTROL VAULT */}
        {activeTab === 'SYSTEM_APIS' && (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <SetuIcon name="sliders" size={18} color="#2563EB" />
                <Text style={styles.sectionTitle}>
                  {pickLang(language, 'सभी API व सर्वर हेल्थ कंट्रोल', 'API & Infrastructure Health', 'API & Server Health Control')}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.refreshPill, loadingControl && { opacity: 0.7 }]}
                onPress={() => void loadSystemControl(true)}
                disabled={loadingControl}
              >
                <SetuIcon name="refresh" size={13} color="#FFFFFF" />
                <Text style={styles.refreshPillText}>
                  {loadingControl
                    ? pickLang(language, 'स्कैन जारी...', 'Scanning...', 'Scanning...')
                    : pickLang(language, 'स्कैन करें', 'Refresh', 'Refresh')}
                </Text>
              </TouchableOpacity>
            </View>

            {systemControlError ? (
              <View style={{ backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 8 }}>
                <Text style={{ color: '#B91C1C', fontSize: 12, fontWeight: '700' }}>{systemControlError}</Text>
              </View>
            ) : null}

            {systemControl?.integrations ? (
              <View style={{ gap: 10, marginTop: 6 }}>
                {[
                  {
                    name: 'MongoDB Atlas Cloud Database',
                    ok: Boolean(systemControl.integrations.mongodb?.connected),
                    statusText:
                      systemControl.integrations.mongodb?.statusBadge ||
                      (systemControl.integrations.mongodb?.connected ? 'Healthy' : 'Down'),
                    detail: `${systemControl.integrations.mongodb?.engine || 'Cloud Atlas'}${
                      systemControl.integrations.mongodb?.latencyMs !== null &&
                      systemControl.integrations.mongodb?.latencyMs !== undefined
                        ? ` • Latency: ${systemControl.integrations.mongodb.latencyMs} ms`
                        : ''
                    }`,
                  },
                  {
                    name: 'Cloudinary Media CDN',
                    ok: Boolean(systemControl.integrations.cloudinary?.configured),
                    statusText: systemControl.integrations.cloudinary?.configured ? 'Healthy' : 'Down',
                    detail: `Storage Ready • Cloud: ${systemControl.integrations.cloudinary?.cloudName || 'Configured'}`,
                  },
                  {
                    name: 'Firebase Authentication',
                    ok: Boolean(systemControl.integrations.firebase?.configured),
                    statusText: systemControl.integrations.firebase?.configured ? 'Healthy' : 'Down',
                    detail: `Google & Email Auth Active`,
                  },
                  {
                    name: 'Fast2SMS OTP Gateway',
                    ok: Boolean(systemControl.integrations.sms?.configured),
                    statusText: systemControl.integrations.sms?.configured ? 'Healthy' : 'Down',
                    detail: `Provider: ${systemControl.integrations.sms?.provider || 'Fast2SMS'} • Route: ${systemControl.integrations.sms?.route || 'q'}`,
                  },
                  {
                    name: 'SETU AI & Voice Engine',
                    ok: Boolean(systemControl.integrations.ai?.geminiConfigured || systemControl.integrations.python?.ok),
                    statusText:
                      systemControl.integrations.ai?.geminiConfigured || systemControl.integrations.python?.ok
                        ? 'Healthy'
                        : 'Fallback',
                    detail: `Runtime: ${systemControl.integrations.python?.runtime || 'Node/TS Engine'} • Edge-TTS: Active • Cache: ${systemControl.integrations.ai?.cacheEntries ?? 0}`,
                  },
                  {
                    name: 'JWT Security Shield',
                    ok: Boolean(systemControl.integrations.jwt?.strong),
                    statusText: systemControl.integrations.jwt?.strong ? 'Healthy' : 'Check',
                    detail: systemControl.integrations.jwt?.strong
                      ? '256-bit Strong Production Key Active'
                      : 'Configure strong JWT_SECRET env var',
                  },
                ].map((srv, idx) => (
                  <View key={idx} style={styles.apiStatusCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.apiName}>{srv.name}</Text>
                      <Text style={styles.apiDetail}>{srv.detail}</Text>
                    </View>
                    <View style={[styles.kycStatusBadge, { backgroundColor: srv.ok ? '#ECFDF5' : '#FEF2F2' }]}>
                      <Text style={[styles.kycStatusText, { color: srv.ok ? '#059669' : '#DC2626' }]}>
                        {srv.statusText}
                      </Text>
                    </View>
                  </View>
                ))}

                {/* Admin Instant Action Controls */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  <TouchableOpacity style={styles.adminActionBtn} onPress={handleCheckSmsBalance}>
                    <Text style={styles.adminActionBtnText}>💰 Fast2SMS लाइव बैलेंस जांचें</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.adminActionBtn, { backgroundColor: '#7C3AED' }]}
                    onPress={handleResetAiCircuits}
                  >
                    <Text style={styles.adminActionBtnText}>⚡ AI सर्किट व कैश रीसेट</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.adminActionBtn,
                      {
                        backgroundColor: systemControl?.integrations?.ai?.sovereignOnly ? '#059669' : '#1E293B',
                      },
                    ]}
                    onPress={handleToggleSovereign}
                    disabled={sovereignPending}
                  >
                    <Text style={styles.adminActionBtnText}>
                      {sovereignPending
                        ? 'अपडेट हो रहा...'
                        : systemControl?.integrations?.ai?.sovereignOnly
                        ? '🔒 Sovereign Self-RAG: ON (बाहरी API बंद)'
                        : '🌐 Hybrid AI Mode: ON (RAG + Gemini)'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.adminActionBtn, { backgroundColor: '#D97706' }]}
                    onPress={() => {
                      setActiveTab('HERO_AI');
                      void handleAskHeroAI('डेटाबेस और RAG इंडेक्स ऑटो-फिक्स और सिंक करो', 'AUTO_FIX_DATABASE');
                    }}
                  >
                    <Text style={styles.adminActionBtnText}>🔧 ऑटो-फिक्स DB & RAG सिंक</Text>
                  </TouchableOpacity>
                </View>

                {smsBalanceData && (
                  <View style={styles.smsBalBox}>
                    <Text style={styles.apiName}>लाइव SMS गेटवे जांच परिणाम:</Text>
                    <Text style={styles.apiDetail}>
                      Fast2SMS: {smsBalanceData.fast2sms?.balance !== null ? `₹${smsBalanceData.fast2sms.balance}` : smsBalanceData.fast2sms?.error || 'N/A'} | 2Factor: {smsBalanceData.twoFactor?.balance ?? (smsBalanceData.twoFactor?.error || 'N/A')}
                    </Text>
                  </View>
                )}

                {/* Runtime Logs */}
                <View style={{ marginTop: 8 }}>
                  <Text style={styles.sectionTitle}>🪵 हालिया सर्वर व सुरक्षा लॉग ({(systemControl.runtimeErrors || []).length})</Text>
                  {(systemControl.runtimeErrors || []).length === 0 ? (
                    <Text style={[styles.sectionSub, { marginTop: 4, color: '#15803D' }]}>
                      ✅ अभी तक कोई रनटाइम सर्वर त्रुटि दर्ज नहीं हुई।
                    </Text>
                  ) : (
                    (systemControl.runtimeErrors || []).slice(0, 8).map((lg: any, i: number) => (
                      <Text key={i} style={styles.logLineText}>
                        [{lg.time}] {lg.route} — {lg.message}
                      </Text>
                    ))
                  )}
                </View>
              </View>
            ) : loadingControl ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 20 }} />
            ) : (
              <TouchableOpacity
                style={[styles.approveBtn, { marginTop: 10 }]}
                onPress={() => void loadSystemControl(true)}
              >
                <Text style={styles.approveBtnText}>
                  {pickLang(language, 'सिस्टम स्टेटस लोड करें', 'Load System Health', 'Load System Health')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* TAB 3: LIVE PLATFORM DIRECTORY & BROADCAST */}
        {activeTab === 'DIRECTORY' && (
          <View style={{ gap: 14 }}>
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>
                {pickLang(language, 'आधिकारिक ब्रॉडकास्ट नोटिफिकेशन भेजें', 'Broadcast Platform Notification', 'Broadcast Notification Bhejein')}
              </Text>
              <Text style={styles.sectionSub}>
                {pickLang(
                  language,
                  'सीधे ग्राहकों, कारीगरों, ठेकेदारों या दुकानदारों की ऐप बेल में तुरंत अलर्ट भेजें:',
                  'Send live in-app notifications directly to Customers, Karigars, Contractors, or Stores:',
                  'Customers, Karigars, Contractors ya Stores ko turant alert bhejein:'
                )}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 8 }}>
                {(['ALL', 'CUSTOMER', 'KARIGAR', 'CONTRACTOR', 'VENDOR'] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    style={[styles.targetChip, broadcastTarget === r && styles.targetChipActive]}
                    onPress={() => setBroadcastTarget(r)}
                  >
                    <Text style={[styles.targetChipText, broadcastTarget === r && { color: '#FFFFFF' }]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={[styles.adminInput, broadcastError && !broadcastTitle.trim() && { borderColor: '#DC2626', borderWidth: 1.5 }]}
                placeholder={pickLang(language, 'शीर्षक (जैसे: मानसून वाटरप्रूफिंग स्पेशल ऑफर)', 'Notification Title', 'Notification Title')}
                value={broadcastTitle}
                onChangeText={(v) => {
                  setBroadcastTitle(v);
                  if (broadcastError) setBroadcastError('');
                }}
              />
              <TextInput
                style={[styles.adminInput, { minHeight: 68, textAlignVertical: 'top' }, broadcastError && !broadcastMsg.trim() && { borderColor: '#DC2626', borderWidth: 1.5 }]}
                placeholder={pickLang(language, 'पूरा संदेश लिखें...', 'Write notification message...', 'Message likhein...')}
                multiline
                value={broadcastMsg}
                onChangeText={(v) => {
                  setBroadcastMsg(v);
                  if (broadcastError) setBroadcastError('');
                }}
              />
              {broadcastError ? (
                <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700', marginBottom: 8 }}>{broadcastError}</Text>
              ) : null}
              <TouchableOpacity
                style={styles.approveBtn}
                onPress={handleSendBroadcast}
                disabled={sendingBroadcast}
              >
                <Text style={styles.approveBtnText}>
                  {sendingBroadcast
                    ? pickLang(language, 'भेजा जा रहा है...', 'Sending...', 'Bheja ja raha hai...')
                    : pickLang(language, 'सभी को नोटिफिकेशन भेजें', 'Send Broadcast Alert', 'Broadcast Alert Bhejein')}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>
                👷 लाइव कारीगर ({systemControl?.contractors?.length || 0}) • 🧱 सामग्री ({systemControl?.materials?.length || 0}) • 👤 यूज़र ({systemControl?.users?.length || 0})
              </Text>
              {(systemControl?.contractors || []).slice(0, 10).map((c: any) => (
                <View key={c.customId || c.id || c._id} style={styles.dirRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kycName}>{c.name} {c.verified ? '✓' : '⏳'}</Text>
                    <Text style={styles.kycDate}>{c.category} • {c.city || 'भोपाल'}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.rejectBtn}
                    onPress={() => handleDeleteDirectoryItem('contractor', c.customId || c.id || c._id, c.name)}
                  >
                    <Text style={styles.rejectBtnText}>हटाएं</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {(systemControl?.materials || []).slice(0, 10).map((m: any) => (
                <View key={m.customId || m.id || m._id} style={styles.dirRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kycName}>{m.name} (₹{m.sellingPrice})</Text>
                    <Text style={styles.kycDate}>{m.storeName} • {m.category}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.rejectBtn}
                    onPress={() => handleDeleteDirectoryItem('material', m.customId || m.id || m._id, m.name)}
                  >
                    <Text style={styles.rejectBtnText}>हटाएं</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {(systemControl?.users || []).slice(0, 10).map((u: any) => (
                <View key={u._id || u.id || u.setuId} style={styles.dirRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kycName}>{u.name} ({u.role})</Text>
                    <Text style={styles.kycDate}>{u.setuId} • {u.email || u.phone}</Text>
                  </View>
                  {u.role !== 'ADMIN' && (
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => handleDeleteDirectoryItem('user', u.setuId || u._id || u.id, u.name)}
                    >
                      <Text style={styles.rejectBtnText}>हटाएं</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 4: EXCLUSIVE PRIVATE ADMIN PERSONAL AI ("SETU-HERO") */}
        {activeTab === 'HERO_AI' && (
          <View style={styles.heroConsoleCard}>
            <View style={styles.heroHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={styles.heroAvatar}>
                  <SetuIcon name="shield-check" size={18} color="#F59E0B" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.heroTitle}>
                      {pickLang(language, 'SETU-HERO • प्राइवेट AI कमांडर (COO)', 'SETU-HERO • Admin AI Commander', 'SETU-HERO • Admin AI Commander')}
                    </Text>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: systemControlError ? '#450A0A' : '#064E3B',
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 99,
                      }}
                    >
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: systemControlError ? '#EF4444' : '#10B981',
                        }}
                      />
                      <Text style={{ fontSize: 10, fontWeight: '800', color: systemControlError ? '#FCA5A5' : '#6EE7B7' }}>
                        {systemControlError ? 'Offline' : 'Online'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.heroSub}>
                    {pickLang(
                      language,
                      'वेबसाइट कोड ऑडिट, डेटाबेस ऑटो-फिक्स, RAG ज्ञान व बिज़नेस ग्रोथ प्लानर',
                      'Code Audit, Database Auto-Fix, RAG Knowledge & Business Growth Console',
                      'Code Audit, DB Auto-Fix, RAG Knowledge aur Growth Console'
                    )}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={handleToggleSovereign}
                disabled={sovereignPending}
                style={{
                  backgroundColor: systemControl?.integrations?.ai?.sovereignOnly ? '#065F46' : '#1E293B',
                  borderWidth: 1,
                  borderColor: systemControl?.integrations?.ai?.sovereignOnly ? '#10B981' : '#F59E0B',
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 99,
                }}
              >
                <Text style={{ color: '#FDE68A', fontSize: 10, fontWeight: '900' }}>
                  {systemControl?.integrations?.ai?.sovereignOnly ? 'Self-RAG ONLY' : 'RAG + Gemini'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Quick One-Tap Admin & Auto-Fix Commands */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[
                  { label: '👑 बिज़नेस ग्रोथ प्लान', q: 'बिज़नेस को तेज़ी से आगे बढ़ाने और कमाई 10x करने का बेस्ट प्लान बताओ' },
                  { label: '🛡️ फुल कोड रीड & ऑडिट', q: 'वेबसाइट का पूरा कोड रीड और सुरक्षा ऑडिट करो', act: 'RUN_DEEP_AUDIT' },
                  { label: '🔧 ऑटो-फिक्स डेटाबेस', q: 'डेटाबेस की कमियां व टियर अपने-आप ठीक करो', act: 'AUTO_FIX_DATABASE' },
                  { label: '🧠 RAG इंडेक्स रिबिल्ड', q: 'RAG नॉलेज इंडेक्स को अभी ताज़ा रिबिल्ड करो', act: 'REBUILD_RAG_INDEX' },
                  { label: '✅ वैध KYC ऑटो-स्वीकृत', q: 'सभी पूर्ण और वैध KYC आवेदनों को तुरंत सत्यापित करो', act: 'AUTO_APPROVE_VALID_KYC' },
                  { label: '🐞 बग व एरर जांच', q: 'कौन से बग या API एरर आ रहे हैं' },
                  { label: '💼 खाते, एस्क्रो & KYC', q: 'अकाउंट, एस्क्रो और KYC का पूरा हिसाब दो' },
                ].map((chip, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.heroQuickChip}
                    onPress={() => void handleAskHeroAI(chip.q, (chip as any).act)}
                  >
                    <Text style={styles.heroQuickChipText}>{chip.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            {/* Messages Thread */}
            <View style={{ gap: 10 }}>
              {heroMessages.map((msg) => (
                <View
                  key={msg.id}
                  style={msg.role === 'user' ? styles.heroUserBubble : styles.heroBotBubble}
                >
                  {typeof msg.score === 'number' && (
                    <View style={styles.scorePill}>
                      <Text style={styles.scorePillText}>SECURITY SCORE: {msg.score}/100</Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    {msg.role === 'user' ? (
                      <Text style={styles.heroUserText}>{msg.text}</Text>
                    ) : (
                      renderFormattedHeroMarkdown(msg.text, styles.heroBotText, '#FFFFFF')
                    )}
                  </View>
                  {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {msg.actions.map((act) => (
                        <TouchableOpacity
                          key={act.id}
                          style={styles.heroExecBtn}
                          onPress={() => void handleAskHeroAI(act.label, act.id)}
                        >
                          <Text style={styles.heroExecBtnText}>{act.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ))}
              {heroLoading && <ActivityIndicator color="#F59E0B" style={{ marginVertical: 8 }} />}
            </View>

            {/* Command Input */}
            <View style={styles.heroInputRow}>
              <TextInput
                style={styles.heroTextInput}
                placeholder="बॉस आदेश दें (जैसे: कोड ऑडिट करो / ऑटो फिक्स करो / बिज़नेस प्लान दो)..."
                placeholderTextColor="#94A3B8"
                value={heroInput}
                onChangeText={setHeroInput}
                onSubmitEditing={() => void handleAskHeroAI()}
              />
              <TouchableOpacity style={styles.heroSendBtn} onPress={() => void handleAskHeroAI()}>
                <Ionicons name="send" size={16} color="#0F172A" />
              </TouchableOpacity>
            </View>

            {/* Direct Teach SETU AI & HERO AI RAG Memory Form */}
            <View style={styles.teachRagBox}>
              <Text style={styles.teachRagTitle}>🎓 दोनों AI (Customer SETU & SETU-HERO) को नया नियम / रेट सिखाएँ</Text>
              <Text style={styles.teachRagSub}>
                यहाँ जो भी नया रेट, शहर ऑफर या नियम जोड़ेंगे, वह तुरंत MongoDB + RAG में सेव होकर दोनों AI को याद हो जाएगा:
              </Text>
              <TextInput
                style={styles.teachRagInput}
                placeholder="विषय (जैसे: इंदौर 10x10 छत वॉटरप्रूफिंग या सोलर सब्सिडी)"
                placeholderTextColor="#64748B"
                value={teachTopic}
                onChangeText={setTeachTopic}
              />
              <TextInput
                style={[styles.teachRagInput, { minHeight: 56 }]}
                placeholder="AI को सिखाने वाला सटीक नियम / विवरण (हिंदी या Hinglish में)..."
                placeholderTextColor="#64748B"
                multiline
                value={teachContent}
                onChangeText={setTeachContent}
              />
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  style={[styles.teachRagInput, { flex: 1, marginTop: 0 }]}
                  placeholder="मानक रेट (ऐच्छिक: जैसे ₹45/sq.ft)"
                  placeholderTextColor="#64748B"
                  value={teachRate}
                  onChangeText={setTeachRate}
                />
                <TouchableOpacity
                  style={styles.teachRagBtn}
                  onPress={handleTeachRagRule}
                  disabled={teachSaving}
                >
                  <Text style={styles.teachRagBtnText}>
                    {teachSaving ? 'सेव हो रहा...' : '🧠 AI को सिखाएँ'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <AdminAgentConsole
              language={language}
              onRefreshAdmin={() => {
                void loadSystemControl();
                void loadLiveMetrics();
              }}
            />
          </View>
        )}

        {/* TAB 1: EXISTING FINANCIAL OVERVIEW, KYC DESK, DISPUTES & AI LEARNING */}
        {activeTab === 'OVERVIEW' && (
          <>
            <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 12, padding: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 220 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#065F46' }}>
                  {pickLang(
                    language,
                    'लाइव प्रोडक्शन आंकड़े सक्रिय — डेमो डेटा वित्तीय गणना से बाहर रखा गया है।',
                    'Live Production Metrics Active — Demo data is excluded from financial totals.',
                    'Live Metrics Active — Sample data totals se alag rakha jata hai.'
                  )}
                </Text>
                {sampleSeedState ? (
                  <Text style={{ fontSize: 11, color: '#047857', marginTop: 2 }}>
                    {sampleSeedState.seeded
                      ? pickLang(
                          language,
                          `सैंपल डेटा सक्रिय (${sampleSeedState.counts?.contractors ?? 0} कारीगर, ${sampleSeedState.counts?.materials ?? 0} सामग्री)`,
                          `Sample Data Active (${sampleSeedState.counts?.contractors ?? 0} pros, ${sampleSeedState.counts?.materials ?? 0} items)`,
                          `Sample Data Active (${sampleSeedState.counts?.contractors ?? 0} pros)`
                        )
                      : pickLang(language, 'कोई सैंपल डेटा लोड नहीं है', 'No sample seed data loaded', 'Sample data loaded nahi hai')}
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                style={{
                  backgroundColor: sampleSeedState?.seeded ? '#DC2626' : '#059669',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 9,
                }}
                onPress={handleToggleSampleSeed}
                disabled={seedToggling}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' }}>
                  {seedToggling
                    ? pickLang(language, 'अपडेट हो रहा...', 'Updating...', 'Updating...')
                    : sampleSeedState?.seeded
                    ? pickLang(language, 'सैंपल डेटा हटाएँ (Clear)', 'Clear Sample Data', 'Clear Sample Data')
                    : pickLang(language, 'सैंपल डेटा लोड करें (Seed)', 'Seed Sample Data', 'Seed Sample Data')}
                </Text>
              </TouchableOpacity>
            </View>
            {/* Financial Metrics Grid (Live DB Values) — 4 columns on desktop, 2x2 on mobile/tablet */}
        <View style={[styles.metricsGridWrap, isSplitDesktop && styles.metricsGridDesktop]}>
          <View style={[styles.metricCard, isSplitDesktop ? styles.metricCardQuarter : styles.metricCardHalf]}>
            <Text style={styles.metricLabel}>सकल व्यापार (GPV)</Text>
            <Text style={styles.metricValue}>₹{gpv.toLocaleString('en-IN')}</Text>
            <Text style={styles.metricSub}>{totalBookingsCount} कुल बुकिंग्स मूल्य</Text>
          </View>

          <View style={[styles.metricCard, isSplitDesktop ? styles.metricCardQuarter : styles.metricCardHalf]}>
            <Text style={styles.metricLabel}>SETU प्लेटफॉर्म शुल्क</Text>
            <Text style={[styles.metricValue, { color: COLORS.accent }]}>₹{commission.toLocaleString('en-IN')}</Text>
            <Text style={styles.metricSub}>₹35 कैश / 5% एस्क्रो</Text>
          </View>

          <View style={[styles.metricCard, isSplitDesktop ? styles.metricCardQuarter : styles.metricCardHalf]}>
            <Text style={styles.metricLabel}>एस्क्रो में सुरक्षित राशि</Text>
            <Text style={[styles.metricValue, { color: COLORS.primary }]}>₹{escrowHeld.toLocaleString('en-IN')}</Text>
            <Text style={styles.metricSub}>सक्रिय बुकिंग टोकन होल्ड</Text>
          </View>

          <View style={[styles.metricCard, isSplitDesktop ? styles.metricCardQuarter : styles.metricCardHalf]}>
            <Text style={styles.metricLabel}>पंजीकृत उपयोगकर्ता व पार्टनर</Text>
            <Text style={styles.metricValue}>
              {totalUsersCount} पंजीकृत
            </Text>
            <Text style={styles.metricSub}>लाइव डेटाबेस गणना</Text>
          </View>
        </View>

        {/* SETU Open Jobs & Turnkey Hiring Approval Desk */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Ionicons name="briefcase" size={18} color="#7C3AED" />
              <Text style={styles.sectionTitle}>
                📢 {pickLang(
                  language,
                  `SETU ओपन जॉब्स व टर्नकी हायरिंग अप्रूवल (${adminJobs.filter((j) => (j.moderationStatus || 'APPROVED') === 'PENDING').length} लंबित)`,
                  `Open Jobs & Turnkey Hiring Approval (${adminJobs.filter((j) => (j.moderationStatus || 'APPROVED') === 'PENDING').length} Pending)`,
                  `Open Jobs & Hiring Approval (${adminJobs.filter((j) => (j.moderationStatus || 'APPROVED') === 'PENDING').length} Pending)`
                )}
              </Text>
            </View>
            <TouchableOpacity style={styles.refreshPill} onPress={loadLiveMetrics} activeOpacity={0.8}>
              <Ionicons name="refresh" size={13} color="#FFFFFF" />
              <Text style={styles.refreshPillText}>रिफ्रेश</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.sectionSub}>
            {pickLang(
              language,
              'टर्नकी कॉन्ट्रैक्टर व ग्राहकों के पोस्ट किए गए जॉब्स/हायरिंग रिक्वायरमेंट की जांच कर Approve या Reject करें — Approve होते ही SETU Open Jobs पर लाइव दिखेगा।',
              'Review Turnkey Hiring posts, volume/days/rate & custom form questions. Approved posts go live immediately on SETU Open Jobs.',
              'Turnkey hiring aur customer jobs check karke Approve/Reject karein.'
            )}
          </Text>

          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => {
              const cnt =
                st === 'ALL'
                  ? adminJobs.length
                  : adminJobs.filter((j) => (j.moderationStatus || 'APPROVED') === st).length;
              return (
                <TouchableOpacity
                  key={st}
                  style={[styles.targetChip, adminJobFilter === st && styles.targetChipActive]}
                  onPress={() => setAdminJobFilter(st)}
                >
                  <Text style={[styles.targetChipText, adminJobFilter === st && { color: '#FFFFFF' }]}>
                    {st} ({cnt})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {(() => {
            const list = [...adminJobs]
              .filter((j) => adminJobFilter === 'ALL' || (j.moderationStatus || 'APPROVED') === adminJobFilter)
              .sort((a, b) => {
                const aPend = (a.moderationStatus || 'APPROVED') === 'PENDING' ? 0 : 1;
                const bPend = (b.moderationStatus || 'APPROVED') === 'PENDING' ? 0 : 1;
                return aPend - bPend;
              });
            if (list.length === 0) {
              return (
                <Text style={{ fontSize: 12, color: '#64748B', paddingVertical: 8 }}>
                  {pickLang(language, 'इस श्रेणी में कोई जॉब पोस्ट नहीं है।', 'No job posts in this filter.', 'Is filter me koi job post nahi hai.')}
                </Text>
              );
            }
            return list.map((j) => {
              const modSt = j.moderationStatus || 'APPROVED';
              const isTurnkeyHiring = j.postKind === 'TURNKEY_HIRING';
              const locked = Boolean(jobModLock[j.id]);
              return (
                <View key={j.id} style={styles.kycCard}>
                  <View style={styles.kycTopRow}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                        <View
                          style={{
                            backgroundColor: isTurnkeyHiring ? '#EDE9FE' : '#DBEAFE',
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 6,
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '900', color: isTurnkeyHiring ? '#5B21B6' : '#1D4ED8' }}>
                            {isTurnkeyHiring ? '🏢 TURNKEY HIRING' : '🏠 CLIENT WORK'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#475569' }}>
                          {j.posterCompany || j.customerName} ({j.posterRole || 'USER'})
                        </Text>
                      </View>
                      <Text style={styles.kycName}>{j.title}</Text>
                      <Text style={styles.kycDate}>
                        📍 {[j.locality, j.city].filter(Boolean).join(', ') || 'Bhopal'} • 📂 {j.category} • 💬 {j.bidsCount ?? (j.bids?.length || 0)} Bids
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 5 }}>
                        {!!j.workVolume && (
                          <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#0F172A' }}>📐 {j.workVolume}</Text>
                          </View>
                        )}
                        {!!j.durationDays && (
                          <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#0F172A' }}>⏳ {j.durationDays} Days</Text>
                          </View>
                        )}
                        {!!j.workersNeeded && (
                          <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#0F172A' }}>👥 {j.workersNeeded} Workers</Text>
                          </View>
                        )}
                        {(j.rateDisplay || j.budget) && (
                          <View style={{ backgroundColor: '#ECFDF5', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 }}>
                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#047857' }}>
                              💰 {j.rateDisplay || `₹${Number(j.budget).toLocaleString('en-IN')}`} ({j.rateType || 'FIXED'})
                            </Text>
                          </View>
                        )}
                      </View>
                      {!!j.description && (
                        <Text style={[styles.kycDoc, { marginTop: 4 }]} numberOfLines={3}>
                          {j.description}
                        </Text>
                      )}
                      {Array.isArray(j.customFormFields) && j.customFormFields.length > 0 && (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                          <Text style={{ fontSize: 10, fontWeight: '800', color: '#4338CA', width: '100%' }}>
                            📋 Custom Form Questions ({j.customFormFields.length}):
                          </Text>
                          {j.customFormFields.map((cf) => (
                            <View key={cf.id} style={{ backgroundColor: '#EEF2FF', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 }}>
                              <Text style={{ fontSize: 10, fontWeight: '700', color: '#4338CA' }}>
                                • {cf.label} ({cf.fieldType}{cf.required ? '*' : ''})
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                    <View
                      style={[
                        styles.kycStatusBadge,
                        {
                          backgroundColor:
                            modSt === 'APPROVED' ? '#DCFCE7' : modSt === 'REJECTED' ? '#FEE2E2' : '#FEF3C7',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.kycStatusText,
                          {
                            color: modSt === 'APPROVED' ? '#166534' : modSt === 'REJECTED' ? '#B91C1C' : '#92400E',
                          },
                        ]}
                      >
                        {modSt}
                      </Text>
                    </View>
                  </View>

                  <TextInput
                    style={[styles.adminInput, { marginTop: 8, marginBottom: 6 }]}
                    value={jobModNotesMap[j.id] ?? j.adminReviewerNotes ?? ''}
                    onChangeText={(txt) => setJobModNotesMap((p) => ({ ...p, [j.id]: txt }))}
                    placeholder="Admin टिप्पणी / अनुमोदन नोट लिखें..."
                  />

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={[styles.resolveBtn, { flex: 1, backgroundColor: '#059669', opacity: locked ? 0.6 : 1 }]}
                      disabled={locked}
                      onPress={async () => {
                        setJobModLock((p) => ({ ...p, [j.id]: true }));
                        try {
                          const notes = (jobModNotesMap[j.id] || '').trim();
                          const res = await ApiService.moderateAdminJob(j.id, 'APPROVE', notes);
                          if (res?.success) {
                            setAdminJobs((prev) =>
                              prev.map((x) => (x.id === j.id ? { ...x, moderationStatus: 'APPROVED', adminReviewerNotes: notes } : x))
                            );
                            showAppToast('✅ जॉब पोस्ट लाइव हुआ', 'SETU Open Jobs में प्रकाशित हो गया।', 'success');
                          } else {
                            showAppAlert('त्रुटि', res?.error || 'Approval failed');
                          }
                        } finally {
                          setJobModLock((p) => ({ ...p, [j.id]: false }));
                        }
                      }}
                    >
                      <Text style={styles.resolveBtnText}>✓ Approve & Go Live</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.resolveBtn, { flex: 1, backgroundColor: '#DC2626', opacity: locked ? 0.6 : 1 }]}
                      disabled={locked}
                      onPress={async () => {
                        setJobModLock((p) => ({ ...p, [j.id]: true }));
                        try {
                          const notes = (jobModNotesMap[j.id] || '').trim();
                          const res = await ApiService.moderateAdminJob(j.id, 'REJECT', notes);
                          if (res?.success) {
                            setAdminJobs((prev) =>
                              prev.map((x) => (x.id === j.id ? { ...x, moderationStatus: 'REJECTED', adminReviewerNotes: notes } : x))
                            );
                            showAppToast('🚫 जॉब अस्वीकृत', 'पोस्टर को नोट भेज दिया गया है।', 'info');
                          } else {
                            showAppAlert('त्रुटि', res?.error || 'Rejection failed');
                          }
                        } finally {
                          setJobModLock((p) => ({ ...p, [j.id]: false }));
                        }
                      }}
                    >
                      <Text style={styles.resolveBtnText}>✗ Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            });
          })()}
        </View>

        {/* Dual Workspace: KYC Desk & Dispute Arbitration side-by-side on Desktop */}
        <View style={isSplitDesktop ? styles.adminColumnsDesktop : undefined}>
          {/* KYC Verification Queue */}
          <View style={[styles.sectionCard, isSplitDesktop && { flex: 1 }]}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MaterialIcons name="verified-user" size={18} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>
              KYC सत्यापन डेस्क ({kycList.filter((k) => k.status === 'PENDING').length} लंबित)
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshPill}
            onPress={loadLiveMetrics}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={13} color="#FFFFFF" />
            <Text style={styles.refreshPillText}>लाइव रिफ्रेश</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.sectionSub}>नए कारीगरों व दुकानों के आधार/GST सत्यापन की समीक्षा करें:</Text>

        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
          {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((kf) => (
            <TouchableOpacity
              key={kf}
              style={[styles.targetChip, kycFilter === kf && styles.targetChipActive]}
              onPress={() => setKycFilter(kf)}
            >
              <Text style={[styles.targetChipText, kycFilter === kf && { color: '#FFFFFF' }]}>{kf}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* BE-11 Unified Partner Role Filter + Quick Category Control Shortcut */}
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {([
            { id: 'ALL', label: pickLang(language, 'सभी पार्टनर', 'ALL ROLES', 'ALL') },
            { id: 'KARIGAR', label: pickLang(language, '🛠️ कारीगर', '🛠️ KARIGAR', '🛠️ KARIGAR') },
            { id: 'AGENCY', label: pickLang(language, '🏢 एजेंसी / कंपनी', '🏢 AGENCY', '🏢 AGENCY') },
            { id: 'SUPPLIER', label: pickLang(language, '🏪 सप्लायर', '🏪 SUPPLIER', '🏪 SUPPLIER') },
          ] as const).map((rf) => (
            <TouchableOpacity
              key={rf.id}
              style={[
                styles.targetChip,
                kycRoleFilter === rf.id && { backgroundColor: '#EA580C', borderColor: '#EA580C' },
              ]}
              onPress={() => setKycRoleFilter(rf.id)}
            >
              <Text style={[styles.targetChipText, kycRoleFilter === rf.id && { color: '#FFFFFF' }]}>{rf.label}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            style={[styles.targetChip, { backgroundColor: '#0F172A', borderColor: '#0F172A' }]}
            onPress={() => {
              setActiveTab('CATEGORIES');
              void loadCategoryConfigFromServer();
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '800', color: '#FACC15' }}>
              🗂️ {pickLang(language, 'कैटेगरी सेट करें', 'Manage Categories', 'Manage Categories')}
            </Text>
          </TouchableOpacity>
        </View>

        {kycList.filter((item) => {
          const matchStatus = kycFilter === 'ALL' || item.status === kycFilter;
          if (!matchStatus) return false;
          if (kycRoleFilter === 'ALL') return true;
          const fp = item.fullProfileData || {};
          const tier = String(item.partnerTier || fp.partnerTier || '').toUpperCase();
          const isSupplier = item.role === 'VENDOR' || tier === 'VENDOR' || tier === 'SUPPLIER';
          const isAgency =
            !isSupplier &&
            (tier === 'CONTRACTOR' ||
              tier === 'AGENCY' ||
              Boolean(fp.legalEntityType) ||
              Boolean(fp.roleMode));
          if (kycRoleFilter === 'SUPPLIER') return isSupplier;
          if (kycRoleFilter === 'AGENCY') return isAgency;
          return !isSupplier && !isAgency;
        }).map((item) => {
          const fp = item.fullProfileData || {};
          const multiServices: string[] = Array.isArray(fp.services) ? fp.services : [];
          const resolvedRoleTag =
            item.role === 'VENDOR'
              ? 'SUPPLIER'
              : String(item.partnerTier || fp.partnerTier || '').toUpperCase() === 'CONTRACTOR' || fp.legalEntityType || fp.roleMode
              ? 'AGENCY'
              : 'KARIGAR';
          return (
          <View key={item.id} style={styles.kycCard}>
            <View style={styles.kycTopRow}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.kycName}>{item.name} {item.setuId ? `• ${item.setuId}` : ''}</Text>
                  <View style={{ backgroundColor: '#E2E8F0', paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 5 }}>
                    <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#0F172A' }}>{resolvedRoleTag}</Text>
                  </View>
                </View>
                <Text style={styles.kycTrade}>{item.tradeOrShop}</Text>
                <Text style={styles.kycDoc}>📞 {item.phone} • {item.docNumber}</Text>
                <Text style={styles.kycDate}>
                  📍 {[fp.locality, fp.city, fp.pinCode].filter(Boolean).join(', ') || 'शहर दर्ज'} • आवेदन: {item.appliedDate}
                </Text>
                {multiServices.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                    {multiServices.slice(0, 4).map((srv, idx) => (
                      <View key={idx} style={{ backgroundColor: '#EFF6FF', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#1D4ED8' }}>{srv}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
              <View
                style={[
                  styles.kycStatusBadge,
                  {
                    backgroundColor:
                      item.status === 'APPROVED'
                        ? '#DCFCE7'
                        : item.status === 'REJECTED'
                        ? '#FEE2E2'
                        : '#FEF3C7',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.kycStatusText,
                    {
                      color:
                        item.status === 'APPROVED'
                          ? '#15803D'
                          : item.status === 'REJECTED'
                          ? '#B91C1C'
                          : '#B45309',
                    },
                  ]}
                >
                  {item.status === 'APPROVED'
                    ? '✓ स्वीकृत'
                    : item.status === 'REJECTED'
                    ? '✗ अस्वीकृत'
                    : '⏳ समीक्षाधीन'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={{
                marginTop: 8,
                backgroundColor: '#0F172A',
                borderRadius: 10,
                paddingVertical: 9,
                paddingHorizontal: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
              onPress={() => void handleOpenInspector(item)}
              activeOpacity={0.85}
            >
              <Ionicons name="search" size={14} color="#FBBF24" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                {pickLang(
                  language,
                  'पूरी जानकारी, दस्तावेज़ व फोटो जांचें (Inspect Full Profile)',
                  'Inspect Full Profile, Docs & Photos',
                  'Puri Details, Docs & Photo Check Karein'
                )}
              </Text>
            </TouchableOpacity>

            {item.status === 'PENDING' && (
              <View style={{ gap: 6, marginTop: 8 }}>
                <TextInput
                  style={[styles.adminInput, { marginBottom: 2 }]}
                  value={kycNotesMap[item.id] || ''}
                  onChangeText={(txt) => setKycNotesMap((p) => ({ ...p, [item.id]: txt }))}
                  placeholder="एडमिन सत्यापन टिप्पणी / कारण (Reviewer notes)..."
                />
                <View style={styles.kycActionsRow}>
                  <TouchableOpacity
                    style={[styles.rejectBtn, kycActionLock[item.id] && { opacity: 0.55 }]}
                    disabled={Boolean(kycActionLock[item.id])}
                    onPress={() => handleRejectKyc(item)}
                  >
                    <Text style={styles.rejectBtnText}>{kycActionLock[item.id] ? '...' : 'अस्वीकार'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.approveBtn, kycActionLock[item.id] && { opacity: 0.55 }]}
                    disabled={Boolean(kycActionLock[item.id])}
                    onPress={() => handleApproveKyc(item)}
                  >
                    <Text style={styles.approveBtnText}>{kycActionLock[item.id] ? 'सेव हो रहा...' : 'सत्यापित करें & लाइव करें ✓'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        );
        })}
      </View>

      {/* Dispute Arbitration Desk */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="scale" size={18} color="#C2410C" />
            <Text style={styles.sectionTitle}>
              विवाद मध्यस्थता डेस्क (Dispute Arbitration)
            </Text>
          </View>
        </View>
        <Text style={styles.sectionSub}>
          ग्राहक और कारीगर के बीच विवाद में निष्पक्ष फैसला और एस्क्रो फंड्स सेटलमेंट:
        </Text>

        {disputes.map((d) => (
          <View key={d.id} style={styles.disputeCard}>
            <View style={styles.disputeTopRow}>
              <Text style={styles.disputeJob}>{d.jobTitle}</Text>
              <Text style={styles.disputeAmount}>एस्क्रो: ₹{d.escrowAmount}</Text>
            </View>

            <Text style={styles.disputeParties}>
              👤 ग्राहक: {d.customerName} • 🔨 कारीगर: {d.contractorName}
            </Text>
            <Text style={styles.disputeDesc}>शिकायत: &ldquo;{d.issueDescription}&rdquo;</Text>

            {d.status === 'OPEN' ? (
              <View style={{ gap: 6, marginTop: 6 }}>
                <TextInput
                  style={[styles.adminInput, { marginBottom: 2 }]}
                  value={disputeNotesMap[d.id] || ''}
                  onChangeText={(txt) => setDisputeNotesMap((p) => ({ ...p, [d.id]: txt }))}
                  placeholder="विवाद निर्णय नोट लिखें..."
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.resolveBtn, { flex: 1 }]}
                    onPress={() => handleResolveDispute(d.id, 'RESOLVED')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.resolveBtnText}>⚖️ RESOLVED (निपटान)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.resolveBtn, { flex: 1, backgroundColor: '#B91C1C' }]}
                    onPress={() => handleResolveDispute(d.id, 'REFUNDED')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.resolveBtnText}>💸 REFUNDED (रिफंड)</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.resolvedBadge}>
                <Text style={styles.resolvedBadgeText}>✓ स्थिति: {d.status} (बुकिंग से सिंक)</Text>
              </View>
            )}
          </View>
        ))}
      </View>
        </View>
        {/* SETU Self-Learning AI, Customer Demand & Multi-Provider Health Desk */}
        {liveMetrics?.aiLearning ? (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="hardware-chip" size={18} color="#7C3AED" />
                <Text style={styles.sectionTitle}>
                  🧠 SETU स्व-शिक्षण AI & ग्राहक मांग विश्लेषण (Self-Learning Brain)
                </Text>
              </View>
              <View style={[styles.kycStatusBadge, { backgroundColor: '#EDE9FE' }]}>
                <Text style={[styles.kycStatusText, { color: '#6D28D9' }]}>
                  संतुष्टि: {liveMetrics.aiLearning.satisfactionPercent ?? 100}% ({liveMetrics.aiLearning.totalLikes || 0}👍 / {liveMetrics.aiLearning.totalDislikes || 0}👎)
                </Text>
              </View>
            </View>
            <Text style={styles.sectionSub}>
              कुल ग्राहक संवाद: {liveMetrics.aiLearning.totalInteractions || 0} • AI अपने आप ग्राहक की पसंद और सबसे तेज़ फ्री इंजन सीखता है:
            </Text>

            {/* Top Demands */}
            {Array.isArray(liveMetrics.aiLearning.topDemands) && liveMetrics.aiLearning.topDemands.length > 0 ? (
              <View style={{ marginBottom: 10 }}>
                <Text style={[styles.kycTrade, { fontWeight: '700', marginBottom: 4 }]}>
                  🔥 ग्राहक सबसे ज़्यादा क्या चाहते हैं:
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {liveMetrics.aiLearning.topDemands.map((d: any) => (
                    <View key={d.projectType} style={[styles.kycStatusBadge, { backgroundColor: '#FEF3C7' }]}>
                      <Text style={[styles.kycStatusText, { color: '#92400E' }]}>
                        {d.projectType} ({d.count} बार)
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Recent Anonymized Customer Feedback / Changes */}
            {Array.isArray(liveMetrics.aiLearning.recentFeedbackThemes) && liveMetrics.aiLearning.recentFeedbackThemes.length > 0 ? (
              <View style={{ marginBottom: 10 }}>
                <Text style={[styles.kycTrade, { fontWeight: '700', marginBottom: 4 }]}>
                  💬 हाल के ग्राहक सुझाव व बदलाव अनुरोध:
                </Text>
                {liveMetrics.aiLearning.recentFeedbackThemes.slice(0, 4).map((note: any, nIdx: number) => (
                  <Text key={nIdx} style={[styles.kycDate, { fontSize: 10.5, color: '#334155', marginBottom: 2 }]}>
                    • {note.text}
                  </Text>
                ))}
              </View>
            ) : null}

            {/* Multi-Provider Live Failover Health */}
            {Array.isArray(liveMetrics.aiLearning.engineHealth) && liveMetrics.aiLearning.engineHealth.length > 0 ? (
              <View>
                <Text style={[styles.kycTrade, { fontWeight: '700', marginBottom: 4 }]}>
                  ⚡ मल्टी-इंजन ऑटो स्विच स्टेटस (Chat / Image / In-Photo):
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {liveMetrics.aiLearning.engineHealth.map((eh: any) => {
                    const isHealthy = eh.status === 'HEALTHY' || eh.status === 'READY';
                    return (
                      <View
                        key={eh.key}
                        style={[
                          styles.kycStatusBadge,
                          { backgroundColor: isHealthy ? '#DCFCE7' : '#FEE2E2' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.kycStatusText,
                            { color: isHealthy ? '#15803D' : '#B91C1C' },
                          ]}
                        >
                          {isHealthy ? '● ' : '⏳ '}
                          {eh.providerId} ({eh.successes}✓/{eh.failures}✗
                          {eh.avgLatencyMs > 0 ? ` • ${Math.round(eh.avgLatencyMs / 100) / 10}s` : ''})
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

          </>
        )}

      </View>

      <View style={{ height: 40 }} />

      {/* Full Partner KYC & Profile Deep Inspector Modal */}
      <PortalDialogBackdrop
        visible={Boolean(inspectedKyc)}
        onClose={() => setInspectedKyc(null)}
        maxWidth={680}
      >
        {inspectedKyc && (() => {
          const fp = inspectedKyc.fullProfileData || {};
          const servicesArr: string[] = Array.isArray(fp.services) ? fp.services : [];
          const subCatsArr: string[] = Array.isArray(fp.subCategories) ? fp.subCategories : [];
          const rateCards: any[] = Array.isArray(fp.additionalRateCards) ? fp.additionalRateCards : [];
          const portfolio: any[] = Array.isArray(fp.portfolioPhotos) ? fp.portfolioPhotos : [];
          const avatarUri = fp.avatarUrl || '';
          return (
            <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, width: '100%', maxHeight: '100%' }}>
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    {avatarUri ? (
                      <Image source={{ uri: avatarUri }} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#E2E8F0' }} />
                    ) : (
                      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#EA580C', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '900' }}>{(inspectedKyc.name || 'S').slice(0, 1).toUpperCase()}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: '900', color: '#0F172A' }}>{inspectedKyc.name}</Text>
                      <Text style={{ fontSize: 12, color: '#475569', fontWeight: '700' }}>
                        {inspectedKyc.partnerTier || inspectedKyc.role} {inspectedKyc.setuId ? `• ${inspectedKyc.setuId}` : ''}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: '#059669', fontWeight: '800' }}>Status: {inspectedKyc.status}</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => setInspectedKyc(null)} style={{ padding: 6 }}>
                    <MaterialIcons name="close" size={24} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                <View style={{ gap: 10 }}>
                  <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#0F172A', marginBottom: 2 }}>1. संपर्क व स्थान (Contact & Location)</Text>
                    <Text style={{ fontSize: 12, color: '#334155' }}>मोबाइल: {inspectedKyc.phone} {fp.email ? `• ${fp.email}` : ''}</Text>
                    <Text style={{ fontSize: 12, color: '#334155' }}>शहर / इलाका / PIN: {[fp.locality, fp.city, fp.pinCode].filter(Boolean).join(', ') || 'दर्ज नहीं'}</Text>
                    <Text style={{ fontSize: 12, color: '#334155' }}>क्विक सर्विस (15m SOS): {fp.quickServiceEnabled ? 'हाँ (Enabled)' : 'नहीं'}</Text>
                    {fp.experienceYears !== undefined && (
                      <Text style={{ fontSize: 12, color: '#334155' }}>अनुभव: {fp.experienceYears} वर्ष • टीम: {fp.teamSize || 1}</Text>
                    )}
                  </View>

                  <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 6 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#0F172A' }}>2. चुनी गई सेवाएं व दरें (Services & Rates)</Text>
                    <Text style={{ fontSize: 12, color: '#334155', fontWeight: '700' }}>{inspectedKyc.tradeOrShop}</Text>
                    {(servicesArr.length > 0 || subCatsArr.length > 0) && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {[...servicesArr, ...subCatsArr].map((s, idx) => (
                          <View key={idx} style={{ backgroundColor: '#DBEAFE', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#1E40AF' }}>{s}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                    <Text style={{ fontSize: 12, color: '#334155' }}>
                      दिहाड़ी: {fp.dailyWageRate ? `₹${fp.dailyWageRate}` : '—'} • हेल्पर: {fp.helperRate ? `₹${fp.helperRate}` : '—'} • ठेका: {fp.contractUnitRate ? `₹${fp.contractUnitRate} (${fp.unitLabel || ''})` : '—'}
                    </Text>
                    {fp.minProjectBudget > 0 && (
                      <Text style={{ fontSize: 12, color: '#334155' }}>न्यूनतम प्रोजेक्ट बजट: ₹{Number(fp.minProjectBudget).toLocaleString('en-IN')}</Text>
                    )}
                    {rateCards.map((rc, idx) => (
                      <Text key={idx} style={{ fontSize: 11.5, color: '#475569' }}>• {rc.title}: {rc.rate}</Text>
                    ))}
                    {Boolean(fp.bio) && <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>बायो: {fp.bio}</Text>}
                  </View>

                  <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#0F172A' }}>3. बैंक, भुगतान व GST (KYC & Payout)</Text>
                    <Text style={{ fontSize: 12, color: '#334155' }}>दस्तावेज़: {inspectedKyc.docNumber} {fp.panNumber ? `• PAN: ${fp.panNumber}` : ''} {fp.gstin ? `• GST: ${fp.gstin}` : ''}</Text>
                    <Text style={{ fontSize: 12, color: '#334155' }}>खाताधारक: {fp.accountHolderName || '—'} • बैंक खाता: {fp.bankAccount || '—'}</Text>
                    <Text style={{ fontSize: 12, color: '#334155' }}>IFSC: {fp.ifscCode || '—'} • UPI: {fp.upiId || '—'}</Text>
                  </View>

                  <View style={{ backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#0F172A' }}>4. अपलोड KYC दस्तावेज़ व काम की तस्वीरें</Text>
                    {inspectedDocLoading ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : inspectedDocDataUrl ? (
                      <TouchableOpacity onPress={() => setKycDocViewer({ title: `${inspectedKyc.name} KYC`, url: inspectedDocDataUrl })}>
                        <Image source={{ uri: inspectedDocDataUrl }} style={{ width: '100%', height: 190, borderRadius: 10, backgroundColor: '#E2E8F0' }} resizeMode="contain" />
                      </TouchableOpacity>
                    ) : (
                      <Text style={{ fontSize: 11.5, color: '#64748B' }}>
                        {inspectedKyc.docFilePath ? `फ़ाइल: ${inspectedKyc.docFilePath}` : 'कोई KYC इमेज अपलोड नहीं की गई'}
                      </Text>
                    )}

                    {portfolio.length > 0 && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                        {portfolio.map((ph, idx) => (
                          <TouchableOpacity
                            key={ph.id || idx}
                            onPress={() => setKycDocViewer({ title: ph.title || 'कार्य फोटो', url: ph.imageUrl })}
                            style={{ width: 96, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#CBD5E1' }}
                          >
                            <Image source={{ uri: ph.imageUrl }} style={{ width: 96, height: 74, backgroundColor: '#E2E8F0' }} resizeMode="cover" />
                            <Text style={{ fontSize: 10, padding: 3, color: '#0F172A', fontWeight: '700' }} numberOfLines={1}>{ph.title || 'काम फोटो'}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>

                  <View style={{ gap: 8, paddingTop: 4 }}>
                    <TextInput
                      style={styles.adminInput}
                      value={kycNotesMap[inspectedKyc.id] ?? inspectedKyc.reviewerNotes ?? ''}
                      onChangeText={(txt) => setKycNotesMap((p) => ({ ...p, [inspectedKyc.id]: txt }))}
                      placeholder="एडमिन टिप्पणी / अस्वीकृति का स्पष्ट कारण लिखें..."
                    />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <TouchableOpacity
                        style={[styles.rejectBtn, { flex: 1 }, (kycActionLock[inspectedKyc.id] || inspectedKyc.status === 'REJECTED') && { opacity: 0.5 }]}
                        disabled={Boolean(kycActionLock[inspectedKyc.id]) || inspectedKyc.status === 'REJECTED'}
                        onPress={() => handleRejectKyc(inspectedKyc)}
                      >
                        <Text style={styles.rejectBtnText}>{kycActionLock[inspectedKyc.id] ? '...' : '✗ अस्वीकार करें'}</Text>
                      </TouchableOpacity>
                      {inspectedKyc.status === 'APPROVED' ? (
                        <View style={[styles.approveBtn, { flex: 1, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center' }]}>
                          <Text style={[styles.approveBtnText, { color: '#166534' }]}>✓ पहले से स्वीकृत (Live)</Text>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={[styles.approveBtn, { flex: 1 }, kycActionLock[inspectedKyc.id] && { opacity: 0.55 }]}
                          disabled={Boolean(kycActionLock[inspectedKyc.id])}
                          onPress={() => handleApproveKyc(inspectedKyc)}
                        >
                          <Text style={styles.approveBtnText}>{kycActionLock[inspectedKyc.id] ? 'प्रतीक्षा...' : '✓ सत्यापित व लाइव करें'}</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              </ScrollView>
            </View>
          );
        })()}
      </PortalDialogBackdrop>

      {/* Authentic KYC Private Vault Document Viewer Modal */}
      <PortalDialogBackdrop
        visible={Boolean(kycDocViewer)}
        onClose={() => setKycDocViewer(null)}
        maxWidth={560}
      >
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, width: '100%' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A' }}>🔒 {kycDocViewer?.title}</Text>
            <TouchableOpacity onPress={() => setKycDocViewer(null)}>
              <MaterialIcons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
          </View>
          {kycDocViewer?.url ? (
            <Image source={{ uri: kycDocViewer.url }} style={{ width: '100%', height: 340, borderRadius: 10, backgroundColor: '#F1F5F9' }} resizeMode="contain" />
          ) : null}
        </View>
      </PortalDialogBackdrop>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  metricsGridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  metricsGridDesktop: {
    gap: 12,
  },
  metricCardHalf: {
    width: '48.2%',
  },
  metricCardQuarter: {
    width: '23.8%',
  },
  adminColumnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  adminHeaderCard: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  adminTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  adminBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  adminDesc: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
    lineHeight: 14,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  metricCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  metricSub: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  sectionCard: {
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
  refreshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  refreshPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  kycCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  kycTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  kycName: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  kycTrade: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  kycDoc: {
    fontSize: 10,
    color: COLORS.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  kycDate: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  kycStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  kycStatusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  kycActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  rejectBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  rejectBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.danger,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: COLORS.accent,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  approveBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  disputeCard: {
    backgroundColor: '#FFF7ED',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FED7AA',
    marginBottom: 10,
  },
  disputeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  disputeJob: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  disputeAmount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#C2410C',
  },
  disputeParties: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  disputeDesc: {
    fontSize: 11,
    color: '#9A3412',
    lineHeight: 16,
    marginTop: 4,
    fontStyle: 'italic',
  },
  resolveBtn: {
    backgroundColor: '#C2410C',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 10,
  },
  resolveBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  resolvedBadge: {
    backgroundColor: '#DCFCE7',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  resolvedBadgeText: {
    color: '#15803D',
    fontSize: 10,
    fontWeight: '800',
  },
  adminTabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  adminTabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  adminTabBtnActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  adminTabBtnHero: {
    backgroundColor: 'rgba(124, 58, 237, 0.35)',
    borderColor: 'rgba(167, 139, 250, 0.5)',
  },
  adminTabText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '800',
  },
  adminTabTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  apiStatusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 11,
  },
  apiName: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  apiDetail: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
  },
  adminActionBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },
  adminActionBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  smsBalBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    padding: 10,
  },
  logLineText: {
    fontSize: 10.5,
    color: '#991B1B',
    backgroundColor: '#FEF2F2',
    padding: 6,
    borderRadius: 6,
    marginTop: 4,
  },
  targetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  targetChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  targetChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  adminInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 12.5,
    color: '#0F172A',
    marginBottom: 8,
  },
  dirRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  heroConsoleCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  heroHeaderRow: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingBottom: 10,
  },
  heroAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  heroSub: {
    color: '#94A3B8',
    fontSize: 10.5,
    marginTop: 2,
  },
  heroQuickChip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  heroQuickChipText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '700',
  },
  heroUserBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#2563EB',
    padding: 10,
    borderRadius: 12,
    maxWidth: '85%',
  },
  heroUserText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  heroBotBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    padding: 12,
    borderRadius: 12,
    width: '100%',
  },
  heroBotText: {
    color: '#F1F5F9',
    fontSize: 12,
    lineHeight: 18,
  },
  scorePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    borderColor: '#22C55E',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 6,
  },
  scorePillText: {
    color: '#86EFAC',
    fontSize: 10,
    fontWeight: '900',
  },
  heroExecBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  heroExecBtnText: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '900',
  },
  heroInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  heroTextInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFFFFF',
    fontSize: 12.5,
  },
  heroSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  teachRagBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    gap: 8,
  },
  teachRagTitle: {
    color: '#FDE68A',
    fontSize: 12.5,
    fontWeight: '900',
  },
  teachRagSub: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 15,
  },
  teachRagInput: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#F8FAFC',
    fontSize: 12,
  },
  teachRagBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  teachRagBtnText: {
    color: '#064E3B',
    fontSize: 12,
    fontWeight: '900',
  },
});
