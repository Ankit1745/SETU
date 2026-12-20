import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Contractor } from '../data/mockData';
import { Language } from '../i18n/translations';
import { useTheme } from '../theme/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import {
  computeLocalUnitConversions,
  getRateUnitMeta,
  normalizeComparablePrice,
} from '../../shared/rateUnits';

interface CompareProsModalProps {
  visible: boolean;
  contractors: Contractor[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onBookContractor: (contractor: Contractor) => void;
  language?: Language;
}

export const CompareProsModal: React.FC<CompareProsModalProps> = ({
  visible,
  contractors = [],
  onClose,
  onRemove,
  onClear,
  onBookContractor,
  language = 'hi',
}) => {
  const { colors: themeColors } = useTheme();
  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({ maxWidth: 880 });

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('compare_pros', () => {
        onCloseRef.current();
        return true;
      }, 'compare');
    }
  }, [visible]);

  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;

  const getPrimaryNumRate = (c: Contractor): number => {
    const raw =
      c.contractUnitRate && c.contractUnitRate > 0
        ? c.contractUnitRate
        : c.dailyWageRate && c.dailyWageRate > 0
        ? c.dailyWageRate
        : Number(c.rateMatrix?.[0]?.rate) || 0;
    return raw;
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
          <View style={[styles.header, { backgroundColor: themeColors.surfaceAlt, borderBottomColor: themeColors.cardBorder }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: themeColors.text }]}>
                {tr('⚖️ कारीगर व ठेकेदार तुलना (Compare Pros)', '⚖️ Compare Contractors & Pros', '⚖️ Compare Pros Side-by-Side')}
              </Text>
              <Text style={[styles.subtitle, { color: themeColors.textMuted }]}>
                {tr(
                  `${contractors.length}/3 प्रोफाइल चुनी गईं • समान यूनिट के साथ पारदर्शी तुलना`,
                  `${contractors.length}/3 profiles selected • Normalized rate & scope comparison`,
                  `${contractors.length}/3 profiles selected • Rate & work comparison`
                )}
              </Text>
            </View>
            {contractors.length > 0 && (
              <TouchableOpacity style={styles.clearBtn} onPress={onClear}>
                <Text style={styles.clearBtnText}>{tr('साफ करें', 'Clear', 'Clear')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14 }}>
            {contractors.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialIcons name="compare-arrows" size={44} color="#94A3B8" />
                <Text style={styles.emptyTitle}>
                  {tr('तुलना के लिए कम से कम 2 प्रोफाइल चुनें', 'Select up to 3 pros to compare', 'Compare karne ke liye 2-3 pros select karein')}
                </Text>
                <Text style={styles.emptySub}>
                  {tr(
                    'किसी भी कारीगर या A-to-Z ठेकेदार कार्ड पर "तुलना" बटन दबाएं।',
                    'Tap "Compare" on any worker, turnkey contractor, or pro card.',
                    'Card par "Compare" button dabakar side-by-side check karein.'
                  )}
                </Text>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View style={styles.columnsWrap}>
                  {contractors.map((c) => {
                    const numRate = getPrimaryNumRate(c);
                    const unitId = c.rateMatrix?.[0]?.unitId || (c.contractUnitRate ? 'per_sq_ft' : 'daily');
                    const unitMeta = getRateUnitMeta(unitId);
                    const norm = numRate > 0 ? normalizeComparablePrice(numRate, unitId) : null;
                    const conversions = numRate > 0 ? computeLocalUnitConversions(numRate, unitId).slice(0, 2) : [];
                    const visitFee = Number(c.tradeRateSpec?.visitFee || c.rateMatrix?.[0]?.travelCharge || 0) || 0;
                    const hasWorkReviews = Number(c.reviewsCount || 0) > 0 && Number(c.rating || 0) > 0;

                    return (
                      <View key={c.id} style={styles.compareCol}>
                        <View style={styles.colTop}>
                          <Image
                            source={{ uri: c.avatar || 'https://ui-avatars.com/api/?name=SETU+Pro&background=0F172A&color=fff' }}
                            style={styles.avatar}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.proName} numberOfLines={2}>{c.name}</Text>
                            <Text style={styles.proCat} numberOfLines={1}>
                              {c.subCategory || c.specialtyHindi || c.category}
                            </Text>
                            <Text style={styles.proLoc} numberOfLines={1}>
                              📍 {c.locality || c.city || 'भोपाल'}
                            </Text>
                          </View>
                          <TouchableOpacity onPress={() => onRemove(c.id)} style={styles.removeChip}>
                            <Ionicons name="close-circle" size={20} color="#DC2626" />
                          </TouchableOpacity>
                        </View>

                        <View style={styles.metricRow}>
                          <Text style={styles.metricLabel}>{tr('प्रमुख दर', 'Primary Rate', 'Main Rate')}</Text>
                          <Text style={styles.metricValStrong}>
                            {numRate > 0
                              ? `₹${numRate.toLocaleString('en-IN')} / ${language === 'en' ? unitMeta.labelEn : unitMeta.labelHi}`
                              : c.rateRangeHi || tr('भाव पूछें (Ask Quote)', 'Ask for Quote', 'Bhav Poochen')}
                          </Text>
                          {norm && (
                            <Text style={styles.metricSub}>
                              ≈ ₹{norm.amount.toLocaleString('en-IN')} ({norm.basis})
                            </Text>
                          )}
                          {conversions.length > 0 && (
                            <Text style={styles.metricSub}>
                              {conversions.map((cv) => `${cv.label}: ₹${cv.value.toLocaleString('en-IN')}`).join(' • ')}
                            </Text>
                          )}
                        </View>

                        <View style={styles.metricRow}>
                          <Text style={styles.metricLabel}>{tr('विज़िट शुल्क व समय', 'Visit Fee & ETA', 'Visit Fee & ETA')}</Text>
                          <Text style={styles.metricVal}>
                            {visitFee > 0 ? `₹${visitFee}` : tr('साइट विज़िट तय होने पर', 'On inspection', 'On site visit')}
                            {' • '}
                            {c.isQuickAvailable ? `⚡ ${c.etaMinutes || 20} min` : (c.workingHours || tr('समय अनुसार', 'Scheduled', 'By Slot'))}
                          </Text>
                        </View>

                        <View style={styles.metricRow}>
                          <Text style={styles.metricLabel}>{tr('पहचान व काम समीक्षा', 'Identity & Work Reviews', 'KYC & Reviews')}</Text>
                          <Text style={styles.metricVal}>
                            {c.verified
                              ? tr('✓ पहचान सत्यापित', '✓ ID Verified', '✓ ID Verified')
                              : tr('पहचान जांच बाकी', 'Unverified profile', 'KYC pending')}
                          </Text>
                          <Text style={styles.metricSub}>
                            {hasWorkReviews
                              ? `★ ${Number(c.rating).toFixed(1)} (${c.reviewsCount} ${tr('समीक्षाएँ', 'reviews', 'reviews')})`
                              : tr('अभी कोई सत्यापित समीक्षा नहीं', 'No verified reviews yet', 'No work reviews yet')}
                          </Text>
                        </View>

                        <View style={styles.metricRow}>
                          <Text style={styles.metricLabel}>{tr('अनुभव व पोर्टफोलियो', 'Experience & Portfolio', 'Experience')}</Text>
                          <Text style={styles.metricVal}>
                            {c.experienceYears > 0 ? `${c.experienceYears} ${tr('वर्ष', 'yrs', 'yrs')}` : tr('नया पैनल', 'New', 'New')}
                            {' • '}
                            {c.jobsCompleted > 0 ? `${c.jobsCompleted} ${tr('काम पूर्ण', 'jobs', 'jobs')}` : tr('स्थानीय सेवा', 'Local pro', 'Local pro')}
                            {' • '}
                            {(c.portfolioPhotos || []).length} {tr('फोटो', 'photos', 'photos')}
                          </Text>
                        </View>

                        <View style={styles.metricRow}>
                          <Text style={styles.metricLabel}>{tr('शामिल काम व वारंटी', 'Scope & Warranty', 'Scope & Warranty')}</Text>
                          <Text style={styles.metricSub} numberOfLines={3}>
                            {(c.inclusions && c.inclusions.length > 0)
                              ? c.inclusions.join(' • ')
                              : c.workScope || c.bio || tr('कोटेशन में स्पष्ट शर्तें शामिल होंगी', 'Detailed scope provided in formal quote', 'Scope shared in quote')}
                          </Text>
                          {!!(c.warrantyNote || c.techniqueDetail?.warranty) && (
                            <Text style={[styles.metricSub, { color: '#047857', marginTop: 2 }]}>
                              🛡️ {c.warrantyNote || c.techniqueDetail?.warranty}
                            </Text>
                          )}
                        </View>

                        <TouchableOpacity
                          style={styles.bookColBtn}
                          onPress={() => {
                            onClose();
                            onBookContractor(c);
                          }}
                        >
                          <Text style={styles.bookColBtnText}>
                            {c.partnerTier === 'TURNKEY_CONTRACTOR'
                              ? tr('प्रोजेक्ट कोटेशन लें →', 'Request Project Quote →', 'Quote Mangwayein →')
                              : tr('बुकिंग / कोटेशन →', 'Book / Ask Quote →', 'Book Karein →')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, maxHeight: '90%', width: '96%', overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    gap: 8,
  },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FEE2E2' },
  clearBtnText: { fontSize: 12, fontWeight: '700', color: '#B91C1C' },
  closeBtn: { padding: 4 },
  emptyBox: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 16 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#1E293B', marginTop: 10 },
  emptySub: { fontSize: 12, color: '#64748B', marginTop: 4, textAlign: 'center' },
  columnsWrap: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  compareCol: {
    width: 268,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    padding: 12,
    justifyContent: 'space-between',
  },
  colTop: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#E2E8F0' },
  proName: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  proCat: { fontSize: 12, color: '#475569', fontWeight: '600', marginTop: 1 },
  proLoc: { fontSize: 12, color: '#64748B', marginTop: 2 },
  removeChip: { padding: 2 },
  metricRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  metricLabel: { fontSize: 12, fontWeight: '600', color: '#64748B', textTransform: 'uppercase' },
  metricValStrong: { fontSize: 14, fontWeight: '800', color: '#EA580C', marginTop: 2 },
  metricVal: { fontSize: 12, fontWeight: '700', color: '#1E293B', marginTop: 2 },
  metricSub: { fontSize: 12, color: '#475569', marginTop: 2, lineHeight: 15 },
  bookColBtn: { backgroundColor: '#EAB308', borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 10 },
  bookColBtnText: { color: '#111827', fontWeight: '700', fontSize: 13 },
});
