import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { JobRequest } from '../data/mockData';
import { Language } from '../i18n/translations';
import { useTheme } from '../theme/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { BookingDetailLifecycleModal } from './BookingDetailLifecycleModal';
import { PartnerChatModal } from './PartnerChatModal';

interface MyBookingsModalProps {
  visible: boolean;
  onClose: () => void;
  bookings: JobRequest[];
  language: Language;
  currentUser?: any;
  onOpenLogin?: () => void;
  onRefreshBookings?: () => void;
  onRepeatBooking?: (booking: JobRequest) => void;
}

export const MyBookingsModal: React.FC<MyBookingsModalProps> = ({
  visible,
  onClose,
  bookings = [],
  language,
  currentUser,
  onOpenLogin,
  onRefreshBookings,
  onRepeatBooking,
}) => {
  const { colors: themeColors } = useTheme();
  const { getModalStyles } = useResponsive();
  const { isDialog, overlayStyle, containerStyle } = getModalStyles({ maxWidth: 680 });
  const [filterTab, setFilterTab] = useState<'ALL' | 'ACTIVE' | 'QUOTED' | 'COMPLETED'>('ALL');
  const [selectedBooking, setSelectedBooking] = useState<JobRequest | null>(null);
  const [chatTarget, setChatTarget] = useState<{ id: string; name: string } | null>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('my_bookings', () => {
        onCloseRef.current();
        return true;
      }, 'bookings');
    }
  }, [visible]);

  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;

  const statusMeta = (status: JobRequest['status']) => {
    switch (status) {
      case 'ACCEPTED':
      case 'APPROVED':
      case 'AGREED':
        return { label: tr('✓ स्वीकृत (पुष्ट)', '✓ Confirmed / Agreed', '✓ Accepted'), bg: '#DCFCE7', fg: '#065F46' };
      case 'SCHEDULED':
        return { label: tr('📅 समय तय', '📅 Scheduled', '📅 Scheduled'), bg: '#DBEAFE', fg: '#1D4ED8' };
      case 'ON_THE_WAY':
        return { label: tr('🛵 रास्ते में', '🛵 On the Way', '🛵 On the Way'), bg: '#FEF9C3', fg: '#854D0E' };
      case 'IN_PROGRESS':
        return { label: tr('🛠️ कार्य चालू', '🛠️ In Progress', '🛠️ In Progress'), bg: '#E0F2FE', fg: '#0369A1' };
      case 'COMPLETION_APPROVAL':
        return { label: tr('🔐 OTP बाकी', '🔐 Completion OTP', '🔐 OTP Approval'), bg: '#FCE7F3', fg: '#9D174D' };
      case 'COMPLETED':
      case 'SETTLED':
        return { label: tr('✅ कार्य पूर्ण', '✅ Completed', '✅ Completed'), bg: '#E0E7FF', fg: '#1E40AF' };
      case 'REJECTED':
      case 'CANCELLED':
        return { label: tr(status === 'CANCELLED' ? '✕ रद्द' : '✗ अस्वीकृत', status === 'CANCELLED' ? '✕ Cancelled' : '✗ Declined', status), bg: '#FEE2E2', fg: '#991B1B' };
      case 'DISPUTED':
        return { label: tr('⚖️ विवाद जांच', '⚖️ Disputed', '⚖️ Disputed'), bg: '#FEF2F2', fg: '#B91C1C' };
      case 'QUOTED':
        return { label: tr('📜 कोटेशन आया', '📜 Quote Received', '📜 Quote Received'), bg: '#EDE9FE', fg: '#5B21B6' };
      case 'REQUESTED':
        return { label: tr('💬 कोटेशन अनुरोध', '💬 Quote Requested', '💬 Quote Requested'), bg: '#FEF3C7', fg: '#92400E' };
      default:
        return { label: tr('⏳ प्रतीक्षारत', '⏳ Pending', '⏳ Pending'), bg: '#F1F5F9', fg: '#334155' };
    }
  };

  const filteredBookings = bookings.filter((b) => {
    const s = String(b.status || '').toUpperCase();
    if (filterTab === 'QUOTED') return s === 'REQUESTED' || s === 'PENDING' || s === 'QUOTED';
    if (filterTab === 'COMPLETED') return s === 'COMPLETED' || s === 'SETTLED' || s === 'CANCELLED' || s === 'REJECTED';
    if (filterTab === 'ACTIVE') return !['COMPLETED', 'SETTLED', 'CANCELLED', 'REJECTED'].includes(s);
    return true;
  });

  return (
    <Modal visible={visible} transparent animationType={Platform.OS === 'web' ? 'none' : isDialog ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={overlayStyle}>
        <Pressable style={[StyleSheet.absoluteFill, { zIndex: 1 }]} onPress={onClose} />
        <View style={[styles.container, containerStyle, { zIndex: 2, position: 'relative', backgroundColor: themeColors.surface }]}>
          <View style={[styles.header, { borderBottomColor: themeColors.cardBorder }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons name="receipt-outline" size={20} color="#2563EB" />
              <Text style={[styles.title, { color: themeColors.text }]}>
                {tr('मेरी बुकिंग्स व कोटेशन अनुरोध', 'My Bookings & Quote Requests', 'Meri Bookings & Quote Requests')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close bookings">
              <MaterialIcons name="close" size={22} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.filterTabsRow}>
            {([
              { id: 'ALL', label: tr(`सभी (${bookings.length})`, `All (${bookings.length})`, `All (${bookings.length})`) },
              { id: 'ACTIVE', label: tr('सक्रिय', 'Active', 'Active') },
              { id: 'QUOTED', label: tr('कोटेशन', 'Quotes', 'Quotes') },
              { id: 'COMPLETED', label: tr('पूर्ण / रद्द', 'Closed', 'Closed') },
            ] as const).map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.fTabBtn, filterTab === t.id && styles.fTabBtnActive]}
                onPress={() => setFilterTab(t.id)}
              >
                <Text style={[styles.fTabText, filterTab === t.id && styles.fTabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {!currentUser && onOpenLogin && (
              <View style={styles.guestNote}>
                <Text style={styles.guestNoteText}>
                  {tr(
                    'लाइव सिंक और अपनी सभी बुकिंग्स देखने के लिए लॉगिन करें।',
                    'Sign in to sync and track all saved bookings and quotation revisions.',
                    'Apni sabhi saved bookings live track karne ke liye login karein.'
                  )}
                </Text>
                <TouchableOpacity
                  style={styles.loginBtn}
                  onPress={() => {
                    onClose();
                    onOpenLogin();
                  }}
                >
                  <Text style={styles.loginBtnText}>{tr('लॉगिन करें', 'Sign In', 'Login Karein')}</Text>
                </TouchableOpacity>
              </View>
            )}

            {filteredBookings.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="clipboard-outline" size={38} color="#94A3B8" />
                <Text style={styles.emptyTitle}>
                  {tr('अभी कोई बुकिंग या कोटेशन अनुरोध नहीं है', 'No Bookings Yet', 'Abhi koi booking nahi hai')}
                </Text>
                <Text style={styles.emptySub}>
                  {tr(
                    'कारीगर, टर्नकी प्रोजेक्ट या सप्लायर से कोटेशन मांगने पर सभी विवरण यहाँ सुरक्षित दिखेंगे।',
                    'Your bookings, scheduled Express visits, and unconfirmed quote requests will appear here.',
                    'Jab aap kisi karigar ya supplier se booking/quote bhejenge to details yahan dikhengi.'
                  )}
                </Text>
              </View>
            ) : (
              filteredBookings.map((b) => {
                const st = statusMeta(b.status);
                const amountVal = Number(b.grandTotal ?? b.budgetOffer ?? 0);
                return (
                  <View key={b.id} style={styles.card}>
                    <View style={styles.cardTop}>
                      <Text style={styles.workTitle} numberOfLines={2}>{b.workType}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                        <Text style={[styles.statusText, { color: st.fg }]}>{st.label}</Text>
                      </View>
                    </View>
                    <Text style={styles.metaLine}>
                      📍 {b.location} • 📅 {b.date} • {b.hiringType}
                    </Text>
                    {b.description ? (
                      <Text style={styles.descText} numberOfLines={3}>{b.description}</Text>
                    ) : null}
                    {!!b.completionOtp && ['ACCEPTED', 'AGREED', 'SCHEDULED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETION_APPROVAL'].includes(String(b.status)) && (
                      <View style={styles.otpPill}>
                        <Text style={styles.otpPillText}>🔐 {tr('समापन OTP:', 'Completion OTP:', 'OTP:')} {b.completionOtp}</Text>
                      </View>
                    )}
                    <View style={styles.amountRow}>
                      <Text style={styles.amountLabel}>
                        {b.status === 'REQUESTED' || b.status === 'PENDING'
                          ? tr('बजट / कोटेशन राशि:', 'Budget / Estimate:', 'Budget / Estimate:')
                          : tr('कुल राशि:', 'Total Amount:', 'Total Amount:')}
                      </Text>
                      <Text style={styles.amountVal}>
                        {amountVal > 0
                          ? `₹${amountVal.toLocaleString('en-IN')}`
                          : tr('भाव पूछें (तय होगा)', 'Ask for quote', 'Bhav Puchhein')}
                      </Text>
                    </View>
                    <View style={styles.cardActionBar}>
                      <TouchableOpacity style={styles.detailActBtn} onPress={() => setSelectedBooking(b)}>
                        <Text style={styles.detailActText}>📋 {tr('ट्रैक / टाइमलाइन / समीक्षा', 'Timeline & Actions', 'Timeline & Review')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.chatActBtn}
                        onPress={() => setChatTarget({ id: b.id, name: b.contractorName || b.workType })}
                      >
                        <Text style={styles.chatActText}>💬 {tr('चैट', 'Chat', 'Chat')}</Text>
                      </TouchableOpacity>
                      {onRepeatBooking && (
                        <TouchableOpacity
                          style={styles.repeatActBtn}
                          onPress={() => {
                            onClose();
                            onRepeatBooking(b);
                          }}
                        >
                          <Text style={styles.repeatActText}>↻</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
            )}
            <View style={{ height: 24 }} />
          </ScrollView>
        </View>
      </View>

      <BookingDetailLifecycleModal
        visible={Boolean(selectedBooking)}
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
        onRefreshBookings={onRefreshBookings}
        onRepeatBooking={(bk) => {
          setSelectedBooking(null);
          onClose();
          onRepeatBooking?.(bk);
        }}
        onOpenChat={(bk) => {
          setSelectedBooking(null);
          setChatTarget({ id: bk.id, name: bk.contractorName || bk.workType });
        }}
        language={language}
      />

      <PartnerChatModal
        visible={Boolean(chatTarget)}
        scopeType="BOOKING"
        scopeId={chatTarget?.id || ''}
        peerName={chatTarget?.name || 'Partner'}
        onClose={() => setChatTarget(null)}
        language={language}
        currentUser={currentUser}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 16,
  },
  guestNote: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  guestNoteText: {
    flex: 1,
    fontSize: 12,
    color: '#1E3A8A',
    fontWeight: '600',
  },
  loginBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  workTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  metaLine: {
    fontSize: 11.5,
    color: '#475569',
  },
  descText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  amountLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  amountVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F766E',
  },
  filterTabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  fTabBtn: { flex: 1, paddingVertical: 9, alignItems: 'center' },
  fTabBtnActive: { borderBottomWidth: 3, borderBottomColor: '#2563EB', backgroundColor: '#EFF6FF' },
  fTabText: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  fTabTextActive: { color: '#2563EB', fontWeight: '800' },
  otpPill: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#10B981', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  otpPillText: { fontSize: 11.5, fontWeight: '800', color: '#047857' },
  cardActionBar: { flexDirection: 'row', gap: 6, marginTop: 4 },
  detailActBtn: { flex: 1, backgroundColor: '#2563EB', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center' },
  detailActText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  chatActBtn: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center' },
  chatActText: { color: '#1D4ED8', fontSize: 11.5, fontWeight: '800' },
  repeatActBtn: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  repeatActText: { color: '#047857', fontSize: 14, fontWeight: '900' },
});
