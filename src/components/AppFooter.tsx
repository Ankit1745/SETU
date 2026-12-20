import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Language } from '../i18n/translations';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { PortalDialogBackdrop } from './FullPageOverlay';
import { SetuIcon } from './SetuIcon';
import { useTheme } from '../theme/ThemeContext';

type PolicyTopicKey = 'about' | 'support' | 'terms' | 'privacy' | 'refunds' | 'grievance';

interface AppFooterProps {
  language: Language;
  onOpenWorkWithUs: () => void;
  onOpenRates?: () => void;
}

const POLICY_DOCS: Record<
  PolicyTopicKey,
  {
    title: Record<Language, string>;
    body: Record<Language, string>;
  }
> = {
  about: {
    title: {
      hi: 'SETU के बारे में (About SETU)',
      en: 'About SETU',
      hinglish: 'SETU ke Baare Me',
    },
    body: {
      hi: 'SETU एक खुला और पारदर्शी कारीगर, टर्नकी कॉन्ट्रैक्टर व निर्माण सामग्री नेटवर्क है।\n\n• कारीगर अपनी दिहाड़ी और ठेका दरें खुद तय करते हैं।\n• सप्लायर अपनी वास्तविक विक्रय दर और स्टॉक दिखाते हैं।\n• AI अनुमान केवल सहायक प्रीव्यू हैं — पक्की बुकिंग व दर बदलाव दोनों पक्षों की मंजूरी के बाद ही लॉक होते हैं।',
      en: 'SETU is an open, transparent network connecting homeowners with skilled artisans, turnkey project contractors, and local material suppliers.\n\n• Professionals set their own rates; suppliers set their own prices.\n• AI estimates are provisional guidance; confirmed quotes change only with mutual approval.',
      hinglish: 'SETU ek transparent platform hai jo aapko verified karigar, A-to-Z turnkey thekedar aur local material suppliers se jodta hai.\n\n• Karigar apni rates aur dukaandar apni prices khud set karte hain.\n• AI estimate sirf guidance hai — final quote dono pakshon ki manzuri se lock hota hai.',
    },
  },
  support: {
    title: {
      hi: 'ग्राहक व पार्टनर सहायता (Support)',
      en: 'Customer & Partner Support',
      hinglish: 'Customer & Partner Support',
    },
    body: {
      hi: 'हेल्पडेस्क समय: सोमवार से रविवार, सुबह 9:00 से रात 8:00 (IST)\nईमेल: support@setu-karigar.in\nशिकायत/विवाद सहायता: बुकिंग कार्ड या प्रोफाइल से टिकट दर्ज करें। कृपया भुगतान/OTP से जुड़ी रसीद संभाल कर रखें।',
      en: 'Helpdesk Hours: Mon–Sun, 9:00 AM – 8:00 PM IST\nEmail: support@setu-karigar.in\nFor booking disputes or reschedules, reference your SETU Booking ID.',
      hinglish: 'Helpdesk Timings: Mon–Sun, 9 AM – 8 PM IST\nEmail: support@setu-karigar.in\nKisi bhi booking ya dispute ke liye apna SETU Booking ID saath rakhein.',
    },
  },
  terms: {
    title: {
      hi: 'सेवा नियम व शर्तें (Terms of Use)',
      en: 'Terms of Use',
      hinglish: 'Terms & Conditions',
    },
    body: {
      hi: '1. प्लेटफॉर्म भूमिका: SETU बुकिंग प्रबंधन, पारदर्शी कोटेशन रिकॉर्ड और OTP कार्य पूर्णता सत्यापन प्रदान करता है।\n2. दरें व परिवर्तन: कोई भी अतिरिक्त कार्य या मूल्य संशोधन लिखित/डिजिटल रिवीजन और ग्राहक की स्वीकृति के बिना मान्य नहीं होगा।\n3. सुरक्षा: कार्य शुरू करने से पहले साइट और विद्युत सुरक्षा सुनिश्चित करें।',
      en: '1. Role: SETU facilitates structured booking workflows, quote revisions, and OTP completion verification.\n2. Quote Integrity: Revisions require explicit consent from both customer and contractor.\n3. Authenticity: Misrepresentation of rates, fake reviews, or off-platform OTP sharing is prohibited.',
      hinglish: '1. SETU quotation tracking aur OTP work verification provide karta hai.\n2. Accepted quote bina customer approval ke change nahi hoga.\n3. Nakli rating, fake invoice ya OTP bypass allowed nahi hai.',
    },
  },
  privacy: {
    title: {
      hi: 'गोपनीयता नीति (Privacy Policy)',
      en: 'Privacy Policy',
      hinglish: 'Privacy Policy',
    },
    body: {
      hi: '• आपके साइट फोटो, KYC दस्तावेज़ और पते निजी रूप से सुरक्षित रखे जाते हैं।\n• ग्राहक की संपर्क जानकारी केवल संबंधित बुक किए गए पार्टनर के साथ कार्य निष्पादन हेतु साझा होती है।\n• ऑफलाइन ड्राफ्ट किसी सार्वजनिक साझा कैश में नहीं डाले जाते।',
      en: '• Room photos, identity documents, and site addresses are stored privately with role-based access control.\n• Personal contact details are scoped to matched booking participants.\n• You may request account or private photo deletion from Account Settings.',
      hinglish: '• Aapki room photos, address aur KYC documents private access control me rehte hain.\n• Contact details sirf aapki active booking ke karigar ke saath hi share hoti hain.',
    },
  },
  refunds: {
    title: {
      hi: 'रद्दीकरण व रिफंड नीति (Cancellation & Refunds)',
      en: 'Cancellation & Refund Policy',
      hinglish: 'Cancellation & Refund Policy',
    },
    body: {
      hi: '• कोटेशन अनुरोध (Unconfirmed) पर कोई शुल्क नहीं लगता और आप कभी भी रद्द कर सकते हैं।\n• कैश / विज़िट भुगतान पर आज देय अग्रिम ₹0 होता है।\n• ऑनलाइन टोकन केवल सत्यापित भुगतान कन्फर्मेशन के बाद लागू होता है; कार्य प्रारंभ से पूर्व रद्दीकरण या विवाद समाधान निर्णय पर रिफंड स्थिति अलग से ट्रैक होती है।',
      en: '• Unconfirmed quotation requests carry zero fee and may be withdrawn anytime.\n• Cash bookings have ₹0 advance token.\n• Verified escrow tokens are held against OTP completion; cancellations before work starts or dispute resolutions track refund status separately.',
      hinglish: '• Unconfirmed quotation request par koi charge nahi lagta.\n• Cash bookings me advance token ₹0 rehta hai.\n• Verified escrow token ka refund status alag se track hota hai.',
    },
  },
  grievance: {
    title: {
      hi: 'शिकायत निवारण अधिकारी (Grievance Desk)',
      en: 'Grievance Redressal Officer',
      hinglish: 'Grievance Redressal Desk',
    },
    body: {
      hi: 'नामित अधिकारी: शिकायत निवारण प्रकोष्ठ, SETU ऑपरेशंस (भोपाल, म.प्र.)\nसंपर्क ईमेल: grievance@setu-karigar.in\nप्राथमिकता समय: 24 घंटे में पावती एवं 5 कार्य दिवसों में समाधान प्रयास।',
      en: 'Designated Officer: SETU Grievance Redressal Desk, Bhopal (MP)\nEmail: grievance@setu-karigar.in\nResponse SLA: Acknowledgement within 24 hours; resolution within 5 business days.',
      hinglish: 'Officer: SETU Grievance Desk, Bhopal (MP)\nEmail: grievance@setu-karigar.in\n24 ghante me response aur 5 business days me resolution target.',
    },
  },
};

export const AppFooter: React.FC<AppFooterProps> = ({
  language,
  onOpenWorkWithUs,
  onOpenRates,
}) => {
  const { isTabletOrDesktop, isMobile } = useResponsive();
  const { colors, isDark } = useTheme();
  const [activeDoc, setActiveDoc] = useState<PolicyTopicKey | null>(null);

  useEffect(() => {
    if (activeDoc) {
      return pushBackHandler('footer_policy', () => {
        setActiveDoc(null);
        return true;
      });
    }
  }, [activeDoc]);

  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;

  // Compact legal bar on mobile; full 3-column footer on tablet/desktop
  if (!isTabletOrDesktop) {
    return (
      <View style={styles.mobileFooterWrap}>
        <View style={styles.mobileFooterLinksRow}>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('about')}>
            <Text style={[styles.mobileLinkTxt, { color: isDark ? '#94A3B8' : '#475569' }]}>{tr('हमारे बारे में', 'About', 'About')}</Text>
          </TouchableOpacity>
          <Text style={styles.mobileDot}>•</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('terms')}>
            <Text style={[styles.mobileLinkTxt, { color: isDark ? '#94A3B8' : '#475569' }]}>{tr('शर्तें', 'Terms', 'Terms')}</Text>
          </TouchableOpacity>
          <Text style={styles.mobileDot}>•</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('privacy')}>
            <Text style={[styles.mobileLinkTxt, { color: isDark ? '#94A3B8' : '#475569' }]}>{tr('गोपनीयता', 'Privacy', 'Privacy')}</Text>
          </TouchableOpacity>
          <Text style={styles.mobileDot}>•</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('grievance')}>
            <Text style={[styles.mobileLinkTxt, { color: isDark ? '#94A3B8' : '#475569' }]}>{tr('शिकायत', 'Grievance', 'Grievance')}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.mobileCopyText}>
          © {new Date().getFullYear()} SETU India • support@setu-karigar.in
        </Text>
        <PortalDialogBackdrop
          visible={Boolean(activeDoc)}
          onClose={() => setActiveDoc(null)}
          maxWidth={520}
        >
          <View style={[styles.policyModalCard, { backgroundColor: colors.surface }]}>
            <View style={[styles.policyHeader, { borderBottomColor: colors.cardBorder }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <SetuIcon name="file-text" size={18} color={colors.trustBlue} />
                <Text style={[styles.policyTitle, { color: colors.text }]}>
                  {activeDoc ? POLICY_DOCS[activeDoc].title[language] : ''}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setActiveDoc(null)}
                style={[styles.policyCloseBtn, { backgroundColor: colors.surfaceAlt }]}
                accessibilityLabel="Close dialog"
              >
                <SetuIcon name="x" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: 16, maxHeight: 420 }}>
              <Text style={[styles.policyBody, { color: colors.textSecondary }]}>
                {activeDoc ? POLICY_DOCS[activeDoc].body[language] : ''}
              </Text>
            </ScrollView>
          </View>
        </PortalDialogBackdrop>
      </View>
    );
  }

  return (
    <View style={[styles.footerWrap, isMobile && styles.footerWrapMobile]}>
      <View style={[styles.footerInner, isTabletOrDesktop && styles.footerGrid]}>
        <View style={[styles.col, isTabletOrDesktop && { flex: 1.4 }]}>
          <Text style={styles.brandHead}>{tr('SETU • सेतु नेटवर्क', 'SETU • India Network', 'SETU • India Network')}</Text>
          <Text style={styles.brandDesc}>
            {tr(
              'सत्यापित कारीगर, ए-टू-जेड टर्नकी ठेकेदार और थोक निर्माण सामग्री सप्लायर्स का पारदर्शी भारतीय बाज़ार।',
              'Transparent Indian marketplace for verified artisans, A-to-Z turnkey contractors, and local material suppliers.',
              'Verified karigar, A-to-Z turnkey thekedar aur local material suppliers ka transparent marketplace.'
            )}
          </Text>
        </View>

        <View style={[styles.col, isTabletOrDesktop && { flex: 1 }]}>
          <Text style={styles.colHead}>{tr('प्लेटफॉर्म', 'Platform', 'Platform')}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('about')} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>{tr('हमारे बारे में', 'About SETU', 'About SETU')}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={onOpenWorkWithUs} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>{tr('पार्टनर बनें (Work With Us)', 'Become a Partner', 'Partner Banein')}</Text>
          </TouchableOpacity>
          {onOpenRates && (
            <TouchableOpacity accessibilityRole="button" onPress={onOpenRates} style={styles.linkBtn}>
              <Text style={styles.linkTxt}>{tr('मानक रेट सर्वेक्षण', 'Market Rate Index', 'Market Rate Index')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('support')} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>{tr('सहायता केंद्र (Support)', 'Support & Help', 'Support & Help')}</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.col, isTabletOrDesktop && { flex: 1 }]}>
          <Text style={styles.colHead}>{tr('नीतियाँ व शिकायत', 'Policies & Legal', 'Policies & Legal')}</Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('terms')} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>{tr('नियम व शर्तें', 'Terms of Use', 'Terms of Use')}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('privacy')} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>{tr('गोपनीयता नीति', 'Privacy Policy', 'Privacy Policy')}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('refunds')} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>{tr('रद्दीकरण व रिफंड', 'Cancellation & Refunds', 'Cancellation & Refunds')}</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={() => setActiveDoc('grievance')} style={styles.linkBtn}>
            <Text style={styles.linkTxt}>{tr('शिकायत अधिकारी', 'Grievance Contact', 'Grievance Contact')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.bottomCopy}>
        <Text style={styles.copyText}>
          © {new Date().getFullYear()} SETU India • support@setu-karigar.in • grievance@setu-karigar.in
        </Text>
      </View>

      <PortalDialogBackdrop
        visible={Boolean(activeDoc)}
        onClose={() => setActiveDoc(null)}
        maxWidth={520}
      >
        <View style={[styles.policyModalCard, { backgroundColor: colors.surface }]}>
          <View style={[styles.policyHeader, { borderBottomColor: colors.cardBorder }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <SetuIcon name="file-text" size={18} color={colors.trustBlue} />
              <Text style={[styles.policyTitle, { color: colors.text }]}>
                {activeDoc ? POLICY_DOCS[activeDoc].title[language] : ''}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setActiveDoc(null)}
              style={[styles.policyCloseBtn, { backgroundColor: colors.surfaceAlt }]}
              accessibilityLabel="Close dialog"
            >
              <SetuIcon name="x" size={18} color={colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ padding: 16, maxHeight: 420 }}>
            <Text style={[styles.policyBody, { color: colors.textSecondary }]}>
              {activeDoc ? POLICY_DOCS[activeDoc].body[language] : ''}
            </Text>
          </ScrollView>
        </View>
      </PortalDialogBackdrop>
    </View>
  );
};

const styles = StyleSheet.create({
  footerWrap: {
    marginTop: 28,
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  footerWrapMobile: {
    marginBottom: 88,
    paddingBottom: 22,
  },
  mobileFooterWrap: {
    marginTop: 22,
    marginBottom: 84,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148,163,184,0.22)',
    alignItems: 'center',
    gap: 6,
  },
  mobileFooterLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mobileLinkTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  mobileDot: {
    fontSize: 12,
    color: '#94A3B8',
  },
  mobileCopyText: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
  },
  footerInner: {
    gap: 20,
  },
  footerGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  col: {
    width: '100%',
    gap: 8,
    marginBottom: 12,
  },
  brandHead: {
    color: '#FBBF24',
    fontSize: 15,
    fontWeight: '900',
  },
  brandDesc: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  colHead: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 2,
  },
  linkBtn: {
    paddingVertical: 5,
    minHeight: 32,
    justifyContent: 'center',
  },
  linkTxt: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '600',
  },
  bottomCopy: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
  },
  copyText: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
  },
  policyModalCard: {
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  policyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  policyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  policyCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  policyBody: {
    fontSize: 14,
    lineHeight: 22,
    color: '#334155',
  },
});
