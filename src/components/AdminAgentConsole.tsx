import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert, showAppToast } from '../utils/appAlert';

type MainAgentTab = 'CHAT' | 'ACCESS' | 'UPDATES' | 'SYSTEM';
type AskIntentMode = 'AUTO' | 'CODE' | 'SECURITY' | 'BUSINESS';

interface CodeEditItem {
  path: string;
  action: 'EDIT' | 'CREATE';
  reasonHi?: string;
  newContent: string;
}

interface UnifiedChatMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  provider?: string;
  score?: number;
  actions?: { id: string; label: string }[];
  prTitle?: string;
  filesToEdit?: CodeEditItem[];
  securityNotes?: string[];
}

export interface PendingHeroSignal {
  nonce: number;
  prompt: string;
  action?: string;
  mode?: AskIntentMode;
}

interface AdminAgentConsoleProps {
  language?: Language;
  systemControl?: any;
  systemControlError?: string;
  sovereignPending?: boolean;
  onToggleSovereign?: () => void;
  onCheckSmsBalance?: () => void;
  onRefreshAdmin?: () => void;
  pendingSignal?: PendingHeroSignal | null;
}

const renderMarkdownText = (rawText: string, baseStyle: any, boldColor = '#FFFFFF') => {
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

export const AdminAgentConsole: React.FC<AdminAgentConsoleProps> = ({
  language = 'hi',
  systemControl,
  systemControlError = '',
  sovereignPending = false,
  onToggleSovereign,
  onCheckSmsBalance,
  onRefreshAdmin,
  pendingSignal,
}) => {
  const tr = (hi: string, en: string, hg: string) => pickLang(language, hi, en, hg);
  const [activeTab, setActiveTab] = useState<MainAgentTab>('CHAT');

  // Unified Chat + Gemini/SETU-AI Style Composer State
  const [askMode, setAskMode] = useState<AskIntentMode>('AUTO');
  const [showModePicker, setShowModePicker] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showFilePicker, setShowFilePicker] = useState(false);
  const [showTeachDrawer, setShowTeachDrawer] = useState(false);
  const [inputText, setInputText] = useState('');
  const [busyChat, setBusyChat] = useState(false);
  const [messages, setMessages] = useState<UnifiedChatMessage[]>([
    {
      id: 'welcome_setu_os',
      role: 'bot',
      provider: 'SETU AI कर्मचारी',
      text:
        'नमस्ते बॉस! मैं आपका **SETU AI कर्मचारी** हूँ।\n' +
        '• नीचे लिखकर **कोई भी काम, कोड बदलाव, वेबसाइट सुरक्षा जाँच या बिज़नेस सलाह** लें।\n' +
        '• आपकी मर्ज़ी के बिना **कोई भी बदलाव लाइव नहीं होगा** और डेटाबेस/लैपटॉप सुरक्षित रहेंगे।',
    },
  ]);

  // Teach AI Form State (inside + drawer so main screen stays clutter-free)
  const [teachTopic, setTeachTopic] = useState('');
  const [teachContent, setTeachContent] = useState('');
  const [teachRate, setTeachRate] = useState('');
  const [teachSaving, setTeachSaving] = useState(false);

  // Code Context & PR State
  const [repoFiles, setRepoFiles] = useState<string[]>([]);
  const [fileSearch, setFileSearch] = useState('');
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [expandedDiffMsgId, setExpandedDiffMsgId] = useState<string | null>(null);
  const [creatingPrForId, setCreatingPrForId] = useState<string | null>(null);

  // Access Triage, Updates (PRs), Config, Hardware, Kill Switch, Audit Logs & Backup
  const [agentCfg, setAgentCfg] = useState<any>(null);
  const [killSwitch, setKillSwitch] = useState<{ active: boolean; reason?: string }>({ active: false });
  const [killBusy, setKillBusy] = useState(false);
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [auditBusy, setAuditBusy] = useState(false);
  const [kycBusyId, setKycBusyId] = useState<Record<string, boolean>>({});
  const [prs, setPrs] = useState<any[]>([]);
  const [prsLoading, setPrsLoading] = useState(false);
  const [prActionBusy, setPrActionBusy] = useState<Record<number, boolean>>({});
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [backupDownloading, setBackupDownloading] = useState(false);
  const [backupPreview, setBackupPreview] = useState<string>('');

  // Settings Inputs
  const [githubRepoInput, setGithubRepoInput] = useState('Ankit1745/SETU');
  const [baseBranchInput, setBaseBranchInput] = useState('main');
  const [githubTokenInput, setGithubTokenInput] = useState('');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [groqKeyInput, setGroqKeyInput] = useState('');
  const [openRouterKeyInput, setOpenRouterKeyInput] = useState('');
  const [localOllamaUrlInput, setLocalOllamaUrlInput] = useState('');
  const [localOllamaModelInput, setLocalOllamaModelInput] = useState('qwen2.5-coder:1.5b');
  const [savingCfg, setSavingCfg] = useState(false);

  const loadConfigAndFiles = useCallback(async () => {
    const [cfgRes, filesRes, logsRes] = await Promise.all([
      ApiService.getAdminAgentConfig().catch(() => null),
      ApiService.listAdminAgentFiles().catch(() => null),
      ApiService.getAdminAgentAuditLogs().catch(() => null),
    ]);
    if (cfgRes?.success) {
      setAgentCfg(cfgRes);
      if (cfgRes.killSwitch) setKillSwitch(cfgRes.killSwitch);
      if (cfgRes.github?.repo) setGithubRepoInput(cfgRes.github.repo);
      if (cfgRes.github?.baseBranch) setBaseBranchInput(cfgRes.github.baseBranch);
      if (cfgRes.localAi?.ollamaUrl) setLocalOllamaUrlInput(cfgRes.localAi.ollamaUrl);
      if (cfgRes.localAi?.ollamaModel) setLocalOllamaModelInput(cfgRes.localAi.ollamaModel);
    }
    if (filesRes?.success && Array.isArray(filesRes.files)) {
      setRepoFiles(filesRes.files);
    }
    if (logsRes?.success && Array.isArray(logsRes.logs)) {
      setAuditLogs(logsRes.logs);
    }
  }, []);

  const loadDailyReport = useCallback(async (forceFresh = false) => {
    setAuditBusy(true);
    try {
      const res = forceFresh
        ? await ApiService.runAdminAgentDailyAudit()
        : await ApiService.getAdminAgentDailyReport();
      if (res?.success && res.report) {
        setDailyReport(res.report);
        if (forceFresh) {
          showAppToast(
            pickLang(language, 'वेबसाइट जाँच पूरी', 'Site Check Complete', 'Audit Complete'),
            pickLang(
              language,
              `सुरक्षा स्कोर: ${res.report.securityScore}/100`,
              `Security Score: ${res.report.securityScore}/100`,
              `Score: ${res.report.securityScore}/100`
            ),
            'success'
          );
        }
      } else if (forceFresh && res?.error) {
        showAppAlert('Audit Notice', res.error);
      }
    } finally {
      setAuditBusy(false);
    }
  }, [language]);

  const loadPullRequests = useCallback(async () => {
    setPrsLoading(true);
    try {
      const res = await ApiService.listAdminAgentPrs();
      if (res?.success && Array.isArray(res.prs)) {
        setPrs(res.prs);
      }
    } finally {
      setPrsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      void loadConfigAndFiles();
      void loadDailyReport(false);
      void loadPullRequests();
    });
    return () => {
      cancelled = true;
    };
  }, [loadConfigAndFiles, loadDailyReport, loadPullRequests]);

  const shouldUseCodingEngine = (cmd: string, mode: AskIntentMode, executeAction?: string) => {
    if (executeAction) return false;
    if (mode === 'CODE' || mode === 'SECURITY') return true;
    if (mode === 'BUSINESS') return false;
    if (selectedPaths.length > 0) return true;
    const low = cmd.toLowerCase();
    // Ops shortcuts go fast via SETU-HERO Ops handler; coding/feature/protection edits go to Coding Agent
    if (/^(?:सिखाओ|सीखो|teach|learn|याद रख)/i.test(low)) return false;
    return /(?:feature|फीचर|code|कोड|button|बटन|page|पेज|design|डिज़ाइन|बदलाव|जोड़ो|हटाओ|fix.*bug|बग ठीक|hacking|हैकिंग|protect|प्रोटेक्ट|patch|पैच|add |remove |create |edit )/.test(
      low
    );
  };

  const handleSendUnified = useCallback(
    async (overridePrompt?: string, executeAction?: string, overrideMode?: AskIntentMode) => {
      const cmd = (overridePrompt ?? inputText).trim();
      if (!cmd && !executeAction) return;
      if (executeAction === 'CHECK_SMS_BALANCE') {
        onCheckSmsBalance?.();
      }
      const modeToUse = overrideMode ?? askMode;
      const userBubbleText = cmd || `कार्रवाई: ${executeAction}`;
      setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: userBubbleText }]);
      if (!overridePrompt) setInputText('');
      setShowPlusMenu(false);
      setShowModePicker(false);
      setBusyChat(true);

      try {
        if (shouldUseCodingEngine(cmd, modeToUse, executeAction)) {
          const res = await ApiService.generateAdminAgentCode({
            instruction: cmd,
            targetPaths: selectedPaths,
            mode: modeToUse === 'SECURITY' ? 'SECURITY' : 'CODE',
          });
          if (res?.success) {
            setMessages((prev) => [
              ...prev,
              {
                id: `b_${Date.now()}`,
                role: 'bot',
                provider: res.provider,
                text: res.summaryHi || 'विश्लेषण तैयार है।',
                prTitle: res.prTitle,
                filesToEdit: Array.isArray(res.filesToEdit) ? res.filesToEdit : [],
                securityNotes: Array.isArray(res.securityNotes) ? res.securityNotes : [],
              },
            ]);
          } else {
            setMessages((prev) => [
              ...prev,
              {
                id: `b_err_${Date.now()}`,
                role: 'bot',
                text: res?.error || '⚠️ एजेंट अभी अनुरोध पूरा नहीं कर सका।',
              },
            ]);
          }
        } else {
          const res = await ApiService.askAdminHeroAI(cmd || 'system audit', executeAction);
          if (res?.success) {
            setMessages((prev) => [
              ...prev,
              {
                id: `b_${Date.now()}`,
                role: 'bot',
                provider: 'SETU-HERO Ops Engine',
                text: res.replyText,
                score: res.audit?.overallScore,
                actions: res.actions || [],
              },
            ]);
            if (
              executeAction &&
              ['RESET_AI_CIRCUITS', 'RUN_DEEP_AUDIT', 'AUTO_FIX_DATABASE', 'AUTO_APPROVE_VALID_KYC', 'REBUILD_RAG_INDEX'].includes(
                executeAction
              )
            ) {
              onRefreshAdmin?.();
              void loadDailyReport(false);
            }
          } else {
            showAppAlert('SETU AI त्रुटि', res?.error || 'संपर्क नहीं हो सका।');
          }
        }
      } catch (err: any) {
        setMessages((prev) => [
          ...prev,
          { id: `b_err_${Date.now()}`, role: 'bot', text: err?.message || '⚠️ सर्वर से संपर्क नहीं हो सका।' },
        ]);
      } finally {
        setBusyChat(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [askMode, inputText, selectedPaths]
  );

  useEffect(() => {
    if (!pendingSignal || !pendingSignal.nonce) return;
    const t = setTimeout(() => {
      setActiveTab('CHAT');
      void handleSendUnified(pendingSignal.prompt, pendingSignal.action, pendingSignal.mode);
    }, 0);
    return () => clearTimeout(t);
  }, [pendingSignal, handleSendUnified]);

  const handleToggleKillSwitch = () => {
    const nextState = !killSwitch.active;
    showAppAlert(
      nextState ? '🔴 Emergency Kill Switch चालू करें?' : '🟢 AI सिस्टम पुनः चालू करें?',
      nextState
        ? 'इसे दबाते ही AI के सभी कोड बदलाव, PR और ऑटोमेशन तुरंत रुक जाएंगे। (आपकी लाइव वेबसाइट चलती रहेगी)'
        : 'AI एजेंट फिर से आपकी आज्ञा अनुसार काम करना शुरू कर देगा।',
      [
        { text: 'रद्द करें', style: 'cancel' },
        {
          text: nextState ? '🔴 हाँ, रोक दें' : '🟢 हाँ, चालू करें',
          style: nextState ? 'destructive' : 'default',
          onPress: async () => {
            setKillBusy(true);
            try {
              const res = await ApiService.toggleAdminAgentKillSwitch(
                nextState,
                nextState ? 'Owner activated Emergency Kill Switch' : 'Owner resumed SETU AI Agent'
              );
              if (res?.success && res.killSwitch) {
                setKillSwitch(res.killSwitch);
                showAppToast(
                  res.killSwitch.active ? '🚨 AI सिस्टम रोका गया' : '🟢 AI सिस्टम सक्रिय',
                  res.killSwitch.reason || '',
                  res.killSwitch.active ? 'info' : 'success'
                );
                void loadConfigAndFiles();
              }
            } finally {
              setKillBusy(false);
            }
          },
        },
      ]
    );
  };

  const handleSendPatchToPr = async (msg: UnifiedChatMessage) => {
    if (!msg.filesToEdit || msg.filesToEdit.length === 0) return;
    if (!agentCfg?.github?.configured) {
      setActiveTab('SYSTEM');
      showAppAlert(
        tr('पहले GitHub जोड़ें', 'Connect GitHub First', 'GitHub Jodein'),
        tr(
          'बदलाव भेजने के लिए नीचे Settings में एक बार GitHub Token सेव करें।',
          'Save your GitHub Repo & Token in Settings first so updates can be previewed safely.',
          'Settings me GitHub Token save karein.'
        )
      );
      return;
    }
    setCreatingPrForId(msg.id);
    try {
      const res = await ApiService.createAdminAgentPr({
        title: msg.prTitle || 'SETU AI Update',
        description: msg.text.slice(0, 1200),
        edits: msg.filesToEdit,
      });
      if (res?.success && res.pr) {
        showAppToast(
          `✅ बदलाव तैयार (#${res.pr.number})`,
          'अब "🛠️ बदलाव लाइव करें" टैब में जाकर देखें व Approve दबाएँ।',
          'success'
        );
        setActiveTab('UPDATES');
        void loadPullRequests();
      } else {
        showAppAlert('त्रुटि', res?.error || 'PR नहीं बन सका।');
      }
    } finally {
      setCreatingPrForId(null);
    }
  };

  const handlePrDecision = (prNumber: number, action: 'MERGE' | 'CLOSE') => {
    const isMerge = action === 'MERGE';
    showAppAlert(
      isMerge ? `✅ बदलाव #${prNumber} लाइव करें?` : `❌ बदलाव #${prNumber} रद्द करें?`,
      isMerge
        ? 'मंज़ूर करते ही यह नया सुधार आपकी मुख्य वेबसाइट पर अपने-आप अपडेट हो जाएगा।'
        : 'यह प्रस्तावित बदलाव हटा दिया जाएगा।',
      [
        { text: 'नहीं', style: 'cancel' },
        {
          text: isMerge ? '✅ हाँ, लाइव करें' : 'हाँ, रद्द करें',
          style: isMerge ? 'default' : 'destructive',
          onPress: async () => {
            setPrActionBusy((p) => ({ ...p, [prNumber]: true }));
            try {
              const res = await ApiService.decideAdminAgentPr(prNumber, action);
              if (res?.success) {
                showAppToast(isMerge ? '🚀 लाइव अपडेट शुरू!' : '🗑️ बदलाव रद्द', res.message || '', 'success');
                void loadPullRequests();
                void loadConfigAndFiles();
              } else {
                showAppAlert('विफल', res?.error || 'कार्रवाई पूरी नहीं हो सकी।');
              }
            } finally {
              setPrActionBusy((p) => ({ ...p, [prNumber]: false }));
            }
          },
        },
      ]
    );
  };

  const handleTriageKyc = async (item: any, decision: 'APPROVED' | 'REJECTED') => {
    setKycBusyId((p) => ({ ...p, [item.id]: true }));
    try {
      const note =
        decision === 'APPROVED'
          ? 'Approved via SETU AI Access Manager'
          : item.reasonsHi?.join(', ') || 'Needs KYC Correction';
      const res = await ApiService.actionKyc(item.id, decision, item.phone, note);
      if (res?.success) {
        showAppToast(
          decision === 'APPROVED' ? '✅ Allow हो गया' : '🚫 रोक दिया गया',
          `${item.name} (${item.phone})`,
          'success'
        );
        void loadDailyReport(true);
        onRefreshAdmin?.();
      } else {
        showAppAlert('KYC त्रुटि', res?.error || 'अपडेट नहीं हो सका।');
      }
    } finally {
      setKycBusyId((p) => ({ ...p, [item.id]: false }));
    }
  };

  const handleTeachRagRule = async () => {
    if (teachTopic.trim().length < 2 || teachContent.trim().length < 6) {
      showAppAlert('अधूरी जानकारी', 'कृपया विषय और कम से कम 6 अक्षरों की जानकारी लिखें।');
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
        showAppToast('🧠 नया नियम याद हो गया!', `कुल RAG ज्ञान: ${res.ragStats?.totalDocs || 'अपडेटेड'}`, 'success');
        setMessages((prev) => [
          ...prev,
          {
            id: `teach_${Date.now()}`,
            role: 'bot',
            provider: 'SETU Memory Engine',
            text: `✅ मैंने नया नियम याद कर लिया है:\n• **विषय:** ${teachTopic.trim()}\n• **विवरण:** ${teachContent.trim()}`,
          },
        ]);
        setTeachTopic('');
        setTeachContent('');
        setTeachRate('');
        setShowTeachDrawer(false);
        onRefreshAdmin?.();
      } else {
        showAppAlert('त्रुटि', res?.error || 'सेव नहीं हो सका।');
      }
    } finally {
      setTeachSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    setBackupDownloading(true);
    try {
      const res = await ApiService.downloadAdminAgentBackup();
      if (res?.success && res.backup) {
        const jsonStr = JSON.stringify(res.backup, null, 2);
        if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
          const blob = new Blob([jsonStr], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `setu-backup-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        } else {
          setBackupPreview(jsonStr.slice(0, 1500));
        }
        showAppToast(
          '📥 बैकअप तैयार!',
          `${res.backup.counts?.users || 0} यूज़र, ${res.backup.counts?.contractors || 0} पार्टनर सेव।`,
          'success'
        );
        void loadConfigAndFiles();
      } else {
        showAppAlert('बैकअप त्रुटि', res?.error || 'बैकअप डाउनलोड नहीं हो सका।');
      }
    } finally {
      setBackupDownloading(false);
    }
  };

  const handleSaveConfig = async () => {
    setSavingCfg(true);
    try {
      const res = await ApiService.saveAdminAgentConfig({
        githubRepo: githubRepoInput.trim(),
        baseBranch: baseBranchInput.trim(),
        githubToken: githubTokenInput.trim() || undefined,
        geminiApiKey: geminiKeyInput.trim() || undefined,
        groqApiKey: groqKeyInput.trim() || undefined,
        openRouterApiKey: openRouterKeyInput.trim() || undefined,
        localOllamaUrl: localOllamaUrlInput.trim(),
        localOllamaModel: localOllamaModelInput.trim() || 'qwen2.5-coder:1.5b',
      });
      if (res?.success) {
        setGithubTokenInput('');
        setGeminiKeyInput('');
        setGroqKeyInput('');
        setOpenRouterKeyInput('');
        showAppToast('🔐 सेटिंग्स सुरक्षित सेव हुईं', 'सभी कुंजियाँ एन्क्रिप्टेड सेव हैं।', 'success');
        void loadConfigAndFiles();
      } else {
        showAppAlert('त्रुटि', res?.error || 'सेव विफल');
      }
    } finally {
      setSavingCfg(false);
    }
  };

  const filteredFiles = repoFiles
    .filter((f) => (!fileSearch.trim() ? true : f.toLowerCase().includes(fileSearch.trim().toLowerCase())))
    .slice(0, 16);

  const openPrCount = prs.filter((p) => p.state === 'open').length;
  const pendingKycCount = dailyReport?.kycTriage?.totalPending ?? 0;
  const hw = agentCfg?.hardware;

  return (
    <View style={styles.consoleCard}>
      {/* CLEAN UNIFIED HEADER + KILL SWITCH */}
      <View style={styles.topHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <View style={styles.avatar}>
            <Ionicons name="shield-checkmark" size={20} color="#F59E0B" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={styles.titleText}>
                {tr('🤖 SETU AI • आपका निजी कर्मचारी', '🤖 SETU AI • Personal Employee', '🤖 SETU AI • Boss Agent')}
              </Text>
              <View style={[styles.statusBadge, { backgroundColor: systemControlError ? '#450A0A' : '#064E3B' }]}>
                <View style={[styles.dot, { backgroundColor: systemControlError ? '#EF4444' : '#10B981' }]} />
                <Text style={{ fontSize: 10, fontWeight: '800', color: systemControlError ? '#FCA5A5' : '#6EE7B7' }}>
                  {systemControlError ? 'Offline' : 'Online'}
                </Text>
              </View>
            </View>
            <Text style={styles.subText} numberOfLines={1}>
              {hw
                ? `💻 ${hw.cpuCores} Core • ${Math.round((hw.totalRamMb || 8192) / 1024)} GB RAM (${hw.freeRamMb} MB Free)`
                : tr('आसान हिंदी कमांड, KYC जाँच, बैकअप व सुरक्षित कोड बदलाव', 'Simple commands, KYC check, backups & safe updates', 'Easy commands & safe updates')}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {onToggleSovereign && (
            <TouchableOpacity
              onPress={onToggleSovereign}
              disabled={sovereignPending}
              style={[
                styles.topPillBtn,
                {
                  backgroundColor: systemControl?.integrations?.ai?.sovereignOnly ? '#065F46' : '#1E293B',
                  borderColor: systemControl?.integrations?.ai?.sovereignOnly ? '#10B981' : '#475569',
                },
              ]}
            >
              <Text style={{ color: '#FDE68A', fontSize: 10.5, fontWeight: '900' }}>
                {systemControl?.integrations?.ai?.sovereignOnly ? '🔒 Self-RAG' : '🌐 Smart AI'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={handleToggleKillSwitch}
            disabled={killBusy}
            style={[
              styles.topPillBtn,
              {
                backgroundColor: killSwitch.active ? '#DC2626' : '#450A0A',
                borderColor: '#EF4444',
              },
            ]}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' }}>
              {killSwitch.active ? '▶ AI चालू करें (Stopped)' : '🔴 Kill Switch'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {killSwitch.active && (
        <View style={styles.killAlertBanner}>
          <Text style={{ color: '#FECACA', fontSize: 12, fontWeight: '800' }}>
            🚨 Emergency Kill Switch चालू है: AI कोई कोड बदलाव, ऑडिट या बदलाव लागू नहीं करेगा। लाइव वेबसाइट सामान्य चल रही है।
          </Text>
        </View>
      )}

      {/* 4 SIMPLE PLAIN-HINDI TABS */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        <View style={{ flexDirection: 'row', gap: 7 }}>
          {([
            { id: 'CHAT' as MainAgentTab, label: tr('💬 पूछें / काम कराएँ', '💬 Ask & Work', '💬 Ask & Work') },
            { id: 'ACCESS' as MainAgentTab, label: tr(`✅ किसे Allow करें (${pendingKycCount})`, `✅ Access Check (${pendingKycCount})`, `✅ Access (${pendingKycCount})`) },
            { id: 'UPDATES' as MainAgentTab, label: tr(`🛠️ बदलाव लाइव करें (${openPrCount})`, `🛠️ Approve Updates (${openPrCount})`, `🛠️ Updates (${openPrCount})`) },
            { id: 'SYSTEM' as MainAgentTab, label: tr('⚙️ बैकअप व लैपटॉप AI', '⚙️ Backup & Settings', '⚙️ Backup & Keys') },
          ]).map((tab) => {
            const act = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[styles.mainTabBtn, act && styles.mainTabBtnActive]}
              >
                <Text style={[styles.mainTabText, act && styles.mainTabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* TAB 1: UNIFIED CHATGPT/SETU-AI STYLE WORKSPACE */}
      {activeTab === 'CHAT' && (
        <View style={{ gap: 10 }}>
          {/* Quick 1-Tap Hindi Action Starters */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[
                { label: tr('🔍 वेबसाइट & सुरक्षा जाँचें', '🔍 Audit Site & Security', '🔍 Site Check'), prompt: 'वेबसाइट का पूरा कोड रीड और सुरक्षा ऑडिट करो', mode: 'AUTO' as AskIntentMode, act: 'RUN_DEEP_AUDIT' },
                { label: tr('✨ नया फीचर / डिज़ाइन बदलें', '✨ Add Feature / UI Change', '✨ Feature Add/Edit'), prompt: 'CustomerHome पर कारीगर प्रोफ़ाइल की विश्वसनीयता व 15-मिनट सेवा कार्ड और साफ व आकर्षक बनाएं', mode: 'CODE' as AskIntentMode },
                { label: tr('🔧 डेटाबेस & RAG ठीक करें', '🔧 Auto-Fix DB & RAG', '🔧 Fix DB & RAG'), prompt: 'डेटाबेस की कमियां व टियर अपने-आप ठीक करो', mode: 'AUTO' as AskIntentMode, act: 'AUTO_FIX_DATABASE' },
                { label: tr('📈 आज का बिज़नेस प्लान', '📈 Business Growth Plan', '📈 Business Plan'), prompt: 'बिज़नेस को तेज़ी से आगे बढ़ाने और कमाई बढ़ाने का आसान प्लान बताओ', mode: 'BUSINESS' as AskIntentMode },
              ].map((chip, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.quickChip}
                  onPress={() => void handleSendUnified(chip.prompt, chip.act, chip.mode)}
                >
                  <Text style={styles.quickChipText}>{chip.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Messages Thread */}
          <View style={{ gap: 9 }}>
            {messages.map((msg) => (
              <View key={msg.id} style={msg.role === 'user' ? styles.userBubble : styles.botBubble}>
                {msg.role === 'bot' && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    {Boolean(msg.provider) && (
                      <Text style={{ fontSize: 10, fontWeight: '900', color: '#FACC15' }}>⚡ {msg.provider}</Text>
                    )}
                    {typeof msg.score === 'number' && (
                      <View style={styles.scoreBadge}>
                        <Text style={{ color: '#86EFAC', fontSize: 10, fontWeight: '900' }}>SCORE {msg.score}/100</Text>
                      </View>
                    )}
                  </View>
                )}

                {msg.role === 'user' ? (
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>{msg.text}</Text>
                ) : (
                  renderMarkdownText(msg.text, styles.botText, '#FFFFFF')
                )}

                {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {msg.actions.map((act) => (
                      <TouchableOpacity
                        key={act.id}
                        style={styles.inlineActionBtn}
                        onPress={() => void handleSendUnified(act.label, act.id)}
                      >
                        <Text style={{ color: '#0F172A', fontSize: 11, fontWeight: '900' }}>{act.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {Array.isArray(msg.filesToEdit) && msg.filesToEdit.length > 0 && (
                  <View style={styles.patchWrap}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Text style={{ color: '#93C5FD', fontSize: 11.5, fontWeight: '900', flex: 1 }}>
                        🛠️ {msg.filesToEdit.length} फ़ाइल सुधार तैयार ({msg.filesToEdit.map((f) => f.path).join(', ')})
                      </Text>
                      <TouchableOpacity
                        onPress={() => setExpandedDiffMsgId((p) => (p === msg.id ? null : msg.id))}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#1E293B', borderRadius: 6 }}
                      >
                        <Text style={{ color: '#FDE68A', fontSize: 10.5, fontWeight: '800' }}>
                          {expandedDiffMsgId === msg.id ? '▲ कोड छुपाएं' : '▼ कोड देखें'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {expandedDiffMsgId === msg.id && (
                      <View style={{ gap: 6, marginTop: 6 }}>
                        {msg.filesToEdit.map((ed, i) => (
                          <View key={i} style={styles.codePreviewBox}>
                            <Text style={{ color: '#FACC15', fontSize: 11, fontWeight: '800' }}>
                              [{ed.action}] {ed.path}
                            </Text>
                            <ScrollView style={{ maxHeight: 130 }} nestedScrollEnabled>
                              <Text style={styles.monoText}>{ed.newContent.slice(0, 2600)}</Text>
                            </ScrollView>
                          </View>
                        ))}
                      </View>
                    )}
                    <TouchableOpacity
                      style={[styles.greenBtn, creatingPrForId === msg.id && { opacity: 0.7 }]}
                      onPress={() => void handleSendPatchToPr(msg)}
                      disabled={creatingPrForId === msg.id}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                        {creatingPrForId === msg.id
                          ? 'बदलाव तैयार हो रहा...'
                          : '🚀 बदलाव रिव्यू / लाइव के लिए भेजें (Safe Preview)'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
            {busyChat && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
                <ActivityIndicator color="#F59E0B" />
                <Text style={{ color: '#FDE68A', fontSize: 12, fontWeight: '700' }}>SETU AI काम कर रहा है...</Text>
              </View>
            )}
          </View>

          {/* Optional Clean + Drawers (Hidden by default until Admin taps +) */}
          {showFilePicker && (
            <View style={styles.drawerBox}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#FDE68A', fontSize: 12, fontWeight: '900' }}>📂 फ़ाइल चुनें (वैकल्पिक):</Text>
                <TouchableOpacity onPress={() => setShowFilePicker(false)}>
                  <Text style={{ color: '#FCA5A5', fontSize: 11, fontWeight: '800' }}>✕ बंद करें</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.inputDark}
                placeholder="खोजें (जैसे CustomerHome, server.js)..."
                placeholderTextColor="#64748B"
                value={fileSearch}
                onChangeText={setFileSearch}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {filteredFiles.map((f) => {
                    const sel = selectedPaths.includes(f);
                    return (
                      <TouchableOpacity
                        key={f}
                        style={[styles.fileChip, sel && styles.fileChipActive]}
                        onPress={() =>
                          setSelectedPaths((prev) =>
                            prev.includes(f) ? prev.filter((x) => x !== f) : prev.length >= 4 ? [...prev.slice(1), f] : [...prev, f]
                          )
                        }
                      >
                        <Text style={{ color: sel ? '#0F172A' : '#E2E8F0', fontSize: 10.5, fontWeight: '700' }}>
                          {sel ? '✓ ' : ''}{f}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}

          {showTeachDrawer && (
            <View style={styles.drawerBox}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#FDE68A', fontSize: 12, fontWeight: '900' }}>🎓 AI को नया रेट या नियम सिखाएँ:</Text>
                <TouchableOpacity onPress={() => setShowTeachDrawer(false)}>
                  <Text style={{ color: '#FCA5A5', fontSize: 11, fontWeight: '800' }}>✕ बंद करें</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.inputDark}
                placeholder="विषय (उदा. इंदौर छत वाटरप्रूफिंग रेट)"
                placeholderTextColor="#64748B"
                value={teachTopic}
                onChangeText={setTeachTopic}
              />
              <TextInput
                style={[styles.inputDark, { minHeight: 54 }]}
                multiline
                placeholder="सीखने योग्य जानकारी हिंदी या Hinglish में..."
                placeholderTextColor="#64748B"
                value={teachContent}
                onChangeText={setTeachContent}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={[styles.inputDark, { flex: 1 }]}
                  placeholder="मानक रेट (₹45/sq.ft)"
                  placeholderTextColor="#64748B"
                  value={teachRate}
                  onChangeText={setTeachRate}
                />
                <TouchableOpacity style={styles.goldBtnSmall} onPress={handleTeachRagRule} disabled={teachSaving}>
                  <Text style={{ color: '#0F172A', fontWeight: '900', fontSize: 12 }}>
                    {teachSaving ? '...' : '💾 याद कराएँ'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {showPlusMenu && (
            <View style={styles.popupMenu}>
              <TouchableOpacity
                style={styles.popupRow}
                onPress={() => {
                  setShowPlusMenu(false);
                  setShowFilePicker((v) => !v);
                }}
              >
                <Text style={styles.popupText}>📂 कोडबेस फ़ाइल जोड़ें ({selectedPaths.length} चुनी)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.popupRow}
                onPress={() => {
                  setShowPlusMenu(false);
                  setShowTeachDrawer((v) => !v);
                }}
              >
                <Text style={styles.popupText}>🎓 AI को नया नियम / रेट सिखाएँ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.popupRow}
                onPress={() => void handleSendUnified('Fast2SMS बैलेंस व OTP स्थिति जांचें', 'CHECK_SMS_BALANCE')}
              >
                <Text style={styles.popupText}>💰 SMS बैलेंस व सिस्टम जाँचें</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.popupRow}
                onPress={() => void handleSendUnified('सभी AI सर्किट रीसेट करें', 'RESET_AI_CIRCUITS')}
              >
                <Text style={styles.popupText}>⚡ AI सर्किट रीफ्रेश करें</Text>
              </TouchableOpacity>
            </View>
          )}

          {showModePicker && (
            <View style={styles.popupMenu}>
              {([
                { id: 'AUTO' as AskIntentMode, label: '✨ स्मार्ट (अपने आप समझें)' },
                { id: 'CODE' as AskIntentMode, label: '🧑‍💻 कोड लिखें / फीचर बदलें' },
                { id: 'SECURITY' as AskIntentMode, label: '🛡️ साइट हैकिंग व सुरक्षा जाँचें' },
                { id: 'BUSINESS' as AskIntentMode, label: '📈 बिज़नेस व कमाई आइडिया' },
              ]).map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[styles.popupRow, askMode === m.id && { backgroundColor: '#1E293B' }]}
                  onPress={() => {
                    setAskMode(m.id);
                    setShowModePicker(false);
                  }}
                >
                  <Text style={styles.popupText}>{m.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Clean 2-Row ChatGPT/Gemini Style Bottom Bar */}
          <View style={styles.composerShell}>
            <TextInput
              style={styles.composerInput}
              placeholder={tr(
                'बॉस आदेश लिखें (उदा. वेबसाइट चेक करो / नया फीचर जोड़ो / सुरक्षा जाँचो)...',
                'Ask anything (e.g., check site health, add a feature, review security)...',
                'Aadesh likhein (site check, naya feature, security)...'
              )}
              placeholderTextColor="#94A3B8"
              multiline
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={() => void handleSendUnified()}
            />
            <View style={styles.composerToolRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.plusBtn, showPlusMenu && { backgroundColor: '#FACC15' }]}
                  onPress={() => {
                    setShowModePicker(false);
                    setShowPlusMenu((v) => !v);
                  }}
                >
                  <Ionicons name={showPlusMenu ? 'close' : 'add'} size={19} color={showPlusMenu ? '#0F172A' : '#E2E8F0'} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modePill}
                  onPress={() => {
                    setShowPlusMenu(false);
                    setShowModePicker((v) => !v);
                  }}
                >
                  <Text style={{ color: '#FDE68A', fontSize: 11.5, fontWeight: '800' }}>
                    {askMode === 'CODE'
                      ? '🧑‍💻 कोड मोड'
                      : askMode === 'SECURITY'
                      ? '🛡️ सुरक्षा मोड'
                      : askMode === 'BUSINESS'
                      ? '📈 बिज़नेस मोड'
                      : '✨ स्मार्ट AI'}
                  </Text>
                  <Ionicons name="chevron-down" size={13} color="#94A3B8" />
                </TouchableOpacity>
                {selectedPaths.length > 0 && (
                  <Text style={{ color: '#93C5FD', fontSize: 10.5, fontWeight: '700' }}>
                    📎 {selectedPaths.length} फाइल
                  </Text>
                )}
              </View>
              <TouchableOpacity style={styles.sendBtn} onPress={() => void handleSendUnified()} disabled={busyChat}>
                <Ionicons name="send" size={16} color="#0F172A" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* TAB 2: WHO GETS ACCESS (PLAIN-HINDI KYC CHECK) */}
      {activeTab === 'ACCESS' && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                ✅ किसे वेबसाइट पर Allow करें (पार्टनर जाँच)
              </Text>
              <Text style={{ color: '#94A3B8', fontSize: 11 }}>
                सब सही: {dailyReport?.kycTriage?.safeCount ?? 0} • अधूरा: {dailyReport?.kycTriage?.correctionCount ?? 0} • संदिग्ध: {dailyReport?.kycTriage?.holdCount ?? 0}
              </Text>
            </View>
            <TouchableOpacity style={styles.goldBtnSmall} onPress={() => void loadDailyReport(true)} disabled={auditBusy}>
              <Text style={{ color: '#0F172A', fontSize: 11.5, fontWeight: '900' }}>
                {auditBusy ? '...' : '🔄 फिर जाँचें'}
              </Text>
            </TouchableOpacity>
          </View>

          {(dailyReport?.kycTriage?.items || []).length === 0 ? (
            <View style={styles.cardDark}>
              <Text style={{ color: '#86EFAC', fontSize: 12.5, fontWeight: '800' }}>
                ✅ अभी कोई भी पेंडिंग कारीगर / कंपनी / सप्लायर प्रतीक्षा में नहीं है।
              </Text>
            </View>
          ) : (
            (dailyReport?.kycTriage?.items || []).map((item: any) => {
              const badgeColor =
                item.recommendation === 'SAFE_TO_APPROVE'
                  ? '#16A34A'
                  : item.recommendation === 'HIGH_RISK_HOLD'
                  ? '#DC2626'
                  : '#D97706';
              const badgeLabel =
                item.recommendation === 'SAFE_TO_APPROVE'
                  ? '🟢 सब सही (Allow करें)'
                  : item.recommendation === 'HIGH_RISK_HOLD'
                  ? '🔴 संदिग्ध (रोकें)'
                  : '🟡 अधूरे दस्तावेज़';
              return (
                <View key={item.id} style={styles.itemRow}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>{item.name}</Text>
                      <View style={{ backgroundColor: badgeColor, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                        <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                          {badgeLabel} • {item.score}/100
                        </Text>
                      </View>
                    </View>
                    <Text style={{ color: '#94A3B8', fontSize: 11.5, marginTop: 2 }}>
                      {item.tradeOrShop} • 📞 {item.phone}
                    </Text>
                    <Text style={{ color: '#FDE68A', fontSize: 11, marginTop: 2 }}>
                      {(item.reasonsHi || []).join(' • ')}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#16A34A', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 8 }}
                      disabled={kycBusyId[item.id]}
                      onPress={() => void handleTriageKyc(item, 'APPROVED')}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' }}>✅ Allow</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 8 }}
                      disabled={kycBusyId[item.id]}
                      onPress={() => void handleTriageKyc(item, 'REJECTED')}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' }}>✕ रोकें</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}

          {/* Feature Ideas discovered from Live DB */}
          <View style={styles.cardDark}>
            <Text style={{ color: '#FDE68A', fontSize: 12.5, fontWeight: '900' }}>
              💡 AI के खोजे नए सुधार व बिज़नेस आइडिया
            </Text>
            {(dailyReport?.featureProposals || []).map((prop: any) => (
              <View key={prop.id} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>{prop.titleHi}</Text>
                  <Text style={{ color: '#CBD5E1', fontSize: 11, marginTop: 2 }}>{prop.whyHi}</Text>
                </View>
                <TouchableOpacity
                  style={{ backgroundColor: '#2563EB', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 }}
                  onPress={() => {
                    setSelectedPaths(prop.targetFiles || []);
                    setActiveTab('CHAT');
                    void handleSendUnified(prop.agentInstruction, undefined, 'CODE');
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>⚡ बनवाएँ</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* TAB 3: APPROVE WEBSITE UPDATES (PLAIN-HINDI PR APPROVAL) */}
      {activeTab === 'UPDATES' && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
              🛠️ वेबसाइट बदलाव मंज़ूर करें (सिर्फ़ आपके क्लिक से Live)
            </Text>
            <TouchableOpacity style={styles.quickChip} onPress={() => void loadPullRequests()}>
              <Text style={styles.quickChipText}>🔄 ताज़ा करें</Text>
            </TouchableOpacity>
          </View>
          {prsLoading ? (
            <ActivityIndicator color="#F59E0B" />
          ) : prs.length === 0 ? (
            <View style={styles.cardDark}>
              <Text style={{ color: '#94A3B8', fontSize: 12 }}>
                {agentCfg?.github?.configured
                  ? 'अभी कोई नया बदलाव प्रतीक्षा में नहीं है। चैट में AI से कोई भी बदलाव बनवाएं।'
                  : 'पहले "⚙️ बैकअप व लैपटॉप AI" टैब में GitHub Token जोड़ें ताकि बदलाव सुरक्षित प्रीव्यू हो सकें।'}
              </Text>
            </View>
          ) : (
            prs.map((pr) => (
              <View key={pr.number} style={styles.itemRow}>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>
                      #{pr.number} • {pr.title}
                    </Text>
                    <View
                      style={{
                        backgroundColor: pr.state === 'open' ? '#2563EB' : pr.state === 'merged' ? '#16A34A' : '#475569',
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 5,
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                        {pr.state === 'open' ? 'इंतज़ार में' : pr.state === 'merged' ? 'लाइव हो गया' : 'बंद'}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => void Linking.openURL(pr.url)}>
                    <Text style={{ color: '#93C5FD', fontSize: 11, fontWeight: '800' }}>🔗 पूरा बदलाव देखें (GitHub) →</Text>
                  </TouchableOpacity>
                </View>
                {pr.state === 'open' && (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#16A34A', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
                      disabled={prActionBusy[pr.number]}
                      onPress={() => handlePrDecision(pr.number, 'MERGE')}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>✅ लाइव करें</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
                      disabled={prActionBusy[pr.number]}
                      onPress={() => handlePrDecision(pr.number, 'CLOSE')}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>✕ रद्द</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {/* TAB 4: BACKUP, LAPTOP OFFLINE AI (8 GB i3 GUIDE), KEYS & SECURITY HISTORY */}
      {activeTab === 'SYSTEM' && (
        <View style={{ gap: 10 }}>
          {/* 1-Click Safe Database Backup */}
          <View style={styles.cardDark}>
            <Text style={{ color: '#86EFAC', fontSize: 13, fontWeight: '900' }}>
              📥 1-क्लिक डेटाबेस सुरक्षित बैकअप (₹0 Survival Backup)
            </Text>
            <Text style={{ color: '#CBD5E1', fontSize: 11.5 }}>
              लैपटॉप खराब होने या डेटा रिस्टोर करने के लिए सभी यूज़र, कारीगर, सप्लायर, सामग्री व KYC का सुरक्षित JSON बैकअप डाउनलोड करें।
            </Text>
            <TouchableOpacity style={styles.greenBtn} onPress={handleDownloadBackup} disabled={backupDownloading}>
              <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>
                {backupDownloading ? 'बैकअप बन रहा है...' : '📥 पूरा सिस्टम बैकअप डाउनलोड करें (.json)'}
              </Text>
            </TouchableOpacity>
            {Boolean(backupPreview) && (
              <ScrollView style={{ maxHeight: 120 }} nestedScrollEnabled>
                <Text style={styles.monoText}>{backupPreview}</Text>
              </ScrollView>
            )}
          </View>

          {/* Hardware-Adaptive 8 GB Laptop Ollama Box */}
          <View style={styles.cardDark}>
            <Text style={{ color: '#FDE68A', fontSize: 13, fontWeight: '900' }}>
              💻 आपके लैपटॉप (Core i3-1220P • 8 GB RAM) के लिए ऑफ़लाइन AI
            </Text>
            <Text style={{ color: '#CBD5E1', fontSize: 11.5, lineHeight: 17 }}>
              • स्थिति: {hw?.environmentLabelHi || 'सर्वर जाँच उपलब्ध'}
              {'\n'}• इस लैपटॉप के लिए सुरक्षित मॉडल: <Text style={{ fontWeight: '900', color: '#86EFAC' }}>{hw?.recommendedLaptopModel || 'qwen2.5-coder:1.5b'}</Text> (~1.3 GB RAM — 8 GB सिस्टम कभी हैंग नहीं होगा)।
              {'\n'}• लैपटॉप पर लोकल सेटअप करने के लिए प्रोजेक्ट में <Text style={{ fontWeight: '900', color: '#93C5FD' }}>scripts/setup-local-ai-laptop.ps1</Text> चलाएं।
            </Text>
          </View>

          {/* GitHub & Free AI API Keys (Encrypted) */}
          <View style={styles.cardDark}>
            <Text style={{ color: '#FDE68A', fontSize: 13, fontWeight: '900' }}>
              🔑 GitHub, Free Cloud AI व Local Ollama सेटिंग्स
            </Text>
            <Text style={{ color: '#94A3B8', fontSize: 11 }}>
              सक्रिय: Gemini {agentCfg?.providers?.geminiConfigured ? '✅' : '⚪'} • GitHub Models {agentCfg?.providers?.githubModelsActive ? '✅' : '⚪'} • Groq {agentCfg?.providers?.groqConfigured ? '✅' : '⚪'} • OpenRouter {agentCfg?.providers?.openRouterConfigured ? '✅' : '⚪'} • Local Ollama {agentCfg?.providers?.localOllamaConfigured ? '✅' : '⚪'}
            </Text>
            <Text style={styles.labelLight}>GitHub Repo (owner/repo) व Branch:</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TextInput style={[styles.inputDark, { flex: 1.5 }]} value={githubRepoInput} onChangeText={setGithubRepoInput} placeholder="Ankit1745/SETU" placeholderTextColor="#64748B" />
              <TextInput style={[styles.inputDark, { flex: 0.7 }]} value={baseBranchInput} onChangeText={setBaseBranchInput} placeholder="main" placeholderTextColor="#64748B" />
            </View>
            <TextInput style={styles.inputDark} secureTextEntry value={githubTokenInput} onChangeText={setGithubTokenInput} placeholder={`GitHub Token (${agentCfg?.github?.configured ? agentCfg.github.tokenHint : 'ghp_...'})`} placeholderTextColor="#64748B" />
            <TextInput style={styles.inputDark} secureTextEntry value={geminiKeyInput} onChangeText={setGeminiKeyInput} placeholder="Gemini Free Key (Optional: AIza...)" placeholderTextColor="#64748B" />
            <TextInput style={styles.inputDark} secureTextEntry value={groqKeyInput} onChangeText={setGroqKeyInput} placeholder="Groq Free Key (Optional: gsk_...)" placeholderTextColor="#64748B" />
            <TextInput style={styles.inputDark} secureTextEntry value={openRouterKeyInput} onChangeText={setOpenRouterKeyInput} placeholder="OpenRouter Free Key (Optional: sk-or-v1-...)" placeholderTextColor="#64748B" />
            <Text style={styles.labelLight}>Local Laptop Ollama URL व Model (सिर्फ़ ऑफ़लाइन / टनल के लिए):</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TextInput style={[styles.inputDark, { flex: 1.3 }]} value={localOllamaUrlInput} onChangeText={setLocalOllamaUrlInput} placeholder="http://127.0.0.1:11434" placeholderTextColor="#64748B" />
              <TextInput style={[styles.inputDark, { flex: 1 }]} value={localOllamaModelInput} onChangeText={setLocalOllamaModelInput} placeholder="qwen2.5-coder:1.5b" placeholderTextColor="#64748B" />
            </View>
            <TouchableOpacity style={styles.goldBtnSmall} onPress={handleSaveConfig} disabled={savingCfg}>
              <Text style={{ color: '#0F172A', fontWeight: '900', fontSize: 12.5 }}>
                {savingCfg ? 'सेव हो रहा...' : '🔐 सुरक्षित सेव करें'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Master Security & Activity Log */}
          <View style={styles.cardDark}>
            <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>
              📜 मास्टर ऑडिट व सुरक्षा लॉग ({auditLogs.length})
            </Text>
            {auditLogs.length === 0 ? (
              <Text style={{ color: '#94A3B8', fontSize: 11 }}>अभी कोई हालिया एडमिन एक्शन लॉग नहीं है।</Text>
            ) : (
              auditLogs.slice(0, 8).map((lg, idx) => (
                <Text key={idx} style={{ color: '#CBD5E1', fontSize: 11 }}>
                  • [{lg.action}] {lg.targetType || 'SYSTEM'} — {lg.createdAt ? new Date(lg.createdAt).toLocaleString('en-IN') : ''}
                </Text>
              ))
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  consoleCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  subText: {
    color: '#94A3B8',
    fontSize: 10.5,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  topPillBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  killAlertBanner: {
    backgroundColor: '#7F1D1D',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
  },
  mainTabBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    minHeight: 40,
    justifyContent: 'center',
  },
  mainTabBtnActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  mainTabText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '800',
  },
  mainTabTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  quickChip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
  },
  quickChipText: {
    color: '#FDE68A',
    fontSize: 11.5,
    fontWeight: '800',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#2563EB',
    padding: 10,
    borderRadius: 12,
    maxWidth: '86%',
  },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    padding: 12,
    borderRadius: 12,
    width: '100%',
  },
  botText: {
    color: '#F1F5F9',
    fontSize: 12.5,
    lineHeight: 19,
  },
  scoreBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    borderWidth: 1,
    borderColor: '#22C55E',
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 6,
  },
  inlineActionBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  patchWrap: {
    marginTop: 8,
    padding: 9,
    borderRadius: 10,
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#334155',
    gap: 8,
  },
  codePreviewBox: {
    backgroundColor: '#0F172A',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  monoText: {
    color: '#E2E8F0',
    fontSize: 10.5,
    fontFamily: 'monospace',
    lineHeight: 15,
  },
  drawerBox: {
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 12,
    padding: 10,
    gap: 7,
  },
  popupMenu: {
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    padding: 4,
    gap: 2,
  },
  popupRow: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 8,
  },
  popupText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  composerShell: {
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
    borderRadius: 16,
    padding: 10,
    gap: 8,
  },
  composerInput: {
    color: '#FFFFFF',
    fontSize: 13,
    minHeight: 40,
    maxHeight: 110,
    textAlignVertical: 'top',
  },
  composerToolRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  plusBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardDark: {
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 11,
    gap: 7,
  },
  itemRow: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 11,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  fileChip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  fileChipActive: {
    backgroundColor: '#FACC15',
    borderColor: '#FACC15',
  },
  labelLight: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  inputDark: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 12,
  },
  goldBtnSmall: {
    backgroundColor: '#F59E0B',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
