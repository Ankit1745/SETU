import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons, MaterialIcons, Ionicons } from '@expo/vector-icons';
import { Contractor, QUICK_SERVICES, QuickServiceItem } from '../data/mockData';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';
import { findQuickAvailablePros } from '../utils/contractorMatching';

interface QuickServiceModalProps {
  visible: boolean;
  onClose: () => void;
  contractors?: Contractor[];
  currentLocation?: string;
  language?: string;
  onDispatchConfirmed: (
    service: QuickServiceItem,
    problem: string,
    matchedPro?: Contractor | null,
    scheduleSlot?: string
  ) => Promise<boolean> | boolean | void;
  onPostOpenJob?: (service: QuickServiceItem, problem: string) => void;
}

export const QuickServiceModal: React.FC<QuickServiceModalProps> = ({
  visible,
  onClose,
  contractors = [],
  currentLocation = 'भोपाल',
  language = 'hi',
  onDispatchConfirmed,
  onPostOpenJob,
}) => {
  const isEn = language === 'en';
  const [selectedService, setSelectedService] = useState<QuickServiceItem>(QUICK_SERVICES[0]);
  const [selectedProblem, setSelectedProblem] = useState<string>(QUICK_SERVICES[0].commonProblems[0]);
  const [isMatching, setIsMatching] = useState(false);

  const quickMatch = useMemo(
    () =>
      findQuickAvailablePros({
        contractors,
        service: selectedService,
        currentLocation,
      }),
    [contractors, selectedService, currentLocation]
  );

  const cleanLoc = (currentLocation || 'भोपाल').split('•')[0].trim();
  const topMatchedPro = quickMatch.matchedPros[0] || null;

  const handleStartDispatch = async (scheduleSlot?: string) => {
    if (isMatching) return;
    setIsMatching(true);
    try {
      const ok = await onDispatchConfirmed(
        selectedService,
        selectedProblem,
        scheduleSlot ? null : topMatchedPro,
        scheduleSlot
      );
      if (ok !== false) {
        onClose();
      }
    } finally {
      setIsMatching(false);
    }
  };

  const { getModalStyles } = useResponsive();
  const { isDialog, overlayStyle, containerStyle } = getModalStyles({ maxWidth: 660 });

  return (
    <Modal visible={visible} animationType={isDialog ? 'fade' : 'slide'} transparent={true} onRequestClose={onClose}>
      <View style={overlayStyle}>
        <View style={[styles.container, containerStyle]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={styles.boltIcon}>
                <Ionicons name="flash" size={16} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.title}>SETU Quick (तत्काल रिपेयर सेवा)</Text>
                <Text style={styles.subtitle}>15-30 मिनट में नजदीकी सत्यापित कारीगर आपके द्वार</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Service selector tabs */}
            <Text style={styles.sectionLabel}>समस्या की श्रेणी चुनें:</Text>
            <View style={styles.servicesGrid}>
              {QUICK_SERVICES.map((s) => {
                const isSelected = selectedService.id === s.id;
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
                    <MaterialCommunityIcons
                      name={s.icon as any}
                      size={24}
                      color={isSelected ? COLORS.primary : COLORS.textSecondary}
                    />
                    <Text style={[styles.serviceTitle, isSelected && styles.serviceTitleActive]}>
                      {s.title}
                    </Text>
                    <View style={styles.serviceMetaRow}>
                      <Text style={styles.etaText}>⚡ {s.estimatedTime}</Text>
                      <Text style={styles.priceText}>₹{s.startingPrice} से</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Problem Specific Chips */}
            <Text style={styles.sectionLabel}>मुख्य समस्या क्या है?</Text>
            <View style={styles.problemsRow}>
              {selectedService.commonProblems.map((prob, idx) => {
                const isProbSelected = selectedProblem === prob;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.problemChip, isProbSelected && styles.problemChipActive]}
                    onPress={() => setSelectedProblem(prob)}
                  >
                    <Text
                      style={[styles.problemChipText, isProbSelected && styles.problemChipTextActive]}
                    >
                      {prob}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Live Pro Nearby Status Card */}
            {quickMatch.matchedCount > 0 ? (
              <View style={styles.proNearbyCard}>
                <View style={styles.proNearbyIcon}>
                  <MaterialCommunityIcons name="map-marker-radius" size={26} color="#059669" />
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.proNearbyTitle}>
                    {isEn
                      ? `${quickMatch.matchedCount} nearby pro(s) available now!`
                      : `${quickMatch.matchedCount} निकटतम कारीगर अभी खाली हैं!`}
                  </Text>
                  <Text style={styles.proNearbySub}>
                    {topMatchedPro ? `${topMatchedPro.name} (${topMatchedPro.locality || cleanLoc}) • ` : ''}
                    {isEn ? `ETA: ${quickMatch.etaTextEn}` : `अनुमानित पहुँच: ${quickMatch.etaTextHi}`} • ₹{quickMatch.visitFee} {isEn ? 'visit fee' : 'प्रारंभिक जांच/विज़िट फीस'}
                  </Text>
                  <Text style={[styles.proNearbySub, { marginTop: 3 }]}>
                    {isEn ? quickMatch.inclusionsEn : quickMatch.inclusionsHi}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={[styles.proNearbyCard, { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' }]}>
                <View style={[styles.proNearbyIcon, { backgroundColor: '#FEF3C7' }]}>
                  <MaterialCommunityIcons name="clock-alert-outline" size={24} color="#D97706" />
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[styles.proNearbyTitle, { color: '#92400E' }]}>
                    {isEn
                      ? `0 instant pros live in ${cleanLoc}`
                      : `${cleanLoc} में अभी कोई लाइव एक्सप्रेस कारीगर खाली नहीं (0 उपलब्ध)`}
                  </Text>
                  <Text style={[styles.proNearbySub, { color: '#B45309' }]}>
                    {isEn
                      ? `Standard visit fee: ₹${quickMatch.visitFee}. ${quickMatch.inclusionsEn}`
                      : `मानक विज़िट फीस: ₹${quickMatch.visitFee} • ${quickMatch.inclusionsHi}`}
                  </Text>
                </View>
              </View>
            )}

            {/* Escrow Guarantee */}
            <View style={styles.guaranteeRow}>
              <Ionicons name="shield-checkmark" size={16} color="#059669" />
              <Text style={styles.guaranteeText}>
                {isEn
                  ? 'Pay only after inspection confirmation & work completion.'
                  : 'काम पूरा होने और संतुष्टि मिलने पर ही भुगतान करें।'}
              </Text>
            </View>

            {/* Dispatch or Fallback Schedule / Open Job Actions */}
            {quickMatch.matchedCount > 0 ? (
              <TouchableOpacity
                style={[styles.dispatchBtn, isMatching && styles.dispatchBtnMatching]}
                onPress={() => void handleStartDispatch()}
                disabled={isMatching}
                activeOpacity={0.85}
              >
                <Text style={styles.dispatchBtnText}>
                  {isMatching
                    ? isEn ? '🔄 Sending Dispatch Request...' : '🔄 पास के कारीगर को अनुरोध भेजा जा रहा है...'
                    : isEn
                    ? `⚡ Request Express Pro (₹${quickMatch.visitFee} visit fee) ➔`
                    : `⚡ तत्काल कारीगर बुलाएँ (₹${quickMatch.visitFee} विज़िट फीस) ➔`}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={{ gap: 8 }}>
                <TouchableOpacity
                  style={[styles.dispatchBtn, { backgroundColor: '#1E293B' }, isMatching && styles.dispatchBtnMatching]}
                  onPress={() => void handleStartDispatch(isEn ? 'Next Available Slot' : 'अगला उपलब्ध स्लॉट (Scheduled)')}
                  disabled={isMatching}
                  activeOpacity={0.85}
                >
                  <Text style={styles.dispatchBtnText}>
                    {isMatching
                      ? isEn ? '🔄 Scheduling Request...' : '🔄 स्लॉट अनुरोध भेजा जा रहा है...'
                      : isEn
                      ? `📅 Schedule Visit Request (₹${quickMatch.visitFee} visit fee)`
                      : `📅 स्लॉट शेड्यूल अनुरोध भेजें (₹${quickMatch.visitFee} विज़िट)`}
                  </Text>
                </TouchableOpacity>
                {onPostOpenJob ? (
                  <TouchableOpacity
                    style={[styles.dispatchBtn, { backgroundColor: '#059669' }]}
                    onPress={() => {
                      onClose();
                      onPostOpenJob(selectedService, selectedProblem);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.dispatchBtnText}>
                      {isEn ? '📝 Post Open Job for Quotes ➔' : '📝 ओपन जॉब / कोटेशन पोस्ट करें ➔'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            <View style={{ height: 20 }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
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
    maxHeight: '85%',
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
    backgroundColor: COLORS.secondary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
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
