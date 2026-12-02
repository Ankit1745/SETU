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
import { PartnerTierType } from '../data/serviceCatalog';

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

  return (
    <Modal visible={visible} animationType={isDialog ? 'fade' : 'slide'} transparent={true} onRequestClose={onClose}>
      <View style={overlayStyle}>
        <View style={[styles.container, containerStyle]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.headerTitle}>
                {isEn ? 'SETU 3-Pillar Partner Network (Work with Us)' : 'SETU पार्टनर नेटवर्क — हमारे साथ जुड़ें'}
              </Text>
              <Text style={styles.headerSub}>
                {isEn
                  ? 'Pick your exact work category — Skilled Worker, A-to-Z Turnkey Contractor, or Supplier Store'
                  : 'बस 1 बटन चुनें: सिंगल कारीगर, A-to-Z महा-ठेकेदार या दुकानदार सप्लायर'}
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
                <Text style={styles.promoBadgeText}>ऑफर: पहले 30 दिन ₹0 शुल्क • पूरे भारत में सेवा</Text>
              </View>
              <Text style={styles.promoTitle}>अपने काम और दुकान को दें लाखों ग्राहक</Text>
              <Text style={styles.promoDesc}>
                आप कारीगर हों, पूरा ठेका (A-to-Z) लेने वाले महा-ठेकेदार हों या सामान के दुकानदार — तीनों के लिए अलग-अलग कमाई का रास्ता!
              </Text>
            </View>

            {/* 1. PILLAR 1: SKILLED SINGLE-TRADE KARIGAR */}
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
                  <Text style={styles.cardTitle}>1. कुशल कारीगर (सिंगल-स्किल वर्कर)</Text>
                  <Text style={styles.badgePro}>सिंगल काम</Text>
                </View>
                <Text style={styles.cardDesc}>
                  बढ़ई, मिस्त्री, प्लंबर, बिजली वाला, पेंटर, AC मैकेनिक, ड्राइवर, मैकेनिक, कृषि/सिलाई/डिजिटल/सफाई आदि 100+ सिंगल हुनर।
                </Text>
                <View style={styles.perksRow}>
                  <Text style={styles.perkItem}>✓ दिहाड़ी या प्रति काम का रेट खुद तय करें</Text>
                  <Text style={styles.perkItem}>✓ नजदीकी ग्राहक से सीधा कॉल व 15m बुकिंग</Text>
                </View>
                <View style={styles.actionRow}>
                  <Text style={styles.actionText}>👷 कारीगर के रूप में जुड़ें (आसान फॉर्म) ➔</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* 2. PILLAR 2: A-TO-Z TURNKEY COMPLETE PROJECT CONTRACTOR (NEW REQUESTED CATEGORY) */}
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
                    2. पूर्ण प्रोजेक्ट (A-to-Z) महा-ठेकेदार
                  </Text>
                  <Text style={styles.badgeTurnkey}>A-to-Z टर्नकी ठेका</Text>
                </View>
                <Text style={[styles.cardDesc, { color: '#5B21B6' }]}>
                  नक्शे से चाबी तक पूरा काम! पूरा मकान निर्माण, संपूर्ण इंटीरियर, शादी-विवाह ऑल-इन-वन, सोलर प्लांट, पॉलीहाउस व फैक्ट्री ठेका।
                </Text>
                <View style={styles.perksRow}>
                  <Text style={[styles.perkItem, { color: '#6D28D9' }]}>✓ मटेरियल + सारी कारीगर टीम एक साथ जिम्मेदारी</Text>
                  <Text style={[styles.perkItem, { color: '#6D28D9' }]}>✓ बड़े हाई-बजट कॉन्ट्रैक्ट & माइलस्टोन पेमेंट सुरक्षा</Text>
                </View>
                <View style={[styles.actionRow, { borderTopColor: '#DDD6FE' }]}>
                  <Text style={[styles.actionText, { color: '#6D28D9' }]}>
                    🏢 A-to-Z महा-ठेकेदार के रूप में जुड़ें ➔
                  </Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* 3. PILLAR 3: ALL-INDIA TRADE MATERIAL & EQUIPMENT SUPPLIER */}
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
                  <Text style={styles.cardTitle}>3. मटेरियल & सप्लाई स्टोर (दुकानदार)</Text>
                  <Text style={styles.badgeVendor}>16 सप्लायर श्रेणी</Text>
                </View>
                <Text style={styles.cardDesc}>
                  सीमेंट-सरिया, प्लाई-हार्डवेयर, बिजली-सोलर, नल-टाइल्स, टेंट-राशन, कृषि बीज-पाइप, ऑटो पार्ट्स, IT-CCTV व केमिकल स्टोर।
                </Text>
                <View style={styles.perksRow}>
                  <Text style={styles.perkItem}>✓ AI कोटेशन में आपका माल सीधा ग्राहक को दिखेगा</Text>
                  <Text style={styles.perkItem}>✓ लोकल साइट्स व ठेकेदारों से सीधे बल्क ऑर्डर</Text>
                </View>
                <View style={styles.actionRow}>
                  <Text style={[styles.actionText, { color: COLORS.secondary }]}>
                    🏪 सप्लायर दुकान रजिस्टर करें ➔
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
                  <Text style={styles.directBtnText}>👷 ठेकेदार / कारीगर</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.directBtn}
                  onPress={handleOpenVendorDashboard}
                >
                  <Text style={styles.directBtnText}>🏪 दुकानदार पोर्टल</Text>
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
