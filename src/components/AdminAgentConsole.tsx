import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert, showAppToast } from '../utils/appAlert';

type AgentSubMode = 'CODE' | 'OPS' | 'PRS' | 'CONFIG';

interface CodeEditItem {
  path: string;
  action: 'EDIT' | 'CREATE';
  reasonHi?: string;
  newContent: string;
}

interface CodeProposal {
  provider: string;
  inspectedFiles: string[];
  summaryHi: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  prTitle: string;
  filesToEdit: CodeEditItem[];
  securityNotes?: string[];
  upgradeIdeas?: string[];
}

interface AdminAgentConsoleProps {
  language?: Language;
  onRefreshAdmin?: () => void;
}

export const AdminAgentConsole: React.FC<AdminAgentConsoleProps> = ({
  language = 'hi',
  onRefreshAdmin,
}) => {
  const tr = (hi: string, en: string, hg: string) => pickLang(language, hi, en, hg);
  const [subMode, setSubMode] = useState<AgentSubMode>('CODE');

  // Config & Provider Health State
  const [configLoading, setConfigLoading] = useState(false);
  const [agentCfg, setAgentCfg] = useState<any>(null);
  const [githubRepoInput, setGithubRepoInput] = useState('Ankit1745/SETU');
  const [baseBranchInput, setBaseBranchInput] = useState('main');
  const [githubTokenInput, setGithubTokenInput] = useState('');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [groqKeyInput, setGroqKeyInput] = useState('');
  const [openRouterKeyInput, setOpenRouterKeyInput] = useState('');
  const [cerebrasKeyInput, setCerebrasKeyInput] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);

  // Code Agent State
  const [repoFiles, setRepoFiles] = useState<string[]>([]);
  const [fileSearch, setFileSearch] = useState('');
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [previewedFile, setPreviewedFile] = useState<{ path: string; content: string; lineCount: number } | null>(null);
  const [instruction, setInstruction] = useState('');
  const [codingBusy, setCodingBusy] = useState(false);
  const [proposal, setProposal] = useState<CodeProposal | null>(null);
  const [creatingPr, setCreatingPr] = useState(false);

  // PR Control State
  const [prs, setPrs] = useState<any[]>([]);
  const [prsLoading, setPrsLoading] = useState(false);
  const [prActionBusy, setPrActionBusy] = useState<Record<number, boolean>>({});

  // Daily Report & KYC Access Triage State
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [auditBusy, setAuditBusy] = useState(false);
  const [kycBusyId, setKycBusyId] = useState<Record<string, boolean>>({});

  const loadConfigAndFiles = useCallback(async () => {
    setConfigLoading(true);
    try {
      const [cfgRes, filesRes] = await Promise.all([
        ApiService.getAdminAgentConfig().catch(() => null),
        ApiService.listAdminAgentFiles().catch(() => null),
      ]);
      if (cfgRes?.success) {
        setAgentCfg(cfgRes);
        if (cfgRes.github?.repo) setGithubRepoInput(cfgRes.github.repo);
        if (cfgRes.github?.baseBranch) setBaseBranchInput(cfgRes.github.baseBranch);
      }
      if (filesRes?.success && Array.isArray(filesRes.files)) {
        setRepoFiles(filesRes.files);
      }
    } finally {
      setConfigLoading(false);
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
            pickLang(language, 'दैनिक ऑडिट पूरा हुआ', 'Daily Audit Complete', 'Daily Audit Complete'),
            pickLang(
              language,
              `सुरक्षा स्कोर: ${res.report.securityScore}/100`,
              `Security Score: ${res.report.securityScore}/100`,
              `Score: ${res.report.securityScore}/100`
            ),
            'success'
          );
        }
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

  const handleToggleSelectedFile = (filePath: string) => {
    setSelectedPaths((prev) => {
      if (prev.includes(filePath)) return prev.filter((x) => x !== filePath);
      if (prev.length >= 4) {
        return [...prev.slice(1), filePath];
      }
      return [...prev, filePath];
    });
  };

  const handleInspectFile = async (filePath: string) => {
    const res = await ApiService.readAdminAgentFile(filePath);
    if (res?.success) {
      setPreviewedFile({ path: res.path, content: res.content, lineCount: res.lineCount });
      if (!selectedPaths.includes(filePath)) {
        handleToggleSelectedFile(filePath);
      }
    } else {
      showAppAlert(tr('फ़ाइल त्रुटि', 'File Error', 'File Error'), res?.error || 'Unable to read file');
    }
  };

  const handleRunCodeAgent = async (overrideInstruction?: string, overridePaths?: string[], mode = 'CODE') => {
    const cmd = (overrideInstruction ?? instruction).trim();
    if (cmd.length < 4) {
      showAppAlert(
        tr('निर्देश लिखें', 'Enter Instruction', 'Instruction Likhein'),
        tr('कृपया लिखें कि कोड में क्या जोड़ना, हटाना या सुरक्षित करना है।', 'Describe the feature, fix, or security audit you need.', 'Likhein kya code banana ya fix karna hai.')
      );
      return;
    }
    setCodingBusy(true);
    try {
      const res = await ApiService.generateAdminAgentCode({
        instruction: cmd,
        targetPaths: overridePaths ?? selectedPaths,
        mode,
      });
      if (res?.success) {
        setProposal(res);
      } else {
        showAppAlert(tr('Agent त्रुटि', 'Agent Error', 'Agent Error'), res?.error || 'Could not generate response');
      }
    } finally {
      setCodingBusy(false);
    }
  };

  const handleCreateDraftPr = async () => {
    if (!proposal || !Array.isArray(proposal.filesToEdit) || proposal.filesToEdit.length === 0) {
      showAppAlert(tr('कोई पैच नहीं', 'No Edits', 'No Edits'), tr('PR बनाने के लिए कोड बदलाव (filesToEdit) आवश्यक हैं।', 'Generate file edits first before opening a PR.', 'Pehle code patch generate karein.'));
      return;
    }
    if (!agentCfg?.github?.configured) {
      setSubMode('CONFIG');
      showAppAlert(
        tr('GitHub Token आवश्यक', 'Configure GitHub First', 'GitHub Setup Karein'),
        tr('कृपया पहले "🔑 Agent Keys" में GitHub Repo और Personal Access Token सेव करें।', 'Save your GitHub Repo & Token in Agent Keys first.', 'Agent Keys me GitHub Token save karein.')
      );
      return;
    }
    setCreatingPr(true);
    try {
      const res = await ApiService.createAdminAgentPr({
        title: proposal.prTitle || 'SETU Admin Agent Update',
        description: proposal.summaryHi || '',
        edits: proposal.filesToEdit,
      });
      if (res?.success && res.pr) {
        showAppToast(
          `🚀 PR #${res.pr.number} तैयार!`,
          tr('Vercel Preview बनेगा — केवल आपके मर्ज करने पर ही लाइव होगा।', 'PR opened cleanly — merge in PR Control to go live.', 'PR ban gaya — Merge karne par hi live hoga.'),
          'success'
        );
        setSubMode('PRS');
        void loadPullRequests();
      } else {
        showAppAlert(tr('PR विफल', 'PR Failed', 'PR Failed'), res?.error || 'Could not create Pull Request.');
      }
    } finally {
      setCreatingPr(false);
    }
  };

  const handlePrDecision = (prNumber: number, action: 'MERGE' | 'CLOSE') => {
    const isMerge = action === 'MERGE';
    showAppAlert(
      isMerge
        ? tr(`PR #${prNumber} लाइव मर्ज करें?`, `Merge PR #${prNumber} to Live?`, `PR #${prNumber} Merge Karein?`)
        : tr(`PR #${prNumber} बंद करें?`, `Close PR #${prNumber}?`, `PR #${prNumber} Close Karein?`),
      isMerge
        ? tr('मर्ज करते ही यह बदलाव मुख्य ब्रांच (main) में जाकर Vercel पर लाइव हो जाएगा।', 'This pushes the approved PR onto your main branch and triggers Vercel live deploy.', 'Merge karte hi main branch par live deploy hoga.')
        : tr('यह प्रस्तावित PR अस्वीकार होकर बंद हो जाएगा।', 'This discards the draft PR cleanly.', 'Ye PR close ho jayega.'),
      [
        { text: tr('रद्द करें', 'Cancel', 'Cancel'), style: 'cancel' },
        {
          text: isMerge ? tr('✅ हाँ, मर्ज करें', '✅ Approve & Merge', '✅ Approve & Merge') : tr('❌ बंद करें', 'Close PR', 'Close PR'),
          style: isMerge ? 'default' : 'destructive',
          onPress: async () => {
            setPrActionBusy((p) => ({ ...p, [prNumber]: true }));
            try {
              const res = await ApiService.decideAdminAgentPr(prNumber, action);
              if (res?.success) {
                showAppToast(tr('अपडेट सफल', 'PR Updated', 'PR Updated'), res.message || 'Done', 'success');
                void loadPullRequests();
              } else {
                showAppAlert(tr('विफल', 'Error', 'Error'), res?.error || 'Action failed');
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
          ? 'Approved via SETU AI Employee Triage'
          : item.reasonsHi?.join(', ') || 'Needs KYC Correction';
      const res = await ApiService.actionKyc(item.id, decision, item.phone, note);
      if (res?.success) {
        showAppToast(
          decision === 'APPROVED' ? '✅ KYC स्वीकृत' : '❌ KYC होल्ड/अस्वीकृत',
          `${item.name} (${item.phone})`,
          'success'
        );
        void loadDailyReport(true);
        onRefreshAdmin?.();
      } else {
        showAppAlert('KYC Error', res?.error || 'Could not update KYC');
      }
    } finally {
      setKycBusyId((p) => ({ ...p, [item.id]: false }));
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
        cerebrasApiKey: cerebrasKeyInput.trim() || undefined,
      });
      if (res?.success) {
        setGithubTokenInput('');
        setGeminiKeyInput('');
        setGroqKeyInput('');
        setOpenRouterKeyInput('');
        setCerebrasKeyInput('');
        showAppToast(
          tr('कुंजियाँ सुरक्षित सेव हुईं', 'Agent Keys Saved', 'Keys Saved'),
          tr('सभी टोकन सर्वर पर एन्क्रिप्टेड सेव हैं।', 'All tokens encrypted cleanly at rest.', 'Tokens safely encrypted.'),
          'success'
        );
        void loadConfigAndFiles();
      } else {
        showAppAlert('Save Error', res?.error || 'Failed to save config');
      }
    } finally {
      setSavingCfg(false);
    }
  };

  const filteredFiles = repoFiles
    .filter((f) => (!fileSearch.trim() ? true : f.toLowerCase().includes(fileSearch.trim().toLowerCase())))
    .slice(0, 18);

  return (
    <View style={styles.wrap}>
      {/* Banner Header */}
      <View style={styles.bannerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>
            🤖 {tr('SETU स्व-कोडिंग, सुरक्षा व कर्मचारी एजेंट (आपका कंट्रोल)', 'SETU Self-Coding, Security & Ops Employee Agent', 'SETU Admin Coding & Ops Agent')}
          </Text>
          <Text style={styles.bannerSub}>
            {tr(
              'कोड लिखें, फीचर जोड़ें/हटाएं, KYC जाँचें और Draft PR बनाएं — आपके "Approve" बिना कुछ भी लाइव नहीं होगा।',
              'Write code, add/remove features, audit KYC access & open GitHub Draft PRs — nothing goes live without your explicit approval.',
              'Code likhein, feature jodein/hatayein, KYC check karein aur PR banayein — aapke Approve ke bina live nahi hoga.'
            )}
          </Text>
        </View>
        {agentCfg?.github?.configured ? (
          <View style={styles.ghReadyPill}>
            <Text style={styles.ghReadyText}>✅ GitHub: {agentCfg.github.repo}</Text>
          </View>
        ) : (
          <TouchableOpacity style={styles.ghSetupPill} onPress={() => setSubMode('CONFIG')}>
            <Text style={styles.ghSetupText}>🔑 {tr('GitHub जोड़ें', 'Connect GitHub', 'Connect GitHub')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* 4 Sub-Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {([
            { id: 'CODE' as AgentSubMode, label: tr('🧑‍💻 कोड व फीचर एजेंट', '🧑‍💻 Code & Feature Agent', '🧑‍💻 Code Agent') },
            { id: 'OPS' as AgentSubMode, label: tr(`👔 कर्मचारी (KYC: ${dailyReport?.kycTriage?.totalPending ?? 0})`, `👔 Ops & KYC (${dailyReport?.kycTriage?.totalPending ?? 0})`, `👔 Employee & KYC`) },
            { id: 'PRS' as AgentSubMode, label: tr(`🔀 PR कंट्रोल (${prs.filter((p) => p.state === 'open').length})`, `🔀 PR Approval (${prs.filter((p) => p.state === 'open').length})`, `🔀 PR Merge (${prs.filter((p) => p.state === 'open').length})`) },
            { id: 'CONFIG' as AgentSubMode, label: tr('🔑 Agent Keys & GitHub', '🔑 Keys & GitHub', '🔑 Agent Keys') },
          ]).map((tab) => {
            const act = subMode === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setSubMode(tab.id)}
                style={[styles.subTabBtn, act && styles.subTabBtnActive]}
              >
                <Text style={[styles.subTabText, act && styles.subTabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* MODE 1: CODE & FEATURE AGENT */}
      {subMode === 'CODE' && (
        <View style={{ gap: 10 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[
                {
                  label: tr('✨ नया फीचर जोड़ें', '✨ Add Feature', '✨ Add Feature'),
                  prompt: 'CustomerHome पर कारीगर प्रोफ़ाइल की विश्वसनीयता व 15-मिनट सेवा का साफ बैज और बेहतर बनाएं',
                  mode: 'CODE',
                },
                {
                  label: tr('🛡️ साइट प्रोटेक्शन ऑडिट', '🛡️ Site Security Audit', '🛡️ Security Audit'),
                  prompt: 'backend/server.js में ऑथेंटिकेशन, रेट लिमिटिंग और पब्लिक API सुरक्षा की पूरी समीक्षा करें और आवश्यक हार्डनिंग पैच सुझाएं',
                  mode: 'SECURITY',
                },
                {
                  label: tr('🗑️ कचरा / डुप्लीकेट हटाएं', '🗑️ Clean Clutter', '🗑️ Clean Code'),
                  prompt: 'कोडबेस में अनावश्यक दोहराव या कन्फ्यूज़िंग टेक्स्ट हटाकर यूजर इंटरफ़ेस और सरल करें',
                  mode: 'CODE',
                },
              ].map((preset, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.presetChip}
                  onPress={() => {
                    setInstruction(preset.prompt);
                    void handleRunCodeAgent(preset.prompt, undefined, preset.mode);
                  }}
                >
                  <Text style={styles.presetChipText}>{preset.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Repo File Context Picker */}
          <View style={styles.boxDark}>
            <Text style={styles.labelLight}>
              📂 {tr('कोडबेस फ़ाइलें (अधिकतम 4 संदर्भ फ़ाइलें चुनें या टैप कर पढ़ें):', 'Target Repo Files (tap to include or inspect):', 'Repo Files (click to attach or inspect):')}
            </Text>
            <TextInput
              style={styles.inputDark}
              placeholder={tr('फ़ाइल खोजें (जैसे CustomerHome, server.js, kyc)...', 'Search repo files...', 'Search files...')}
              placeholderTextColor="#64748B"
              value={fileSearch}
              onChangeText={setFileSearch}
            />
            {configLoading ? (
              <ActivityIndicator color="#F59E0B" style={{ marginVertical: 6 }} />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {filteredFiles.map((f) => {
                    const sel = selectedPaths.includes(f);
                    return (
                      <TouchableOpacity
                        key={f}
                        style={[styles.fileChip, sel && styles.fileChipActive]}
                        onPress={() => handleToggleSelectedFile(f)}
                        onLongPress={() => void handleInspectFile(f)}
                      >
                        <Text style={[styles.fileChipText, sel && { color: '#0F172A' }]}>
                          {sel ? '✓ ' : ''}{f}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            )}
            {selectedPaths.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {selectedPaths.map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => void handleInspectFile(p)}
                    style={{ backgroundColor: '#1E293B', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}
                  >
                    <Text style={{ fontSize: 10.5, color: '#93C5FD', fontWeight: '700' }}>👁️ {p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {previewedFile && (
            <View style={styles.boxDark}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#FDE68A', fontSize: 11.5, fontWeight: '900' }}>
                  📄 {previewedFile.path} ({previewedFile.lineCount} lines)
                </Text>
                <TouchableOpacity onPress={() => setPreviewedFile(null)}>
                  <Text style={{ color: '#FCA5A5', fontSize: 11, fontWeight: '800' }}>✕ Close</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 170 }} nestedScrollEnabled>
                <Text style={styles.monoPreview}>
                  {previewedFile.content.slice(0, 4500)}
                  {previewedFile.content.length > 4500 ? '\n... (preview capped)' : ''}
                </Text>
              </ScrollView>
            </View>
          )}

          {/* Instruction Composer */}
          <TextInput
            style={[styles.inputDark, { minHeight: 74, textAlignVertical: 'top' }]}
            multiline
            placeholder={tr(
              'बॉस आदेश लिखें (जैसे: CustomerHome में नया रेफरल कार्ड जोड़ें / इस बग का कोड पैच बनाएं / वेबसाइट की सुरक्षा जांचें)...',
              'Tell your Engineering Agent what to code, add, remove, or harden...',
              'Likhein kya code banana, hatana ya protect karna hai...'
            )}
            placeholderTextColor="#94A3B8"
            value={instruction}
            onChangeText={setInstruction}
          />
          <TouchableOpacity
            style={styles.primaryGoldBtn}
            onPress={() => void handleRunCodeAgent()}
            disabled={codingBusy}
          >
            {codingBusy ? (
              <ActivityIndicator color="#0F172A" />
            ) : (
              <Text style={styles.primaryGoldText}>
                ⚡ {tr('कोड व सुरक्षा प्रस्ताव तैयार करें (Preview Only)', 'Generate Code Patch & Security Plan', 'Code Patch Generate Karein')}
              </Text>
            )}
          </TouchableOpacity>

          {/* Code Proposal Preview */}
          {proposal && (
            <View style={styles.proposalCard}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <Text style={{ color: '#FDE68A', fontSize: 12, fontWeight: '900' }}>
                  🧠 {proposal.provider}
                </Text>
                <View style={{ backgroundColor: '#1E293B', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ color: '#86EFAC', fontSize: 10, fontWeight: '800' }}>RISK: {proposal.riskLevel}</Text>
                </View>
              </View>

              <Text style={{ color: '#F8FAFC', fontSize: 12.5, lineHeight: 19 }}>
                {proposal.summaryHi}
              </Text>

              {Array.isArray(proposal.securityNotes) && proposal.securityNotes.length > 0 && (
                <View style={{ backgroundColor: 'rgba(22,163,74,0.12)', padding: 8, borderRadius: 8, gap: 3 }}>
                  <Text style={{ color: '#86EFAC', fontSize: 11, fontWeight: '900' }}>🛡️ Security & Quality Notes:</Text>
                  {proposal.securityNotes.map((n, i) => (
                    <Text key={i} style={{ color: '#DCFCE7', fontSize: 11 }}>• {n}</Text>
                  ))}
                </View>
              )}

              {Array.isArray(proposal.filesToEdit) && proposal.filesToEdit.length > 0 && (
                <View style={{ gap: 8 }}>
                  <Text style={{ color: '#FACC15', fontSize: 12, fontWeight: '900' }}>
                    📝 Proposed File Changes ({proposal.filesToEdit.length}):
                  </Text>
                  {proposal.filesToEdit.map((ed, idx) => (
                    <View key={idx} style={styles.diffBox}>
                      <Text style={{ color: '#93C5FD', fontSize: 11.5, fontWeight: '900' }}>
                        [{ed.action}] {ed.path}
                      </Text>
                      {Boolean(ed.reasonHi) && (
                        <Text style={{ color: '#CBD5E1', fontSize: 11, marginVertical: 2 }}>{ed.reasonHi}</Text>
                      )}
                      <ScrollView style={{ maxHeight: 140 }} nestedScrollEnabled>
                        <Text style={styles.monoPreview}>
                          {ed.newContent.slice(0, 3000)}
                          {ed.newContent.length > 3000 ? '\n... (truncated in preview)' : ''}
                        </Text>
                      </ScrollView>
                    </View>
                  ))}
                  <TouchableOpacity
                    style={[styles.primaryGreenBtn, creatingPr && { opacity: 0.7 }]}
                    onPress={handleCreateDraftPr}
                    disabled={creatingPr}
                  >
                    {creatingPr ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>
                        🚀 {tr('GitHub Draft PR बनाएं (Preview URL बनेगा)', 'Push to New Branch & Open GitHub PR', 'GitHub PR Banayein')}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* MODE 2: SETU OPS EMPLOYEE (DAILY AUDIT + KYC ACCESS TRIAGE + FEATURE DISCOVERY) */}
      {subMode === 'OPS' && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <View>
              <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                📅 {tr('दैनिक वेबसाइट चेक, Access व बिज़नेस रिपोर्ट', 'Daily Site Health, Access & Business Report', 'Daily Site & Ops Report')}
              </Text>
              {dailyReport?.generatedAt && (
                <Text style={{ color: '#94A3B8', fontSize: 10.5 }}>
                  {tr('अंतिम जाँच:', 'Last Checked:', 'Last Checked:')} {new Date(dailyReport.generatedAt).toLocaleString('en-IN')} ({dailyReport.source})
                </Text>
              )}
            </View>
            <TouchableOpacity
              style={styles.primaryGoldBtn}
              onPress={() => void loadDailyReport(true)}
              disabled={auditBusy}
            >
              {auditBusy ? (
                <ActivityIndicator color="#0F172A" />
              ) : (
                <Text style={styles.primaryGoldText}>🔍 {tr('अभी पूरा ऑडिट चलाएँ', 'Run Daily Audit Now', 'Run Audit Now')}</Text>
              )}
            </TouchableOpacity>
          </View>

          {dailyReport && (
            <>
              <View style={styles.boxDark}>
                <Text style={{ color: '#86EFAC', fontSize: 12.5, fontWeight: '900' }}>
                  🛡️ {tr(`साइट सुरक्षा स्कोर: ${dailyReport.securityScore}/100`, `Site Security Score: ${dailyReport.securityScore}/100`, `Security Score: ${dailyReport.securityScore}/100`)}
                </Text>
                {dailyReport.ciSummary && (
                  <Text style={{ color: '#93C5FD', fontSize: 11, marginTop: 3 }}>
                    CI Doctor: TSC {dailyReport.ciSummary.tscOk ? '✅' : '❌'} • Lint Errors: {dailyReport.ciSummary.lintErrors} • Live API: {dailyReport.ciSummary.liveEndpointsOk ? '✅' : '❌'}
                  </Text>
                )}
                {(dailyReport.findings || []).length === 0 ? (
                  <Text style={{ color: '#CBD5E1', fontSize: 11.5, marginTop: 4 }}>✅ कोई गंभीर सिस्टम त्रुटि नहीं मिली।</Text>
                ) : (
                  (dailyReport.findings || []).slice(0, 5).map((f: any, idx: number) => (
                    <Text key={idx} style={{ color: '#FDE68A', fontSize: 11.5, marginTop: 4 }}>
                      • [{f.severity}] {f.titleHi || f.title}
                    </Text>
                  ))
                )}
              </View>

              {/* Smart KYC Access Triage */}
              <View style={styles.boxDark}>
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                  🛂 {tr('किसे Access देना है (AI KYC जाँच सूची)', 'Smart Access Triage (Pending Partner KYC)', 'Access Triage (Pending KYC)')}
                </Text>
                <Text style={{ color: '#94A3B8', fontSize: 11 }}>
                  Safe: {dailyReport.kycTriage?.safeCount ?? 0} • Needs Info: {dailyReport.kycTriage?.correctionCount ?? 0} • High Risk: {dailyReport.kycTriage?.holdCount ?? 0}
                </Text>

                {(dailyReport.kycTriage?.items || []).length === 0 ? (
                  <Text style={{ color: '#86EFAC', fontSize: 11.5, marginTop: 4 }}>
                    ✅ अभी कोई लंबित KYC आवेदन नहीं है।
                  </Text>
                ) : (
                  (dailyReport.kycTriage?.items || []).map((item: any) => {
                    const badgeBg =
                      item.recommendation === 'SAFE_TO_APPROVE'
                        ? '#16A34A'
                        : item.recommendation === 'HIGH_RISK_HOLD'
                        ? '#DC2626'
                        : '#D97706';
                    return (
                      <View key={item.id} style={styles.triageRow}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>{item.name}</Text>
                            <View style={{ backgroundColor: badgeBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 }}>
                              <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' }}>
                                {item.score}/100 • {item.recommendation}
                              </Text>
                            </View>
                          </View>
                          <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 2 }}>
                            {item.tradeOrShop} • 📞 {item.phone}
                          </Text>
                          <Text style={{ color: '#FDE68A', fontSize: 10.5, marginTop: 2 }}>
                            {(item.reasonsHi || []).join(' • ')}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <TouchableOpacity
                            style={{ backgroundColor: '#16A34A', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 }}
                            disabled={kycBusyId[item.id]}
                            onPress={() => void handleTriageKyc(item, 'APPROVED')}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>✅ Approve</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={{ backgroundColor: '#DC2626', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 }}
                            disabled={kycBusyId[item.id]}
                            onPress={() => void handleTriageKyc(item, 'REJECTED')}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>✕ Hold</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>

              {/* Discovered Business / Self-Upgrade Proposals */}
              <View style={styles.boxDark}>
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                  💡 {tr('खोजे गए नए फीचर व बिज़नेस अपग्रेड (1-Click PR बनाएं)', 'Discovered Features & Self-Upgrades', 'Self-Upgrade Ideas')}
                </Text>
                {(dailyReport.featureProposals || []).map((prop: any) => (
                  <View key={prop.id} style={styles.triageRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#FDE68A', fontSize: 12, fontWeight: '900' }}>{prop.titleHi}</Text>
                      <Text style={{ color: '#CBD5E1', fontSize: 11, marginTop: 2 }}>{prop.whyHi}</Text>
                    </View>
                    <TouchableOpacity
                      style={{ backgroundColor: '#2563EB', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 }}
                      onPress={() => {
                        setSelectedPaths(prop.targetFiles || []);
                        setInstruction(prop.agentInstruction);
                        setSubMode('CODE');
                        void handleRunCodeAgent(prop.agentInstruction, prop.targetFiles, 'CODE');
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>⚡ PR बनवाएं</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      )}

      {/* MODE 3: PR APPROVAL & MERGE CONTROL */}
      {subMode === 'PRS' && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
              🔀 {tr('SETU Agent Pull Requests (केवल आपकी मंज़ूरी से Live)', 'Agent Pull Requests (Admin Controlled Merge)', 'Agent PR Approval Gate')}
            </Text>
            <TouchableOpacity style={styles.presetChip} onPress={() => void loadPullRequests()}>
              <Text style={styles.presetChipText}>🔄 Refresh</Text>
            </TouchableOpacity>
          </View>
          {prsLoading ? (
            <ActivityIndicator color="#F59E0B" />
          ) : prs.length === 0 ? (
            <View style={styles.boxDark}>
              <Text style={{ color: '#94A3B8', fontSize: 12 }}>
                {agentCfg?.github?.configured
                  ? tr('अभी कोई Agent PR नहीं है। Code Agent से नया फीचर या सुधार PR बनाएं।', 'No Agent PRs yet. Generate one from the Code Agent tab.', 'Abhi koi Agent PR nahi hai.')
                  : tr('PR देखने के लिए पहले "🔑 Agent Keys" में GitHub Token जोड़ें।', 'Connect GitHub Token in Agent Keys first.', 'Pehle GitHub Token set karein.')}
              </Text>
            </View>
          ) : (
            prs.map((pr) => (
              <View key={pr.number} style={styles.triageRow}>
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
                      <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>{String(pr.state).toUpperCase()}</Text>
                    </View>
                  </View>
                  <Text style={{ color: '#94A3B8', fontSize: 10.5 }}>Branch: {pr.branch}</Text>
                  <TouchableOpacity onPress={() => void Linking.openURL(pr.url)}>
                    <Text style={{ color: '#93C5FD', fontSize: 11, fontWeight: '800' }}>🔗 GitHub पर Preview / Diff देखें →</Text>
                  </TouchableOpacity>
                </View>
                {pr.state === 'open' && (
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#16A34A', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
                      disabled={prActionBusy[pr.number]}
                      onPress={() => handlePrDecision(pr.number, 'MERGE')}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>✅ Merge Live</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
                      disabled={prActionBusy[pr.number]}
                      onPress={() => handlePrDecision(pr.number, 'CLOSE')}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>✕ Close</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {/* MODE 4: GITHUB & MULTI-PROVIDER FREE AI KEYS */}
      {subMode === 'CONFIG' && (
        <View style={styles.boxDark}>
          <Text style={{ color: '#FDE68A', fontSize: 13, fontWeight: '900' }}>
            🔑 {tr('फ्री Multi-AI व GitHub PR कंट्रोल सेटिंग्स (AES-256 Encrypted)', 'Free Multi-AI & GitHub Settings (Encrypted on Server)', 'Free Multi-AI & GitHub Settings')}
          </Text>
          <Text style={{ color: '#94A3B8', fontSize: 11, marginBottom: 6 }}>
            {tr(
              'सक्रिय: ',
              'Active: ',
              'Active: '
            )}
            Gemini {agentCfg?.providers?.geminiConfigured ? '✅' : '⚪'} • GitHub Models {agentCfg?.providers?.githubModelsActive ? '✅' : '⚪'} • Groq {agentCfg?.providers?.groqConfigured ? '✅' : '⚪'} • Cerebras {agentCfg?.providers?.cerebrasConfigured ? '✅' : '⚪'} • OpenRouter {agentCfg?.providers?.openRouterConfigured ? '✅' : '⚪'}
          </Text>

          <Text style={styles.labelLight}>GitHub Repository (owner/repo):</Text>
          <TextInput style={styles.inputDark} value={githubRepoInput} onChangeText={setGithubRepoInput} placeholder="Ankit1745/SETU" placeholderTextColor="#64748B" />

          <Text style={styles.labelLight}>Base Branch:</Text>
          <TextInput style={styles.inputDark} value={baseBranchInput} onChangeText={setBaseBranchInput} placeholder="main" placeholderTextColor="#64748B" />

          <Text style={styles.labelLight}>
            GitHub Token ({agentCfg?.github?.configured ? `सेव्ड: ${agentCfg.github.tokenHint}` : 'सेट नहीं — Repo PR + GitHub Models के लिए'}):
          </Text>
          <TextInput style={styles.inputDark} secureTextEntry value={githubTokenInput} onChangeText={setGithubTokenInput} placeholder="ghp_... (नया टोकन बदलना हो तभी डालें)" placeholderTextColor="#64748B" />

          <Text style={styles.labelLight}>Gemini Free Key ({agentCfg?.providers?.geminiConfigured ? agentCfg.providers.geminiHint : 'Optional'}):</Text>
          <TextInput style={styles.inputDark} secureTextEntry value={geminiKeyInput} onChangeText={setGeminiKeyInput} placeholder="AIza..." placeholderTextColor="#64748B" />

          <Text style={styles.labelLight}>Groq Free Key ({agentCfg?.providers?.groqConfigured ? agentCfg.providers.groqHint : 'Optional'}):</Text>
          <TextInput style={styles.inputDark} secureTextEntry value={groqKeyInput} onChangeText={setGroqKeyInput} placeholder="gsk_..." placeholderTextColor="#64748B" />

          <Text style={styles.labelLight}>OpenRouter Free Key ({agentCfg?.providers?.openRouterConfigured ? agentCfg.providers.openRouterHint : 'Optional'}):</Text>
          <TextInput style={styles.inputDark} secureTextEntry value={openRouterKeyInput} onChangeText={setOpenRouterKeyInput} placeholder="sk-or-v1-..." placeholderTextColor="#64748B" />

          <Text style={styles.labelLight}>Cerebras Free Key ({agentCfg?.providers?.cerebrasConfigured ? agentCfg.providers.cerebrasHint : 'Optional'}):</Text>
          <TextInput style={styles.inputDark} secureTextEntry value={cerebrasKeyInput} onChangeText={setCerebrasKeyInput} placeholder="csk-..." placeholderTextColor="#64748B" />

          <TouchableOpacity style={styles.primaryGoldBtn} onPress={handleSaveConfig} disabled={savingCfg}>
            <Text style={styles.primaryGoldText}>
              {savingCfg ? tr('एन्क्रिप्ट हो रहा है...', 'Encrypting...', 'Saving...') : `🔐 ${tr('एन्क्रिप्टेड सेव करें', 'Save Encrypted Keys', 'Save Keys')}`}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(245, 158, 11, 0.3)',
  },
  bannerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  bannerTitle: {
    color: '#FDE68A',
    fontSize: 13.5,
    fontWeight: '900',
  },
  bannerSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
    lineHeight: 16,
  },
  ghReadyPill: {
    backgroundColor: 'rgba(22,163,74,0.2)',
    borderWidth: 1,
    borderColor: '#22C55E',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  ghReadyText: {
    color: '#86EFAC',
    fontSize: 10.5,
    fontWeight: '800',
  },
  ghSetupPill: {
    backgroundColor: '#7C2D12',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  ghSetupText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '900',
  },
  subTabBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  subTabBtnActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  subTabText: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '800',
  },
  subTabTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  presetChip: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  presetChipText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '800',
  },
  boxDark: {
    backgroundColor: '#0B1120',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 10,
    gap: 7,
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
  fileChipText: {
    color: '#E2E8F0',
    fontSize: 10.5,
    fontWeight: '700',
  },
  monoPreview: {
    color: '#E2E8F0',
    fontSize: 10.5,
    fontFamily: 'monospace',
    lineHeight: 15,
  },
  primaryGoldBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  primaryGoldText: {
    color: '#0F172A',
    fontSize: 12.5,
    fontWeight: '900',
  },
  primaryGreenBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  proposalCard: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  diffBox: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 9,
    padding: 9,
  },
  triageRow: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
});
