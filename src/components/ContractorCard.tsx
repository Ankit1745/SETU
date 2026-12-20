import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Linking, Platform, ViewStyle } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Contractor } from '../data/mockData';
import { COLORS } from '../theme/colors';
import { Language, toCleanDisplayText } from '../i18n/translations';
import { showAppAlert } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme, web3DCardProps, web3DCtaProps } from '../theme/ThemeContext';

interface ContractorCardProps {
  contractor: Contractor;
  onViewProfilePress: (contractor: Contractor) => void;
  onBookPress: (contractor: Contractor) => void;
  onCallPress: (contractor: Contractor) => void;
  language?: Language;
  containerStyle?: ViewStyle;
  isFavourite?: boolean;
  onToggleFavourite?: (contractor: Contractor) => void;
  isCompared?: boolean;
  onToggleCompare?: (contractor: Contractor) => void;
}

export const ContractorCard: React.FC<ContractorCardProps> = ({
  contractor,
  onViewProfilePress,
  onBookPress,
  onCallPress,
  language = 'hi',
  containerStyle,
  isFavourite = false,
  onToggleFavourite,
  isCompared = false,
  onToggleCompare,
}) => {
  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;
  const rawHeroImage = contractor.portfolioPhotos?.[0]?.imageUrl || '';
  const { isCompactPhone, isTabletOrDesktop } = useResponsive();
  const [heroFailed, setHeroFailed] = React.useState(false);
  const { colors, isDark } = useTheme();
  const [avatarFailed, setAvatarFailed] = React.useState(false);
  const showHeroImage = Boolean(rawHeroImage && rawHeroImage.trim() && !heroFailed);
  const showAvatarImage = Boolean(contractor.avatar && contractor.avatar.trim() && !avatarFailed);
  const initialChar = (contractor.name || 'S').trim().charAt(0).toUpperCase();
  const isDemo = Boolean((contractor as any).demo);

  return (
    <View style={[styles.cardContainer, containerStyle]}>
      <TouchableOpacity accessibilityRole="button"
        {...web3DCardProps()}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.cardBorder },
          isTabletOrDesktop && { flex: 1, justifyContent: 'space-between' },
        ]}
        activeOpacity={0.94}
        onPress={() => onViewProfilePress(contractor)}
      >
        {/* 1. HERO SHOWCASE PHOTO BANNER OR HONEST MISSING-PHOTO PLACEHOLDER */}
        <View style={[styles.heroBanner, isTabletOrDesktop && { height: 170 }]}>
          {showHeroImage ? (
            <Image
              source={{ uri: rawHeroImage }}
              style={styles.heroImg}
              resizeMode="cover"
              onError={() => setHeroFailed(true)}
            />
          ) : (
            <View
              style={[
                styles.heroImg,
                {
                  backgroundColor: isDark ? '#172033' : '#EEF2F7',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingBottom: 20,
                  ...(Platform.OS === 'web'
                    ? ({
                        backgroundImage: isDark
                          ? 'linear-gradient(135deg, #0F172A 0%, #1E293B 60%, #273244 100%)'
                          : 'linear-gradient(135deg, #F8FAFC 0%, #EEF2F7 55%, #FEF9C3 100%)',
                      } as any)
                    : null),
                },
              ]}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: isDark ? 'rgba(250,204,21,0.14)' : '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: isDark ? 'rgba(250,204,21,0.28)' : 'rgba(15,23,42,0.08)',
                }}
              >
                <Ionicons name="construct-outline" size={22} color={isDark ? '#FACC15' : '#0F172A'} />
              </View>
              <Text style={{ color: isDark ? '#CBD5E1' : '#475569', fontSize: 12, fontWeight: '500' }}>
                {tr('सेटअप पोर्टफोलियो फोटो जल्द ही', 'Portfolio photos coming soon', 'Work photos jald hi')}
              </Text>
            </View>
          )}
          <View style={styles.heroOverlay} />

          {/* Floating Glassmorphic Badges */}
          <View style={styles.heroTopRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              <View style={styles.floatingRatingPill}>
                <Ionicons name="star" size={11} color="#FBBF24" />
                <Text style={styles.floatingRatingText}>
                  {(contractor.reviewsCount || 0) > 0
                    ? `${Number(contractor.rating || 0).toFixed(1)} (${contractor.reviewsCount}+)`
                    : contractor.partnerTier === 'TURNKEY_CONTRACTOR'
                    ? tr('नई एजेंसी', 'New Agency', 'Nayi Agency')
                    : tr('नया कारीगर', 'New Pro', 'Naya Karigar')}
                </Text>
              </View>
              {isDemo ? (
                <View style={{ backgroundColor: 'rgba(245, 158, 11, 0.92)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={{ color: '#0F172A', fontSize: 12, fontWeight: '900' }}>
                    {tr('उदाहरण', 'Sample Demo', 'Sample')}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {onToggleCompare && (
                <TouchableOpacity accessibilityRole="button"
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onToggleCompare(contractor);
                  }}
                  style={[
                    styles.floatingEtaPill,
                    { backgroundColor: isCompared ? '#2563EB' : 'rgba(15, 23, 42, 0.72)' },
                  ]}
                  accessibilityLabel="Compare pro"
                >
                  <Ionicons name="git-compare-outline" size={11} color="#FFFFFF" />
                  <Text style={styles.floatingEtaText}>
                    {isCompared ? tr('तुलना में ✓', 'Compared ✓', 'Added ✓') : tr('तुलना', 'Compare', 'Compare')}
                  </Text>
                </TouchableOpacity>
              )}
              {onToggleFavourite && (
                <TouchableOpacity accessibilityRole="button"
                  onPress={(e) => {
                    e?.stopPropagation?.();
                    onToggleFavourite(contractor);
                  }}
                  style={[styles.floatingEtaPill, { backgroundColor: 'rgba(15, 23, 42, 0.72)' }]}
                  accessibilityLabel="Favourite pro"
                >
                  <Ionicons name={isFavourite ? 'heart' : 'heart-outline'} size={13} color={isFavourite ? '#F43F5E' : '#FFFFFF'} />
                </TouchableOpacity>
              )}
              <View style={styles.floatingEtaPill}>
                <Ionicons name="location-outline" size={11} color="#22C55E" />
                <Text style={styles.floatingEtaText}>
                  {contractor.etaMinutes && contractor.distance
                    ? `~${contractor.etaMinutes}m ${language === 'hi' ? 'आगमन' : 'ETA'} • ${
                        language === 'hi'
                          ? contractor.distance
                          : toCleanDisplayText(contractor.distance)
                      }`
                    : contractor.locality
                    ? `${language === 'hi' ? contractor.locality : toCleanDisplayText(contractor.locality)}${
                        contractor.city
                          ? `, ${language === 'hi' ? contractor.city : toCleanDisplayText(contractor.city)}`
                          : ''
                      }`
                    : language === 'en' ? 'Available Nearby' : language === 'hinglish' ? 'Paas Me Uplabdh' : 'नजदीक में उपलब्ध'}
                </Text>
              </View>
            </View>
          </View>

          {/* Bottom Title on Hero Banner */}
          <View style={styles.heroBottomRow}>
            <View style={styles.avatarStoryRing}>
              {showAvatarImage ? (
                <Image
                  source={{ uri: contractor.avatar }}
                  style={styles.avatarImg}
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <View style={[styles.avatarImg, styles.avatarFallbackCircle]}>
                  <Text style={styles.avatarFallbackText}>{initialChar}</Text>
                </View>
              )}
              {contractor.available && (
                <View style={styles.onlineDot}>
                  {Platform.OS === 'web' && (
                    <View
                      style={{
                        position: 'absolute',
                        top: -3,
                        left: -3,
                        right: -3,
                        bottom: -3,
                        borderRadius: 999,
                        borderWidth: 2,
                        borderColor: '#22C55E',
                        animation: 'setuRadarPing 1.8s cubic-bezier(0,0,0.2,1) infinite',
                      } as any}
                    />
                  )}
                </View>
              )}
            </View>

            <View style={styles.heroIdentityBox}>
              <View style={styles.nameRow}>
                <Text style={styles.heroName} numberOfLines={1}>{contractor.name}</Text>
                {contractor.verified && (
                  <MaterialIcons name="verified" size={16} color="#38BDF8" style={{ marginLeft: 4 }} />
                )}
              </View>
              <Text style={styles.heroSpecialty} numberOfLines={1}>
                {contractor.specialtyHindi}
              </Text>
            </View>
          </View>
        </View>

        {/* 2. CARD BODY & WORK DETAILS */}
        <View style={styles.cardBody}>
          {/* Quick Stats Badges */}
          <View style={styles.statsBadgesRow}>
            {(contractor.partnerTier === 'TURNKEY_CONTRACTOR' || contractor.category === 'turnkey_builder' || contractor.category === 'project_contract') && (
              <View style={[styles.statTag, { backgroundColor: isDark ? 'rgba(139,92,246,0.16)' : '#F5F3FF', borderColor: isDark ? 'rgba(167,139,250,0.3)' : '#C4B5FD' }]}>
                <Text style={[styles.statTagText, { color: isDark ? '#C4B5FD' : '#5B21B6', fontWeight: '900' }]}>
                  🏢 {language === 'en' ? 'Turnkey Project Contractor' : 'संपूर्ण टर्नकी प्रोजेक्ट'}
                </Text>
              </View>
            )}

            {contractor.includesMaterialSupply && (
              <View style={[styles.statTag, { backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FFF7ED', borderColor: isDark ? 'rgba(251,191,36,0.3)' : '#FED7AA' }]}>
                <Text style={[styles.statTagText, { color: isDark ? '#FCD34D' : '#C2410C', fontWeight: '800' }]}>
                  🧱 {language === 'en' ? 'With Material' : 'मटेरियल सहित'}
                </Text>
              </View>
            )}

            {contractor.jobsCompleted > 0 && (
              <View style={[styles.statTag, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}>
                <Ionicons name="briefcase-outline" size={12} color={colors.accent} />
                <Text style={[styles.statTagText, { color: colors.textSecondary }]}>
                  {contractor.jobsCompleted}+ {language === 'hi' ? 'काम पूरे' : 'jobs done'}
                </Text>
              </View>
            )}

            {contractor.experienceYears > 0 && (
              <View style={[styles.statTag, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}>
                <Ionicons name="ribbon-outline" size={12} color={colors.amber} />
                <Text style={[styles.statTagText, { color: colors.textSecondary }]}>
                  {contractor.experienceYears} {language === 'hi' ? 'वर्ष अनुभव' : 'yrs exp'}
                </Text>
              </View>
            )}

            {contractor.verified && (
              <View style={[styles.statTag, { backgroundColor: isDark ? 'rgba(34,197,94,0.16)' : '#F0FDF4', borderColor: isDark ? 'rgba(74,222,128,0.3)' : '#BBF7D0' }]}>
                <Text style={[styles.statTagText, { color: colors.verified, fontWeight: '800' }]}>
                  {language === 'hi' ? '✓ पहचान सत्यापित' : '✓ ID Verified'}
                </Text>
              </View>
            )}
          </View>

          {Boolean(contractor.workScope || contractor.bio) && (
            <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 17, marginBottom: 8 }} numberOfLines={2}>
              {contractor.workScope || contractor.bio}
            </Text>
          )}

          {/* 3. CONTRACTOR'S OWN RATE (Clear & Prominent) */}
          <View style={[styles.ownRateContainer, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]}>
            <View style={styles.ownRateHeader}>
              <Ionicons name="pricetag" size={14} color={colors.amber} />
              <Text style={[styles.ownRateTitle, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                {language === 'hi' ? 'कारीगर की तय दर (Own Rate):' : "Contractor's Own Rate:"}
              </Text>
            </View>

            <View style={styles.ratePillsRow}>
              {contractor.dailyWageRate && contractor.dailyWageRate > 0 ? (
                <View style={[styles.primaryRateBadge, { backgroundColor: isDark ? 'rgba(96,165,250,0.14)' : '#EFF6FF', borderColor: isDark ? 'rgba(96,165,250,0.3)' : '#BFDBFE' }]}>
                  <Text style={[styles.primaryRateLabel, { color: isDark ? '#93C5FD' : '#1E40AF' }]}>{tr('दिहाड़ी:', 'Daily:', 'Dihadi:')}</Text>
                  <Text style={[styles.primaryRateValue, { color: isDark ? '#F1F5F9' : '#1E3A8A' }]}>
                    ₹{contractor.dailyWageRate}/{tr('दिन', 'day', 'din')}
                  </Text>
                </View>
              ) : null}

              {contractor.contractUnitRate && contractor.contractUnitRate > 0 ? (
                <View style={[styles.primaryRateBadge, { backgroundColor: isDark ? 'rgba(96,165,250,0.14)' : '#EFF6FF', borderColor: isDark ? 'rgba(96,165,250,0.3)' : '#BFDBFE' }]}>
                  <Text style={[styles.primaryRateLabel, { color: isDark ? '#93C5FD' : '#1E40AF' }]}>{tr('ठेका:', 'Contract:', 'Theka:')}</Text>
                  <Text style={[styles.primaryRateValue, { color: isDark ? '#F1F5F9' : '#1E3A8A' }]}>
                    ₹{contractor.contractUnitRate} {language === 'en' ? toCleanDisplayText(contractor.unitLabel || '') : contractor.unitLabel}
                  </Text>
                </View>
              ) : null}

              {(!contractor.dailyWageRate || contractor.dailyWageRate <= 0) &&
              (!contractor.contractUnitRate || contractor.contractUnitRate <= 0) ? (
                <View style={{ flex: 1 }}>
                  <View style={styles.quoteRateBadge}>
                    <Text style={styles.quoteRateText}>
                      💬 {tr('दर: भाव पूछें (काम के स्कोप अनुसार)', 'Rate: Ask Quote (Per work scope)', 'Rate: Bhav Poochen')}
                    </Text>
                  </View>
                  {Boolean(contractor.rateRangeHi) && (
                    <Text style={{ fontSize: 12, color: '#0369A1', fontWeight: '700', marginTop: 4 }} numberOfLines={2}>
                      {tr('मानक रेंज:', 'Standard Range:', 'Standard Range:')} {language === 'hi' ? contractor.rateRangeHi : toCleanDisplayText(contractor.rateRangeHi)}
                    </Text>
                  )}
                </View>
              ) : null}

              {contractor.helperRate && contractor.helperRate > 0 ? (
                <View style={styles.helperRateBadge}>
                  <Text style={styles.helperRateText}>
                    {tr('हेल्पर:', 'Helper:', 'Helper:')} +₹{contractor.helperRate}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Trade-specific additional rate pills (e.g. कॉपर पाइप, किचन rft, सरिया vs ग्रिल, अतिरिक्त प्लेट) */}
            {contractor.additionalRateCards && contractor.additionalRateCards.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                {contractor.additionalRateCards.slice(0, 2).map((rc, idx) => (
                  <View
                    key={idx}
                    style={{
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.cardBorder,
                      borderRadius: 6,
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: '700' }} numberOfLines={1}>
                      {rc.title}: {rc.rate}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* 4. ACTION BUTTONS: PROFILES & BOOK */}
          <View style={[styles.actionButtonsRow, isCompactPhone && { flexWrap: 'wrap', gap: 6 }]}>
            <TouchableOpacity accessibilityRole="button"
              style={[
                styles.viewProfileBtn,
                { backgroundColor: isDark ? 'rgba(96,165,250,0.14)' : '#EFF6FF', borderColor: isDark ? 'rgba(96,165,250,0.3)' : '#BFDBFE' },
                isCompactPhone && { flex: 1, justifyContent: 'center', minWidth: '48%' },
              ]}
              onPress={() => onViewProfilePress(contractor)}
              activeOpacity={0.8}
            >
              <Ionicons name="eye-outline" size={15} color={colors.trustBlue} />
              <Text style={[styles.viewProfileBtnText, { color: colors.trustBlue }]} numberOfLines={1}>
                {tr('प्रोफाइल देखें', 'View Profile', 'Profile Dekhein')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity accessibilityRole="button"
              style={[
                styles.callActionButton,
                { backgroundColor: isDark ? colors.surfaceAlt : '#EFF6FF', borderColor: isDark ? colors.cardBorder : '#BFDBFE' },
              ]}
              onPress={() => onCallPress(contractor)}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={15} color={colors.trustBlue} />
            </TouchableOpacity>

            <TouchableOpacity accessibilityRole="button"
              style={styles.whatsappActionButton}
              onPress={() => {
                const targetPhone = contractor.phone || (contractor.phoneMasked && !contractor.phoneMasked.includes('XXX') ? contractor.phoneMasked : null);
                if (!targetPhone) {
                  showAppAlert(
                    language === 'en' ? 'Contact Unavailable' : 'संपर्क अनुपलब्ध',
                    language === 'en'
                      ? 'Direct number not available. Please send a booking or quotation request through the app.'
                      : 'सीधा फोन/व्हाट्सएप नंबर उपलब्ध नहीं है। कृपया ऐप के माध्यम से बुकिंग या कोटेशन अनुरोध भेजें।'
                  );
                  return;
                }
                const clean = targetPhone.replace(/\D/g, '').slice(-10);
                const msg = encodeURIComponent(
                  `नमस्ते ${contractor.name}! मैंने SETU ऐप पर आपकी प्रोफाइल (${contractor.specialtyHindi}) देखी है। मुझे काम के संबंध में बात करनी है।`
                );
                const url = `https://wa.me/91${clean}?text=${msg}`;
                if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.open === 'function') {
                  window.open(url, '_blank');
                } else {
                  Linking.openURL(url).catch((err) => {
        if (__DEV__) console.warn('Cannot open WhatsApp', err);
      });
                }
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="logo-whatsapp" size={15} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity accessibilityRole="button"
              {...web3DCtaProps()}
              style={[
                styles.bookActionButton,
                {
                  backgroundColor: colors.goldCta,
                  borderBottomWidth: 3,
                  borderBottomColor: '#CA8A04',
                },
                isCompactPhone && { minWidth: '100%' },
              ]}
              onPress={() => onBookPress(contractor)}
              activeOpacity={0.85}
            >
              <MaterialIcons name="event-available" size={16} color={colors.goldCtaText} />
              <Text style={[styles.bookActionText, { color: colors.goldCtaText }]} numberOfLines={1}>
                {language === 'en'
                  ? (contractor.category === 'project_contract' ? 'Request Quote' : 'Quote / Book')
                  : language === 'hinglish'
                  ? (contractor.category === 'project_contract' ? 'Quote Maangein' : 'Quote / Book')
                  : (contractor.category === 'project_contract' ? 'कोटेशन मांगें' : 'बुकिंग / कोटेशन')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 5,
  },
  heroBanner: {
    height: 150,
    width: '100%',
    position: 'relative',
    backgroundColor: '#1E293B',
  },
  heroImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  heroTopRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  floatingRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  floatingRatingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  floatingEtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  floatingEtaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  heroBottomRow: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarStoryRing: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: '#F59E0B',
    position: 'relative',
    padding: 1.5,
    backgroundColor: '#FFFFFF',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  heroIdentityBox: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  heroSpecialty: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  cardBody: {
    padding: 12,
  },
  statsBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
    flexWrap: 'wrap',
  },
  statTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 4,
  },
  statTagText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  photoCarouselWrapper: {
    marginBottom: 10,
  },
  photoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  photoHeaderTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  photoHeaderCount: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  photoScrollStrip: {
    gap: 8,
  },
  photoThumbCard: {
    width: 85,
    height: 60,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  photoThumbImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photoThumbTag: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  photoThumbTagText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  techniqueBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginBottom: 10,
  },
  techniqueHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  techniqueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    gap: 5,
  },
  techniqueBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1D4ED8',
  },
  fairRateTag: {
    backgroundColor: '#F0FDF4',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  fairRateTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16A34A',
  },
  techniqueMethodBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  techniqueMethodLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  techniqueMethodText: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '600',
    lineHeight: 15,
  },
  standardRateCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  rateCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
  },
  rateCardTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  standardFormulaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
    marginBottom: 4,
  },
  rateSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#FEF3C7',
    paddingTop: 4,
  },
  rateDailyBaseline: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
  },
  warrantyPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#047857',
  },
  materialComboNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 6,
    marginBottom: 10,
  },
  materialComboNoticeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
    flex: 1,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  callActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 4,
  },
  callActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  whatsappActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 4,
  },
  whatsappActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bookActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAB308',
    minHeight: 48,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
    shadowColor: '#CA8A04',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  bookActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
  },
  ownRateContainer: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  ownRateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  ownRateTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  ratePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  primaryRateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  primaryRateLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
  },
  primaryRateValue: {
    fontSize: 12,
    fontWeight: '900',
    color: '#1D4ED8',
  },
  quoteRateBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  quoteRateText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
  },
  helperRateBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  helperRateText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  viewProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  viewProfileBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  avatarFallbackCircle: {
    backgroundColor: '#1E40AF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
