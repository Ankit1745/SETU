import React, { useEffect, useRef, useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { capturePhotoFromCamera, pickImageFromGallery, PickedMedia } from '../utils/mediaPicker';
import { showAppAlert } from '../utils/appAlert';

interface GuidedVideoCaptureModalProps {
  visible: boolean;
  onClose: () => void;
  onComplete: (capturedPhotos: Array<{ slotLabel: string; media: PickedMedia }>) => void;
  language?: 'hi' | 'en' | 'hinglish';
}

const CAPTURE_SLOTS = [
  {
    id: 'front',
    hi: '1. सामने का पूरा दृश्य (6–8 फीट दूर)',
    en: '1. Full Front View (6–8 ft back)',
    tipHi: 'पूरी दीवार/जगह छत से फर्श तक एक साथ दिखे।',
    tipEn: 'Keep floor-to-ceiling wall cleanly in frame.',
  },
  {
    id: 'corner',
    hi: '2. कोना / बिजली-पानी पॉइंट (Utility Corner)',
    en: '2. Utility Corner (Pipes / Switchboard)',
    tipHi: 'नल, सिंक, प्लग व खिड़की की स्थिति स्पष्ट हो।',
    tipEn: 'Show plumbing pipes, switchboards & windows.',
  },
  {
    id: 'scale',
    hi: '3. माप संदर्भ (दरवाज़ा या टेप साथ में)',
    en: '3. Scale Reference (Door / Measuring Tape)',
    tipHi: 'इंची टेप या दरवाजे से सही चौड़ाई का अनुमान मिलता है।',
    tipEn: 'Include door frame or tape for true proportion.',
  },
];

export const GuidedVideoCaptureModal: React.FC<GuidedVideoCaptureModalProps> = ({
  visible,
  onClose,
  onComplete,
  language = 'hi',
}) => {
  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({ maxWidth: 620 });
  const isEn = language === 'en';

  const [checks, setChecks] = useState<Record<string, boolean>>({
    lighting: true,
    distance: false,
    clearFloor: false,
  });
  const [slotMedia, setSlotMedia] = useState<Record<string, PickedMedia>>({});

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('guided_capture', () => {
        onCloseRef.current();
        return true;
      }, 'guided_capture');
    }
  }, [visible]);

  const handleCaptureSlot = async (slotId: string, source: 'camera' | 'gallery') => {
    const picked = source === 'camera' ? await capturePhotoFromCamera() : await pickImageFromGallery();
    if (!picked) return;
    setSlotMedia((prev) => ({ ...prev, [slotId]: picked }));
  };

  const capturedEntries = CAPTURE_SLOTS.filter((s) => Boolean(slotMedia[s.id])).map((s) => ({
    slotLabel: isEn ? s.en : s.hi,
    media: slotMedia[s.id],
  }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[styles.overlay, overlayStyle]}
        onPress={(e) => {
          if (Platform.OS !== 'web' || e.target === e.currentTarget) onClose();
        }}
      >
        <View style={[styles.card, containerStyle]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                🎥 {isEn ? 'Guided Site Capture Checklist' : 'गाइडेड साइट कैप्चर व मल्टी-एंगल'}
              </Text>
              <Text style={styles.subtitle}>
                {isEn
                  ? 'Accurate lighting, scale & angle checks for precise quotation'
                  : 'सटीक AI डिज़ाइन और कोटेशन के लिए रोशनी, दूरी और कोण जांचें'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color="#1E293B" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 10 }}>
            <View style={styles.checkCard}>
              <Text style={styles.secTitle}>✅ {isEn ? 'Pre-Capture Checklist' : 'फोटो लेने से पहले 3 जांच'}</Text>
              {[
                { key: 'lighting', label: isEn ? '💡 Bright room light (avoid dark shadows)' : '💡 कमरे की सभी लाइटें चालू रखें' },
                { key: 'distance', label: isEn ? '📏 Stand 6–8 ft back for wide frame' : '📏 6–8 फीट पीछे खड़े होकर पूरा हिस्सा लें' },
                { key: 'clearFloor', label: isEn ? '🧹 Clear loose clutter near measurement zone' : '🧹 माप वाली जगह से अनावश्यक सामान हटाएं' },
              ].map((c) => (
                <TouchableOpacity
                  key={c.key}
                  style={styles.checkRow}
                  onPress={() => setChecks((p) => ({ ...p, [c.key]: !p[c.key] }))}
                >
                  <Ionicons
                    name={checks[c.key] ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={checks[c.key] ? '#059669' : '#64748B'}
                  />
                  <Text style={styles.checkLabel}>{c.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {CAPTURE_SLOTS.map((slot) => {
              const med = slotMedia[slot.id];
              return (
                <View key={slot.id} style={styles.slotCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.slotTitle}>{isEn ? slot.en : slot.hi}</Text>
                    <Text style={styles.slotTip}>{isEn ? slot.tipEn : slot.tipHi}</Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                      <TouchableOpacity
                        style={styles.camBtn}
                        onPress={() => handleCaptureSlot(slot.id, 'camera')}
                      >
                        <Ionicons name="camera" size={14} color="#FFFFFF" />
                        <Text style={styles.camBtnText}>{isEn ? 'Camera' : 'कैमरा'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.galBtn}
                        onPress={() => handleCaptureSlot(slot.id, 'gallery')}
                      >
                        <Ionicons name="images" size={14} color={COLORS.primary} />
                        <Text style={styles.galBtnText}>{isEn ? 'Gallery' : 'गैलरी'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  {med?.uri ? (
                    <Image source={{ uri: med.uri }} style={styles.previewImg} />
                  ) : (
                    <View style={styles.emptyPreview}>
                      <Ionicons name="scan-outline" size={24} color="#94A3B8" />
                    </View>
                  )}
                </View>
              );
            })}

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={() => {
                if (capturedEntries.length === 0) {
                  showAppAlert(
                    isEn ? 'Capture 1 Angle' : 'कम से कम 1 एंगल चुनें',
                    isEn ? 'Please capture or pick at least 1 angle photo.' : 'आगे बढ़ने के लिए कम से कम 1 साइट फोटो चुनें।'
                  );
                  return;
                }
                onComplete(capturedEntries);
                onClose();
              }}
            >
              <Text style={styles.submitBtnText}>
                ✨ {isEn ? `Use ${capturedEntries.length} Guided Photo(s) →` : `${capturedEntries.length} गाइडेड फोटो उपयोग करें →`}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, maxHeight: '88%', width: '94%', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  title: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  checkCard: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', borderRadius: 12, padding: 10, gap: 6 },
  secTitle: { fontSize: 13, fontWeight: '800', color: '#065F46' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  checkLabel: { fontSize: 12, color: '#0F172A', fontWeight: '600', flex: 1 },
  slotCard: { flexDirection: 'row', gap: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 10, alignItems: 'center' },
  slotTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  slotTip: { fontSize: 11, color: '#64748B', marginTop: 2 },
  camBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  camBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  galBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  galBtnText: { color: COLORS.primary, fontSize: 11.5, fontWeight: '800' },
  previewImg: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#E2E8F0' },
  emptyPreview: { width: 72, height: 72, borderRadius: 8, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center' },
  submitBtn: { backgroundColor: '#047857', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  submitBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
});
