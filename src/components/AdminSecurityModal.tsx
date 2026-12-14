import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { ApiService } from '../services/api';
import { Language, pickLang } from '../i18n/translations';
import { useTheme } from '../theme/ThemeContext';
import { showAppAlert } from '../utils/appAlert';
import { FullPageOverlay } from './FullPageOverlay';
import { SetuIcon } from './SetuIcon';

interface AdminSecurityModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: (token: string) => void;
  language?: Language;
}

export const AdminSecurityModal: React.FC<AdminSecurityModalProps> = ({
  visible,
  onClose,
  onSuccess,
  language = 'hi',
}) => {
  const { colors: themeColors } = useTheme();
  const [loginId, setLoginId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleDismiss = () => {
    setPasscode('');
    setErrorMessage('');
    setIsVerifying(false);
    onClose();
  };

  const handleVerify = async () => {
    if (!loginId.trim()) {
      setErrorMessage(
        pickLang(
          language,
          'कृपया एडमिन लॉगिन आईडी दर्ज करें।',
          'Please enter Admin Login ID.',
          'Please Admin Login ID daalein.'
        )
      );
      return;
    }
    if (!passcode.trim()) {
      setErrorMessage(
        pickLang(
          language,
          'कृपया मास्टर एडमिन सुरक्षा पासवर्ड दर्ज करें।',
          'Please enter the master Admin Password.',
          'Please master Admin Password daalein.'
        )
      );
      return;
    }

    setIsVerifying(true);
    setErrorMessage('');

    try {
      const data = await ApiService.adminLogin(loginId.trim(), passcode.trim());

      if (data && data.success && data.token) {
        const issuedToken = data.token;
        setPasscode('');
        onSuccess(issuedToken);
        onClose();
        showAppAlert(
          pickLang(language, 'एडमिन प्रमाणीकरण सफल', 'Admin Authenticated', 'Admin Login Successful'),
          pickLang(
            language,
            'SETU केंद्रीय नियंत्रण कक्ष में आपका स्वागत है।',
            'Welcome to the SETU Central Control Hub.',
            'SETU Central Control Hub me aapka swagat hai.'
          )
        );
      } else {
        setErrorMessage(
          data?.error ||
            pickLang(
              language,
              'अमान्य लॉगिन आईडी या पासवर्ड! प्रवेश अस्वीकृत।',
              'Invalid Admin ID or Password. Access denied.',
              'Galat Admin ID ya Password. Access denied.'
            )
        );
      }
    } catch {
      setErrorMessage(
        pickLang(
          language,
          'सर्वर से संपर्क नहीं हो सका। केवल अधिकृत सुपर एडमिन ही प्रवेश कर सकते हैं।',
          'Unable to reach server. Only authorized Super Admins may enter.',
          'Server se sampark nahi ho saka. Sirf authorized Super Admin login kar sakte hain.'
        )
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <FullPageOverlay
      visible={visible}
      onRequestClose={handleDismiss}
      backgroundColor={themeColors.bg}
      zIndex={1500}
    >
      <View style={[styles.modalOverlay, { backgroundColor: themeColors.bg }]}>
        <View style={[styles.card, { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.shieldIconBox}>
              <SetuIcon name="shield-check" size={24} color="#DC2626" />
            </View>
            <TouchableOpacity onPress={handleDismiss} style={[styles.closeBtn, { backgroundColor: themeColors.surfaceAlt }]} accessibilityLabel="Close admin sign in">
              <SetuIcon name="x" size={20} color={themeColors.text} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.title, { color: themeColors.text }]}>
            {pickLang(
              language,
              'SETU सुपर एडमिन नियंत्रण कक्ष',
              'SETU Super Admin Control Hub',
              'SETU Super Admin Control Hub'
            )}
          </Text>
          <Text style={[styles.subtitle, { color: themeColors.textMuted }]}>
            {pickLang(
              language,
              'उच्च सुरक्षा क्षेत्र (Restricted Area) — केवल अधिकृत सुपरवाइजर व एडमिन के लिए आरक्षित है।',
              'Restricted Area — Reserved strictly for authorized SETU Supervisors & Administrators.',
              'Restricted Area — Sirf authorized SETU Admin aur Supervisors ke liye.'
            )}
          </Text>

          {/* Login ID Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>
              {pickLang(
                language,
                'एडमिन लॉगिन आईडी (Admin ID / Username):',
                'Admin Login ID / Username:',
                'Admin Login ID / Username:'
              )}
            </Text>
            <View style={styles.pinRow}>
              <SetuIcon name="user" size={18} color="#64748B" />
              <TextInput
                style={styles.pinInput}
                placeholder={pickLang(language, 'प्रशासकीय आईडी दर्ज करें', 'Enter Admin ID', 'Admin ID daalein')}
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                value={loginId}
                onChangeText={(val) => {
                  setLoginId(val);
                  setErrorMessage('');
                }}
              />
            </View>
          </View>

          {/* Password Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>
              {pickLang(
                language,
                'मास्टर सिक्योरिटी पासवर्ड (Admin Password):',
                'Master Security Password:',
                'Master Security Password:'
              )}
            </Text>
            <View style={styles.pinRow}>
              <SetuIcon name="lock" size={18} color="#64748B" />
              <TextInput
                style={styles.pinInput}
                placeholder={pickLang(language, 'प्रशासकीय पासवर्ड दर्ज करें', 'Enter Admin Password', 'Admin Password daalein')}
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPasscode}
                value={passcode}
                onChangeText={(val) => {
                  setPasscode(val);
                  setErrorMessage('');
                }}
                onSubmitEditing={handleVerify}
              />
              <TouchableOpacity
                onPress={() => setShowPasscode(!showPasscode)}
                style={{ padding: 6, flexShrink: 0 }}
                accessibilityLabel={showPasscode ? 'Hide password' : 'Show password'}
              >
                <SetuIcon name={showPasscode ? 'eye-off' : 'eye'} size={17} color="#64748B" />
              </TouchableOpacity>
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <SetuIcon name="alert" size={14} color="#DC2626" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={handleDismiss} activeOpacity={0.8}>
              <Text style={styles.cancelBtnText}>
                {pickLang(language, 'रद्द करें', 'Cancel', 'Cancel')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.verifyBtn, { backgroundColor: themeColors.goldCta }]}
              onPress={handleVerify}
              activeOpacity={0.85}
              disabled={isVerifying}
            >
              {isVerifying ? (
                <ActivityIndicator size="small" color="#111827" />
              ) : (
                <View style={styles.btnInnerRow}>
                  <Text style={[styles.verifyBtnText, { color: '#111827', fontWeight: '900' }]}>
                    {pickLang(language, 'सत्यापित करें & खोलें', 'Verify & Open Hub', 'Verify & Open Hub')}
                  </Text>
                  <SetuIcon name="arrow-right" size={15} color="#111827" />
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.credentialsHint}>
            <SetuIcon name="shield-check" size={14} color="#059669" />
            <Text style={styles.credentialsHintText}>
              {pickLang(
                language,
                'JWT सर्वर-प्रमाणित उच्च सुरक्षा सत्र सक्रिय है।',
                'Protected by server-signed JWT authentication.',
                'Server-signed JWT security active hai.'
              )}
            </Text>
          </View>
        </View>
      </View>
    </FullPageOverlay>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 440,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  shieldIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  closeBtn: {
    padding: 8,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 18,
    fontWeight: '600',
  },
  inputContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 10,
    gap: 8,
    overflow: 'hidden',
  },
  pinInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  credentialsHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 14,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  credentialsHintText: {
    flex: 1,
    fontSize: 11,
    color: '#065F46',
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  errorText: {
    fontSize: 11.5,
    color: '#DC2626',
    fontWeight: '700',
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 0.9,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  verifyBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
