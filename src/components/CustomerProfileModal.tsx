import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Language, pickLang } from '../i18n/translations';
import { pickImageFromGallery } from '../utils/mediaPicker';
import { ApiService } from '../services/api';
import { showAppAlert } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme } from '../theme/ThemeContext';
import { detectLiveGpsLocation } from '../utils/liveLocation';
import { detectAppVariant } from '../config/appVariant';

interface CustomerProfileModalProps {
  visible: boolean;
  user: any;
  onClose: () => void;
  onLoginSuccess: (user: any) => void;
  onLogout: () => void;
  onOpenWorkWithUs: () => void;
  onOpenAuthLanding?: () => void;
  onOpenBookings?: () => void;
  onOpenSupplyCart?: () => void;
  currentLocation?: string;
  onLocationUpdate?: (location: string) => void;
  language?: Language;
  onSelectLanguage?: (lang: Language) => void;
}

export const CustomerProfileModal: React.FC<CustomerProfileModalProps> = ({
  visible,
  user,
  onClose,
  onLoginSuccess,
  onLogout,
  onOpenWorkWithUs,
  onOpenAuthLanding,
  onOpenBookings,
  onOpenSupplyCart,
  currentLocation = 'एमपी नगर, भोपाल • 462011',
  onLocationUpdate,
  language = 'hi',
  onSelectLanguage,
}) => {
  const tr = (hi: string, en: string, hing?: string) => pickLang(language, hi, en, hing);
  const { isDark, toggleTheme, colors: themeColors } = useTheme();
  const { getModalStyles } = useResponsive();
  const { isDialog, overlayStyle, containerStyle } = getModalStyles({ maxWidth: 620 });

  // Account Edit State (Logged-in users can update name, photo, and location anytime)
  const [isEditingAccount, setIsEditingAccount] = useState(false);
  const [editAccountName, setEditAccountName] = useState(user?.name || '');
  const [editAccountLoc, setEditAccountLoc] = useState(user?.location || currentLocation || '');
  const [editAccountAvatar, setEditAccountAvatar] = useState(user?.avatarUrl || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  const [legalModalType, setLegalModalType] = useState<'PRIVACY' | 'TERMS' | 'REFUND' | null>(null);
  const [showSupportModal, setShowSupportModal] = useState<boolean>(false);
  const [supportTickets, setSupportTickets] = useState<any[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);

  const handleOpenSupport = async () => {
    setShowSupportModal(true);
    if (ApiService.getAuthToken()) {
      setIsLoadingTickets(true);
      try {
        const res = await ApiService.getSupportTickets();
        if (res?.success && Array.isArray(res.data)) setSupportTickets(res.data);
      } finally {
        setIsLoadingTickets(false);
      }
    }
  };

  const handleCreateSupportTicket = async () => {
    if (!ticketSubject.trim() || !ticketDesc.trim()) {
      showAppAlert(
        tr('विवरण आवश्यक', 'Details Required', 'Details Zaroori Hain'),
        tr('कृपया समस्या का विषय और विवरण लिखें।', 'Please enter a subject and description.', 'Kripya subject aur vivaran likhein.')
      );
      return;
    }
    const res = await ApiService.createSupportTicket({
      subject: ticketSubject.trim(),
      description: ticketDesc.trim(),
      category: 'GENERAL',
    });
    if (res?.success && res.ticket) {
      setSupportTickets((prev) => [res.ticket, ...prev]);
      setTicketSubject('');
      setTicketDesc('');
      showAppAlert(
        tr('🎫 टिकट दर्ज हुआ', '🎫 Ticket Submitted', '🎫 Ticket Register Ho Gaya'),
        tr('SETU सहायता टीम शीघ्र उत्तर देगी।', 'SETU support team will respond shortly.', 'SETU team jaldi jawab degi.')
      );
    } else {
      showAppAlert(
        tr('लॉगिन आवश्यक', 'Login Required', 'Login Zaroori Hai'),
        res?.error || tr('टिकट दर्ज करने के लिए कृपया पहले लॉगिन करें।', 'Please sign in first to create a support ticket.', 'Ticket ke liye pehle login karein.')
      );
    }
  };

  const handleExportMyData = async () => {
    if (!ApiService.getAuthToken()) {
      showAppAlert(
        tr('लॉगिन आवश्यक', 'Login Required', 'Login Zaroori Hai'),
        tr('डेटा डाउनलोड करने के लिए कृपया लॉगिन करें।', 'Please sign in to export your account data.', 'Data export ke liye pehle login karein.')
      );
      return;
    }
    const res = await ApiService.exportUserData();
    if (!res?.success) {
      showAppAlert(tr('त्रुटि', 'Error', 'Error'), res?.error || tr('डेटा एक्सपोर्ट विफल रहा।', 'Failed to export account data.', 'Data export fail hua.'));
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SETU-Account-Data-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      showAppAlert(
        tr('✅ डेटा तैयार', '✅ Data Ready', '✅ Data Ready'),
        `Bookings: ${res.bookings?.length || 0} • Orders: ${res.supplyOrders?.length || 0}`
      );
    }
  };

  const handleDeleteAccount = () => {
    showAppAlert(
      tr('⚠️ खाता स्थायी रूप से हटाएं?', '⚠️ Delete Account Permanently?', '⚠️ Account Hamesha Ke Liye Hatayein?'),
      tr(
        'क्या आप वाकई अपना SETU खाता हटाना चाहते हैं? आपकी सभी बुकिंग, रिवॉर्ड कॉइन्स और व्यक्तिगत डेटा स्थायी रूप से मिटा दिया जाएगा।',
        'Are you sure you want to delete your SETU account? All your bookings, reward points, and personal data will be permanently wiped.',
        'Kya aap sach me apna SETU account hatana chahte hain? Saara data aur reward points mit jayenge.'
      ),
      [
        { text: tr('रद्द करें', 'Cancel', 'Radd Karein'), style: 'cancel' },
        {
          text: tr('हाँ, खाता हटाएं', 'Yes, Delete', 'Haan, Delete Karein'),
          style: 'destructive',
          onPress: async () => {
            if (ApiService.getAuthToken()) {
              const res = await ApiService.deleteAccount();
              if (res && !res.success) {
                showAppAlert(tr('त्रुटि', 'Error', 'Error'), res.error || tr('खाता हटाने में समस्या आई।', 'Could not delete account.', 'Account delete me problem aayi.'));
                return;
              }
            }
            onLogout();
            showAppAlert(
              tr('✓ खाता हटा दिया गया', '✓ Account Deleted', '✓ Account Delete Ho Gaya'),
              tr('आपका खाता और व्यक्तिगत डेटा सफलतापूर्वक मिटा दिया गया है।', 'Your account and personal data have been completely deleted.', 'Aapka account data delete kar diya gaya hai.')
            );
          },
        },
      ]
    );
  };

  const handleUploadLoggedAvatar = async () => {
    setIsUploadingPhoto(true);
    try {
      const picked = await pickImageFromGallery();
      if (!picked || !picked.base64) {
        return;
      }
      const res = await ApiService.uploadFile(picked.base64, picked.name || 'avatar.jpg', 'avatar', false);
      if (res && res.success) {
        const finalUrl = res.fullUrl || res.url;
        setEditAccountAvatar(finalUrl);
        showAppAlert(
          tr('✅ फोटो अपलोड हुई', '✅ Photo Uploaded', '✅ Photo Upload Ho Gayi'),
          tr('सेव करते ही आपकी नई प्रोफाइल फोटो दिखेगी।', 'Save profile to update your new photo.', 'Save karte hi nayi photo dikhegi.')
        );
      } else {
        showAppAlert(tr('त्रुटि', 'Error', 'Error'), res?.error || tr('फोटो अपलोड विफल रही।', 'Photo upload failed.', 'Photo upload fail hui.'));
      }
    } catch (e: any) {
      showAppAlert(tr('त्रुटि', 'Error', 'Error'), e.message || 'Upload error');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleDetectEditAccountGps = async () => {
    setIsDetectingGps(true);
    const res = await detectLiveGpsLocation();
    setIsDetectingGps(false);
    if (res.ok && res.formattedLocation) {
      setEditAccountLoc(res.formattedLocation);
    } else {
      showAppAlert(tr('GPS लोकेशन', 'GPS Location', 'GPS Location'), res.error || tr('लोकेशन प्राप्त नहीं हो सकी।', 'Could not detect GPS location.', 'Location detect nahi ho saki.'));
    }
  };

  const handleSaveAccountEdits = async () => {
    const cleanName = editAccountName.trim();
    if (cleanName.length < 2) {
      showAppAlert(
        tr('अनिवार्य जानकारी', 'Required', 'Zaroori Jankari'),
        tr('कृपया अपना पूरा नाम (कम से कम 2 अक्षर) दर्ज करें।', 'Please enter your full name (min 2 letters).', 'Kam se kam 2 letters ka naam daalein.')
      );
      return;
    }
    setIsSavingProfile(true);
    try {
      let updatedUser = {
        ...(user || {}),
        name: cleanName,
        location: editAccountLoc.trim() || currentLocation,
        avatarUrl: editAccountAvatar.trim(),
      };
      if (ApiService.getAuthToken()) {
        const res = await ApiService.updateUserProfile({
          name: cleanName,
          location: updatedUser.location,
          avatarUrl: updatedUser.avatarUrl,
        });
        if (res && res.success === false) {
          showAppAlert(tr('अपडेट विफल', 'Update Failed', 'Update Fail'), res.error || tr('प्रोफाइल सेव नहीं हो सकी।', 'Could not save profile.', 'Profile save nahi ho saki.'));
          return;
        }
        if (res && res.user) {
          updatedUser = { ...updatedUser, ...res.user };
        }
      }
      if (onLocationUpdate && updatedUser.location) {
        onLocationUpdate(updatedUser.location);
      }
      onLoginSuccess(updatedUser);
      setIsEditingAccount(false);
      showAppAlert(
        tr('✅ प्रोफाइल अपडेट हुई', '✅ Profile Updated', '✅ Profile Update Ho Gayi'),
        tr('आपकी फोटो, नाम व लोकेशन सफलतापूर्वक सेव हो गए हैं।', 'Your photo, name and location have been saved.', 'Photo, naam aur location save ho gaye.')
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <Modal visible={visible} animationType={isDialog ? 'fade' : 'slide'} transparent={true} onRequestClose={onClose}>
      <View style={[overlayStyle, { backgroundColor: isDialog ? 'rgba(2, 6, 23, 0.80)' : themeColors.surface }]}>
        <View
          style={[
            styles.container,
            containerStyle,
            { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, borderWidth: isDialog ? 1 : 0 },
          ]}
        >
          {legalModalType !== null ? (
            <>
              <View style={[styles.header, { borderBottomColor: themeColors.cardBorder }]}>
                <Text style={[styles.headerTitle, { color: themeColors.text }]}>
                  {legalModalType === 'PRIVACY'
                    ? tr('🔒 गोपनीयता नीति (Privacy Policy)', '🔒 Privacy Policy', '🔒 Privacy Policy')
                    : legalModalType === 'TERMS'
                    ? tr('📜 नियम एवं शर्तें (Terms & Conditions)', '📜 Terms & Conditions', '📜 Terms & Conditions')
                    : tr('🛡️ 100% रिफंड व रद्दीकरण नीति', '🛡️ Refund & Cancellation Policy', '🛡️ Refund Policy')}
                </Text>
                <TouchableOpacity onPress={() => setLegalModalType(null)} style={[styles.closeBtn, { backgroundColor: themeColors.surfaceAlt }]}>
                  <Ionicons name="close" size={22} color={themeColors.text} />
                </TouchableOpacity>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" style={{ paddingVertical: 14 }} showsVerticalScrollIndicator={false}>
                {legalModalType === 'PRIVACY' && (
                  <View style={{ gap: 10 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: themeColors.text }}>
                      {tr('1. सूचना संग्रहण व सुरक्षा', '1. Data Collection & Protection', '1. Data Safety')}
                    </Text>
                    <Text style={{ fontSize: 12, color: themeColors.textMuted, lineHeight: 19 }}>
                      {tr(
                        'SETU केवल आवश्यक जानकारी (जैसे मोबाइल नंबर, स्थान और मरम्मत समस्या की फोटो) एकत्रित करता है ताकि आपको निकटतम कारीगर व हार्डवेयर स्टोर से जोड़ा जा सके। आपका डेटा किसी भी तृतीय पक्ष को विज्ञापनों हेतु नहीं बेचा जाता।',
                        'SETU collects only essential service data (mobile number, site locality, and issue photos) to match verified local tradespeople and stores. We never sell personal data to third-party advertisers.',
                        'SETU sirf zaroori service info leta hai (phone, location, kaam ki photo). Data kabhi ads ke liye becha nahi jata.'
                      )}
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: themeColors.text }}>
                      {tr('2. खाता विलोपन अधिकार (Right to Erasure)', '2. Account Deletion & Portability', '2. Account Delete Rights')}
                    </Text>
                    <Text style={{ fontSize: 12, color: themeColors.textMuted, lineHeight: 19 }}>
                      {tr(
                        'ग्राहक किसी भी समय अकाउंट सेक्शन में "खाता स्थायी रूप से हटाएं" दबाकर अपना पूरा डेटा मिटा सकते हैं या JSON एक्सपोर्ट डाउनलोड कर सकते हैं।',
                        'You can export a full JSON copy or permanently delete your account and personal records anytime from this menu.',
                        'Aap kabhi bhi apna JSON data download kar sakte hain ya account permanently delete kar sakte hain.'
                      )}
                    </Text>
                  </View>
                )}

                {legalModalType === 'TERMS' && (
                  <View style={{ gap: 10 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: themeColors.text }}>
                      {tr('1. मध्यस्थता व एस्क्रो गारंटी', '1. Platform Escrow Guarantee', '1. Escrow Security')}
                    </Text>
                    <Text style={{ fontSize: 12, color: themeColors.textMuted, lineHeight: 19 }}>
                      {tr(
                        'SETU ग्राहकों और सत्यापित कारीगरों/ठेकेदारों/दुकानदारों के बीच एक पारदर्शी सेतु है। एस्क्रो बुकिंग में काम पूरा होने और OTP सत्यापन तक भुगतान सुरक्षित रहता है।',
                        'SETU connects customers with KYC-verified pros and material stores. Escrow bookings protect funds until satisfactory completion with customer OTP verification.',
                        'SETU customers aur KYC-verified pros ko jodta hai. Escrow payment kaam poora hone tak surakshit rehta hai.'
                      )}
                    </Text>
                  </View>
                )}

                {legalModalType === 'REFUND' && (
                  <View style={{ gap: 10 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: themeColors.text }}>
                      {tr('1. 100% रिफंड व शून्य रद्दीकरण शुल्क', '1. 100% Refund & Zero Cancellation Fee', '1. 100% Escrow Money-Back')}
                    </Text>
                    <Text style={{ fontSize: 12, color: themeColors.textMuted, lineHeight: 19 }}>
                      {tr(
                        'यदि तय समय पर कारीगर नहीं पहुंचता या काम शुरू होने से पहले बुकिंग रद्द की जाती है, तो आपका अग्रिम एस्क्रो भुगतान शून्य पेनल्टी के साथ 100% वापस होता है।',
                        'If a pro misses the scheduled window or you cancel before work starts, advance escrow funds are refunded 100% with ₹0 cancellation fee.',
                        'Agar pro samay par na aaye ya kaam shuru hone se pehle cancel karein toh 100% escrow refund milta hai.'
                      )}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: themeColors.goldCta, marginTop: 20 }]}
                  onPress={() => setLegalModalType(null)}
                >
                  <Text style={[styles.primaryBtnText, { color: themeColors.goldCtaText }]}>
                    {tr('समझ गया (वापस जाएं)', 'Back to Account', 'Samajh Gaya (Wapas)')}
                  </Text>
                </TouchableOpacity>
                <View style={{ height: 20 }} />
              </ScrollView>
            </>
          ) : (
            <>
              {/* Header */}
              <View style={[styles.header, { borderBottomColor: themeColors.cardBorder }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={styles.logoBadge}>
                    <Text style={styles.logoBadgeText}>सेतु</Text>
                  </View>
                  <Text style={[styles.headerTitle, { color: themeColors.text }]}>
                    {user
                      ? tr('मेरा SETU खाता', 'My SETU Account', 'Mera SETU Account')
                      : tr('मेरा खाता व सेटिंग्स', 'Account & Preferences', 'Account aur Settings')}
                  </Text>
                </View>
                <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: themeColors.surfaceAlt }]} accessibilityLabel="Close Account">
                  <MaterialIcons name="close" size={22} color={themeColors.text} />
                </TouchableOpacity>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" style={styles.body} showsVerticalScrollIndicator={false}>
                {user ? (
                  <View>
                    {/* Logged-In Profile Card */}
                    <View style={[styles.userCard, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder, borderWidth: 1 }]}>
                      {user.avatarUrl ? (
                        <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
                      ) : (
                        <View style={styles.avatarCircle}>
                          <Text style={styles.avatarLetter}>{(user.name || 'S').trim().charAt(0).toUpperCase()}</Text>
                        </View>
                      )}
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.userName, { color: themeColors.text }]}>{user.name}</Text>
                        {!!user.phone && <Text style={[styles.userPhone, { color: themeColors.textMuted }]}>📞 +91 {user.phone}</Text>}
                        <Text style={[styles.userSetuId, { color: themeColors.textMuted }]}>ID: {user.setuId}</Text>
                        <Text style={[styles.userLocationBadge, { color: themeColors.trustBlue }]}>📍 {user.location || currentLocation}</Text>
                      </View>
                      <TouchableOpacity
                        style={{
                          backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#EFF6FF',
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 8,
                        }}
                        onPress={() => {
                          setEditAccountName(user.name || '');
                          setEditAccountLoc(user.location || currentLocation || '');
                          setEditAccountAvatar(user.avatarUrl || '');
                          setIsEditingAccount(!isEditingAccount);
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>
                          {isEditingAccount ? tr('बंद करें', 'Close', 'Band') : tr('एडिट ✎', 'Edit ✎', 'Edit ✎')}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {isEditingAccount && (
                      <View
                        style={[
                          styles.inputBox,
                          { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder, marginBottom: 12 },
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue, marginBottom: 8 }}>
                          ✏️ {tr('अपनी प्रोफाइल जानकारी, फोटो व लोकेशन अपडेट करें', 'Update Profile, Photo & Location', 'Profile aur Location Update Karein')}
                        </Text>

                        <View style={styles.uploadRow}>
                          <TouchableOpacity style={styles.photoUploadBtn} onPress={handleUploadLoggedAvatar} disabled={isUploadingPhoto}>
                            <Ionicons name="camera" size={16} color="#4F46E5" />
                            <Text style={styles.photoUploadBtnText}>
                              {editAccountAvatar ? tr('✓ फोटो बदलें', '✓ Change Photo', '✓ Photo Badlein') : tr('📷 फोटो चुनें', '📷 Upload Photo', '📷 Photo Chunein')}
                            </Text>
                          </TouchableOpacity>
                          {isUploadingPhoto ? (
                            <ActivityIndicator size="small" color="#4F46E5" />
                          ) : editAccountAvatar ? (
                            <Image source={{ uri: editAccountAvatar }} style={styles.thumbnailPreview} />
                          ) : null}
                        </View>

                        <Text style={[styles.inputLabel, { color: themeColors.text }]}>{tr('पूरा नाम:', 'Full Name:', 'Poora Naam:')}</Text>
                        <TextInput
                          style={[styles.textInput, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          value={editAccountName}
                          onChangeText={setEditAccountName}
                          placeholder={tr('आपका पूरा नाम', 'Your full name', 'Aapka poora naam')}
                          placeholderTextColor={themeColors.textMuted}
                        />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                          <Text style={[styles.inputLabel, { color: themeColors.text }]}>{tr('पता / शहर लोकेशन:', 'City & Locality:', 'Location:')}</Text>
                          <TouchableOpacity onPress={handleDetectEditAccountGps} disabled={isDetectingGps}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>
                              {isDetectingGps ? tr('GPS जांच...', 'Detecting...', 'GPS check...') : tr('📍 लाइव GPS से भरें', '📍 Use Live GPS', '📍 GPS Se Bharein')}
                            </Text>
                          </TouchableOpacity>
                        </View>
                        <TextInput
                          style={[styles.textInput, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
                          value={editAccountLoc}
                          onChangeText={setEditAccountLoc}
                          placeholder={tr('शहर, इलाका व पिनकोड', 'City, locality & pincode', 'City, area aur pincode')}
                          placeholderTextColor={themeColors.textMuted}
                        />

                        <TouchableOpacity
                          style={[styles.primaryBtn, { backgroundColor: themeColors.goldCta, marginTop: 8 }]}
                          onPress={handleSaveAccountEdits}
                          disabled={isSavingProfile}
                        >
                          {isSavingProfile ? (
                            <ActivityIndicator size="small" color={themeColors.goldCtaText} />
                          ) : (
                            <Text style={[styles.primaryBtnText, { color: themeColors.goldCtaText }]}>
                              {tr('प्रोफाइल सेव करें ✓', 'Save Profile ✓', 'Profile Save Karein ✓')}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* SETU Rewards Card */}
                    <View
                      style={[
                        styles.pointsCard,
                        {
                          backgroundColor: isDark ? 'rgba(234, 179, 8, 0.14)' : '#FFFBEB',
                          borderColor: isDark ? 'rgba(250, 204, 21, 0.35)' : '#FDE68A',
                        },
                      ]}
                    >
                      <View style={styles.pointsTopRow}>
                        <View style={styles.coinBadge}>
                          <Ionicons name="cash-outline" size={18} color="#D97706" />
                          <Text style={[styles.coinCount, { color: isDark ? '#FACC15' : '#B45309' }]}>
                            {user.rewardPoints ?? 250} {tr('कॉइन्स', 'Coins', 'Coins')}
                          </Text>
                        </View>
                        <Text style={[styles.coinWorth, { color: isDark ? '#FDE047' : '#92400E' }]}>
                          {tr(`मूल्य: ₹${user.rewardPoints ?? 250} की छूट`, `Value: ₹${user.rewardPoints ?? 250} Off`, `Value: ₹${user.rewardPoints ?? 250} Off`)}
                        </Text>
                      </View>
                      <Text style={[styles.pointsDesc, { color: isDark ? '#FEF08A' : '#92400E' }]}>
                        {tr(
                          'यह आपके SETU रिवॉर्ड कॉइन्स हैं। अगली बार किसी भी कारीगर या सामान की बुकिंग पर सीधे छूट पाएं!',
                          'Redeem your SETU Reward Coins for instant cash discounts on labor & material bookings.',
                          'Agli booking par SETU coins se sidha discount paayein!'
                        )}
                      </Text>
                    </View>
                  </View>
                ) : (
                  /* CLEAN GUEST CARD: Redirects cleanly to primary AuthLandingScreen */
                  <View
                    style={[
                      styles.guestSignInCard,
                      {
                        backgroundColor: themeColors.surfaceAlt,
                        borderColor: themeColors.cardBorder,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                      <View style={styles.avatarCircle}>
                        <Ionicons name="person-outline" size={22} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.userName, { color: themeColors.text }]}>
                          {tr('आप गेस्ट के रूप में देख रहे हैं', 'Browsing as Guest', 'Aap Guest Mode Me Hain')}
                        </Text>
                        <Text style={{ fontSize: 12, color: themeColors.textMuted, marginTop: 2 }}>
                          {tr(
                            'बुकिंग ट्रैक करने, कोटेशन सेव करने और रिवॉर्ड्स के लिए साइन-इन करें।',
                            'Sign in to track bookings, save quotations, and manage partner accounts.',
                            'Booking track karne aur quotes save karne ke liye Sign In karein.'
                          )}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: themeColors.goldCta }]}
                      onPress={() => {
                        onClose();
                        if (onOpenAuthLanding) onOpenAuthLanding();
                        else onLogout();
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={[styles.primaryBtnText, { color: themeColors.goldCtaText }]}>
                        {tr('🔑 साइन-इन / नया खाता बनाएं', '🔑 Sign In / Create Account', '🔑 Sign In / Account Banayein')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Unified Account & Legal Menu (Visible in both Guest Mobile & Logged-in Modes) */}
                <View style={[styles.menuBox, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
                  {user && (
                    <TouchableOpacity
                      style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]}
                      onPress={() => {
                        onClose();
                        if (onOpenBookings) {
                          onOpenBookings();
                        }
                      }}
                    >
                      <Ionicons name="receipt-outline" size={20} color={themeColors.trustBlue} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.menuItemText, { color: themeColors.text }]}>
                          {tr('मेरी बुकिंग्स & ऑर्डर हिस्ट्री', 'My Bookings & Orders', 'Meri Bookings & Orders')}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                    </TouchableOpacity>
                  )}

                  {onOpenSupplyCart && (
                    <TouchableOpacity
                      style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]}
                      onPress={() => {
                        onClose();
                        onOpenSupplyCart();
                      }}
                    >
                      <Ionicons name="cart-outline" size={20} color="#0D9488" />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.menuItemText, { color: themeColors.text }]}>
                          {tr('सामग्री कोटेशन कार्ट & स्टोर ऑर्डर', 'Supply Quote Cart & Store Orders', 'Supply Cart & Store Orders')}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]} onPress={handleOpenSupport}>
                    <Ionicons name="help-buoy-outline" size={20} color="#7C3AED" />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                        {tr('सहायता व शिकायत टिकट (Support Desk)', 'Help & Support Tickets', 'Help & Support Tickets')}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                  </TouchableOpacity>

                  {user && (
                    <TouchableOpacity style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]} onPress={handleExportMyData}>
                      <Ionicons name="download-outline" size={20} color={themeColors.trustBlue} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.menuItemText, { color: themeColors.text }]}>
                          {tr('मेरा अकाउंट डेटा एक्सपोर्ट करें (JSON)', 'Export My Account Data (JSON)', 'Export My Account Data')}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                    </TouchableOpacity>
                  )}

                  {onSelectLanguage && (
                    <View style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder, flexDirection: 'column', alignItems: 'flex-start', gap: 8 }]}>
                      <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                        {tr('🌐 ऐप की भाषा (Language)', '🌐 App Language', '🌐 App Language')}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
                        {(
                          [
                            { id: 'hi' as const, label: 'हिन्दी' },
                            { id: 'en' as const, label: 'English' },
                            { id: 'hinglish' as const, label: 'Hinglish' },
                          ]
                        ).map((lOpt) => (
                          <TouchableOpacity
                            key={lOpt.id}
                            style={{
                              flex: 1,
                              minHeight: 38,
                              justifyContent: 'center',
                              borderRadius: 10,
                              alignItems: 'center',
                              backgroundColor: language === lOpt.id ? '#2563EB' : themeColors.surfaceAlt,
                              borderWidth: 1,
                              borderColor: language === lOpt.id ? '#2563EB' : themeColors.cardBorder,
                            }}
                            onPress={() => onSelectLanguage(lOpt.id)}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: language === lOpt.id ? '#FFFFFF' : themeColors.text }}>
                              {lOpt.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}

                  <TouchableOpacity style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]} onPress={toggleTheme}>
                    <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color="#EA580C" />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                        {isDark
                          ? tr('☀️ लाइट मोड चालू करें', '☀️ Switch to Light Mode', '☀️ Light Mode Lagayein')
                          : tr('🌙 डार्क मोड चालू करें', '🌙 Switch to Dark Mode', '🌙 Dark Mode Lagayein')}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                  </TouchableOpacity>

                  {detectAppVariant() !== 'customer' && (
                    <TouchableOpacity
                      style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]}
                      onPress={() => {
                        onClose();
                        onOpenWorkWithUs();
                      }}
                    >
                      <MaterialIcons name="work-outline" size={20} color="#EA580C" />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                          {tr('हमारे साथ काम करें (पार्टनर बनें)', 'Work With Us (Become a Partner)', 'Partner Banein / Kaam Paayein')}
                        </Text>
                        <Text style={[styles.menuItemSub, { color: themeColors.textMuted }]}>
                          {tr('कारीगर, कंपनी या सप्लायर पोर्टल', 'Karigar, Turnkey Agency or Store Portal', 'Karigar, Contractor ya Store')}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]} onPress={() => setLegalModalType('PRIVACY')}>
                    <MaterialIcons name="privacy-tip" size={20} color="#4F46E5" />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                        {tr('गोपनीयता नीति (Privacy Policy)', 'Privacy Policy', 'Privacy Policy')}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                  </TouchableOpacity>

                  <TouchableOpacity style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]} onPress={() => setLegalModalType('TERMS')}>
                    <MaterialIcons name="description" size={20} color="#0D9488" />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                        {tr('नियम एवं शर्तें (Terms & Conditions)', 'Terms & Conditions', 'Terms & Conditions')}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                  </TouchableOpacity>

                  <TouchableOpacity style={[styles.menuItem, { borderBottomColor: themeColors.cardBorder }]} onPress={() => setLegalModalType('REFUND')}>
                    <MaterialIcons name="replay" size={20} color="#D97706" />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                        {tr('रिफंड व रद्दीकरण नीति (Refund Policy)', 'Refund & Cancellation Policy', 'Refund & Cancellation Policy')}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.menuItem, { borderBottomColor: user ? themeColors.cardBorder : 'transparent' }]}
                    onPress={() => {
                      onClose();
                      if (typeof window !== 'undefined') window.location.hash = '#/admin';
                    }}
                  >
                    <Ionicons name="shield-checkmark" size={20} color={themeColors.textMuted} />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={[styles.menuItemTextBold, { color: themeColors.text }]}>
                        {tr('प्रतिबंधित एडमिन साइन-इन', 'Restricted Admin Sign-In', 'Restricted Admin Sign-In')}
                      </Text>
                      <Text style={[styles.menuItemSub, { color: themeColors.textMuted }]}>
                        {tr('एडमिन कंसोल व कैटेगरी कंट्रोल', 'Admin Console & Category Control', 'Admin Console')}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={20} color={themeColors.textMuted} />
                  </TouchableOpacity>

                  {user && (
                    <TouchableOpacity style={[styles.menuItem, { borderBottomWidth: 0 }]} onPress={handleDeleteAccount}>
                      <MaterialIcons name="delete-forever" size={20} color={themeColors.danger} />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={[styles.menuItemTextBold, { color: themeColors.danger }]}>
                          {tr('खाता स्थायी रूप से हटाएं (Delete Account)', 'Delete Account Permanently', 'Account Hamesha Ke Liye Hatayein')}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={20} color={themeColors.danger} />
                    </TouchableOpacity>
                  )}
                </View>

                {user && (
                  <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
                    <Text style={styles.logoutBtnText}>
                      {tr('लॉगआउट करें', 'Log Out', 'Log Out')}
                    </Text>
                  </TouchableOpacity>
                )}

                <View style={{ height: 24 }} />
              </ScrollView>
            </>
          )}

          {showSupportModal && (
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: 'rgba(15,23,42,0.72)', justifyContent: 'center', padding: 16, zIndex: 60 },
              ]}
            >
              <View style={{ backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder, borderWidth: 1, borderRadius: 16, padding: 14, maxHeight: '85%' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: themeColors.text }}>
                    🎫 {tr('सहायता व शिकायत टिकट', 'SETU Support Tickets', 'Support Tickets')}
                  </Text>
                  <TouchableOpacity onPress={() => setShowSupportModal(false)}>
                    <MaterialIcons name="close" size={22} color={themeColors.text} />
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={{ borderWidth: 1, borderColor: themeColors.inputBorder, backgroundColor: themeColors.inputBg, borderRadius: 8, padding: 10, marginBottom: 8, fontSize: 13, color: themeColors.text }}
                  value={ticketSubject}
                  onChangeText={setTicketSubject}
                  placeholder={tr('विषय (जैसे: भुगतान / बुकिंग सहायता)', 'Subject', 'Subject')}
                  placeholderTextColor={themeColors.textMuted}
                />
                <TextInput
                  style={{ borderWidth: 1, borderColor: themeColors.inputBorder, backgroundColor: themeColors.inputBg, borderRadius: 8, padding: 10, marginBottom: 10, minHeight: 68, fontSize: 13, color: themeColors.text }}
                  value={ticketDesc}
                  onChangeText={setTicketDesc}
                  multiline
                  placeholder={tr('अपनी समस्या विस्तार से लिखें...', 'Describe your issue...', 'Apni samasya likhein...')}
                  placeholderTextColor={themeColors.textMuted}
                />
                <TouchableOpacity
                  style={{ backgroundColor: themeColors.goldCta, borderRadius: 10, paddingVertical: 12, minHeight: 46, justifyContent: 'center', alignItems: 'center', marginBottom: 10 }}
                  onPress={handleCreateSupportTicket}
                >
                  <Text style={{ color: themeColors.goldCtaText, fontWeight: '900', fontSize: 14 }}>
                    {tr('नया टिकट भेजें', 'Submit Ticket', 'Ticket Bhejein')}
                  </Text>
                </TouchableOpacity>
                <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 220 }}>
                  {isLoadingTickets ? (
                    <ActivityIndicator color={themeColors.trustBlue} />
                  ) : supportTickets.length === 0 ? (
                    <Text style={{ fontSize: 12, color: themeColors.textMuted, textAlign: 'center', paddingVertical: 12 }}>
                      {tr('कोई सक्रिय टिकट नहीं है।', 'No tickets submitted yet.', 'Abhi koi ticket nahi hai.')}
                    </Text>
                  ) : (
                    supportTickets.map((t) => (
                      <View key={t.id || t.customId} style={{ backgroundColor: themeColors.surfaceAlt, borderWidth: 1, borderColor: themeColors.cardBorder, borderRadius: 8, padding: 10, marginBottom: 6 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontWeight: '800', fontSize: 12, color: themeColors.text }}>{t.subject}</Text>
                          <Text style={{ fontSize: 12, fontWeight: '800', color: themeColors.trustBlue }}>{t.status}</Text>
                        </View>
                        <Text style={{ fontSize: 12, color: themeColors.textMuted, marginTop: 3 }}>{t.description}</Text>
                        {!!t.adminNotes && <Text style={{ fontSize: 12, color: themeColors.verified, marginTop: 4 }}>Admin: {t.adminNotes}</Text>}
                      </View>
                    ))
                  )}
                </ScrollView>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  logoBadge: {
    backgroundColor: '#111827',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  logoBadgeText: {
    color: '#FACC15',
    fontWeight: '600',
    fontSize: 13,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 10,
  },
  body: {
    paddingTop: 14,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
  },
  guestSignInCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#EAB308',
  },
  avatarLetter: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  userName: {
    fontSize: 15,
    fontWeight: '800',
  },
  userPhone: {
    fontSize: 12,
    marginTop: 2,
  },
  userSetuId: {
    fontSize: 12,
    marginTop: 1,
  },
  userLocationBadge: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },
  pointsCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    marginBottom: 14,
  },
  pointsTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  coinCount: {
    fontSize: 16,
    fontWeight: '900',
  },
  coinWorth: {
    fontSize: 12,
    fontWeight: '700',
  },
  pointsDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  menuBox: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    minHeight: 48,
    borderBottomWidth: 1,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: '600',
  },
  menuItemTextBold: {
    fontSize: 14,
    fontWeight: '800',
  },
  menuItemSub: {
    fontSize: 12,
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: '#FEE2E2',
    padding: 13,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  logoutBtnText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 14,
  },
  inputBox: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  photoUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  photoUploadBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4F46E5',
  },
  thumbnailPreview: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
