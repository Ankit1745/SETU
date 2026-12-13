import React, { useEffect, useRef, useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiService } from '../services/api';
import { JobRequest } from '../data/mockData';
import { Language } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { pickImageFromGallery } from '../utils/mediaPicker';
import { showAppAlert, showAppToast } from '../utils/appAlert';
import { FEATURE_FLAGS } from '../config/featureFlags';

const TRADE_INSPECTION_CHECKS = [
  { id: 'plumb', hi: 'प्लंबिंग प्रेशर और जॉइंट लीकेज टेस्ट', en: 'Plumbing Pressure & Joint Leak Test' },
  { id: 'waterproof', hi: 'वॉटरप्रूफिंग सील व स्लोप जांच', en: 'Waterproofing Seal & Drainage Slope' },
  { id: 'elec', hi: 'अर्थिंग, MCB और लोड संतुलन जांच', en: 'Electrical Earthing, MCB & Load Check' },
  { id: 'finish', hi: 'लैमिनेट/टाइल एलाइनमेंट व फिनिशिंग जांच', en: 'Laminate / Tile Alignment & Edge Finish' },
];

interface BookingDetailLifecycleModalProps {
  visible: boolean;
  booking: JobRequest | null;
  onClose: () => void;
  onRefreshBookings?: () => void;
  onRepeatBooking?: (booking: JobRequest) => void;
  onOpenChat?: (booking: JobRequest) => void;
  language?: Language;
}

const LIFECYCLE_STEPS = [
  { key: 'REQUESTED', hi: 'अनुरोध भेजा', en: 'Requested' },
  { key: 'QUOTED', hi: 'कोटेशन मिला', en: 'Quoted' },
  { key: 'ACCEPTED', hi: 'स्वीकृत / पक्का', en: 'Agreed' },
  { key: 'SCHEDULED', hi: 'समय निर्धारित', en: 'Scheduled' },
  { key: 'ON_THE_WAY', hi: 'कारीगर रास्ते में', en: 'On the Way' },
  { key: 'IN_PROGRESS', hi: 'कार्य प्रगति पर', en: 'Started' },
  { key: 'COMPLETION_APPROVAL', hi: 'पूर्णता जांच', en: 'Approval' },
  { key: 'COMPLETED', hi: 'कार्य पूर्ण', en: 'Completed' },
  { key: 'SETTLED', hi: 'निपटान पूर्ण', en: 'Settled' },
];

const escapeHtml = (val: unknown): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const BookingDetailLifecycleModal: React.FC<BookingDetailLifecycleModalProps> = ({
  visible,
  booking,
  onClose,
  onRefreshBookings,
  onRepeatBooking,
  onOpenChat,
  language = 'hi',
}) => {
  const { colors: themeColors } = useTheme();
  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({ maxWidth: 740 });

  const [detail, setDetail] = useState<any>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedWindow, setReschedWindow] = useState('');
  const [disputeNote, setDisputeNote] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewMedia, setReviewMedia] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState(false);
  const [inspectionsByBooking, setInspectionsByBooking] = useState<Record<string, Record<string, 'PASS' | 'ISSUE'>>>(() => {
    try {
      if (typeof window !== 'undefined') {
        const raw = window.localStorage?.getItem('setu_booking_inspections_p4');
        if (raw) return JSON.parse(raw);
      }
    } catch {}
    return {};
  });

  const toggleInspection = (bkId: string, checkId: string) => {
    setInspectionsByBooking((prev) => {
      const curr = prev[bkId]?.[checkId];
      const nextVal: 'PASS' | 'ISSUE' | undefined = curr === 'PASS' ? 'ISSUE' : curr === 'ISSUE' ? undefined : 'PASS';
      const bkObj = { ...(prev[bkId] || {}) };
      if (nextVal) bkObj[checkId] = nextVal;
      else delete bkObj[checkId];
      const next = { ...prev, [bkId]: bkObj };
      try {
        if (typeof window !== 'undefined') {
          window.localStorage?.setItem('setu_booking_inspections_p4', JSON.stringify(next));
        }
      } catch {}
      return next;
    });
  };

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('booking_detail', () => {
        onCloseRef.current();
        return true;
      }, 'booking_detail');
    }
  }, [visible]);

  useEffect(() => {
    let activeFetch = true;
    if (visible && booking?.id) {
      ApiService.getBookingDetail(booking.id).then((res) => {
        if (activeFetch && res?.success && res.booking) setDetail({ ...booking, ...res.booking });
      }).catch(() => {});
    }
    return () => {
      activeFetch = false;
    };
  }, [visible, booking]);

  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;

  if (!booking) return null;
  const active = (detail && (detail.id === booking.id || detail.customId === booking.id) ? detail : booking);

  const normalizedStepIdx = (() => {
    const s = String(active.status || 'PENDING').toUpperCase();
    if (s === 'PENDING' || s === 'REQUESTED') return 0;
    if (s === 'QUOTED') return 1;
    if (s === 'ACCEPTED' || s === 'APPROVED' || s === 'AGREED') return 2;
    if (s === 'SCHEDULED') return 3;
    if (s === 'ON_THE_WAY') return 4;
    if (s === 'IN_PROGRESS') return 5;
    if (s === 'COMPLETION_APPROVAL') return 6;
    if (s === 'COMPLETED') return 7;
    if (s === 'SETTLED') return 8;
    return 0;
  })();

  const isEstimateStage = ['PENDING', 'REQUESTED', 'QUOTED'].includes(String(active.status || '').toUpperCase());
  const canReviewWork = active.status === 'COMPLETED' || active.status === 'SETTLED';
  const showOtpBox = !!active.completionOtp && ['ACCEPTED', 'AGREED', 'SCHEDULED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETION_APPROVAL'].includes(String(active.status || '').toUpperCase());

  const handleDownloadInvoice = () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      showAppAlert('रसीद', `Booking #${active.id} • Amount ₹${Number(active.grandTotal ?? active.budgetOffer ?? 0).toLocaleString('en-IN')}`);
      return;
    }
    const safeTotal = active.grandTotal ? `₹${Number(active.grandTotal).toLocaleString('en-IN')}` : active.budgetOffer ? `₹${Number(active.budgetOffer).toLocaleString('en-IN')}` : 'Ask Quote';
    const html = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><title>SETU Booking Receipt</title>
<style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}.card{border:1px solid #cbd5e1;border-radius:10px;padding:16px}</style>
</head><body><h2>SETU Official Work Receipt</h2><div class="card">
<p><strong>Booking ID:</strong> ${escapeHtml(active.id)}</p>
<p><strong>Work:</strong> ${escapeHtml(active.workType)}</p>
<p><strong>Customer:</strong> ${escapeHtml(active.customerName)} | <strong>Address:</strong> ${escapeHtml(active.location)}</p>
<p><strong>Status:</strong> ${escapeHtml(active.status)} (${isEstimateStage ? 'Estimated / Pending Quote' : 'Confirmed Booking'})</p>
<p><strong>Total:</strong> ${escapeHtml(safeTotal)}</p>
</div></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SETU-Booking-${String(active.id).slice(-8)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.overlay, overlayStyle]}
        onPress={(e) => {
          if (Platform.OS !== 'web' || e.target === e.currentTarget) onClose();
        }}
      >
        <View style={[styles.card, containerStyle, { backgroundColor: themeColors.surface }]}>
          <View style={[styles.header, { borderBottomColor: themeColors.cardBorder }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: themeColors.text }]} numberOfLines={1}>📋 {active.workType}</Text>
              <Text style={[styles.subtitle, { color: themeColors.textMuted }]}>
                #{String(active.id).slice(-8)} • {isEstimateStage ? tr('कोटेशन / अनुमानित अनुरोध', 'Quote Request / Estimate', 'Quote Request') : tr('✅ पुष्ट बुकिंग', '✅ Confirmed Booking', '✅ Confirmed Booking')}
              </Text>
            </View>
            <TouchableOpacity style={styles.invBtn} onPress={handleDownloadInvoice}>
              <Text style={styles.invBtnText}>🧾 {tr('रसीद', 'Invoice', 'Receipt')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 12 }}>
            {/* 1. Milestone Progress Bar */}
            <View style={styles.section}>
              <Text style={styles.secTitle}>{tr('कार्य प्रगति (Booking Timeline)', 'Booking Timeline', 'Work Timeline')}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.timelineRow}>
                  {LIFECYCLE_STEPS.map((st, idx) => {
                    const done = idx <= normalizedStepIdx && active.status !== 'CANCELLED' && active.status !== 'REJECTED';
                    return (
                      <View key={st.key} style={styles.stepCol}>
                        <View style={[styles.stepDot, done && styles.stepDotActive]}>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: done ? '#FFFFFF' : '#64748B' }}>{idx + 1}</Text>
                        </View>
                        <Text style={[styles.stepLabel, done && { color: COLORS.primary, fontWeight: '800' }]}>
                          {language === 'en' ? st.en : st.hi}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
              {!!active.cancellationTerms && <Text style={styles.termsText}>ℹ️ {active.cancellationTerms}</Text>}
            </View>

            {/* 2. Completion OTP Card (visible while work active) */}
            {showOtpBox && (
              <View style={styles.otpBox}>
                <Text style={styles.otpTitle}>🔐 {tr('काम पूरा होने का सुरक्षा OTP', 'Work Completion Security OTP', 'Work Completion OTP')}</Text>
                <Text style={styles.otpCode}>{active.completionOtp}</Text>
                <Text style={styles.otpHint}>
                  {tr('काम संतोषजनक ढंग से पूरा होने के बाद ही यह 4-अंकीय OTP कारीगर को दें।', 'Share this 4-digit OTP only after inspecting finished work.', 'Kaam poora hone ke baad hi yeh OTP dein.')}
                </Text>
              </View>
            )}

            {/* 3. Quote Approval / Revision Actions */}
            {active.status === 'QUOTED' && !active.isPriceLocked && (
              <View style={styles.actionCard}>
                <Text style={styles.secTitle}>📜 {tr('ठेकेदार का नया कोटेशन आया है', 'Contractor Formal Quote Ready', 'Quote Approval')}</Text>
                <Text style={styles.bodyText}>
                  {tr('अंतिम कुल राशि:', 'Quoted Total:', 'Quoted Total:')} ₹{Number(active.grandTotal ?? active.budgetOffer ?? 0).toLocaleString('en-IN')}
                </Text>
                <TouchableOpacity
                  style={styles.approveBtn}
                  disabled={busyAction}
                  onPress={async () => {
                    setBusyAction(true);
                    const r = await ApiService.approveQuotation(active.id);
                    setBusyAction(false);
                    if (r?.success) {
                      onRefreshBookings?.();
                      setDetail((p: any) => ({ ...p, status: 'ACCEPTED', isPriceLocked: true }));
                      showAppToast('✅ कोटेशन लॉक हुआ', 'काम की दरें पक्की हो गई हैं।', 'success');
                    } else {
                      showAppAlert('त्रुटि', r?.error || 'स्वीकृति विफल रही।');
                    }
                  }}
                >
                  <Text style={styles.approveBtnText}>✅ {tr('कोटेशन स्वीकार व प्राइस लॉक करें', 'Approve Quote & Lock Price', 'Approve Quote')}</Text>
                </TouchableOpacity>
              </View>
            )}

            {active.revisedQuotation?.status === 'PENDING' && (
              <View style={[styles.actionCard, { backgroundColor: '#FFFBEB', borderColor: '#F59E0B' }]}>
                <Text style={styles.secTitle}>🔄 {tr('संशोधित कोटेशन (अतिरिक्त कार्य)', 'Revised Quote Proposed', 'Revised Quote')}</Text>
                <Text style={styles.bodyText}>
                  +₹{Number(active.revisedQuotation.extraAmount || 0).toLocaleString('en-IN')} ({active.revisedQuotation.reason})
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <TouchableOpacity
                    style={[styles.approveBtn, { flex: 1 }]}
                    onPress={async () => {
                      const r = await ApiService.respondRevision(active.id, true);
                      if (r?.success) {
                        onRefreshBookings?.();
                        showAppToast('✅ संशोधित दर स्वीकृत', 'अपडेटेड राशि जोड़ दी गई है।', 'success');
                      }
                    }}
                  >
                    <Text style={styles.approveBtnText}>{tr('स्वीकार करें', 'Accept', 'Accept')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { flex: 1 }]}
                    onPress={async () => {
                      const r = await ApiService.respondRevision(active.id, false);
                      if (r?.success) onRefreshBookings?.();
                    }}
                  >
                    <Text style={styles.cancelBtnText}>{tr('अस्वीकार', 'Decline', 'Decline')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 4. Turnkey Milestones & Progress Photos */}
            {Array.isArray(active.milestones) && active.milestones.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.secTitle}>📊 {tr('चरणबद्ध माइलस्टोन (Planned vs Actual)', 'Project Milestones', 'Milestones')}</Text>
                {active.milestones.map((ms: any) => (
                  <View key={ms.id} style={styles.msRow}>
                    <Text style={{ fontWeight: '700', fontSize: 12, color: '#0F172A' }}>{ms.title}</Text>
                    <Text style={{ fontSize: 11, color: '#475569' }}>
                      Planned: ₹{ms.plannedAmount || 0} | Actual: ₹{ms.actualAmount || 0} • {ms.status}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {Array.isArray(active.progressPhotos) && active.progressPhotos.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.secTitle}>📸 {tr('साइट प्रगति फोटो', 'Site Progress Photos', 'Progress Photos')}</Text>
                <ScrollView horizontal>
                  {active.progressPhotos.map((ph: any) => (
                    <View key={ph.id} style={{ marginRight: 8 }}>
                      <Image source={{ uri: ph.url }} style={{ width: 96, height: 72, borderRadius: 8 }} />
                      {!!ph.caption && <Text style={{ fontSize: 10, color: '#475569', marginTop: 2 }}>{ph.caption}</Text>}
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* 5. Quick Actions: Chat, Repeat, Reschedule, Cancel, Dispute */}
            <View style={styles.quickActionGrid}>
              {onOpenChat && (
                <TouchableOpacity style={styles.qBtn} onPress={() => onOpenChat(active)}>
                  <Ionicons name="chatbubbles-outline" size={16} color={COLORS.primary} />
                  <Text style={styles.qBtnText}>{tr('चैट करें', 'Open Chat', 'Chat')}</Text>
                </TouchableOpacity>
              )}
              {onRepeatBooking && (
                <TouchableOpacity style={styles.qBtn} onPress={() => { onClose(); onRepeatBooking(active); }}>
                  <Ionicons name="repeat" size={16} color="#047857" />
                  <Text style={[styles.qBtnText, { color: '#047857' }]}>{tr('यही काम दोबारा बुक करें', 'Repeat Booking', 'Repeat')}</Text>
                </TouchableOpacity>
              )}
            </View>

            {!['COMPLETED', 'SETTLED', 'CANCELLED', 'REJECTED'].includes(String(active.status || '').toUpperCase()) && (
              <View style={styles.section}>
                <Text style={styles.secTitle}>🗓 {tr('समय बदलें या रद्द करें', 'Reschedule or Cancel', 'Reschedule / Cancel')}</Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={reschedDate}
                    onChangeText={setReschedDate}
                    placeholder="2026-12-10"
                    placeholderTextColor="#94A3B8"
                  />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={reschedWindow}
                    onChangeText={setReschedWindow}
                    placeholder="10:00 AM - 12:00 PM"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={async () => {
                      if (!reschedDate.trim()) {
                        showAppAlert('तारीख दर्ज करें', 'कृपया नई तारीख लिखें।');
                        return;
                      }
                      const r = await ApiService.rescheduleBooking(active.id, { date: reschedDate.trim(), window: reschedWindow.trim() });
                      if (r?.success) {
                        onRefreshBookings?.();
                        showAppToast('📅 समय अपडेट हुआ', 'नई तारीख कारीगर को भेज दी गई है।', 'success');
                      }
                    }}
                  >
                    <Text style={styles.secondaryBtnText}>{tr('समय बदलें', 'Reschedule', 'Reschedule')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { flex: 1 }]}
                    onPress={async () => {
                      const r = await ApiService.updateBookingStatus(active.id, 'CANCELLED', 'ग्राहक द्वारा रद्द');
                      if (r?.success) {
                        onRefreshBookings?.();
                        setDetail((p: any) => ({ ...p, status: 'CANCELLED' }));
                        showAppToast('रद्द किया गया', 'बुकिंग रद्द कर दी गई है।', 'info');
                      } else {
                        showAppAlert('त्रुटि', r?.error || 'रद्द नहीं हो सका।');
                      }
                    }}
                  >
                    <Text style={styles.cancelBtnText}>✕ {tr('बुकिंग रद्द करें', 'Cancel Booking', 'Cancel')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 6. P4 Feature-Flagged Quality Inspection, Warranty Certificate & Maintenance Tracker */}
            {FEATURE_FLAGS.ENABLE_WARRANTY_MAINTENANCE_TRACKER && (
              <View style={styles.section}>
                <Text style={styles.secTitle}>🛡️ {tr('गुणवत्ता निरीक्षण, वारंटी व रखरखाव (QA Tracker)', 'Stage Inspection, Warranty & Maintenance', 'QA & Warranty Tracker')}</Text>
                {TRADE_INSPECTION_CHECKS.map((chk) => {
                  const st = inspectionsByBooking[active.id]?.[chk.id];
                  return (
                    <TouchableOpacity
                      key={chk.id}
                      style={[styles.msRow, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                      onPress={() => toggleInspection(active.id, chk.id)}
                    >
                      <Text style={{ fontSize: 11.5, color: '#0F172A', fontWeight: '700', flex: 1 }}>
                        {language === 'en' ? chk.en : chk.hi}
                      </Text>
                      <View
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 6,
                          backgroundColor: st === 'PASS' ? '#DCFCE7' : st === 'ISSUE' ? '#FEE2E2' : '#F1F5F9',
                        }}
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: '800', color: st === 'PASS' ? '#047857' : st === 'ISSUE' ? '#B91C1C' : '#475569' }}>
                          {st === 'PASS' ? '✓ पास' : st === 'ISSUE' ? '⚠️ सुधार बाकी' : 'जांचें'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
                {canReviewWork ? (
                  <View style={{ backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 8, padding: 8, marginTop: 4 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#065F46' }}>
                      📜 {tr('सक्रिय कार्य वारंटी प्रमाणपत्र: #WR-', 'Active Workmanship Warranty: #WR-', 'Warranty: #WR-')}{String(active.id).slice(-6)}
                    </Text>
                    <Text style={{ fontSize: 10.5, color: '#047857', marginTop: 2 }}>
                      {tr(
                        '📅 रखरखाव रिमाइंडर: 6 माह पर पाइप/इलेक्ट्रिक जांच व 12 माह पर वार्षिक सीलिंग/पेंट जांच निर्धारित।',
                        '📅 Maintenance Schedule: 6-month plumbing/electrical checkup & 12-month sealant review.',
                        '📅 6-month & 12-month maintenance reminder active.'
                      )}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.termsText}>
                    {tr('कार्य पूर्ण होने पर डिजिटल वारंटी कार्ड और 6/12-माह रखरखाव रिमाइंडर यहाँ अनलॉक होगा।', 'Digital warranty certificate unlocks automatically upon completion.', 'Complete hone par warranty unlock hogi.')}
                  </Text>
                )}
              </View>
            )}

            {/* 6b. Dispute Section */}
            <View style={styles.section}>
              <Text style={styles.secTitle}>⚖️ {tr('शिकायत / विवाद सहायता (Dispute)', 'Raise Issue / Dispute', 'Dispute')}</Text>
              <TextInput
                style={styles.input}
                value={disputeNote}
                onChangeText={setDisputeNote}
                placeholder={tr('किसी समस्या, देरी या गुणवत्ता शिकायत का विवरण लिखें...', 'Describe quality, delay or billing concern...', 'Problem likhein...')}
                placeholderTextColor="#94A3B8"
              />
              <TouchableOpacity
                style={[styles.secondaryBtn, { marginTop: 6, borderColor: '#DC2626' }]}
                onPress={async () => {
                  if (!disputeNote.trim()) {
                    showAppAlert(
                      tr('विवरण आवश्यक', 'Details Required', 'Details Required'),
                      tr('कृपया विवाद दर्ज करने से पहले समस्या का संक्षिप्त विवरण लिखें।', 'Please describe the issue or delay before escalating.', 'Dispute bhejne se pehle problem likhein.')
                    );
                    return;
                  }
                  const r = await ApiService.raiseBookingDispute(active.id, disputeNote.trim());
                  if (r?.success) {
                    setDisputeNote('');
                    onRefreshBookings?.();
                    showAppAlert('शिकायत दर्ज हुई', 'SETU विवाद पैनल इसकी जांच करेगा।');
                  } else {
                    showAppAlert('त्रुटि', r?.error || 'शिकायत दर्ज नहीं हुई।');
                  }
                }}
              >
                <Text style={[styles.secondaryBtnText, { color: '#DC2626' }]}>{tr('विवाद दर्ज करें (Admin Escalate)', 'Raise Dispute', 'Raise Dispute')}</Text>
              </TouchableOpacity>
            </View>

            {/* 7. Verified Post-Completion Review */}
            <View style={styles.section}>
              <Text style={styles.secTitle}>⭐ {tr('सत्यापित कार्य समीक्षा (Verified Review)', 'Verified Post-Completion Review', 'Verified Review')}</Text>
              {!canReviewWork ? (
                <Text style={styles.termsText}>
                  {tr(
                    '🔒 नकली रेटिंग रोकने हेतु समीक्षा केवल "COMPLETED" / "SETTLED" कार्य पूर्ण होने के बाद ही खुलती है।',
                    '🔒 To keep reviews authentic, feedback unlocks strictly after booking status reaches COMPLETED or SETTLED.',
                    '🔒 Kaam COMPLETE hone ke baad hi verified review de sakte hain.'
                  )}
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                        <Ionicons name={star <= reviewRating ? 'star' : 'star-outline'} size={24} color="#F59E0B" />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.input}
                    value={reviewText}
                    onChangeText={setReviewText}
                    placeholder={tr('पूर्ण कार्य की गुणवत्ता व अनुभव लिखें...', 'Share your honest work experience...', 'Review likhein...')}
                    placeholderTextColor="#94A3B8"
                  />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { flex: 1 }]}
                      onPress={async () => {
                        const p = await pickImageFromGallery();
                        if (!p) return;
                        const u = await ApiService.uploadFile(p.base64 || p.uri, p.name, 'progress', false, active.id);
                        if (u?.success && u.fullUrl) setReviewMedia((prev) => [...prev, u.fullUrl]);
                      }}
                    >
                      <Text style={styles.secondaryBtnText}>📸 {tr(`फोटो (${reviewMedia.length})`, `Add Photo (${reviewMedia.length})`, `Photo (${reviewMedia.length})`)}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.approveBtn, { flex: 1 }]}
                      onPress={async () => {
                        const r = await ApiService.submitVerifiedReview({
                          targetType: 'CONTRACTOR',
                          targetId: active.contractorId || '',
                          bookingId: active.id,
                          rating: reviewRating,
                          workDone: active.workType,
                          comment: reviewText.trim() || 'संतोषजनक कार्य पूर्ण।',
                          mediaUrls: reviewMedia,
                        });
                        if (r?.success) {
                          setReviewText('');
                          setReviewMedia([]);
                          showAppAlert('✅ समीक्षा सहेजी गई', 'आपका सत्यापित रिव्यू कारीगर प्रोफाइल पर जोड़ दिया गया है।');
                        } else {
                          showAppAlert('त्रुटि', r?.error || 'समीक्षा सहेजी नहीं जा सकी।');
                        }
                      }}
                    >
                      <Text style={styles.approveBtnText}>{tr('समीक्षा भेजें', 'Submit Review', 'Submit Review')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, maxHeight: '90%', width: '95%', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#F8FAFC', gap: 8 },
  title: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 11, color: '#64748B', marginTop: 2 },
  invBtn: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  invBtnText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  section: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 12, gap: 6 },
  secTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  stepCol: { alignItems: 'center', width: 64 },
  stepDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  stepDotActive: { backgroundColor: COLORS.primary },
  stepLabel: { fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 4 },
  termsText: { fontSize: 11, color: '#475569' },
  otpBox: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', borderRadius: 12, padding: 12, alignItems: 'center' },
  otpTitle: { fontSize: 12, fontWeight: '800', color: '#065F46' },
  otpCode: { fontSize: 26, fontWeight: '900', letterSpacing: 6, color: '#047857', marginVertical: 4 },
  otpHint: { fontSize: 11, color: '#065F46', textAlign: 'center' },
  actionCard: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#93C5FD', borderRadius: 12, padding: 12, gap: 6 },
  bodyText: { fontSize: 13, color: '#1E293B', fontWeight: '700' },
  approveBtn: { backgroundColor: '#047857', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  approveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  cancelBtn: { backgroundColor: '#FEE2E2', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  cancelBtnText: { color: '#B91C1C', fontWeight: '800', fontSize: 13 },
  secondaryBtn: { borderWidth: 1, borderColor: COLORS.primary, borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  secondaryBtnText: { color: COLORS.primary, fontWeight: '800', fontSize: 12 },
  msRow: { backgroundColor: '#FFFFFF', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  quickActionGrid: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  qBtn: { flex: 1, minWidth: 140, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
  qBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, color: '#0F172A' },
});
