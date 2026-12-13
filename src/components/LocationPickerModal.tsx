import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Platform,
  Pressable,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { detectLiveGpsLocation } from '../utils/liveLocation';
import { showAppAlert } from '../utils/appAlert';
import { SavedAddress } from '../data/mockData';
import { ApiService } from '../services/api';
import { Language, pickLang, transliterateDevanagariToHinglish } from '../i18n/translations';
import { SetuIcon } from './SetuIcon';
import { pushBackHandler, removeBackHandler } from '../utils/webBackHandler';

interface LocationPickerModalProps {
  visible: boolean;
  currentLocation: string;
  onClose: () => void;
  onSelectLocation: (loc: string) => void;
  language?: Language;
}

const CITY_LOCALITIES_BY_NAME: Record<string, Array<{ name: string; pincode: string; eta: string }>> = {
  दिल्ली: [
    { name: 'कनॉट प्लेस / करोल बाग, दिल्ली', pincode: '110001', eta: '15-25 मिनट' },
    { name: 'रोहिणी / पीतमपुरा, दिल्ली', pincode: '110085', eta: '18-25 मिनट' },
    { name: 'साकेत / मालवीय नगर, दिल्ली', pincode: '110017', eta: '15-22 मिनट' },
  ],
  मुंबई: [
    { name: 'अंधेरी वेस्ट / बांद्रा, मुंबई', pincode: '400053', eta: '15-25 मिनट' },
    { name: 'पवई / हीरानंदानी, मुंबई', pincode: '400076', eta: '18-25 मिनट' },
    { name: 'ठाणे वेस्ट, मुंबई MMR', pincode: '400601', eta: '20-30 मिनट' },
  ],
  बेंगलुरु: [
    { name: 'इंदिरानगर / कोरमंगला, बेंगलुरु', pincode: '560038', eta: '15-25 मिनट' },
    { name: 'व्हाइटफील्ड, बेंगलुरु', pincode: '560066', eta: '18-28 मिनट' },
  ],
  इंदौर: [
    { name: 'विजय नगर / पलासिया, इंदौर', pincode: '452010', eta: '12-18 मिनट' },
    { name: 'भंवरकुआं / राजवाड़ा, इंदौर', pincode: '452001', eta: '12-20 मिनट' },
  ],
  जयपुर: [
    { name: 'वैशाली नगर / मालवीय नगर, जयपुर', pincode: '302021', eta: '12-18 मिनट' },
  ],
  लखनऊ: [
    { name: 'गोमती नगर / हजरतगंज, लखनऊ', pincode: '226010', eta: '12-20 मिनट' },
  ],
};

const PAN_INDIA_CITIES = [
  { name: 'दिल्ली (Delhi / NCR)', pincode: '110001', eta: '15-25 मिनट' },
  { name: 'मुंबई (Andheri / Bandra)', pincode: '400053', eta: '15-25 मिनट' },
  { name: 'बेंगलुरु (Indiranagar / Koramangala)', pincode: '560038', eta: '15-25 मिनट' },
  { name: 'पुणे (Kothrud / Baner)', pincode: '411038', eta: '15-20 मिनट' },
  { name: 'इंदौर (Vijay Nagar / Palasia)', pincode: '452010', eta: '12-18 मिनट' },
  { name: 'जयपुर (Vaishali Nagar / Malviya)', pincode: '302021', eta: '12-18 मिनट' },
  { name: 'लखनऊ (Gomti Nagar)', pincode: '226010', eta: '12-20 मिनट' },
  { name: 'हैदराबाद (Madhapur / Gachibowli)', pincode: '500081', eta: '15-25 मिनट' },
];

const POPULAR_LOCALITIES = [
  { name: 'एमपी नगर (ज़ोन 1 & 2), भोपाल', pincode: '462011', eta: '10-15 मिनट' },
  { name: 'कोलार रोड & मंदाकिनी, भोपाल', pincode: '462042', eta: '12-18 मिनट' },
  { name: 'अरेरा कॉलोनी (E-1 से E-7), भोपाल', pincode: '462016', eta: '10-15 मिनट' },
  { name: 'हबीबगंज / रानी कमलापति, भोपाल', pincode: '462016', eta: '10-15 मिनट' },
  { name: 'शाहपुरा & चूना भट्टी, भोपाल', pincode: '462016', eta: '10-15 मिनट' },
  { name: 'होशंगाबाद रोड & मिसरोद, भोपाल', pincode: '462026', eta: '15-20 मिनट' },
  { name: 'इंद्रपुरी & भेल (BHEL), भोपाल', pincode: '462022', eta: '12-18 मिनट' },
  { name: 'अयोध्या बाईपास & मिनाल, भोपाल', pincode: '462041', eta: '15-22 मिनट' },
  { name: 'बैरागढ़ / संत हिरदाराम नगर, भोपाल', pincode: '462030', eta: '15-20 मिनट' },
  { name: 'करोंद & लांबाखेड़ा, भोपाल', pincode: '462038', eta: '15-20 मिनट' },
  { name: 'न्यू मार्केट & टीटी नगर, भोपाल', pincode: '462003', eta: '10-14 मिनट' },
];

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  visible,
  currentLocation,
  onClose,
  onSelectLocation,
  language = 'hi',
}) => {
  const { colors: themeColors } = useTheme();
  useEffect(() => {
    if (!visible) return;
    const unreg = pushBackHandler('location_picker', () => {
      onClose();
      return true;
    }, 'location');
    return () => {
      unreg();
      removeBackHandler('location_picker');
    };
  }, [visible, onClose]);
  const [isLocating, setIsLocating] = useState(false);
  const [customCityQuery, setCustomCityQuery] = useState('');
  const [manualPincode, setManualPincode] = useState('');
  const [savedLabel, setSavedLabel] = useState<'Home' | 'Site' | 'Office'>('Home');
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const raw = window.localStorage?.getItem('setu_saved_addresses');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    if (visible && ApiService.getAuthToken()) {
      ApiService.getAuthMe().then((res) => {
        if (res?.success && Array.isArray(res.user?.savedAddresses) && res.user.savedAddresses.length > 0) {
          setSavedAddresses(res.user.savedAddresses);
          try {
            if (typeof window !== 'undefined') {
              window.localStorage?.setItem('setu_saved_addresses', JSON.stringify(res.user.savedAddresses));
            }
          } catch {}
        }
      }).catch(() => {});
    }
  }, [visible]);

  const persistAddresses = (next: SavedAddress[]) => {
    setSavedAddresses(next);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage?.setItem('setu_saved_addresses', JSON.stringify(next));
      }
    } catch {}
    if (ApiService.getAuthToken()) {
      ApiService.saveUserPreferences({ savedAddresses: next }).catch(() => {});
    }
  };

  const handleSaveCurrentAddress = () => {
    const locStr = customCityQuery.trim() || currentLocation;
    if (!locStr) return;
    const pin = manualPincode.replace(/\D/g, '').slice(0, 6);
    const full = pin.length === 6 && !locStr.includes(pin) ? `${locStr} • ${pin}` : locStr;
    const entry: SavedAddress = {
      id: `addr_${Date.now()}`,
      label: savedLabel,
      address: full,
      locality: full.split(',')[0] || full,
      city: full.split(',')[1]?.split('•')[0]?.trim() || 'भोपाल',
      pincode: pin || undefined,
    };
    const next = [entry, ...savedAddresses.filter((a) => a.address !== full)].slice(0, 6);
    persistAddresses(next);
    onSelectLocation(full);
    setCustomCityQuery('');
    setManualPincode('');
    onClose();
  };

  const handleApplyCustomLocation = () => {
    const clean = customCityQuery.trim();
    const pin = manualPincode.replace(/\D/g, '').slice(0, 6);
    if (!clean && pin.length !== 6) {
      showAppAlert('पता या पिनकोड लिखें', 'कृपया शहर/कॉलोनी लिखें या 6-अंकीय पिनकोड दर्ज करें।');
      return;
    }
    const formatted = clean
      ? pin.length === 6 && !clean.includes(pin)
        ? `${clean} • ${pin}`
        : clean
      : `Pincode Area • ${pin}`;
    onSelectLocation(formatted);
    setCustomCityQuery('');
    setManualPincode('');
    onClose();
  };

  const activeCityKey = Object.keys(CITY_LOCALITIES_BY_NAME).find((k) => currentLocation.includes(k));
  const displayedLocalities = activeCityKey ? CITY_LOCALITIES_BY_NAME[activeCityKey] : POPULAR_LOCALITIES;

  const handleDetectGps = async () => {
    setIsLocating(true);
    const res = await detectLiveGpsLocation();
    setIsLocating(false);
    if (res.ok && res.formattedLocation) {
      onSelectLocation(res.formattedLocation);
      onClose();
    } else {
      showAppAlert(
        '📍 लाइव GPS लोकेशन',
        res.error || 'कृपया नीचे से अपना शहर या क्षेत्र मैन्युअल चुनें।'
      );
    }
  };

  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({
    maxWidth: 580,
    fixedHeight: true,
    mobileHeight: '88%',
    desktopHeight: '84%',
  });

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType={Platform.OS === 'web' ? 'none' : 'slide'}
      transparent={true}
      onRequestClose={onClose}
    >
      <Pressable style={overlayStyle} onPress={onClose}>
        <Pressable style={[styles.container, containerStyle, { backgroundColor: themeColors.surface }]} onPress={(e) => e.stopPropagation?.()}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <SetuIcon name="map-pin" size={20} color="#EA580C" />
              <Text style={[styles.title, { color: themeColors.text }]}>
                {pickLang(language, 'अपनी कार्य स्थल लोकेशन चुनें', 'Select Your Work Location', 'Apni Work Location Chunein')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <SetuIcon name="x" size={20} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.subtext, { color: themeColors.textMuted }]}>
            {pickLang(
              language,
              'आपके शहर के असली लेबर रेट व नजदीकी सप्लायर दिखाने के लिए लोकेशन चुनें या लिखें:',
              'Select or enter city/area to view verified local rates and suppliers:',
              'Apne city ke sahi labor rates aur stores dekhne ke liye location chunein:'
            )}
          </Text>

          <View style={styles.searchRow}>
            <TextInput
              style={[styles.searchInput, { flex: 1.5 }]}
              placeholder={pickLang(language, 'शहर / कॉलोनी लिखें (उदा. भोपाल)...', 'Enter city / locality (e.g. Bhopal)...', 'City / locality likhein...')}
              placeholderTextColor={COLORS.textMuted}
              value={customCityQuery}
              onChangeText={setCustomCityQuery}
              onSubmitEditing={handleApplyCustomLocation}
              returnKeyType="done"
            />
            <TextInput
              style={[styles.searchInput, { flex: 0.7 }]}
              placeholder={pickLang(language, 'पिनकोड', 'Pincode', 'Pincode')}
              placeholderTextColor={COLORS.textMuted}
              value={manualPincode}
              onChangeText={(t) => setManualPincode(t.replace(/\D/g, '').slice(0, 6))}
              keyboardType="numeric"
              maxLength={6}
            />
            {(customCityQuery.trim() || manualPincode.length === 6) ? (
              <TouchableOpacity style={styles.applyBtn} onPress={handleApplyCustomLocation}>
                <Text style={styles.applyBtnText}>{pickLang(language, 'सेट करें', 'Apply', 'Set')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
            {(['Home', 'Site', 'Office'] as const).map((lbl) => (
              <TouchableOpacity
                key={lbl}
                style={[styles.cityChip, savedLabel === lbl && { backgroundColor: themeColors.goldCta, borderColor: themeColors.goldCta }]}
                onPress={() => setSavedLabel(lbl)}
              >
                <Text style={[styles.cityChipText, savedLabel === lbl && { color: '#111827', fontWeight: '900' }]}>{lbl}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={[styles.applyBtn, { backgroundColor: '#0F766E' }]} onPress={handleSaveCurrentAddress}>
              <Text style={styles.applyBtnText}>
                {pickLang(language, '+ पता सहेजें', '+ Save Address', '+ Save Address')}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {PAN_INDIA_CITIES.map((c, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={styles.cityChip}
                  onPress={() => {
                    onSelectLocation(`${c.name} • ${c.pincode}`);
                    onClose();
                  }}
                >
                  <Text style={styles.cityChipText}>
                    {pickLang(
                      language,
                      c.name.split('(')[0].trim(),
                      transliterateDevanagariToHinglish(c.name.split('(')[0].trim()),
                      transliterateDevanagariToHinglish(c.name.split('(')[0].trim())
                    )}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <TouchableOpacity
            style={styles.gpsButton}
            onPress={handleDetectGps}
            activeOpacity={0.8}
            disabled={isLocating}
          >
            {isLocating ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <SetuIcon name="compass" size={20} color="#FFFFFF" />
            )}
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.gpsTitle}>
                {pickLang(language, 'लाइव GPS लोकेशन ऑन करें', 'Detect Live GPS Location', 'Live GPS Location On Karein')}
              </Text>
              <Text style={styles.gpsSub}>
                {isLocating
                  ? pickLang(language, 'GPS से आपका शहर खोजा जा रहा है...', 'Detecting via GPS...', 'GPS se location search ho rahi hai...')
                  : pickLang(language, 'आपके वर्तमान पते और पिनकोड का स्वतः पता लगाएं', 'Auto-fill your current city and pincode', 'Apna current area aur pincode auto-fill karein')}
              </Text>
            </View>
            <SetuIcon name="chevron-right" size={18} color="#FFFFFF" />
          </TouchableOpacity>

          {savedAddresses.length > 0 && (
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.popularHeader}>
                {pickLang(language, 'सहेजे गए पते:', 'Saved Address Book:', 'Saved Addresses:')}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {savedAddresses.map((addr) => (
                    <TouchableOpacity
                      key={addr.id}
                      style={[styles.cityChip, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}
                      onPress={() => {
                        onSelectLocation(addr.address);
                        onClose();
                      }}
                    >
                      <Text style={[styles.cityChipText, { color: '#15803D' }]}>
                        {addr.label}: {pickLang(language, addr.locality, transliterateDevanagariToHinglish(addr.locality), transliterateDevanagariToHinglish(addr.locality))}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          <Text style={styles.popularHeader}>
            {pickLang(language, 'प्रमुख क्षेत्र (Localities):', 'Popular Localities:', 'Popular Localities:')}
          </Text>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {displayedLocalities.map((loc, idx) => {
              const isSelected = currentLocation.includes(loc.name.split(',')[0]);
              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.locItem, isSelected && styles.locItemActive]}
                  onPress={() => {
                    onSelectLocation(`${loc.name} • ${loc.pincode}`);
                    onClose();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.locIcon}>
                    <SetuIcon name="map-pin" size={17} color={isSelected ? COLORS.primary : COLORS.textSecondary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[styles.locName, isSelected && styles.locNameActive]}>
                      {pickLang(language, loc.name, transliterateDevanagariToHinglish(loc.name), transliterateDevanagariToHinglish(loc.name))}
                    </Text>
                    <Text style={styles.locSub}>{pickLang(language, 'पिनकोड', 'Pincode', 'Pincode')}: {loc.pincode}</Text>
                  </View>
                  <View style={styles.etaBadge}>
                    <SetuIcon name="zap" size={11} color="#EA580C" />
                    <Text style={styles.etaText}>
                      {pickLang(language, loc.eta, transliterateDevanagariToHinglish(loc.eta), transliterateDevanagariToHinglish(loc.eta))}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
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
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    padding: 4,
  },
  subtext: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  gpsButton: {
    backgroundColor: '#EAB308',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  gpsTitle: {
    color: '#111827',
    fontSize: 13,
    fontWeight: '900',
  },
  gpsSub: {
    color: '#374151',
    fontSize: 10.5,
    fontWeight: '600',
  },
  popularHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  list: {
    maxHeight: 350,
  },
  locItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  locItemActive: {
    backgroundColor: '#EFF6FF',
    borderBottomColor: 'transparent',
  },
  locIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  locName: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  locNameActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  locSub: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  etaBadge: {
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  etaText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    backgroundColor: '#F8FAFC',
  },
  applyBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cityChip: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  cityChipText: {
    color: COLORS.primary,
    fontSize: 11.5,
    fontWeight: '700',
  },
});
