import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Language, pickLang } from '../i18n/translations';
import { ApiService } from '../services/api';
import { SetuIcon } from './SetuIcon';
import { showAppToast } from '../utils/appAlert';
import { useTheme } from '../theme/ThemeContext';

export interface ParsedAiFormFields {
  name?: string;
  phone?: string;
  email?: string;
  panNumber?: string;
  pinCode?: string;
  city?: string;
  locality?: string;
  address?: string;
  experienceYears?: string;
  rate?: string;
  helperRate?: string;
  teamSize?: string;
  upiId?: string;
  gstin?: string;
  partnerTier?: string;
  quickServiceEnabled?: boolean;
  budget?: string;
  rateUnit?: string;
  mainCategoryId?: string;
  subCategoryId?: string;
  categoryLabel?: string;
  services?: { mainId: string; subId: string; label?: string }[];
  supplyGroupId?: string;
  supplyCategoryId?: string;
  title?: string;
  description?: string;
}

interface AIVoiceFormAssistantProps {
  formType: 'onboarding' | 'post_job';
  partnerTier?: string;
  language: Language;
  onApplyFields: (fields: ParsedAiFormFields) => void;
}

export const AIVoiceFormAssistant: React.FC<AIVoiceFormAssistantProps> = ({
  formType,
  partnerTier = 'SKILLED_WORKER',
  language,
  onApplyFields,
}) => {
  const { isDark, colors: themeColors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const recognitionRef = useRef<any>(null);

  const examplePrompt =
    formType === 'post_job'
      ? pickLang(
          language,
          'उदा: "भोपाल कोलार रोड में 120 वर्ग फुट बाथरूम टाइलिंग और नल फिटिंग करवानी है, बजट 18000 रुपये"',
          'Ex: "Need 120 sq.ft bathroom tiling and plumbing in Kolar Road Bhopal, budget 18000"',
          'Example: "Bhopal Kolar Road me bathroom tiling aur nal fitting karwani hai, budget 18000"'
        )
      : pickLang(
          language,
          'उदा: "मेरा नाम रमेश शर्मा है, भोपाल कोलार रोड में प्लंबिंग का काम करता हूँ, 10 साल अनुभव, मोबाइल 9876543210, रेट 850 रुपये"',
          'Ex: "My name is Ramesh Sharma, Plumbing in Kolar Road Bhopal, 10 years exp, mobile 9876543210, rate 850"',
          'Example: "Mera naam Ramesh Sharma hai, Bhopal Kolar Road me plumbing karta hoon, 10 saal exp, mobile 9876543210, rate 850"'
        );

  const runParseAndFill = async (inputTxt: string) => {
    const clean = String(inputTxt || '').trim();
    if (clean.length < 4) {
      setStatusNote(
        pickLang(
          language,
          'कृपया बोलें या एक वाक्य लिखें।',
          'Please speak or type one short sentence.',
          'Kripya bolkar ya likhkar batayein.'
        )
      );
      return;
    }
    setIsParsing(true);
    setStatusNote('');
    try {
      const res = await ApiService.parseVoiceForm({
        transcript: clean,
        formType,
        language,
        partnerTier,
      });
      if (res && res.success && res.fields) {
        onApplyFields(res.fields);
        const filledKeys = Object.entries(res.fields)
          .filter(([k, v]) => Boolean(v) && !['description', 'title', 'categoryLabel'].includes(k))
          .length;
        setStatusNote(
          pickLang(
            language,
            `AI ने ${Math.max(1, filledKeys)} फ़ील्ड स्वतः भर दिए — नीचे जांच लें।`,
            `AI auto-filled ${Math.max(1, filledKeys)} fields — please review below.`,
            `AI ne ${Math.max(1, filledKeys)} fields fill kar diye — neeche check karein.`
          )
        );
        showAppToast(
          pickLang(language, 'SETU AI फॉर्म सहायक', 'SETU AI Form Filled', 'SETU AI Form Filled'),
          pickLang(
            language,
            'बोलकर बताए विवरण फॉर्म में भर दिए गए हैं।',
            'Details extracted and applied to form fields.',
            'Details extract karke form me bhar di gayi hain.'
          ),
          'success'
        );
      } else {
        setStatusNote(
          pickLang(language, 'विवरण पार्स नहीं हो सका, पुनः प्रयास करें।', 'Could not extract fields, please try again.', 'Fields extract nahi ho payi, dobara try karein.')
        );
      }
    } catch {
      setStatusNote(pickLang(language, 'नेटवर्क त्रुटि।', 'Network error while parsing.', 'Network error.'));
    } finally {
      setIsParsing(false);
    }
  };

  const handleToggleSpeech = () => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      setExpanded(true);
      setStatusNote(
        pickLang(
          language,
          'सीधे नीचे लिखकर "AI से भरें" दबाएं।',
          'Type a sentence below and tap "Auto-Fill with AI".',
          'Neeche type karke "Auto-Fill with AI" dabayein.'
        )
      );
      return;
    }

    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setExpanded(true);
      setStatusNote(
        pickLang(
          language,
          'इस ब्राउज़र में माइक उपलब्ध नहीं — नीचे लिखकर AI से भरें।',
          'Browser speech mic unavailable — type below and click Auto-Fill.',
          'Mic available nahi hai — neeche likhkar AI se bharein.'
        )
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        if (__DEV__) console.warn('[AIVoiceFormAssistant] Stop failed:', err);
      }
      setIsListening(false);
      return;
    }

    try {
      setExpanded(true);
      setStatusNote('');
      const rec = new SpeechRec();
      rec.lang = language === 'en' ? 'en-IN' : 'hi-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      let latestFinal = '';
      let latestCombined = '';
      rec.onresult = (event: any) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) latestFinal = combined;
        }
        latestCombined = combined.trim();
        setTranscript(latestCombined);
      };
      rec.onerror = () => {
        setIsListening(false);
        setStatusNote(
          pickLang(language, 'माइक अनुमति नहीं मिली या शोर था — लिखकर प्रयास करें।', 'Mic permission denied — please type instead.', 'Mic permission nahi mili — type karke try karein.')
        );
      };
      rec.onend = () => {
        setIsListening(false);
        const finalStr = (latestFinal || latestCombined).trim();
        if (finalStr.length >= 4) {
          void runParseAndFill(finalStr);
        }
      };
      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: isDark ? 'rgba(234, 88, 12, 0.12)' : '#FFF7ED',
          borderColor: isDark ? 'rgba(251, 146, 60, 0.35)' : '#FED7AA',
        },
      ]}
    >
      <View style={styles.topRow}>
        <TouchableOpacity
          style={[styles.voiceBtn, isListening && styles.voiceBtnActive]}
          onPress={handleToggleSpeech}
          activeOpacity={0.85}
        >
          <SetuIcon name={isListening ? 'mic-off' : 'mic'} size={16} color="#FFFFFF" />
          <Text style={styles.voiceBtnText}>
            {isListening
              ? pickLang(language, 'सुन रहा है... रोकें', 'Listening... Tap to Stop', 'Sun raha hai... Rokein')
              : pickLang(language, 'बोलकर फॉर्म भरें (AI)', 'Fill with AI Voice', 'Bolkar Form Bharein (AI)')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.typeToggleBtn,
            {
              backgroundColor: themeColors.surfaceAlt,
              borderColor: isDark ? 'rgba(251, 146, 60, 0.45)' : '#FDBA74',
            },
          ]}
          onPress={() => setExpanded((v) => !v)}
          activeOpacity={0.8}
        >
          <SetuIcon name="sparkles" size={14} color={themeColors.amber} />
          <Text style={[styles.typeToggleText, { color: themeColors.amber }]}>
            {expanded
              ? pickLang(language, 'छिपाएँ', 'Hide', 'Hide')
              : pickLang(language, 'लिखकर भरें', 'Type & Fill', 'Likhkar Bharein')}
          </Text>
        </TouchableOpacity>
      </View>

      {expanded && (
        <View style={[styles.drawer, { borderTopColor: isDark ? 'rgba(251, 146, 60, 0.3)' : '#FDBA74' }]}>
          <Text style={[styles.hintText, { color: isDark ? themeColors.textSecondary : '#9A3412' }]}>{examplePrompt}</Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: themeColors.inputBg,
                borderColor: themeColors.inputBorder,
                color: themeColors.text,
              },
            ]}
            value={transcript}
            onChangeText={setTranscript}
            multiline
            numberOfLines={2}
            placeholder={pickLang(
              language,
              'यहाँ बोलें या अपनी जानकारी 1 वाक्य में लिखें...',
              'Speak or type your details in 1 sentence...',
              'Yahan bolein ya apni details 1 line me likhein...'
            )}
            placeholderTextColor={themeColors.textMuted}
          />
          <View style={styles.drawerFooter}>
            <TouchableOpacity
              style={[
                styles.applyBtn,
                { backgroundColor: themeColors.goldCta },
                isParsing && { opacity: 0.7 },
              ]}
              disabled={isParsing}
              onPress={() => runParseAndFill(transcript)}
              activeOpacity={0.85}
            >
              {isParsing ? (
                <ActivityIndicator size="small" color={themeColors.goldCtaText} />
              ) : (
                <SetuIcon name="sparkles" size={14} color={themeColors.goldCtaText} />
              )}
              <Text style={[styles.applyBtnText, { color: themeColors.goldCtaText }]}>
                {isParsing
                  ? pickLang(language, 'फॉर्म भर रहा है...', 'Filling Form...', 'Bhar raha hai...')
                  : pickLang(language, 'AI से फॉर्म भरें', 'Auto-Fill Fields', 'AI se Auto-Fill Karein')}
              </Text>
            </TouchableOpacity>
          </View>
          {statusNote ? <Text style={[styles.statusNote, { color: themeColors.verified }]}>{statusNote}</Text> : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  voiceBtn: {
    flex: 1,
    minWidth: 170,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#EAB308',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  voiceBtnActive: {
    backgroundColor: '#DC2626',
  },
  voiceBtnText: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '700',
  },
  typeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FDBA74',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  typeToggleText: {
    color: '#C2410C',
    fontSize: 12,
    fontWeight: '700',
  },
  drawer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#FDBA74',
    gap: 8,
  },
  hintText: {
    fontSize: 12,
    color: '#9A3412',
    lineHeight: 16,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 54,
    textAlignVertical: 'top',
  },
  drawerFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  statusNote: {
    fontSize: 12,
    fontWeight: '500',
    color: '#059669',
  },
});
