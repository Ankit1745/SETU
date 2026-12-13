import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiService } from '../services/api';
import { Language } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { pickImageFromGallery } from '../utils/mediaPicker';
import { showAppAlert } from '../utils/appAlert';

interface PartnerChatModalProps {
  visible: boolean;
  scopeType: 'BOOKING' | 'JOB' | 'ORDER' | 'SUPPORT';
  scopeId: string;
  peerName: string;
  onClose: () => void;
  language?: Language;
  currentUser?: any;
}

export const PartnerChatModal: React.FC<PartnerChatModalProps> = ({
  visible,
  scopeType,
  scopeId,
  peerName,
  onClose,
  language = 'hi',
  currentUser,
}) => {
  const { isDark, colors: themeColors } = useTheme();
  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({ maxWidth: 580 });

  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<string[]>([]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('partner_chat', () => {
        onCloseRef.current();
        return true;
      }, 'chat');
    }
  }, [visible]);

  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;

  const loadMessages = async () => {
    if (!scopeId || !ApiService.getAuthToken()) return;
    setLoading(true);
    try {
      const res = await ApiService.getMessages(scopeType, scopeId);
      if (res?.success && Array.isArray(res.data)) {
        setMessages(res.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let alive = true;
    if (visible && scopeId && ApiService.getAuthToken()) {
      ApiService.getMessages(scopeType, scopeId).then((res) => {
        if (alive && res?.success && Array.isArray(res.data)) {
          setMessages(res.data);
        }
      }).catch(() => {});
    }
    return () => { alive = false; };
  }, [visible, scopeType, scopeId]);

  const handleAttachPhoto = async () => {
    const picked = await pickImageFromGallery();
    if (!picked) return;
    const uploadRes = await ApiService.uploadFile(
      picked.base64 || picked.uri,
      picked.name || `chat_${Date.now()}.jpg`,
      'chat',
      true,
      scopeId
    );
    if (uploadRes?.success && uploadRes.fullUrl) {
      setPendingAttachments((prev) => [...prev, uploadRes.fullUrl]);
    } else {
      showAppAlert('अपलोड विफल', uploadRes?.error || 'फोटो अटैच नहीं हो सका।');
    }
  };

  const handleSend = async () => {
    if (!draftText.trim() && pendingAttachments.length === 0) return;
    if (!ApiService.getAuthToken()) {
      showAppAlert(tr('लॉगिन आवश्यक', 'Login Required', 'Login Required'), tr('चैट भेजने के लिए कृपया लॉगिन करें।', 'Please log in to send messages.', 'Message bhejne ke liye login karein.'));
      return;
    }
    setSending(true);
    try {
      const res = await ApiService.sendMessage({
        scopeType,
        scopeId,
        text: draftText.trim(),
        attachments: pendingAttachments,
      });
      if (res?.success && res.message) {
        setMessages((prev) => [...prev, res.message]);
        setDraftText('');
        setPendingAttachments([]);
      } else {
        showAppAlert('त्रुटि', res?.error || 'संदेश नहीं भेजा जा सका।');
      }
    } finally {
      setSending(false);
    }
  };

  const myUserId = currentUser?.userId || currentUser?.id || currentUser?.setuId;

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
              <Text style={[styles.title, { color: themeColors.text }]} numberOfLines={1}>💬 {peerName || 'SETU Chat'}</Text>
              <Text style={[styles.subtitle, { color: themeColors.textMuted }]}>
                {scopeType} #{scopeId.slice(-8)} • {tr('इन-ऐप चैट (सुरक्षित)', 'In-App Scoped Thread', 'In-App Safe Chat')}
              </Text>
            </View>
            <TouchableOpacity onPress={loadMessages} style={{ padding: 6 }}>
              <Ionicons name="refresh" size={19} color={themeColors.trustBlue} />
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.privacyBanner}>
            <Text style={styles.privacyText}>
              {tr(
                '🔒 फोन नंबर कोटेशन/बुकिंग स्वीकृति तक सुरक्षित रहता है। SMS/मास्क्ड कॉल तभी उपलब्ध है जब सर्वर रिले चालू हो।',
                '🔒 Direct phone stays masked until booking acceptance. Real-time SMS/masked voice relay is server-configured only.',
                '🔒 Acceptance tak phone masked rehta hai. Chat thread yahan save rehta hai.'
              )}
            </Text>
          </View>

          <ScrollView style={[styles.msgList, { backgroundColor: themeColors.bg }]} contentContainerStyle={{ padding: 12, gap: 8 }}>
            {loading && messages.length === 0 ? (
              <ActivityIndicator size="small" color={themeColors.goldCta} style={{ marginVertical: 20 }} />
            ) : messages.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, { color: themeColors.textMuted }]}>
                  {tr('अभी कोई संदेश नहीं। काम, समय या सामग्री के बारे में पूछें।', 'No messages yet. Ask about scope, schedule, or materials.', 'Koi message nahi hai — abhi shuru karein.')}
                </Text>
              </View>
            ) : (
              messages.map((m, idx) => {
                const isMine = (myUserId && m.senderId === myUserId) || (!m.senderId && idx % 2 === 1);
                return (
                  <View
                    key={m.id || m.customId || idx}
                    style={[
                      styles.bubble,
                      isMine
                        ? [styles.bubbleMine, { backgroundColor: themeColors.goldCta }]
                        : [styles.bubblePeer, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }],
                    ]}
                  >
                    <Text style={[styles.senderMeta, isMine ? { color: '#374151' } : { color: themeColors.textMuted }]}>
                      {m.senderName || m.senderRole} • {m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </Text>
                    {!!m.text && (
                      <Text style={[styles.msgText, isMine ? { color: '#111827', fontWeight: '600' } : { color: themeColors.text }]}>
                        {m.text}
                      </Text>
                    )}
                    {Array.isArray(m.attachments) && m.attachments.map((att: string, i: number) => (
                      <Image key={i} source={{ uri: att }} style={styles.attImg} resizeMode="cover" />
                    ))}
                  </View>
                );
              })
            )}
          </ScrollView>

          {pendingAttachments.length > 0 && (
            <View style={styles.attPreviewRow}>
              <Text style={styles.attPreviewText}>📎 {pendingAttachments.length} {tr('फोटो जुड़ा', 'photo attached', 'photo attached')}</Text>
              <TouchableOpacity onPress={() => setPendingAttachments([])}>
                <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: '700' }}>{tr('हटाएं', 'Clear', 'Clear')}</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={[styles.inputRow, { backgroundColor: themeColors.surface, borderTopColor: themeColors.cardBorder }]}>
            <TouchableOpacity style={[styles.attachBtn, { backgroundColor: themeColors.surfaceAlt }]} onPress={handleAttachPhoto}>
              <Ionicons name="image-outline" size={20} color={themeColors.text} />
            </TouchableOpacity>
            <TextInput
              style={[styles.input, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder, color: themeColors.text }]}
              value={draftText}
              onChangeText={setDraftText}
              placeholder={tr('संदेश लिखें (माप, समय या सवाल)...', 'Write message...', 'Message likhein...')}
              placeholderTextColor="#94A3B8"
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, { backgroundColor: themeColors.goldCta }, sending && { opacity: 0.6 }]}
              disabled={sending}
              onPress={handleSend}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#111827" />
              ) : (
                <Ionicons name="send" size={18} color="#111827" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, height: '82%', width: '94%', overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  title: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 11, color: '#64748B', marginTop: 1 },
  privacyBanner: { backgroundColor: '#EFF6FF', paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#DBEAFE' },
  privacyText: { fontSize: 11, color: '#1E40AF' },
  msgList: { flex: 1, backgroundColor: '#F8FAFC' },
  emptyBox: { paddingVertical: 40, alignItems: 'center' },
  emptyText: { fontSize: 12, color: '#64748B', textAlign: 'center' },
  bubble: { maxWidth: '84%', padding: 10, borderRadius: 12 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#EAB308', borderBottomRightRadius: 3 },
  bubblePeer: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderBottomLeftRadius: 3 },
  senderMeta: { fontSize: 10, fontWeight: '700', marginBottom: 3 },
  msgText: { fontSize: 13, lineHeight: 18 },
  attImg: { width: 160, height: 110, borderRadius: 8, marginTop: 6, backgroundColor: '#CBD5E1' },
  attPreviewRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#FEF3C7' },
  attPreviewText: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', padding: 10, borderTopWidth: 1, borderTopColor: '#E2E8F0', gap: 8, backgroundColor: '#FFFFFF' },
  attachBtn: { padding: 8, borderRadius: 10, backgroundColor: '#F1F5F9' },
  input: { flex: 1, minHeight: 38, maxHeight: 90, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, fontSize: 13, color: '#0F172A' },
  sendBtn: { backgroundColor: '#EAB308', padding: 10, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
