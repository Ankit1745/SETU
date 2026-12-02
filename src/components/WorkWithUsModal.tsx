import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { Language } from '../i18n/translations';
import { showAppAlert } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import {
  PartnerTierType,
  SERVICE_CATEGORIES,
  PROJECT_SERVICE_CATEGORIES,
  SUPPLIER_STORE_CATEGORIES,
} from '../data/serviceCatalog';

interface WorkWithUsModalProps {
  visible: boolean;
  currentUser?: any;
  language?: Language;
  onClose: () => void;
  onOpenPartnerRegistration: (type: 'CONTRACTOR' | 'VENDOR', tier?: PartnerTierType) => void;
  onSelectPartnerRole: (role: 'CONTRACTOR' | 'VENDOR' | 'ADMIN') => void;
}

export const WorkWithUsModal: React.FC<WorkWithUsModalProps> = ({
  visible,
  currentUser,
  language = 'hi',
  onClose,
  onOpenPartnerRegistration,
  onSelectPartnerRole,
}) => {
  const isEn = language === 'en';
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
  const { isDialog, overlayStyle, containerStyle } = getModalStyles({ maxWidth: 680 });
  const totalSkillSubs = SERVICE_CATEGORIES.reduce((sum, g) => sum + g.subcategories.length, 0);
  const totalTurnkeyCount = PROJECT_SERVICE_CATEGORIES.reduce((sum, g) => sum + g.subcategories.length, 0);
  const totalSupplyCount = SUPPLIER_STORE_CATEGORIES.length;

  return (
    <Modal visible={visible} animationType={isDialog ? 'fade' : 'slide'} transparent={true} onRequestClose={onClose}>
      <View style={overlayStyle}>
        <View style={[styles.container, containerStyle]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.headerTitle}>
                {isEn ? 'SETU Partner Network — Work With Us' : 'SETU पार्टनर नेटवर्क — हमारे साथ जुड़ें'}
              </Text>
              <Text style={styles.headerSub}>
                {isEn
                  ? 'Select your business or specialist role — adaptive quoting & sample profiles tailored to your trade'
                  : 'अपने व्यवसाय व कार्य-प्रणाली के अनुसार सही वर्ग चुनें — हर श्रेणी के अनुरूप कोटेशन फॉर्म व सैंपल प्रोफाइल उपलब्ध'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <MaterialIcons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Promo Banner */}
            <View style={styles.promoCard}>
              <View style={styles.promoBadge}>
                <Text style={styles.promoBadgeText}>शुरुआती 30 दिन शून्य (₹0) प्लेटफॉर्म शुल्क • पैन-इंडिया नेटवर्क</Text>
              </View>
              <Text style={styles.promoTitle}>अपने कौशल, एजेंसी और व्यापार को दें सीधा डिजिटल मंच</Text>
              <Text style={styles.promoDesc}>
                चाहे आप व्यक्तिगत विशेषज्ञ/फ्रीलांस असेसर हों, टर्नकी कॉन्ट्रैक्टिंग कंपनी हों या सामग्री सप्लायर — हर कार्य के अनुसार कोटेशन लेने व देने का सटीक प्रारूप तैयार है।
              </Text>
            </View>

            {/* 1. PILLAR 1: INDIVIDUAL SPECIALIST, SKILLED TECHNICIAN & ASSESSOR */}
            <TouchableOpacity
              style={[styles.optionCard, { borderColor: '#BFDBFE' }]}
              activeOpacity={0.88}
              onPress={() => {
                onClose();
                onOpenPartnerRegistration('CONTRACTOR', 'SKILLED_WORKER');
              }}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#EFF6FF' }]}>
                <MaterialCommunityIcons name="hammer-wrench" size={28} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>1. विशेषज्ञ, कारीगर एवं स्वतंत्र सलाहकार</Text>
                  <Text style={styles.badgePro}>{SERVICE_CATEGORIES.length} क्षेत्र • {totalSkillSubs} कार्य</Text>
                </View>
                <Text style={styles.cardDesc}>
                  सिविल कारीगर, इलेक्ट्रीशियन/प्लंबर, IT/डिजिटल, होम केयर, कृषि/ड्रोन, प्रॉपर्टी/वास्तु व थर्ड-पार्टी फ्रीलांस असेसर एवं फील्ड सर्वेयर।
                </Text>
                <View style={styles.perksRow}>
                  <Text style={styles.perkItem}>✓ अपने ट्रेड अनुसार कोटेशन मोड चुनें (दिहाड़ी / Sq.Ft / विजिट / बैच + TA/DA)</Text>
                  <Text style={styles.perkItem}>✓ पहले से भरे हुए उदाहरण फॉर्म (Sample Profile) देखकर 2 मिनट में प्रोफाइल बनाएं</Text>
                </View>
                <View style={styles.actionRow}>
                  <Text style={styles.actionText}>👷 विशेषज्ञ / कारीगर पंजीकरण खोलें ➔</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* 2. PILLAR 2: TURNKEY PROJECT CONTRACTOR & EXECUTION AGENCY */}
            <TouchableOpacity
              style={[styles.optionCard, { borderColor: '#A78BFA', backgroundColor: '#F5F3FF' }]}
              activeOpacity={0.88}
              onPress={() => {
                onClose();
                onOpenPartnerRegistration('CONTRACTOR', 'TURNKEY_CONTRACTOR');
              }}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#EDE9FE' }]}>
                <MaterialCommunityIcons name="office-building-cog" size={28} color="#6D28D9" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.cardHeaderRow}>
                  <Text style={[styles.cardTitle, { color: '#4C1D95' }]}>
                    2. संपूर्ण टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर व एजेंसी
                  </Text>
                  <Text style={styles.badgeTurnkey}>{PROJECT_SERVICE_CATEGORIES.length} समूह • {totalTurnkeyCount} प्रोजेक्ट</Text>
                </View>
                <Text style={[styles.cardDesc, { color: '#5B21B6' }]}>
                  भवन निर्माण, इंटीरियर, इवेंट्स, सोलर/MEP, इंडस्ट्रियल PEB, मैनेज्ड स्टाफिंग तथा थर्ड-पार्टी क्वालिटी ऑडिट, TPI व रिसर्च कंपनियाँ।
                </Text>
                <View style={styles.perksRow}>
                  <Text style={[styles.perkItem, { color: '#6D28D9' }]}>✓ कंपनी/फर्म विवरण, BOQ, माइलस्टोन (%), या प्रति सैंपल/ऑडिट कोटेशन मॉडल</Text>
                  <Text style={[styles.perkItem, { color: '#6D28D9' }]}>✓ SLA गारंटी, टीम क्षमता व एस्क्रो-सुरक्षित चरणबद्ध भुगतान</Text>
                </View>
                <View style={[styles.actionRow, { borderTopColor: '#DDD6FE' }]}>
                  <Text style={[styles.actionText, { color: '#6D28D9' }]}>
                    🏢 टर्नकी कॉन्ट्रैक्टर / एजेंसी पंजीकरण ➔
                  </Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* 3. PILLAR 3: MATERIAL, EQUIPMENT & TESTING SUPPLY PARTNER */}
            <TouchableOpacity
              style={[styles.optionCard, { borderColor: '#FED7AA' }]}
              activeOpacity={0.88}
              onPress={() => {
                onClose();
                onOpenPartnerRegistration('VENDOR', 'SUPPLIER');
              }}
            >
              <View style={[styles.iconCircle, { backgroundColor: '#FFF7ED' }]}>
                <MaterialCommunityIcons name="storefront-outline" size={28} color={COLORS.secondary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle}>3. सामग्री, मशीनरी रेंटल व सप्लाई स्टोर</Text>
                  <Text style={styles.badgeVendor}>{totalSupplyCount} सप्लाई श्रेणियाँ</Text>
                </View>
                <Text style={styles.cardDesc}>
                  सीमेंट-सरिया, प्लाई-हार्डवेयर, बिजली-सोलर, नल-टाइल्स, कृषि उपकरण, ऑडिट/NDT टेस्टिंग किट, लैब मेडिकल पैक व मंडी स्टोर्स।
                </Text>
                <View style={styles.perksRow}>
                  <Text style={styles.perkItem}>✓ खुदरा मूल्य, थोक MOQ स्लैब, उपकरण रेंटल या &ldquo;भाव पूछें&rdquo; कोटेशन मॉडल</Text>
                  <Text style={styles.perkItem}>✓ GST बिलिंग, डिलीवरी दायरा व काम से जुड़े सप्लायर लिंक्स में सीधी दृश्यता</Text>
                </View>
                <View style={styles.actionRow}>
                  <Text style={[styles.actionText, { color: COLORS.secondary }]}>
                    🏪 सप्लायर / मंडी पार्टनर पंजीकरण ➔
                  </Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Direct Switch to existing partner dashboards */}
            <View style={styles.directSwitchBox}>
              <Text style={styles.directSwitchTitle}>पहले से जुड़े पार्टनर? अपना डैशबोर्ड खोलें:</Text>
              <View style={styles.directButtonsRow}>
                <TouchableOpacity
                  style={styles.directBtn}
                  onPress={handleOpenContractorDashboard}
                >
                  <Text style={styles.directBtnText}>👷 सेवा प्रदाता / एजेंसी पोर्टल</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.directBtn}
                  onPress={handleOpenVendorDashboard}
                >
                  <Text style={styles.directBtnText}>🏪 सप्लायर / मंडी पोर्टल</Text>
                </TouchableOpacity>
              </View>
            </View>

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
    fontSize: 11,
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
    fontSize: 10,
    fontWeight: '800',
  },
  promoTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  promoDesc: {
    color: '#94A3B8',
    fontSize: 11,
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
    fontSize: 9,
    fontWeight: '700',
    color: '#1D4ED8',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeTurnkey: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    backgroundColor: '#6D28D9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeVendor: {
    fontSize: 9,
    fontWeight: '700',
    color: '#C2410C',
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cardDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 15,
  },
  perksRow: {
    marginTop: 6,
    gap: 2,
  },
  perkItem: {
    fontSize: 10.5,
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
    fontSize: 12.5,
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
    fontSize: 11,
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
