import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import { Contractor, QUICK_SERVICES, QuickServiceItem } from '../data/mockData';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { findQuickAvailablePros } from '../utils/contractorMatching';
import { Language, pickLang, transliterateDevanagariToHinglish } from '../i18n/translations';
import { SetuIcon } from './SetuIcon';
import { PortalDialogBackdrop } from './FullPageOverlay';
import { ApiService } from '../services/api';
import { showAppToast } from '../utils/appAlert';
import { pushBackHandler, removeBackHandler } from '../utils/webBackHandler';
import { AiPhotoProblemDealWidget, AiDealOption } from './AiPhotoProblemDealWidget';
import { triggerSetuBuzz } from '../utils/soundHaptics';

interface QuickServiceModalProps {
  visible: boolean;
  onClose: () => void;
  contractors?: Contractor[];
  currentLocation?: string;
  language?: Language | string;
  onDispatchConfirmed: (
    service: QuickServiceItem,
    problem: string,
    matchedPro?: Contractor | null,
    scheduleSlot?: string,
    guestPhone?: string
  ) => Promise<boolean> | boolean | void;
  onPostOpenJob?: (service: QuickServiceItem, problem: string) => void;
}

const VISIT_SLOTS = [
  { id: 'slot_2h', hi: 'आज (अगले 2 घंटे)', en: 'Today (Next 2 Hrs)' },
  { id: 'slot_am', hi: 'कल सुबह (9 AM - 12 PM)', en: 'Tomorrow (9 AM - 12 PM)' },
  { id: 'slot_pm', hi: 'कल दोपहर (2 PM - 5 PM)', en: 'Tomorrow (2 PM - 5 PM)' },
];

export const QuickServiceModal: React.FC<QuickServiceModalProps> = ({
  visible,
  onClose,
  contractors = [],
  currentLocation = 'भोपाल',
  language = 'hi',
  onDispatchConfirmed,
  onPostOpenJob,
}) => {
  const { colors: themeColors } = useTheme();
  const lang: Language = language === 'en' || language === 'hinglish' ? language : 'hi';
  const [selectedService, setSelectedService] = useState<QuickServiceItem>(QUICK_SERVICES[0]);
  const [selectedProblem, setSelectedProblem] = useState<string>(QUICK_SERVICES[0].commonProblems[0]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(VISIT_SLOTS[0].id);
  const [contactPhone, setContactPhone] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [isMatching, setIsMatching] = useState(false);
  const [activeTtlSeconds, setActiveTtlSeconds] = useState<number>(180);

  useEffect(() => {
    if (!visible) return;
    const t = setInterval(() => {
      setActiveTtlSeconds((prev) => (prev > 1 ? prev - 1 : 180));
    }, 1000);
    return () => clearInterval(t);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const unreg = pushBackHandler('quick_modal', () => {
      onClose();
      return true;
    }, 'quick');
    return () => {
      unreg();
      removeBackHandler('quick_modal');
    };
  }, [visible, onClose]);

  const quickMatch = useMemo(
    () =>
      findQuickAvailablePros({
        contractors,
        service: selectedService,
        currentLocation,
      }),
    [contractors, selectedService, currentLocation]
  );

  const cleanLoc = pickLang(
    lang,
    (currentLocation || 'भोपाल').split('•')[0].trim(),
    transliterateDevanagariToHinglish((currentLocation || 'Bhopal').split('•')[0].trim()),
    transliterateDevanagariToHinglish((currentLocation || 'Bhopal').split('•')[0].trim())
  );
  const topMatchedPro = quickMatch.matchedPros[0] || null;
  const activeSlotObj = VISIT_SLOTS.find((s) => s.id === selectedSlotId) || VISIT_SLOTS[0];

  const handleStartDispatch = async (scheduleSlot?: string) => {
    if (isMatching) return;
    const isGuest = !ApiService.getAuthToken();
    const cleanP = contactPhone.replace(/\D/g, '').slice(-10);
    if (isGuest) {
      if (!/^[6-9]\d{9}$/.test(cleanP)) {
        setPhoneError(
          pickLang(
            lang,
            'विज़िट कन्फर्म करने के लिए मान्य 10-अंकीय मोबाइल नंबर दर्ज करें।',
            'Enter a valid 10-digit Indian mobile number.',
            'Valid 10-digit mobile number daalein.'
          )
        );
        return;
      }
      setPhoneError('');
    }
    if (scheduleSlot && isGuest) {
      setIsMatching(true);
      try {
        const res = await ApiService.submitQuickVisitRequest({
          category: selectedService.category,
          problem: selectedProblem,
          address: cleanLoc,
          preferredSlot: scheduleSlot,
          phone: cleanP,
          visitFee: quickMatch.visitFee,
        });
        if (res?.success) {
          showAppToast(
            pickLang(lang, 'विज़िट अनुरोध सेव हुआ', 'Visit Request Scheduled', 'Visit Request Saved'),
            pickLang(
              lang,
              `${activeSlotObj.hi} • टीम शीघ्र संपर्क करेगी।`,
              `${activeSlotObj.en} • Our dispatch team will call shortly.`,
              `${activeSlotObj.en} • Team jaldi call karegi.`
            ),
            'success'
          );
          onClose();
        } else {
          setPhoneError(res?.error || 'Could not schedule');
        }
      } finally {
        setIsMatching(false);
      }
      return;
    }

    setIsMatching(true);
    try {
      const ok = await onDispatchConfirmed(
        selectedService,
        selectedProblem,
        scheduleSlot ? null : topMatchedPro,
        scheduleSlot,
        isGuest ? cleanP : undefined
      );
      if (ok !== false) {
        onClose();
      }
    } finally {
      setIsMatching(false);
    }
  };

  if (!visible) return null;

  return (
    <PortalDialogBackdrop visible={visible} onClose={onClose} maxWidth={660}>
      <View style={[styles.container, { backgroundColor: themeColors.surface, width: '100%', maxHeight: '100%', flexShrink: 1 }]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={styles.boltIcon}>
                <SetuIcon name="zap" size={16} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: themeColors.text }]}>
                  {pickLang(lang, 'SETU Quick (तत्काल रिपेयर सेवा)', 'SETU Quick (15m Express Repair)', 'SETU Quick (Express Repair)')}
                </Text>
                <Text style={[styles.subtitle, { color: themeColors.textMuted }]}>
                  {pickLang(lang, '15-30 मिनट में नजदीकी सत्यापित कारीगर या शेड्यूल्ड विजिट', 'Instant 15-30 min dispatch or scheduled home inspection', '15-30 min me verified karigar ya scheduled visit')}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <SetuIcon name="x" size={20} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ paddingBottom: 112 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* P0/User Feature: Optional AI Photo Problem Diagnosis + Verify/Edit + Quotes */}
            <AiPhotoProblemDealWidget
              language={lang}
              currentLocation={cleanLoc}
              contractors={contractors}
              contextCategory={selectedService.category}
              initialProblemText=""
              onProblemVerified={({ problemText, category }) => {
                setSelectedProblem(problemText);
                const foundSvc = QUICK_SERVICES.find((q) => q.category === category);
                if (foundSvc) setSelectedService(foundSvc);
              }}
              onDealAccepted={async (opt: AiDealOption, verifiedProblem) => {
                triggerSetuBuzz('urgent_lead', { eventId: `quick_deal_${opt.id}_${Date.now()}` });
                const resolvedTrade = opt.specialist?.category || selectedService.category;
                const ok = await Promise.resolve(
                  onDispatchConfirmed(
                    {
                      ...selectedService,
                      category: resolvedTrade,
                      startingPrice: opt.estimatedAmount,
                    },
                    verifiedProblem,
                    opt.specialist
                  )
                );
                if (ok !== false) onClose();
              }}
            />

            <Text style={styles.sectionLabel}>
              {pickLang(lang, 'समस्या की श्रेणी चुनें:', 'Select Issue Category:', 'Problem Category Chunein:')}
            </Text>
            <View style={styles.servicesGrid}>
              {QUICK_SERVICES.map((s) => {
                const isSelected = selectedService.id === s.id;
                const sTitle = pickLang(lang, s.title, s.titleEn || s.title, s.titleHg || s.titleEn || s.title);
                const sTime = pickLang(lang, s.estimatedTime, s.estimatedTimeEn || s.estimatedTime, s.estimatedTimeEn || s.estimatedTime);
                return (
                  <TouchableOpacity
                    key={s.id}
                    style={[styles.serviceCard, isSelected && styles.serviceCardActive]}
                    onPress={() => {
                      setSelectedService(s);
                      setSelectedProblem(s.commonProblems[0]);
                    }}
                    activeOpacity={0.8}
                  >
                    <SetuIcon name="wrench" size={22} color={isSelected ? COLORS.primary : COLORS.textSecondary} />
                    <Text style={[styles.serviceTitle, isSelected && styles.serviceTitleActive]}>{sTitle}</Text>
                    <View style={styles.serviceMetaRow}>
                      <Text style={styles.etaText}>{sTime}</Text>
                      <Text style={styles.priceText}>₹{s.startingPrice}+</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>
              {pickLang(lang, 'मुख्य समस्या क्या है?', 'What is the main issue?', 'Main problem kya hai?')}
            </Text>
            <View style={styles.problemsRow}>
              {selectedService.commonProblems.map((prob, idx) => {
                const isProbSelected = selectedProblem === prob;
                const probTxt = pickLang(
                  lang,
                  prob,
                  selectedService.commonProblemsEn?.[idx] || prob,
                  selectedService.commonProblemsHg?.[idx] || selectedService.commonProblemsEn?.[idx] || prob
                );
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.problemChip, isProbSelected && styles.problemChipActive]}
                    onPress={() => setSelectedProblem(prob)}
                  >
                    <Text style={[styles.problemChipText, isProbSelected && styles.problemChipTextActive]}>
                      {probTxt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {quickMatch.matchedCount > 0 ? (
              <View style={styles.proNearbyCard}>
                <View style={styles.proNearbyIcon}>
                  <SetuIcon name="map-pin" size={22} color="#059669" />
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.proNearbyTitle}>
                    {pickLang(
                      lang,
                      `${quickMatch.matchedCount} निकटतम कारीगर अभी खाली हैं!`,
                      `${quickMatch.matchedCount} nearby pro(s) available now!`,
                      `${quickMatch.matchedCount} nearby karigar abhi available hain!`
                    )}
                  </Text>
                  <Text style={styles.proNearbySub}>
                    {topMatchedPro ? `${topMatchedPro.name} • ` : ''}
                    {pickLang(lang, `अनुमानित पहुँच: ${quickMatch.etaTextHi}`, `ETA: ${quickMatch.etaTextEn}`, `ETA: ${quickMatch.etaTextEn}`)} • ₹{quickMatch.visitFee}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={[styles.proNearbyCard, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                <View style={[styles.proNearbyIcon, { backgroundColor: '#FEF3C7' }]}>
                  <SetuIcon name="clock" size={22} color="#D97706" />
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.proNearbyTitle, { color: '#92400E' }]}>
                    {pickLang(
                      lang,
                      `${cleanLoc} में 0 लाइव एक्सप्रेस कारीगर — शेड्यूल विजिट सक्रिय है`,
                      `0 instant pros live in ${cleanLoc} — Scheduled Visit active`,
                      `${cleanLoc} me 0 live instant pros — Scheduled Visit active hai`
                    )}
                  </Text>
                  <Text style={[styles.proNearbySub, { color: '#B45309' }]}>
                    {pickLang(
                      lang,
                      `मानक विज़िट फीस: ₹${quickMatch.visitFee} • काम कराने पर फीस बिल में एडजस्ट होगी`,
                      `Standard visit fee: ₹${quickMatch.visitFee} • Adjusted in final work bill`,
                      `Visit fee: ₹${quickMatch.visitFee} • Final bill me adjust hogi`
                    )}
                  </Text>
                </View>
              </View>
            )}

            {!ApiService.getAuthToken() && (
              <View style={{ marginBottom: 12 }}>
                <Text style={[styles.sectionLabel, { color: themeColors.text }]}>
                  {pickLang(lang, 'आपका संपर्क मोबाइल नंबर (10 अंक):', 'Your 10-Digit Contact Mobile:', 'Mobile Number (10-digit):')}
                </Text>
                <TextInput
                  style={[
                    styles.phoneInput,
                    { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder, color: themeColors.text },
                    Boolean(phoneError) && { borderColor: '#DC2626', backgroundColor: '#FEF2F2', color: '#0F172A' },
                  ]}
                  placeholder={pickLang(lang, 'उदा. 9876543210 (कॉलबैक हेतु)', 'e.g. 9876543210 (for dispatch callback)', 'e.g. 9876543210')}
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  maxLength={10}
                  value={contactPhone}
                  onChangeText={(v) => {
                    setContactPhone(v.replace(/\D/g, '').slice(0, 10));
                    if (phoneError) setPhoneError('');
                  }}
                />
                {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}
              </View>
            )}

            {quickMatch.matchedCount === 0 && (
              <View style={{ marginBottom: 12, gap: 8 }}>
                <Text style={styles.sectionLabel}>
                  {pickLang(lang, 'पसंदीदा विज़िट समय चुनें:', 'Select Visit Slot:', 'Visit Slot Chunein:')}
                </Text>
                <View style={styles.problemsRow}>
                  {VISIT_SLOTS.map((sl) => (
                    <TouchableOpacity
                      key={sl.id}
                      style={[styles.problemChip, selectedSlotId === sl.id && styles.problemChipActive]}
                      onPress={() => setSelectedSlotId(sl.id)}
                    >
                      <Text style={[styles.problemChipText, selectedSlotId === sl.id && styles.problemChipTextActive]}>
                        {pickLang(lang, sl.hi, sl.en, sl.en)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.guaranteeRow}>
              <SetuIcon name="shield-check" size={16} color="#16A34A" />
              <Text style={styles.guaranteeText}>
                {pickLang(
                  lang,
                  `180 सेकंड TTL लाइव डिस्पैच विंडो (${activeTtlSeconds}s) • काम पूरा होने पर ही भुगतान करें।`,
                  `180s Auto-Reassign Dispatch Window (${activeTtlSeconds}s) • Pay only after work completion.`,
                  `180s Quick Dispatch (${activeTtlSeconds}s) • Kaam poora hone par payment.`
                )}
              </Text>
            </View>

            <View style={{ height: 18 }} />
          </ScrollView>

          {/* FE-23: Sticky bottom CTA footer so Schedule / Request Pro button is NEVER clipped on small mobile viewports */}
          <View style={{ paddingTop: 10, paddingBottom: 4, borderTopWidth: 1, borderTopColor: themeColors.cardBorder, backgroundColor: themeColors.surface, gap: 8 }}>
            {quickMatch.matchedCount > 0 ? (
              <TouchableOpacity
                style={[styles.dispatchBtn, { backgroundColor: themeColors.goldCta, minHeight: 48 }, isMatching && styles.dispatchBtnMatching]}
                onPress={() => void handleStartDispatch()}
                disabled={isMatching}
                activeOpacity={0.85}
              >
                <SetuIcon name="zap" size={16} color="#111827" />
                <Text style={[styles.dispatchBtnText, { color: '#111827', fontWeight: '900' }]}>
                  {isMatching
                    ? pickLang(lang, 'अनुरोध भेजा जा रहा है...', 'Sending Dispatch Request...', 'Request bhej raha hai...')
                    : pickLang(
                        lang,
                        `तत्काल कारीगर बुलाएँ (₹${quickMatch.visitFee} विज़िट)`,
                        `Request Express Pro (₹${quickMatch.visitFee} visit fee)`,
                        `Turant Karigar Bulayein (₹${quickMatch.visitFee})`
                      )}
                </Text>
                <SetuIcon name="arrow-right" size={16} color="#111827" />
              </TouchableOpacity>
            ) : (
              <View style={{ gap: 8 }}>
                <TouchableOpacity
                  style={[styles.dispatchBtn, { backgroundColor: themeColors.goldCta, minHeight: 48 }, isMatching && styles.dispatchBtnMatching]}
                  onPress={() => void handleStartDispatch(pickLang(lang, activeSlotObj.hi, activeSlotObj.en, activeSlotObj.en))}
                  disabled={isMatching}
                  activeOpacity={0.85}
                >
                  <SetuIcon name="calendar" size={16} color="#111827" />
                  <Text style={[styles.dispatchBtnText, { color: '#111827', fontWeight: '900' }]}>
                    {isMatching
                      ? pickLang(lang, 'शेड्यूल सेव हो रहा है...', 'Scheduling Request...', 'Save ho raha hai...')
                      : pickLang(
                          lang,
                          `विज़िट अनुरोध शेड्यूल करें (₹${quickMatch.visitFee})`,
                          `Schedule Visit Request (₹${quickMatch.visitFee})`,
                          `Schedule Visit Request (₹${quickMatch.visitFee})`
                        )}
                  </Text>
                </TouchableOpacity>
                {onPostOpenJob ? (
                  <TouchableOpacity
                    style={[styles.dispatchBtn, { backgroundColor: '#0F172A' }]}
                    onPress={() => {
                      onClose();
                      onPostOpenJob(selectedService, selectedProblem);
                    }}
                    activeOpacity={0.85}
                  >
                    <SetuIcon name="file-text" size={16} color="#FFFFFF" />
                    <Text style={styles.dispatchBtnText}>
                      {pickLang(lang, 'ओपन जॉब / कोटेशन पोस्ट करें', 'Post Open Job for Quotes', 'Open Job Post Karein')}
                    </Text>
                    <SetuIcon name="arrow-right" size={15} color="#FFFFFF" />
                  </TouchableOpacity>
                ) : null}
              </View>
            )}
          </View>
      </View>
    </PortalDialogBackdrop>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: '92%',
    flexDirection: 'column',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  boltIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  closeBtn: {
    padding: 4,
  },
  body: {
    flex: 1,
    flexShrink: 1,
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  serviceCard: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  serviceCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  serviceTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  serviceTitleActive: {
    color: COLORS.primaryDark,
  },
  serviceMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  etaText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  priceText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.secondary,
  },
  problemsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  problemChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  problemChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  problemChipText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  problemChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  proNearbyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginBottom: 12,
  },
  proNearbyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proNearbyTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  proNearbySub: {
    fontSize: 10,
    color: '#15803D',
    marginTop: 2,
  },
  guaranteeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 12,
  },
  guaranteeText: {
    fontSize: 11,
    color: '#065F46',
    fontWeight: '600',
  },
  dispatchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.secondary,
    paddingVertical: 14,
    borderRadius: 12,
  },
  phoneInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  errorText: {
    fontSize: 11.5,
    color: '#DC2626',
    fontWeight: '700',
    marginTop: 4,
  },
  dispatchBtnMatching: {
    backgroundColor: '#0F172A',
  },
  dispatchBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
