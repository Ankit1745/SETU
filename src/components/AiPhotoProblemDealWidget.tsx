import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Contractor } from '../data/mockData';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { pickImageFromGallery, capturePhotoFromCamera } from '../utils/mediaPicker';
import { SetuIcon } from './SetuIcon';
import { detectProjectTypeUnified } from '../../shared/tradeTaxonomy';
import { PROJECT_TYPE_LABELS, rankContractorsForProject } from '../data/supplierShowroom';
import { triggerSetuBuzz } from '../utils/soundHaptics';
import { useTheme } from '../theme/ThemeContext';

export interface AiDealOption {
  id: string;
  tierLabel: string;
  specialist: Contractor | null;
  specialistName: string;
  estimatedAmount: number;
  scopeSummary: string;
  etaText: string;
}

interface AiPhotoProblemDealWidgetProps {
  visible?: boolean;
  language: Language;
  currentLocation?: string;
  contractors: Contractor[];
  contextCategory?: string;
  initialProblemText?: string;
  onProblemVerified?: (data: {
    problemText: string;
    category: string;
    photoUri: string;
    recommendedBudget: number;
  }) => void;
  onDealAccepted?: (
    option: AiDealOption,
    verifiedProblem: string,
    photoUri: string
  ) => void;
}

export const AiPhotoProblemDealWidget: React.FC<AiPhotoProblemDealWidgetProps> = ({
  language,
  currentLocation = 'भोपाल',
  contractors,
  contextCategory = 'plumber',
  initialProblemText = '',
  onProblemVerified,
  onDealAccepted,
}) => {
  const { isDark, colors: themeColors } = useTheme();
  const tr = (hi: string, en: string, hg: string) => pickLang(language, hi, en, hg);
  const [expanded, setExpanded] = useState(false);
  const [photoUri, setPhotoUri] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiDetectedProblem, setAiDetectedProblem] = useState('');
  const [detectedTrade, setDetectedTrade] = useState(contextCategory || 'plumber');
  const [estimatedBaseCost, setEstimatedBaseCost] = useState(1200);
  const [verifyState, setVerifyState] = useState<'IDLE' | 'ASK_CONFIRM' | 'EDITING' | 'CONFIRMED'>('IDLE');
  const [customEditedProblem, setCustomEditedProblem] = useState(initialProblemText || '');
  const [backendMatchedPros, setBackendMatchedPros] = useState<Contractor[]>([]);
  const [showAltDeals, setShowAltDeals] = useState(false);
  const [acceptedOptionId, setAcceptedOptionId] = useState<string | null>(null);

  const runDiagnosis = async (imgUri: string, hintText = '') => {
    setAnalyzing(true);
    setVerifyState('IDLE');
    setAcceptedOptionId(null);
    setBackendMatchedPros([]);
    try {
      const promptDesc = hintText.trim() || (imgUri ? '' : initialProblemText.trim() || `${contextCategory || 'home'} inspection`);
      const res: any = await ApiService.diagnoseVision(
        imgUri,
        promptDesc,
        currentLocation || 'भोपाल',
        language
      );
      if (res && res.success === false && res.error) {
        throw new Error(res.error);
      }

      const diagObj = res?.diagnosis && typeof res.diagnosis === 'object' ? res.diagnosis : null;
      const diagText = typeof res?.diagnosis === 'string'
        ? res.diagnosis
        : [
            diagObj?.problemTitle,
            diagObj?.visibleObservation || diagObj?.ustadAdvice,
            diagObj?.inferredCause ? `(${diagObj.inferredCause})` : '',
          ]
            .filter(Boolean)
            .join(' — ');

      const summary =
        (res?.problemSummary && typeof res.problemSummary === 'string' ? res.problemSummary : '') ||
        diagText ||
        (res?.replyText && typeof res.replyText === 'string' ? res.replyText : '') ||
        tr(
          `${contextCategory} कार्यस्थल निरीक्षण — फिटिंग या मरम्मत की जांच आवश्यक है।`,
          `${contextCategory} inspection — site check or repair required.`,
          `${contextCategory} inspection — repair ya fitting ki jaanch zaroori hai.`
        );

      const rawAiTrade = String(diagObj?.tradeCategory || '').trim().toLowerCase();
      const proj = detectProjectTypeUnified(`${summary} ${hintText}`, diagObj?.projectType || '', '');
      const mappedTrade =
        rawAiTrade && rawAiTrade !== 'general'
          ? rawAiTrade
          : PROJECT_TYPE_LABELS[proj]?.trade || contextCategory || 'plumber';

      const costVal = Math.max(
        249,
        Math.round(
          Number(
            diagObj?.totalEstimate ||
              res?.estimatedCost ||
              diagObj?.estimatedLaborCharge ||
              res?.quoteAmount ||
              599
          )
        )
      );

      if (Array.isArray(res?.matchedPros) && res.matchedPros.length > 0) {
        setBackendMatchedPros(res.matchedPros);
      }

      setAiDetectedProblem(String(summary).slice(0, 260));
      setCustomEditedProblem(String(summary).slice(0, 260));
      setDetectedTrade(mappedTrade);
      setEstimatedBaseCost(costVal);
      setVerifyState('ASK_CONFIRM');
      triggerSetuBuzz('chat_quote', { eventId: `ai_diag_${Date.now()}` });
    } catch {
      const fallbackText =
        initialProblemText ||
        tr(
          'फोटो अपलोड हो गई — कृपया नीचे अपनी समस्या संक्षेप में लिखकर पुष्टि करें।',
          'Photo attached — please confirm or describe your exact issue below.',
          'Photo attach ho gayi — kripya apni problem confirm karein.'
        );
      setAiDetectedProblem(fallbackText);
      setCustomEditedProblem(fallbackText);
      setVerifyState('EDITING');
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePickPhoto = async (useCamera: boolean) => {
    const picked = useCamera ? await capturePhotoFromCamera() : await pickImageFromGallery();
    if (!picked) return;
    const uri = picked.base64 || picked.uri;
    setPhotoUri(uri);
    setExpanded(true);
    await runDiagnosis(uri);
  };

  const handleConfirmProblem = (textToConfirm: string) => {
    const cleanText = textToConfirm.trim() || aiDetectedProblem.trim() || initialProblemText.trim();
    if (!cleanText) return;
    setAiDetectedProblem(cleanText);
    setVerifyState('CONFIRMED');
    const proj = detectProjectTypeUnified(cleanText, '', '');
    const trade = PROJECT_TYPE_LABELS[proj]?.trade || detectedTrade || contextCategory;
    setDetectedTrade(trade);
    onProblemVerified?.({
      problemText: cleanText,
      category: trade,
      photoUri,
      recommendedBudget: estimatedBaseCost,
    });
    triggerSetuBuzz('new_business', { eventId: `prob_confirm_${Date.now()}` });
  };

  const dealOptions: AiDealOption[] = useMemo(() => {
    if (verifyState !== 'CONFIRMED') return [];
    const localRanked = rankContractorsForProject({
      contractors,
      tradeCategory: detectedTrade,
      locality: currentLocation,
      estimatedLaborBudget: estimatedBaseCost,
    });
    const combinedPros: Contractor[] = [];
    const seenIds = new Set<string>();
    [...backendMatchedPros, ...localRanked].forEach((c) => {
      if (c && c.id && !seenIds.has(c.id)) {
        seenIds.add(c.id);
        combinedPros.push(c);
      }
    });
    const base = Math.max(249, estimatedBaseCost);
    const p1 = combinedPros[0] || null;
    const p2 = combinedPros[1] || combinedPros[0] || null;
    const p3 = combinedPros[2] || combinedPros[1] || combinedPros[0] || null;
    return [
      {
        id: 'deal_eco',
        tierLabel: pickLang(language, '💡 विकल्प 1: किफ़ायती (Economy Quote)', '💡 Option 1: Economy Quote', '💡 Option 1: Budget Deal'),
        specialist: p1,
        specialistName: p1 ? `${p1.name}${p1.verified ? ' ✓' : ''}` : pickLang(language, `ओपन ${detectedTrade} अलर्ट`, `Open ${detectedTrade} Alert`, `Open ${detectedTrade} Alert`),
        estimatedAmount: Math.round(base * 0.85),
        scopeSummary: p1
          ? pickLang(language, `केवल आवश्यक लेबर • ${p1.locality || currentLocation}`, `Essential labour • ${p1.locality || currentLocation}`, 'Zaroori labour & primary fix')
          : pickLang(language, 'सभी नज़दीकी सत्यापित कारीगरों को अलर्ट जाएगा', 'Broadcasts directly to nearby verified pros', 'Sabhi nazdeeki pros ko alert jayega'),
        etaText: p1?.etaMinutes ? `~${p1.etaMinutes}m` : pickLang(language, 'आज उपलब्ध', 'Today', 'Today'),
      },
      {
        id: 'deal_std',
        tierLabel: pickLang(language, '⭐ विकल्प 2: मानक अनुशंसित (Best Match)', '⭐ Option 2: Recommended Match', '⭐ Option 2: Recommended'),
        specialist: p2,
        specialistName: p2 ? `${p2.name}${p2.verified ? ' ✓' : ''}` : pickLang(language, `प्राथमिकता ${detectedTrade} अनुरोध`, `Priority ${detectedTrade} Request`, `Priority ${detectedTrade} Request`),
        estimatedAmount: base,
        scopeSummary: p2
          ? pickLang(language, `संपूर्ण जाँच + 30 दिन कार्य वारंटी (${p2.rating || 4.8}★)`, `Full check + 30-day warranty (${p2.rating || 4.8}★)`, 'Poori jaanch + warranty')
          : pickLang(language, 'जांच + 30 दिन कार्य सुरक्षा सहित ओपन जॉब', 'Includes full inspection + 30-day guarantee', 'Poori jaanch + guarantee'),
        etaText: p2?.etaMinutes ? `~${p2.etaMinutes}m` : '15–30 min',
      },
      {
        id: 'deal_pro',
        tierLabel: pickLang(language, '🛡️ विकल्प 3: प्रीमियम (सामग्री + वारंटी)', '🛡️ Option 3: Complete + Parts', '🛡️ Option 3: Material + Guarantee'),
        specialist: p3,
        specialistName: p3 ? `${p3.name}${p3.verified ? ' ✓' : ''}` : pickLang(language, 'मास्टर पैकेज (माल + काम)', 'Master Package (Parts + Work)', 'Master Package'),
        estimatedAmount: Math.round(base * 1.35),
        scopeSummary: pickLang(language, 'मानक स्पेयर पार्ट्स + 90 दिन SETU सुरक्षा गारंटी', 'Includes standard consumables + 90-day coverage', 'Material + 90-day safety'),
        etaText: p3?.etaMinutes ? `~${p3.etaMinutes}m` : pickLang(language, 'प्राथमिकता स्लॉट', 'Priority Slot', 'Priority Slot'),
      },
    ];
  }, [verifyState, contractors, backendMatchedPros, detectedTrade, currentLocation, estimatedBaseCost, language]);

  const primaryOption = dealOptions[1] || dealOptions[0];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? 'rgba(234, 179, 8, 0.11)' : '#FFFBEB',
          borderColor: isDark ? 'rgba(250, 204, 21, 0.35)' : '#FDE047',
        },
      ]}
    >
      <TouchableOpacity
        style={styles.toggleHeader}
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.85}
      >
        <View style={[styles.iconCircle, { backgroundColor: themeColors.goldCta }]}>
          <SetuIcon name="sparkles" size={16} color={themeColors.goldCtaText} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: themeColors.text }]}>
            {tr('📸 समस्या की फोटो दिखाएं & AI कोटेशन पाएं (वैकल्पिक)', '📸 Snap Problem Photo for AI Diagnosis & Quotes (Optional)', '📸 Photo Dikhayein & AI Quotation Paayein')}
          </Text>
          <Text style={[styles.headerSub, { color: themeColors.textSecondary }]}>
            {tr('AI तुरंत समस्या पकड़कर सत्यापित कारीगर से कोटेशन लाएगा', 'AI identifies the issue, lets you verify/edit, and fetches instant quotes', 'AI problem check karke turant specialist se deal karwayega')}
          </Text>
        </View>
        <SetuIcon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={themeColors.textMuted} />
      </TouchableOpacity>

      {expanded && (
        <View style={styles.body}>
          <View style={styles.photoBtnRow}>
            <TouchableOpacity style={[styles.photoBtn, { backgroundColor: themeColors.goldCta }]} onPress={() => void handlePickPhoto(false)} disabled={analyzing}>
              <SetuIcon name="camera" size={15} color={themeColors.goldCtaText} />
              <Text style={[styles.photoBtnText, { color: themeColors.goldCtaText }]}>{tr('गैलरी से फोटो', 'Upload Photo', 'Upload Photo')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.photoBtn,
                {
                  backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : '#EEF2FF',
                  borderColor: isDark ? 'rgba(96,165,250,0.4)' : '#C7D2FE',
                },
              ]}
              onPress={() => void handlePickPhoto(true)}
              disabled={analyzing}
            >
              <SetuIcon name="camera" size={15} color={themeColors.trustBlue} />
              <Text style={[styles.photoBtnText, { color: themeColors.trustBlue }]}>{tr('कैमरा से लें', 'Take Photo', 'Take Photo')}</Text>
            </TouchableOpacity>
          </View>

          {Boolean(photoUri) && (
            <Image source={{ uri: photoUri }} style={[styles.previewImg, { backgroundColor: themeColors.surfaceAlt }]} resizeMode="cover" />
          )}

          {analyzing && (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={themeColors.goldCta} />
              <Text style={[styles.loadingText, { color: themeColors.text }]}>
                {tr('SETU AI फोटो में समस्या पहचान रहा है...', 'SETU AI is inspecting your photo...', 'SETU AI photo check kar raha hai...')}
              </Text>
            </View>
          )}

          {verifyState === 'ASK_CONFIRM' && (
            <View style={[styles.confirmBox, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
              <Text style={[styles.confirmLabel, { color: themeColors.trustBlue }]}>
                🤖 {tr('AI ने यह समस्या पहचानी:', 'AI Detected This Problem:', 'AI ne ye problem pakdi:')}
              </Text>
              <Text style={[styles.detectedText, { color: themeColors.text }]}>{aiDetectedProblem}</Text>
              <Text style={[styles.askVerifyText, { color: themeColors.amber }]}>
                {tr('क्या जो मैंने समस्या बताई वह सही है?', 'Is this detected problem accurate?', 'Kya jo problem batayi woh sahi hai?')}
              </Text>
              <View style={styles.confirmBtnRow}>
                <TouchableOpacity style={styles.yesBtn} onPress={() => handleConfirmProblem(aiDetectedProblem)}>
                  <SetuIcon name="check" size={15} color="#FFFFFF" />
                  <Text style={styles.yesBtnText}>{tr('हाँ, बिल्कुल सही है', 'Yes, Accurate', 'Haan, Sahi Hai')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.editBtn, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder }]}
                  onPress={() => setVerifyState('EDITING')}
                >
                  <SetuIcon name="file-text" size={14} color={themeColors.text} />
                  <Text style={[styles.editBtnText, { color: themeColors.text }]}>{tr('नहीं, बदलाव लिखें', 'Edit Problem', 'Edit Karein')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {verifyState === 'EDITING' && (
            <View style={[styles.confirmBox, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
              <Text style={[styles.confirmLabel, { color: themeColors.trustBlue }]}>
                ✍️ {tr('अपनी असली समस्या लिखें:', 'Describe Your Exact Problem:', 'Apni Asli Problem Likhein:')}
              </Text>
              <TextInput
                style={[styles.editInput, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                multiline
                value={customEditedProblem}
                onChangeText={setCustomEditedProblem}
                placeholder={tr('जैसे: किचन के सिंक के नीचे का पाइप टूट गया है...', 'e.g. Pipe under kitchen sink is leaking...', 'e.g. Kitchen sink ka pipe leak hai...')}
                placeholderTextColor={themeColors.textMuted}
              />
              <TouchableOpacity style={styles.yesBtn} onPress={() => handleConfirmProblem(customEditedProblem)}>
                <SetuIcon name="check" size={15} color="#FFFFFF" />
                <Text style={styles.yesBtnText}>{tr('समस्या पक्की करें & कोटेशन लें', 'Confirm & Fetch Specialist Quotes', 'Confirm & Quotes Paayein')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {verifyState === 'CONFIRMED' && primaryOption && (
            <View style={styles.dealsWrap}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[styles.dealsHeading, { color: themeColors.verified }]}>
                  ✅ {tr('सत्यापित समस्या + विशेषज्ञ कोटेशन तैयार', 'Verified Issue + Specialist Quotes Ready', 'Problem Verified + Quotes Ready')}
                </Text>
                <TouchableOpacity onPress={() => setVerifyState('EDITING')}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: themeColors.trustBlue }}>{tr('बदलें', 'Edit', 'Edit')}</Text>
                </TouchableOpacity>
              </View>

              {(showAltDeals ? dealOptions : [primaryOption]).map((opt) => {
                const isDone = acceptedOptionId === opt.id;
                return (
                  <View
                    key={opt.id}
                    style={[
                      styles.dealCard,
                      { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                      isDone && {
                        borderColor: themeColors.verified,
                        backgroundColor: isDark ? 'rgba(34, 197, 94, 0.14)' : '#ECFDF5',
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={[styles.dealTier, { color: themeColors.trustBlue }]}>{opt.tierLabel}</Text>
                      <Text style={[styles.dealPrice, { color: themeColors.text }]}>₹{opt.estimatedAmount.toLocaleString('en-IN')}</Text>
                    </View>
                    <Text style={[styles.dealProName, { color: themeColors.textSecondary }]}>
                      🛠️ {opt.specialistName} • ⏱️ {opt.etaText}
                    </Text>
                    <Text style={[styles.dealScope, { color: themeColors.textMuted }]}>{opt.scopeSummary}</Text>
                    <TouchableOpacity
                      style={[
                        styles.acceptDealBtn,
                        { backgroundColor: themeColors.goldCta },
                        isDone && { backgroundColor: '#16A34A' },
                      ]}
                      onPress={() => {
                        setAcceptedOptionId(opt.id);
                        triggerSetuBuzz('account_success', { eventId: `deal_done_${opt.id}_${Date.now()}` });
                        onDealAccepted?.(opt, aiDetectedProblem, photoUri);
                      }}
                    >
                      <Text style={[styles.acceptDealBtnText, { color: themeColors.goldCtaText }, isDone && { color: '#FFFFFF' }]}>
                        {isDone
                          ? tr('✓ डील लॉक हो गई (Deal Done)', '✓ Deal Done!', '✓ Deal Done!')
                          : tr('✓ यही कोटेशन चुनें (Deal Done)', '✓ Accept Quote (Deal Done)', '✓ Accept Deal')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}

              <TouchableOpacity
                style={styles.switchQuotesBtn}
                onPress={() => setShowAltDeals((v) => !v)}
              >
                <Text style={[styles.switchQuotesText, { color: themeColors.trustBlue }]}>
                  {showAltDeals
                    ? tr('▲ केवल मुख्य अनुशंसित डील दिखाएं', '▲ Show Recommended Only', '▲ Show Top Quote')
                    : tr('🔄 डील नहीं जमी? अन्य 3 AI विकल्प / विशेषज्ञ देखें', '🔄 Compare All 3 AI Specialist Quote Options', '🔄 Deal Nahi Jami? Aur 3 Options Dekhein')}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE047',
    borderRadius: 14,
    padding: 11,
    marginBottom: 12,
  },
  toggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EAB308',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#111827',
  },
  headerSub: {
    fontSize: 11,
    color: '#475569',
    marginTop: 1,
  },
  body: {
    marginTop: 10,
    gap: 8,
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  photoBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EAB308',
    borderWidth: 1,
    borderColor: '#CA8A04',
    borderRadius: 10,
  },
  photoBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#111827',
  },
  previewImg: {
    width: '100%',
    height: 128,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  confirmBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  confirmLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2563EB',
  },
  detectedText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#111827',
    lineHeight: 18,
  },
  askVerifyText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#D97706',
    marginTop: 2,
  },
  confirmBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  yesBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  yesBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  editBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#111827',
  },
  editInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    minHeight: 68,
    fontSize: 12.5,
    color: '#111827',
    textAlignVertical: 'top',
  },
  dealsWrap: {
    gap: 8,
  },
  dealsHeading: {
    fontSize: 12,
    fontWeight: '900',
    color: '#16A34A',
  },
  dealCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    gap: 4,
  },
  dealTier: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2563EB',
  },
  dealPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: '#111827',
  },
  dealProName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  dealScope: {
    fontSize: 11,
    color: '#64748B',
  },
  acceptDealBtn: {
    minHeight: 44,
    backgroundColor: '#EAB308',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  acceptDealBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#111827',
  },
  switchQuotesBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchQuotesText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#2563EB',
  },
});
