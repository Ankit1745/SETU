import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  Pressable,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { SetuIcon } from './SetuIcon';
import { useTheme } from '../theme/ThemeContext';
import { pushBackHandler, removeBackHandler } from '../utils/webBackHandler';
import {
  PartnerTierType,
} from '../data/serviceCatalog';
import { useCategoryVisibility } from '../utils/categoryConfigStore';

interface WorkWithUsModalProps {
  visible: boolean;
  currentUser?: any;
  language?: Language;
  onClose: () => void;
  onOpenPartnerRegistration: (type: 'CONTRACTOR' | 'VENDOR', tier?: PartnerTierType) => void;
  onSelectPartnerRole: (role: 'CONTRACTOR' | 'VENDOR' | 'ADMIN') => void;
  onOpenPartnerLogin?: () => void;
}

export const WorkWithUsModal: React.FC<WorkWithUsModalProps> = ({
  visible,
  currentUser,
  language = 'hi',
  onClose,
  onOpenPartnerRegistration,
  onSelectPartnerRole,
  onOpenPartnerLogin,
}) => {
  const isEn = language === 'en';
  const { colors, isDark } = useTheme();
  const handleOpenContractorDashboard = () => {
    if (currentUser && (currentUser.role === 'CONTRACTOR' || currentUser.role === 'ADMIN')) {
      onClose();
      onSelectPartnerRole('CONTRACTOR');
    } else {
      showAppAlert(
        isEn ? '🔒 Partner ID Required' : '🔒 ठेकेदार / कारीगर ID आवश्यक',
        isEn
          ? 'Only authorized partners can open this portal. Please complete Onboarding first.'
          : `आप वर्तमान में ${currentUser ? `ग्राहक (${currentUser.name})` : 'अतिथि (Guest)'} के रूप में हैं।\n\nडैशबोर्ड में जाने के लिए पहले नीचे अपना पार्टनर फॉर्म भरें।`,
        [
          {
            text: isEn ? 'Open Onboarding' : 'ऑनबोर्डिंग फॉर्म भरें',
            onPress: () => {
              onClose();
              onOpenPartnerRegistration('CONTRACTOR', 'SKILLED_WORKER');
            },
          },
          { text: isEn ? 'Cancel' : 'रद्द करें', style: 'cancel' },
        ]
      );
    }
  };

  const handleOpenVendorDashboard = () => {
    if (currentUser && (currentUser.role === 'VENDOR' || currentUser.role === 'ADMIN')) {
      onClose();
      onSelectPartnerRole('VENDOR');
    } else {
      showAppAlert(
        isEn ? '🔒 Supplier ID Required' : '🔒 सप्लायर ID आवश्यक',
        isEn
          ? 'Only authorized material suppliers can open this portal. Please complete Supplier Onboarding first.'
          : `आप वर्तमान में ${currentUser ? `ग्राहक (${currentUser.name})` : 'अतिथि (Guest)'} के रूप में हैं।\n\nदुकानदार डैशबोर्ड में प्रवेश के लिए पहले सप्लायर फॉर्म भरें।`,
        [
          {
            text: isEn ? 'Open Onboarding' : 'सप्लायर फॉर्म भरें',
            onPress: () => {
              onClose();
              onOpenPartnerRegistration('VENDOR', 'SUPPLIER');
            },
          },
          { text: isEn ? 'Cancel' : 'रद्द करें', style: 'cancel' },
        ]
      );
    }
  };
  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({ maxWidth: 680 });
  const {
    visibleKarigarCategories,
    visibleTurnkeyCategories,
    visibleSupplierCategories,
  } = useCategoryVisibility();
  const totalSkillSubs = visibleKarigarCategories.reduce((sum, g) => sum + g.subcategories.length, 0);
  const totalTurnkeyCount = visibleTurnkeyCategories.reduce((sum, g) => sum + g.subcategories.length, 0);
  const totalSupplyCount = visibleSupplierCategories.length;

  useEffect(() => {
    if (!visible) return;
    const unreg = pushBackHandler('work_with_us', () => {
      onClose();
      return true;
    }, 'partner');
    return () => {
      unreg();
      removeBackHandler('work_with_us');
    };
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType={Platform.OS === 'web' ? 'none' : 'slide'} transparent={true} onRequestClose={onClose}>
      <Pressable style={overlayStyle} onPress={onClose}>
        <Pressable style={[styles.container, containerStyle, { backgroundColor: colors.surface }]} onPress={(e) => e.stopPropagation?.()}>
          <View style={[styles.header, { borderBottomColor: colors.cardBorder }]}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {pickLang(language, 'SETU पार्टनर नेटवर्क — हमारे साथ जुड़ें', 'SETU Partner Network — Work With Us', 'SETU Partner Network — Work With Us')}
              </Text>
              <Text style={[styles.headerSub, { color: colors.textSecondary }]}>
                {pickLang(
                  language,
                  'अपने व्यवसाय व कार्य-प्रणाली के अनुसार सही वर्ग चुनें — तुरंत ऑनलाइन कोटेशन सिस्टम',
                  'Select your business role — adaptive quoting tailored to your trade',
                  'Apne kaam aur business ke hisaab se sahi option chunein'
                )}
              </Text>
            </View>
            <TouchableOpacity accessibilityRole="button" onPress={onClose} style={styles.closeBtn}>
              <SetuIcon name="x" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.promoCard}>
              <View style={styles.promoBadge}>
                <Text style={styles.promoBadgeText}>
                  {pickLang(language, 'शुरुआती 30 दिन शून्य (₹0) शुल्क • पैन-इंडिया नेटवर्क', 'First 30 Days ₹0 Platform Fee • Pan-India Network', 'First 30 Days ₹0 Platform Fee • Pan-India Network')}
                </Text>
              </View>
              <Text style={styles.promoTitle}>
                {pickLang(language, 'अपने कौशल, एजेंसी और व्यापार को दें सीधा डिजिटल मंच', 'Grow Your Trade, Agency & Store Digitally with SETU', 'Apne Skill, Agency aur Shop ko Online Badhayein')}
              </Text>
              <Text style={styles.promoDesc}>
                {pickLang(
                  language,
                  'चाहे आप कारीगर हों, टर्नकी कॉन्ट्रैक्टर हों या मटेरियल सप्लायर — 2 मिनट में प्रोफ़ाइल बनाएँ।',
                  'Whether you are a skilled artisan, turnkey contractor, or material supplier — launch in 2 minutes.',
                  'Chahe aap karigar hon, turnkey contractor ya supplier — 2 min me profile banayein.'
                )}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.optionCard, { borderColor: isDark ? '#1D4ED8' : '#BFDBFE', backgroundColor: colors.surfaceAlt }]}
              activeOpacity={0.88}
              onPress={() => {
                onClose();
                onOpenPartnerRegistration('CONTRACTOR', 'SKILLED_WORKER');
              }}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#EFF6FF' }]}>
                <SetuIcon name="hammer" size={24} color="#1E40AF" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>
                    {pickLang(language, '1. कुशल कारीगर एवं स्वतंत्र विशेषज्ञ', '1. Skilled Karigar & Specialist', '1. Skilled Karigar & Specialist')}
                  </Text>
                  <Text style={styles.badgePro}>
                    {visibleKarigarCategories.length} {pickLang(language, 'श्रेणियाँ', 'domains', 'domains')} • {totalSkillSubs} {pickLang(language, 'कार्य', 'skills', 'skills')}
                  </Text>
                </View>
                <Text style={styles.cardDesc}>
                  {pickLang(language, 'प्लंबर, बढ़ई, मिस्त्री, इवेंट, ऑटो, वेयरहाउस व ऑडिट।', 'Home building, repairs, events, auto, solar & inspection.', 'Home work, repairs, events, auto, industrial & audit.')}
                </Text>
                <View style={styles.actionRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.actionText}>
                      {pickLang(language, 'कारीगर पंजीकरण खोलें', 'Open Karigar Onboarding', 'Karigar Registration Kholein')}
                    </Text>
                    <SetuIcon name="arrow-right" size={14} color={COLORS.primary} />
                  </View>
                </View>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.optionCard, { borderColor: isDark ? '#7C3AED' : '#A78BFA', backgroundColor: isDark ? 'rgba(124,58,237,0.14)' : '#F5F3FF' }]}
              activeOpacity={0.88}
              onPress={() => {
                onClose();
                onOpenPartnerRegistration('CONTRACTOR', 'TURNKEY_CONTRACTOR');
              }}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#EDE9FE' }]}>
                <SetuIcon name="building" size={24} color="#6D28D9" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[styles.cardTitle, { color: '#4C1D95' }]}>
                    {pickLang(language, '2. संपूर्ण टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर', '2. Turnkey A-to-Z Project Contractor', '2. Turnkey A-to-Z Contractor')}
                  </Text>
                  <Text style={styles.badgeTurnkey}>
                    {visibleTurnkeyCategories.length} {pickLang(language, 'समूह', 'groups', 'groups')} • {totalTurnkeyCount} {pickLang(language, 'प्रोजेक्ट', 'projects', 'projects')}
                  </Text>
                </View>
                <Text style={[styles.cardDesc, { color: '#5B21B6' }]}>
                  {pickLang(language, 'भवन निर्माण, इंटीरियर, सोलर/MEP, इवेंट्स व माइलस्टोन आधारित टर्नकी ठेका।', 'Complete house construction, interiors, solar/MEP, events & milestone execution.', 'House construction, interior, solar/MEP, events & milestone theka.')}
                </Text>
                <View style={[styles.actionRow, { borderTopColor: '#DDD6FE' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.actionText, { color: '#6D28D9' }]}>
                      {pickLang(language, 'टर्नकी एजेंसी पंजीकरण', 'Open Turnkey Onboarding', 'Turnkey Agency Onboarding')}
                    </Text>
                    <SetuIcon name="arrow-right" size={14} color="#6D28D9" />
                  </View>
                </View>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.optionCard, { borderColor: isDark ? '#C2410C' : '#FED7AA', backgroundColor: colors.surfaceAlt }]}
              activeOpacity={0.88}
              onPress={() => {
                onClose();
                onOpenPartnerRegistration('VENDOR', 'SUPPLIER');
              }}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#FFF7ED' }]}>
                <SetuIcon name="store" size={24} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>
                    {pickLang(language, '3. सामग्री, मशीनरी व सप्लाई स्टोर', '3. Material, Tools & Rental Supplier', '3. Material & Supply Store')}
                  </Text>
                  <Text style={styles.badgeVendor}>
                    {totalSupplyCount} {pickLang(language, 'श्रेणियाँ', 'categories', 'categories')}
                  </Text>
                </View>
                <Text style={styles.cardDesc}>
                  {pickLang(language, 'सीमेंट-सरिया, प्लाई-हार्डवेयर, बिजली-सोलर, नल-टाइल्स व रेंटल स्टोर।', 'Cement, steel, plywood, hardware, electrical, tiles & rental equipment.', 'Cement, sariya, ply-hardware, electrical, tiles & rental shop.')}
                </Text>
                <View style={styles.actionRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.actionText, { color: COLORS.primary }]}>
                      {pickLang(language, 'सप्लायर स्टोर पंजीकरण', 'Open Supplier Onboarding', 'Supplier Store Registration')}
                    </Text>
                    <SetuIcon name="arrow-right" size={14} color={COLORS.primary} />
                  </View>
                </View>
              </View>
            </TouchableOpacity>

            {(currentUser?.role === 'CONTRACTOR' || currentUser?.role === 'VENDOR' || currentUser?.role === 'ADMIN') ? (
            <View style={styles.directSwitchBox}>
              <Text style={styles.directSwitchTitle}>
                {pickLang(language, 'पहले से जुड़े पार्टनर? अपना डैशबोर्ड खोलें:', 'Already registered? Open your partner portal:', 'Already registered? Apna portal kholein:')}
              </Text>
              <View style={styles.directButtonsRow}>
                <TouchableOpacity style={styles.directBtn} onPress={handleOpenContractorDashboard}>
                  <SetuIcon name="hammer" size={14} color="#0F172A" />
                  <Text style={styles.directBtnText}>
                    {pickLang(language, 'कारीगर / एजेंसी पोर्टल', 'Karigar / Pro Portal', 'Karigar / Pro Portal')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.directBtn} onPress={handleOpenVendorDashboard}>
                  <SetuIcon name="store" size={14} color="#0F172A" />
                  <Text style={styles.directBtnText}>
                    {pickLang(language, 'सप्लायर / स्टोर पोर्टल', 'Supplier / Store Portal', 'Supplier / Store Portal')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            ) : onOpenPartnerLogin ? (
              <TouchableOpacity
                style={[styles.directSwitchBox, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }]}
                activeOpacity={0.86}
                onPress={() => {
                  onClose();
                  onOpenPartnerLogin();
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.directSwitchTitle, { marginBottom: 2 }]}>
                    {pickLang(language, 'पहले से पंजीकृत पार्टनर हैं?', 'Already registered on SETU Partner?', 'Pehle se Partner account hai?')}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#475569', fontWeight: '600' }}>
                    {pickLang(language, 'सीधे कारीगर, टर्नकी एजेंसी या सप्लायर ऐप पोर्टल में लॉगिन करें।', 'Open the dedicated SETU Partner sign-in & dashboard.', 'Seedhe Partner login & dashboard kholein.')}
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    flexShrink: 0,
                    flexGrow: 0,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 10,
                    backgroundColor: '#EA580C',
                  }}
                >
                  <Text numberOfLines={1} style={[styles.directBtnText, { color: '#FFFFFF', flexShrink: 0 }]}>
                    {pickLang(language, 'पार्टनर लॉगिन', 'Partner Login', 'Partner Login')}
                  </Text>
                  <SetuIcon name="arrow-right" size={13} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            ) : null}

            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, marginTop: 6, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <SetuIcon name="shield-check" size={16} color="#0F766E" />
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                  {pickLang(language, 'SETU पार्टनर नियम, शुल्क व सुरक्षा गारंटी (SLA)', 'SETU Partner Terms, Fee Transparency & SLA', 'SETU Partner Terms & SLA')}
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: '#334155', lineHeight: 17 }}>
                {pickLang(
                  language,
                  '• शुरुआती 30 दिन ₹0 प्लेटफॉर्म शुल्क — बाद में केवल तय ₹35 कैश लीड या 5% डिजिटल एस्क्रो शुल्क (कोई छिपा चार्ज नहीं)।\n• क्विक 15m लीड समय पर स्वीकार करें व तय दर पर काम करें।\n• फर्जी KYC, अधिक बिलिंग, ऑफ-प्लेटफॉर्म लेन-देन या नकली समीक्षा पर खाता तुरंत निलंबित होगा।\n• एडमिन सत्यापन के बाद ही प्रोफाइल ग्राहकों को लाइव दिखेगी।',
                  '• First 30 days ₹0 platform fee; afterward transparent ₹35 per cash lead or 5% digital escrow fee (zero hidden charges).\n• Honor quoted rates & respond promptly to 15-min Quick Leads.\n• Strict Zero-Fraud Policy: fake KYC, off-platform cash bypass, or inflated billing causes instant suspension.\n• Live public listing requires Admin KYC verification.',
                  '• Pehle 30 din ₹0 fee; baad me sirf ₹35 cash lead ya 5% escrow charge.\n• Rate lock aur Quick SLA ka palan anivarya hai.\n• Fake KYC ya fraud par turant suspension.\n• Admin approval ke baad profile live hogi.'
                )}
              </Text>
            </View>

            <View style={{ height: 20 }} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  body: {
    padding: 16,
  },
  promoCard: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  promoBadge: {
    backgroundColor: COLORS.secondary,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 6,
  },
  promoBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  promoTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  promoDesc: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
  },
  optionCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
  },
  badgePro: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeTurnkey: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    backgroundColor: '#6D28D9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeVendor: {
    fontSize: 12,
    fontWeight: '700',
    color: '#C2410C',
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 15,
  },
  perksRow: {
    marginTop: 6,
    gap: 2,
  },
  perkItem: {
    fontSize: 12,
    color: '#15803D',
    fontWeight: '700',
  },
  actionRow: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  directSwitchBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  directSwitchTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  directButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  directBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  directBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
});
