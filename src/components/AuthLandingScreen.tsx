import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { Language, TRANSLATIONS, pickLang } from '../i18n/translations';
import { ApiService } from '../services/api';
import { getSetuLogo } from '../constants/logos';
import { showAppAlert, showAppToast } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme } from '../theme/ThemeContext';
import { SetuIcon } from './SetuIcon';
import { detectAppVariant, SetuAppVariant } from '../config/appVariant';
import {
  signInWithFirebaseGoogle,
  consumeFirebaseRedirectResult,
  signInOrRegisterWithFirebaseEmail,
  checkCurrentFirebaseEmailVerified,
  resendCurrentFirebaseVerificationEmail,
  sendFirebasePasswordReset,
  sendFirebasePhoneOtp,
  confirmFirebasePhoneOtp,
  mapFirebaseErrorMessage,
  FirebaseSignInOutput,
} from '../services/firebaseAuth';

type AuthRoleTab = 'CUSTOMER' | 'KARIGAR' | 'CONTRACTOR' | 'VENDOR';

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

interface AuthLandingScreenProps {
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  onLoginSuccess: (user: any) => void;
  onContinueAsGuest: () => void;
  onRequestAdmin: () => void;
  variantMode?: SetuAppVariant;
  initialRoleTab?: AuthRoleTab;
  onOpenPartnerOnboarding?: (role: AuthRoleTab) => void;
  onSwitchAppVariant?: (nextVariant: 'customer' | 'partner') => void;
}

export const AuthLandingScreen: React.FC<AuthLandingScreenProps> = ({
  language,
  onToggleLanguage,
  onLoginSuccess,
  onContinueAsGuest,
  onRequestAdmin,
  variantMode,
  initialRoleTab,
  onOpenPartnerOnboarding,
  onSwitchAppVariant,
}) => {
  const effectiveVariant: SetuAppVariant = variantMode || detectAppVariant();
  const isPartnerPortal = effectiveVariant === 'partner';
  const isCustomerLocked = effectiveVariant === 'customer';
  const t = TRANSLATIONS[language];
  const [roleTab, setRoleTab] = useState<AuthRoleTab>(() => {
    if (isCustomerLocked) return 'CUSTOMER';
    if (isPartnerPortal) {
      return initialRoleTab && initialRoleTab !== 'CUSTOMER' ? initialRoleTab : 'KARIGAR';
    }
    return initialRoleTab || 'CUSTOMER';
  });
  const activeRoleTab: AuthRoleTab = isCustomerLocked
    ? 'CUSTOMER'
    : isPartnerPortal && roleTab === 'CUSTOMER'
    ? initialRoleTab && initialRoleTab !== 'CUSTOMER'
      ? initialRoleTab
      : 'KARIGAR'
    : roleTab;
  const [authChannel, setAuthChannel] = useState<'PHONE' | 'EMAIL'>('PHONE');
  const [step, setStep] = useState<'PHONE' | 'OTP' | 'COMPLETE_PHONE' | 'VERIFY_EMAIL'>('PHONE');

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isEmailSignup, setIsEmailSignup] = useState(false);
  // FE-15: Legal compliance — consent checkboxes must NEVER be pre-checked by default
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [name, setName] = useState('');
  const [tradeOrShop, setTradeOrShop] = useState('');
  const [smsNotification, setSmsNotification] = useState<string | null>(null);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [isSendingOtp, setIsSendingOtp] = useState<boolean>(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<boolean>(false);
  const [isFirebaseBusy, setIsFirebaseBusy] = useState<boolean>(false);
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [otpProvider, setOtpProvider] = useState<'BACKEND' | 'FIREBASE'>('BACKEND');
  const [fbConfirmation, setFbConfirmation] = useState<any>(null);
  const [pendingFirebaseAuth, setPendingFirebaseAuth] = useState<FirebaseSignInOutput | null>(null);

  const clearError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const backendRoleForTab = (tab: AuthRoleTab): 'CUSTOMER' | 'CONTRACTOR' | 'VENDOR' => {
    if (tab === 'VENDOR') return 'VENDOR';
    if (tab === 'KARIGAR' || tab === 'CONTRACTOR') return 'CONTRACTOR';
    return 'CUSTOMER';
  };

  const partnerTierForTab = (tab: AuthRoleTab): 'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR' | 'SUPPLIER' | undefined => {
    if (tab === 'KARIGAR') return 'SKILLED_WORKER';
    if (tab === 'CONTRACTOR') return 'TURNKEY_CONTRACTOR';
    if (tab === 'VENDOR') return 'SUPPLIER';
    return undefined;
  };
  const { isDark, toggleTheme, colors } = useTheme();

  const switchRole = (role: AuthRoleTab) => {
    setRoleTab(role);
    setPhone('');
    setTradeOrShop('');
    setOtp('');
    setVerificationToken(null);
    setFbConfirmation(null);
    setPendingFirebaseAuth(null);
    setSmsNotification(null);
    setResetSuccessMsg(null);
    setFieldErrors({});
    setStep('PHONE');
  };

  useEffect(() => {
    // FE-13: Always clear stale prefilled numbers or leftover auth banners when opening Login
    const t = setTimeout(() => {
      setPhone('');
      setOtp('');
      setSmsNotification(null);
      setFieldErrors({});
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const toggleSignupMode = (signup: boolean) => {
    setIsEmailSignup(signup);
    setFieldErrors({});
    setResetSuccessMsg(null);
  };

  const persistWebUserAndNotify = (userObj: any, refreshTok?: string) => {
    const selectedTier = partnerTierForTab(activeRoleTab);
    const enrichedUser =
      selectedTier && !userObj?.partnerTier && (userObj?.role === 'CONTRACTOR' || userObj?.role === 'VENDOR')
        ? { ...userObj, partnerTier: selectedTier }
        : userObj;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('setu_current_user', JSON.stringify(enrichedUser));
        if (refreshTok) window.localStorage.setItem('setu_refresh_token', refreshTok);
        window.sessionStorage?.setItem('setu_session_active', 'true');
      } catch {
        // Ignore private mode quota error
      }
    }
    onLoginSuccess(enrichedUser);
  };

  const completeBackendFirebaseExchange = async (fbAuth: FirebaseSignInOutput, phoneOverride?: string) => {
    const safeRole = backendRoleForTab(activeRoleTab);
    const safeTier = partnerTierForTab(activeRoleTab);
    const cleanPhone = (phoneOverride || fbAuth.phone || '').replace(/\D/g, '').slice(-10);
    const data = await ApiService.firebaseAuth({
      idToken: fbAuth.idToken,
      phone: INDIAN_MOBILE_REGEX.test(cleanPhone) ? cleanPhone : undefined,
      fullName: (name || fbAuth.name || '').trim() || undefined,
      role: safeRole,
      partnerTier: safeTier,
      tradeOrShop:
        tradeOrShop.trim() ||
        (activeRoleTab === 'KARIGAR' ? 'Karigar' : undefined),
      avatarUrl: fbAuth.avatarUrl || undefined,
    });

    if (data && data.success && data.needsPhone) {
      setPendingFirebaseAuth(fbAuth);
      if (fbAuth.name && !name) setName(fbAuth.name);
      setStep('COMPLETE_PHONE');
      return;
    }

    if (data && data.success && data.user) {
      if (data.token) ApiService.setAuthToken(data.token);
      persistWebUserAndNotify(data.user);
      return;
    }
    throw new Error(
      data?.error ||
        pickLang(
          language,
          'सर्वर सत्यापन विफल रहा।',
          'Server verification failed.',
          'Server verification fail ho gaya.'
        )
    );
  };

  useEffect(() => {
    let mounted = true;
    consumeFirebaseRedirectResult()
      .then(async (fbOut) => {
        if (!mounted || !fbOut) return;
        setIsFirebaseBusy(true);
        try {
          await completeBackendFirebaseExchange(fbOut);
        } catch (err: any) {
          showAppAlert(
            pickLang(language, 'लॉगिन त्रुटि', 'Sign-In Issue', 'Sign-In Error'),
            err.message || 'Authentication failed'
          );
        } finally {
          if (mounted) setIsFirebaseBusy(false);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async () => {
    if (!acceptedTerms) {
      setFieldErrors({
        terms: pickLang(
          language,
          'कृपया नियम और गोपनीयता नीति स्वीकार करें।',
          'Please accept the Terms & Privacy Policy.',
          'Please Terms & Privacy Policy accept karein.'
        ),
      });
      return;
    }
    setIsFirebaseBusy(true);
    setSmsNotification(null);
    setResetSuccessMsg(null);
    try {
      const fbOut = await signInWithFirebaseGoogle();
      if (!fbOut) return;
      await completeBackendFirebaseExchange(fbOut);
    } catch (err: any) {
      showAppAlert(
        pickLang(language, 'Google लॉगिन त्रुटि', 'Google Sign-In Issue', 'Google Login Issue'),
        mapFirebaseErrorMessage(err, language)
      );
    } finally {
      setIsFirebaseBusy(false);
    }
  };

  const handleEmailAuth = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const errors: Record<string, string> = {};

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = pickLang(
        language,
        'कृपया सही ईमेल पता दर्ज करें।',
        'Please enter a valid email address.',
        'Sahi email address daalein.'
      );
    }
    if (isEmailSignup && name.trim().length < 2) {
      errors.fullName = pickLang(
        language,
        'कृपया अपना पूरा नाम लिखें।',
        'Please enter your full name.',
        'Apna poora naam likhein.'
      );
    }
    const cleanSignupPhone = phone.replace(/\D/g, '').slice(-10);
    if (isEmailSignup && !INDIAN_MOBILE_REGEX.test(cleanSignupPhone)) {
      errors.phone = pickLang(
        language,
        'कृपया 6-9 से शुरू होने वाला 10-अंकीय मोबाइल नंबर दर्ज करें।',
        'Enter a valid 10-digit Indian mobile number (starts 6-9).',
        'Valid 10-digit mobile number (6-9 se shuru) daalein.'
      );
    }
    if (password.length < 6) {
      errors.password = pickLang(
        language,
        'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।',
        'Password must be at least 6 characters.',
        'Password kam se kam 6 characters ka hona chahiye.'
      );
    }
    if (isEmailSignup && password !== confirmPassword) {
      errors.confirmPassword = pickLang(
        language,
        'दोनों पासवर्ड मेल नहीं खा रहे हैं।',
        'Passwords do not match.',
        'Dono passwords match nahi kar rahe.'
      );
    }
    if (!acceptedTerms) {
      errors.terms = pickLang(
        language,
        'कृपया नियम व गोपनीयता नीति स्वीकार करें।',
        'Please accept Terms & Privacy Policy.',
        'Please Terms & Privacy accept karein.'
      );
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsFirebaseBusy(true);
    setSmsNotification(null);
    setResetSuccessMsg(null);
    try {
      // BE-01: Try SETU native backend password/email auth first (works seamlessly for Partners & Customers without DLT SMS!)
      if (!isEmailSignup) {
        const directRes = await ApiService.loginPassword(cleanEmail, password).catch(() => null);
        if (directRes && directRes.success && directRes.token && directRes.user) {
          ApiService.setAuthToken(directRes.token);
          persistWebUserAndNotify(directRes.user, directRes.refreshToken);
          return;
        }
      } else {
        const directReg = await ApiService.registerEmail({
          email: cleanEmail,
          password,
          phone: cleanSignupPhone,
          fullName: name.trim(),
          role: backendRoleForTab(activeRoleTab),
          partnerTier: partnerTierForTab(activeRoleTab),
        }).catch((err: any) => ({ success: false, error: err?.message }));
        if (directReg && directReg.success && directReg.token && directReg.user) {
          ApiService.setAuthToken(directReg.token);
          persistWebUserAndNotify(directReg.user, directReg.refreshToken);
          return;
        }
        if (directReg && directReg.error) {
          throw new Error(directReg.error);
        }
      }

      const fbOut = await signInOrRegisterWithFirebaseEmail(cleanEmail, password, isEmailSignup, name);
      if (fbOut.needsEmailVerification) {
        setSmsNotification(
          pickLang(
            language,
            `${cleanEmail} पर सत्यापन लिंक भेजा गया है। लिंक पर क्लिक करके ईमेल वेरिफाई करें।`,
            `Verification link sent to ${cleanEmail}. Verify via email link before login.`,
            `${cleanEmail} par verification link bheja gaya hai. Link se verify karein.`
          )
        );
        setStep('VERIFY_EMAIL');
        return;
      }
      await completeBackendFirebaseExchange(fbOut, phone);
    } catch (err: any) {
      showAppAlert(
        pickLang(language, 'ईमेल लॉगिन विफल', 'Email Auth Error', 'Email Login Failed'),
        err?.code ? mapFirebaseErrorMessage(err, language) : (err?.message || 'Login failed')
      );
    } finally {
      setIsFirebaseBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldErrors({
        email: pickLang(
          language,
          'पासवर्ड रीसेट लिंक भेजने के लिए ऊपर ईमेल दर्ज करें।',
          'Enter your registered email above to receive a reset link.',
          'Reset link bhejne ke liye upar apna email daalein.'
        ),
      });
      return;
    }
    setIsFirebaseBusy(true);
    setResetSuccessMsg(null);
    try {
      await sendFirebasePasswordReset(cleanEmail);
      const msg = pickLang(
        language,
        `${cleanEmail} पर पासवर्ड रीसेट लिंक भेजा गया है (Inbox/Spam जाँचें)।`,
        `Password reset email sent to ${cleanEmail}. Check Inbox or Spam.`,
        `${cleanEmail} par password reset link bhej diya gaya hai.`
      );
      setResetSuccessMsg(msg);
      showAppToast(msg, 'success');
    } catch (err: any) {
      const msg =
        err?.code === 'auth/user-not-found'
          ? pickLang(
              language,
              'इस ईमेल का पासवर्ड रीसेट उपलब्ध नहीं है — यदि आपने मोबाइल OTP से खाता बनाया था तो "मोबाइल OTP" टैब से तुरंत लॉगिन करें।',
              'No Firebase password account found for this email. If you signed up via Mobile OTP, use the Mobile OTP tab to sign in instantly.',
              'Is email ka Firebase reset record nahi mila. Agar aapne Mobile OTP se account banaya tha toh Mobile OTP tab se login karein.'
            )
          : mapFirebaseErrorMessage(err, language);
      showAppAlert(
        pickLang(language, 'रीसेट त्रुटि', 'Reset Error', 'Reset Error'),
        msg
      );
    } finally {
      setIsFirebaseBusy(false);
    }
  };

  const handleConfirmEmailVerified = async () => {
    setIsFirebaseBusy(true);
    try {
      const verified = await checkCurrentFirebaseEmailVerified();
      if (!verified) {
        showAppAlert(
          pickLang(language, 'अभी ईमेल सत्यापित नहीं है', 'Email Not Verified Yet', 'Email Verified Nahi Hai'),
          pickLang(
            language,
            'कृपया अपने ईमेल इनबॉक्स (या Spam) में भेजे गए सत्यापन लिंक पर क्लिक करें, फिर यहाँ क्लिक करें।',
            'Please open your Inbox (and Spam folder) and click the verification link first.',
            'Apne Inbox/Spam me verification link par click karein, fir yahan tap karein.'
          )
        );
        return;
      }
      setSmsNotification(null);
      await completeBackendFirebaseExchange(verified, phone);
    } catch (err: any) {
      showAppAlert(
        pickLang(language, 'सत्यापन त्रुटि', 'Verification Error', 'Verification Error'),
        mapFirebaseErrorMessage(err, language)
      );
    } finally {
      setIsFirebaseBusy(false);
    }
  };

  const handleResendEmailVerification = async () => {
    setIsFirebaseBusy(true);
    try {
      await resendCurrentFirebaseVerificationEmail();
      showAppToast(
        pickLang(
          language,
          `सत्यापन लिंक ${email.trim()} पर दोबारा भेजा गया।`,
          `Verification email resent to ${email.trim()}.`,
          `${email.trim()} par verification link dubara bheja gaya.`
        ),
        'success'
      );
    } catch (err: any) {
      showAppAlert(
        pickLang(language, 'त्रुटि', 'Resend Failed', 'Resend Failed'),
        mapFirebaseErrorMessage(err, language)
      );
    } finally {
      setIsFirebaseBusy(false);
    }
  };

  const handleCompleteGooglePhone = async () => {
    if (!pendingFirebaseAuth) return;
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const errors: Record<string, string> = {};
    if (!INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      errors.completePhone = pickLang(
        language,
        'कृपया 6-9 से शुरू होने वाला 10-अंकीय मोबाइल नंबर दर्ज करें।',
        'Enter a valid 10-digit Indian mobile number starting with 6-9.',
        '6-9 se shuru hone wala 10-digit mobile number daalein.'
      );
    }
    if (name.trim().length < 2) {
      errors.completeName = pickLang(
        language,
        'कृपया अपना पूरा नाम लिखें।',
        'Please enter your full name.',
        'Apna poora naam likhein.'
      );
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsFirebaseBusy(true);
    try {
      await completeBackendFirebaseExchange(pendingFirebaseAuth, cleanPhone);
    } catch (err: any) {
      showAppAlert(
        pickLang(language, 'त्रुटि', 'Save Failed', 'Save Failed'),
        err.message || 'Unable to save details'
      );
    } finally {
      setIsFirebaseBusy(false);
    }
  };

  const handleSendOtp = async (overridePhone?: string) => {
    const cleanPhone = (overridePhone ?? phone).replace(/\D/g, '').slice(-10);
    const errors: Record<string, string> = {};
    if (!INDIAN_MOBILE_REGEX.test(cleanPhone)) {
      errors.phone = pickLang(
        language,
        'कृपया 6, 7, 8 या 9 से शुरू होने वाला 10-अंकीय नंबर दर्ज करें।',
        'Please enter a valid 10-digit Indian mobile number (starts with 6-9).',
        '6, 7, 8 ya 9 se shuru hone wala 10-digit mobile number daalein.'
      );
    }
    if (!acceptedTerms) {
      errors.terms = pickLang(
        language,
        'कृपया नियम और गोपनीयता नीति स्वीकार करें।',
        'Please accept Terms & Privacy Policy.',
        'Please Terms & Privacy accept karein.'
      );
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSendingOtp(true);
    setSmsNotification(null);
    try {
      if (Platform.OS === 'web' && process.env.EXPO_PUBLIC_ENABLE_FIREBASE_PHONE === 'true') {
        try {
          const confirmation = await sendFirebasePhoneOtp(cleanPhone, 'setu-landing-recaptcha');
          setFbConfirmation(confirmation);
          setOtpProvider('FIREBASE');
          setOtp('');
          setSmsNotification(
            pickLang(
              language,
              `Firebase SMS: +91 ${cleanPhone.slice(0, 2)}XXXXXX${cleanPhone.slice(-2)} पर 6-अंकीय OTP भेजा गया है।`,
              `Firebase SMS: 6-digit OTP sent to +91 ${cleanPhone.slice(0, 2)}XXXXXX${cleanPhone.slice(-2)}`,
              `Firebase SMS: +91 ${cleanPhone.slice(0, 2)}XXXXXX${cleanPhone.slice(-2)} par 6-digit OTP bheja gaya.`
            )
          );
          setStep('OTP');
          return;
        } catch (fbErr: any) {
          const code = String(fbErr?.code || '');
          if (
            code !== 'auth/billing-not-enabled' &&
            code !== 'auth/operation-not-allowed' &&
            code !== 'auth/unauthorized-domain'
          ) {
            throw new Error(mapFirebaseErrorMessage(fbErr, language));
          }
        }
      }

      const data = await ApiService.sendOtp(cleanPhone);
      if (!data || !data.success) {
        throw new Error(
          data?.error ||
            pickLang(language, 'OTP भेजने में विफल', 'Failed to send OTP', 'OTP bhejne me problem aayi')
        );
      }

      if (data.verificationToken) {
        setVerificationToken(data.verificationToken);
      }
      setOtpProvider('BACKEND');

      if (data.demoOtp) {
        setOtp(data.demoOtp);
        setSmsNotification(
          pickLang(
            language,
            `सत्यापन कोड जारी हुआ: ${data.demoOtp}`,
            `Verification code issued: ${data.demoOtp}`,
            `Verification code: ${data.demoOtp}`
          )
        );
      } else if (data.smsDispatched === false) {
        const failMsg =
          (data.message ||
            pickLang(
              language,
              'SMS गेटवे अभी OTP नहीं भेज सका।',
              'SMS gateway could not deliver OTP right now.',
              'SMS gateway abhi OTP nahi bhej saka.'
            )) +
          pickLang(
            language,
            ' आप ऊपर Google या ईमेल लॉगिन (100% फ्री) से तुरंत जुड़ सकते हैं।',
            ' You can sign in instantly with Google or Email above (100% Free).',
            ' Aap upar Google ya Email login (100% Free) se turant login kar sakte hain.'
          );
        setSmsNotification(failMsg);
        showAppAlert(
          pickLang(language, 'SMS डिलीवरी त्रुटि', 'SMS Delivery Issue', 'SMS Delivery Issue'),
          failMsg
        );
        return;
      } else {
        setSmsNotification(
          pickLang(
            language,
            `SMS: +91 ${cleanPhone.slice(0, 2)}XXXXXX${cleanPhone.slice(-2)} पर 4-अंकीय सत्यापन कोड भेजा गया है।`,
            `SMS: 4-digit OTP sent to +91 ${cleanPhone.slice(0, 2)}XXXXXX${cleanPhone.slice(-2)}`,
            `SMS: +91 ${cleanPhone.slice(0, 2)}XXXXXX${cleanPhone.slice(-2)} par 4-digit OTP bheja gaya.`
          )
        );
      }
      setStep('OTP');
    } catch (err: any) {
      showAppAlert(
        pickLang(language, 'OTP विफलता', 'OTP Send Failed', 'OTP Send Failed'),
        err.message ||
          pickLang(
            language,
            'OTP भेजने में असमर्थ। कृपया नेटवर्क जाँचें।',
            'Unable to send OTP. Please check your connection.',
            'OTP bhejne me samasya. Network check karein.'
          )
      );
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const minLen = otpProvider === 'FIREBASE' ? 6 : 4;
    const errors: Record<string, string> = {};
    if (!otp || otp.trim().length < minLen) {
      errors.otp = pickLang(
        language,
        `कृपया ${minLen}-अंकीय OTP कोड डालें।`,
        `Please enter the ${minLen}-digit code.`,
        `Please ${minLen}-digit OTP code daalein.`
      );
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsVerifyingOtp(true);
    try {
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      if (otpProvider === 'FIREBASE' && fbConfirmation) {
        const fbOut = await confirmFirebasePhoneOtp(fbConfirmation, otp);
        await completeBackendFirebaseExchange(fbOut, cleanPhone);
        return;
      }

      const safeRole = backendRoleForTab(activeRoleTab);
      const data = await ApiService.verifyOtp({
        phone: cleanPhone,
        otp: otp.trim(),
        verificationToken,
        fullName: name.trim() || undefined,
        role: safeRole,
        partnerTier: partnerTierForTab(activeRoleTab),
        tradeOrShop:
          tradeOrShop.trim() ||
          (activeRoleTab === 'KARIGAR' ? 'Karigar' : undefined),
      });

      if (data && data.success && data.user) {
        if (data.token) {
          ApiService.setAuthToken(data.token);
        }
        persistWebUserAndNotify(data.user);
      } else {
        throw new Error(
          data?.error ||
            pickLang(language, 'सत्यापन विफल रहा।', 'Verification failed.', 'Verification fail ho gaya.')
        );
      }
    } catch (err: any) {
      showAppAlert(
        pickLang(language, 'सत्यापन विफल', 'Verification Failed', 'Verification Failed'),
        err?.code
          ? mapFirebaseErrorMessage(err, language)
          : err.message ||
            pickLang(
              language,
              'अमान्य OTP कोड या सर्वर द्वारा अस्वीकार।',
              'Invalid OTP or server rejection.',
              'Galat OTP ya server rejection.'
            )
      );
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const logoSource = getSetuLogo(language);
  const { isCompactPhone, isSplitDesktop, isTabletOrDesktop } = useResponsive();

  const roleOptions: Array<{
    id: AuthRoleTab;
    icon: 'user' | 'wrench' | 'hammer' | 'store';
    label: string;
  }> = [
    {
      id: 'CUSTOMER',
      icon: 'user',
      label: pickLang(language, 'ग्राहक', 'Customer', 'Grahak'),
    },
    {
      id: 'KARIGAR',
      icon: 'wrench',
      label: pickLang(language, 'कारीगर', 'Karigar', 'Karigar'),
    },
    {
      id: 'CONTRACTOR',
      icon: 'hammer',
      label: pickLang(language, 'टर्नकी एजेंसी', 'Agency / Contractor', 'Turnkey Agency'),
    },
    {
      id: 'VENDOR',
      icon: 'store',
      label: pickLang(language, 'सप्लायर दुकान', 'Supplier Store', 'Supplier Store'),
    },
  ];
  const visibleRoleOptions = isCustomerLocked
    ? roleOptions.filter((r) => r.id === 'CUSTOMER')
    : isPartnerPortal
    ? roleOptions.filter((r) => r.id !== 'CUSTOMER')
    : roleOptions;

  const renderTermsCheckbox = () => (
    <View style={styles.termsWrap}>
      <TouchableOpacity
        style={styles.termsRow}
        onPress={() => {
          setAcceptedTerms(!acceptedTerms);
          clearError('terms');
        }}
        activeOpacity={0.8}
      >
        <View
          style={[
            styles.checkboxBox,
            acceptedTerms && styles.checkboxBoxChecked,
            fieldErrors.terms && styles.checkboxBoxError,
          ]}
        >
          {acceptedTerms && <SetuIcon name="check" size={12} color="#FFFFFF" strokeWidth={3} />}
        </View>
        <Text style={[styles.termsText, { color: colors.textSecondary }]}>
          {pickLang(
            language,
            'मैं SETU की सेवा शर्तों व गोपनीयता नीति से सहमत हूँ',
            'I agree to SETU Terms of Service & Privacy Policy',
            'Main SETU ki Terms & Privacy Policy se sahmat hoon'
          )}
        </Text>
      </TouchableOpacity>
      {fieldErrors.terms ? <Text style={styles.errorText}>{fieldErrors.terms}</Text> : null}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Clean Single-Row Top Header */}
      <View style={[styles.topBar, { backgroundColor: colors.headerBg, borderBottomColor: colors.headerBorder }]}>
        <View style={[styles.topBarInner, isTabletOrDesktop && styles.topBarInnerDesktop]}>
          <View style={styles.brandRow}>
            <View style={styles.topLogoBadgeContainer}>
              <Image source={logoSource} style={styles.topLogoImage} resizeMode="cover" />
            </View>
            <View>
              <Text style={[styles.brandTitle, { color: colors.headerText }, isCompactPhone && { fontSize: 16 }]}>
                {isPartnerPortal
                  ? language === 'hi'
                    ? 'सेतु पार्टनर'
                    : 'SETU Partner'
                  : language === 'hi'
                  ? 'सेतु'
                  : 'SETU'}
              </Text>
              <Text style={[styles.brandSub, { color: colors.textMuted }]}>
                {isPartnerPortal
                  ? pickLang(language, 'कारीगर • टर्नकी एजेंसी • सप्लायर ऐप', 'Karigar • Turnkey Agency • Store App', 'Karigar • Agency • Store Partner App')
                  : pickLang(language, 'निर्माण & सेवा नेटवर्क', 'Build & Home Network', 'Build & Service Network')}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.cardBorder,
              backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={toggleTheme}
            activeOpacity={0.82}
            accessibilityLabel={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            <SetuIcon name={isDark ? 'sun' : 'moon'} size={16} color={isDark ? '#FBBF24' : '#334155'} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isSplitDesktop && styles.scrollContentDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.authGrid, isSplitDesktop && styles.authGridDesktop]}>
          {/* Left Column: Hero Brand Panel */}
          <View
            style={[
              styles.welcomeCard,
              isCompactPhone && { paddingVertical: 10, marginBottom: 10 },
              isSplitDesktop && styles.welcomeCardDesktop,
            ]}
          >
            <View
              style={[
                styles.welcomeLogoContainer,
                isCompactPhone && { width: 64, height: 64, borderRadius: 16, marginBottom: 10 },
                isSplitDesktop && { width: 88, height: 88, borderRadius: 22, marginBottom: 18 },
              ]}
            >
              <Image source={logoSource} style={styles.welcomeLogoImage} resizeMode="cover" />
            </View>

            <Text
              style={[
                styles.welcomeTitle,
                { color: colors.text },
                isSplitDesktop && { fontSize: 30, textAlign: 'left', marginBottom: 8 },
              ]}
            >
              {isPartnerPortal
                ? pickLang(language, 'SETU पार्टनर वर्कस्पेस', 'SETU Partner App', 'SETU Partner Workspace')
                : t.welcomeTitle}
            </Text>
            <Text
              style={[
                styles.welcomeTagline,
                isSplitDesktop && { fontSize: 16, textAlign: 'left', marginBottom: 10 },
              ]}
            >
              {isPartnerPortal
                ? pickLang(
                    language,
                    'सीधे ग्राहक लीड्स, क्विक 15m अलर्ट और पक्का पेमेंट',
                    'Direct Local Leads, 15m Urgent Rings & Escrow Payouts',
                    'Seedhe Leads, Quick 15m Alerts & Safe Payouts'
                  )
                : t.welcomeSub}
            </Text>
            <Text
              style={[
                styles.welcomeDesc,
                { color: colors.textSecondary },
                isSplitDesktop && { fontSize: 14, textAlign: 'left', lineHeight: 22, maxWidth: 440 },
              ]}
            >
              {isPartnerPortal
                ? pickLang(
                    language,
                    'कारीगर, टर्नकी कॉन्ट्रैक्टर और मटेरियल सप्लायर के लिए समर्पित बिज़नेस ऐप। शुरुआती 30 दिन ₹0 प्लेटफॉर्म शुल्क।',
                    'Dedicated business app for verified artisans, turnkey contractors, and material suppliers. First 30 days ₹0 platform fee.',
                    'Karigar, Turnkey Contractors aur Suppliers ka alag business app. Pehle 30 din ₹0 platform fee.'
                  )
                : t.welcomeDesc}
            </Text>

            <View
              style={[
                styles.trustPillarsRow,
                isSplitDesktop && { justifyContent: 'flex-start', marginTop: 22, gap: 10 },
              ]}
            >
              <View style={[styles.trustPillar, { backgroundColor: colors.surface, borderColor: colors.cardBorder }, isSplitDesktop && styles.trustPillarDesktop]}>
                <SetuIcon name="shield-check" size={14} color="#059669" />
                <Text style={[styles.trustPillarText, { color: colors.text }]}>
                  {pickLang(language, '100% वेरिफाइड', '100% Verified', '100% Verified')}
                </Text>
              </View>
              <View style={[styles.trustPillar, { backgroundColor: colors.surface, borderColor: colors.cardBorder }, isSplitDesktop && styles.trustPillarDesktop]}>
                <SetuIcon name="lock" size={13} color="#0284C7" />
                <Text style={[styles.trustPillarText, { color: colors.text }]}>
                  {pickLang(language, 'एस्क्रो सुरक्षित', 'Escrow Safe', 'Escrow Safe')}
                </Text>
              </View>
              <View style={[styles.trustPillar, { backgroundColor: colors.surface, borderColor: colors.cardBorder }, isSplitDesktop && styles.trustPillarDesktop]}>
                <SetuIcon name="zap" size={13} color="#EA580C" />
                <Text style={[styles.trustPillarText, { color: colors.text }]}>
                  {pickLang(language, '15m विज़िट', '15m Visit', '15m Visit')}
                </Text>
              </View>
            </View>
          </View>

          {/* Right Column: Language Confirmation + Role Selector + Auth Card */}
          <View style={[styles.authRightCol, isSplitDesktop && styles.authRightColDesktop]}>
            {/* Confirm Preferred Language Right on Login / Welcome */}
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                padding: 12,
                marginBottom: 12,
                borderWidth: 1,
                borderColor: colors.cardBorder,
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>
                🌐 {pickLang(language, 'आप किस भाषा में आसानी से चलाना चाहेंगे?', 'Which language do you prefer?', 'Aap kis bhasha me chalana chahenge?')}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[
                  { id: 'hi' as const, label: '🇮🇳 हिन्दी', sub: 'Hindi' },
                  { id: 'en' as const, label: 'English', sub: 'Simple' },
                  { id: 'hinglish' as const, label: 'Hinglish', sub: 'Mix' },
                ].map((opt) => {
                  const selected = language === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => onToggleLanguage(opt.id)}
                      activeOpacity={0.85}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        paddingHorizontal: 6,
                        borderRadius: 12,
                        alignItems: 'center',
                        backgroundColor: selected ? '#EA580C' : isDark ? '#1E293B' : '#F1F5F9',
                        borderWidth: 1,
                        borderColor: selected ? '#EA580C' : colors.cardBorder,
                      }}
                    >
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: selected ? '#FFFFFF' : colors.text }}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {smsNotification && (
              <View style={styles.smsBanner}>
                <View style={styles.smsIcon}>
                  <SetuIcon name="message" size={17} color="#0284C7" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.smsTitle}>
                    {pickLang(language, 'सूचना', 'Notification', 'Notification')}
                  </Text>
                  <Text style={styles.smsBody}>{smsNotification}</Text>
                </View>
              </View>
            )}

            {/* Role Tabs: Hidden on single-purpose Customer App, Partner-only on Partner App, Full 4-tab on Unified Web */}
            {visibleRoleOptions.length > 1 && (
            <View style={styles.roleTabsWrap}>
              <Text style={[styles.roleTabsLabel, { color: colors.textSecondary }]}>
                {isPartnerPortal
                  ? pickLang(language, 'अपना पार्टनर वर्ग चुनें:', 'Select your partner role:', 'Apna partner role chunein:')
                  : pickLang(language, 'अपनी भूमिका चुनें:', 'Select your role:', 'Apna role chunein:')}
              </Text>
              <View style={[styles.roleTabsGrid, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
                {visibleRoleOptions.map((item) => {
                  const active = activeRoleTab === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.roleTab,
                        !active && { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' },
                        active && styles.roleTabActive,
                      ]}
                      onPress={() => switchRole(item.id)}
                      activeOpacity={0.8}
                    >
                      <SetuIcon
                        name={item.icon}
                        size={14}
                        color={active ? '#FFFFFF' : colors.textSecondary}
                      />
                      <Text style={[styles.roleTabText, !active && { color: colors.text }, active && styles.roleTabTextActive]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            )}

            <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
              {step === 'PHONE' ? (
                <View>
                  {Platform.OS === 'web' && (
                    <>
                      <TouchableOpacity
                        style={styles.googleBtn}
                        onPress={handleGoogleSignIn}
                        disabled={isFirebaseBusy || isSendingOtp}
                        activeOpacity={0.85}
                      >
                        {isFirebaseBusy ? (
                          <ActivityIndicator color="#0F172A" size="small" />
                        ) : (
                          <>
                            <View style={styles.googleBadge}>
                              <Text style={styles.googleBadgeText}>G</Text>
                            </View>
                            <Text style={styles.googleBtnText}>
                              {pickLang(
                                language,
                                'Google से तुरंत लॉगिन करें (100% फ्री)',
                                'Continue with Google (Instant & Free)',
                                'Google se turant login karein (100% Free)'
                              )}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>

                      <View style={styles.orDividerRow}>
                        <View style={styles.orDividerLine} />
                        <Text style={styles.orDividerText}>
                          {pickLang(language, 'या फ़ोन / ईमेल से जुड़ें', 'OR USE PHONE / EMAIL', 'YA PHONE / EMAIL SE LOGIN')}
                        </Text>
                        <View style={styles.orDividerLine} />
                      </View>
                    </>
                  )}

                  {/* Auth Channel Switcher */}
                  <View style={styles.channelToggleRow}>
                    <TouchableOpacity
                      style={[styles.channelPill, authChannel === 'PHONE' && styles.channelPillActive]}
                      onPress={() => {
                        setAuthChannel('PHONE');
                        setFieldErrors({});
                      }}
                    >
                      <SetuIcon
                        name="phone"
                        size={13}
                        color={authChannel === 'PHONE' ? '#FFFFFF' : '#475569'}
                      />
                      <Text style={[styles.channelPillText, authChannel === 'PHONE' && styles.channelPillTextActive]}>
                        {pickLang(language, 'मोबाइल OTP', 'Mobile OTP', 'Mobile OTP')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.channelPill, authChannel === 'EMAIL' && styles.channelPillActive]}
                      onPress={() => {
                        setAuthChannel('EMAIL');
                        setFieldErrors({});
                      }}
                    >
                      <SetuIcon
                        name="message"
                        size={13}
                        color={authChannel === 'EMAIL' ? '#FFFFFF' : '#475569'}
                      />
                      <Text style={[styles.channelPillText, authChannel === 'EMAIL' && styles.channelPillTextActive]}>
                        {pickLang(language, 'ईमेल लॉगिन (फ्री)', 'Email Login (Free)', 'Email Login (Free)')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {authChannel === 'PHONE' ? (
                    <>
                      <Text style={[styles.inputLabel, { color: colors.text }]}>{t.enterMobile}</Text>
                      <View
                        style={[
                          styles.phoneInputRow,
                          { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder },
                          fieldErrors.phone && styles.inputBorderError,
                        ]}
                      >
                        <View style={[styles.flagBox, { backgroundColor: colors.surfaceMuted, borderRightColor: colors.cardBorder }]}>
                          <Text style={[styles.flagText, { color: colors.text }]}>IN +91</Text>
                        </View>
                        <TextInput
                          style={[styles.phoneInput, { color: colors.text }]}
                          placeholder="98XXXXXXXX"
                          placeholderTextColor="#94A3B8"
                          keyboardType="phone-pad"
                          autoComplete="off"
                          textContentType="none"
                          maxLength={10}
                          value={phone}
                          onChangeText={(txt) => {
                            setPhone(txt.replace(/\D/g, '').slice(0, 10));
                            clearError('phone');
                          }}
                        />
                      </View>
                      {fieldErrors.phone ? <Text style={styles.errorText}>{fieldErrors.phone}</Text> : null}

                      {renderTermsCheckbox()}

                      <TouchableOpacity
                        style={[styles.submitBtn, { backgroundColor: colors.goldCta }]}
                        onPress={() => handleSendOtp()}
                        disabled={isSendingOtp || isFirebaseBusy}
                        activeOpacity={0.85}
                      >
                        {isSendingOtp ? (
                          <ActivityIndicator color="#111827" size="small" />
                        ) : (
                          <View style={styles.btnContentRow}>
                            <Text style={[styles.submitBtnText, { color: '#111827' }]}>{t.getOtp}</Text>
                            <SetuIcon name="arrow-right" size={16} color="#111827" />
                          </View>
                        )}
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <View style={[styles.channelToggleRow, { marginBottom: 12 }]}>
                        <TouchableOpacity
                          style={[styles.channelPill, !isEmailSignup && styles.channelPillActive]}
                          onPress={() => toggleSignupMode(false)}
                        >
                          <Text style={[styles.channelPillText, !isEmailSignup && styles.channelPillTextActive]}>
                            {pickLang(language, 'साइन इन', 'Sign In', 'Sign In')}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.channelPill, isEmailSignup && styles.channelPillActive]}
                          onPress={() => toggleSignupMode(true)}
                        >
                          <Text style={[styles.channelPillText, isEmailSignup && styles.channelPillTextActive]}>
                            {pickLang(language, 'नया खाता बनाएं', 'Create Account', 'Create Account')}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {isEmailSignup && (
                        <>
                          <Text style={[styles.inputLabel, { color: colors.text }]}>
                            {pickLang(language, 'पूरा नाम', 'Full Name', 'Poora Naam (Full Name)')}
                          </Text>
                          <TextInput
                            style={[styles.nameInput, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder, color: colors.text }, fieldErrors.fullName && styles.inputBorderError]}
                            placeholder={pickLang(language, 'जैसे: अमित सिंह', 'e.g. Amit Singh', 'Jaise: Amit Singh')}
                            placeholderTextColor="#94A3B8"
                            value={name}
                            onChangeText={(v) => {
                              setName(v);
                              clearError('fullName');
                            }}
                          />
                          {fieldErrors.fullName ? (
                            <Text style={styles.errorText}>{fieldErrors.fullName}</Text>
                          ) : null}
                          <Text style={[styles.inputLabel, { color: colors.text }]}>
                            {pickLang(language, '10-अंकीय मोबाइल नंबर', '10-Digit Mobile Number', '10-Digit Mobile Number')}
                          </Text>
                          <TextInput
                            style={[styles.nameInput, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder, color: colors.text }, fieldErrors.phone && styles.inputBorderError]}
                            placeholder="98XXXXXXXX"
                            placeholderTextColor="#94A3B8"
                            keyboardType="phone-pad"
                            maxLength={10}
                            autoComplete="off"
                            value={phone}
                            onChangeText={(v) => {
                              setPhone(v.replace(/\D/g, '').slice(0, 10));
                              clearError('phone');
                            }}
                          />
                          {fieldErrors.phone ? (
                            <Text style={styles.errorText}>{fieldErrors.phone}</Text>
                          ) : null}
                        </>
                      )}

                      <Text style={[styles.inputLabel, { color: colors.text }]}>
                        {pickLang(language, 'ईमेल पता', 'Email Address', 'Email Address')}
                      </Text>
                      <TextInput
                        style={[styles.nameInput, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder, color: colors.text }, fieldErrors.email && styles.inputBorderError]}
                        placeholder="name@example.com"
                        placeholderTextColor="#94A3B8"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        value={email}
                        onChangeText={(v) => {
                          setEmail(v);
                          clearError('email');
                          setResetSuccessMsg(null);
                        }}
                      />
                      {fieldErrors.email ? <Text style={styles.errorText}>{fieldErrors.email}</Text> : null}

                      <View style={styles.labelRowBetween}>
                        <Text style={[styles.inputLabel, { color: colors.text }]}>
                          {pickLang(language, 'पासवर्ड (कम से कम 6 अक्षर)', 'Password (min 6 chars)', 'Password (min 6 chars)')}
                        </Text>
                        {!isEmailSignup && (
                          <TouchableOpacity onPress={handleForgotPassword} disabled={isFirebaseBusy}>
                            <Text style={styles.forgotLink}>
                              {pickLang(language, 'पासवर्ड भूल गए?', 'Forgot Password?', 'Forgot Password?')}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                      <View style={[styles.passwordRow, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }, fieldErrors.password && styles.inputBorderError]}>
                        <TextInput
                          style={[styles.passwordInput, { color: colors.text }]}
                          placeholder="••••••••"
                          placeholderTextColor="#94A3B8"
                          secureTextEntry={!showPassword}
                          value={password}
                          onChangeText={(v) => {
                            setPassword(v);
                            clearError('password');
                          }}
                        />
                        <TouchableOpacity
                          style={styles.eyeBtn}
                          onPress={() => setShowPassword(!showPassword)}
                          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                        >
                          <SetuIcon name={showPassword ? 'eye-off' : 'eye'} size={17} color="#94A3B8" />
                        </TouchableOpacity>
                      </View>
                      {fieldErrors.password ? <Text style={styles.errorText}>{fieldErrors.password}</Text> : null}

                      {isEmailSignup && (
                        <>
                          <Text style={[styles.inputLabel, { color: colors.text }]}>
                            {pickLang(language, 'पासवर्ड दोबारा दर्ज करें', 'Confirm Password', 'Confirm Password')}
                          </Text>
                          <View style={[styles.passwordRow, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }, fieldErrors.confirmPassword && styles.inputBorderError]}>
                            <TextInput
                              style={[styles.passwordInput, { color: colors.text }]}
                              placeholder="••••••••"
                              placeholderTextColor="#94A3B8"
                              secureTextEntry={!showConfirmPassword}
                              value={confirmPassword}
                              onChangeText={(v) => {
                                setConfirmPassword(v);
                                clearError('confirmPassword');
                              }}
                            />
                            <TouchableOpacity
                              style={styles.eyeBtn}
                              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                              accessibilityLabel={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            >
                              <SetuIcon name={showConfirmPassword ? 'eye-off' : 'eye'} size={17} color="#64748B" />
                            </TouchableOpacity>
                          </View>
                          {fieldErrors.confirmPassword ? (
                            <Text style={styles.errorText}>{fieldErrors.confirmPassword}</Text>
                          ) : null}
                        </>
                      )}

                      {resetSuccessMsg ? (
                        <View style={styles.resetInfoBanner}>
                          <SetuIcon name="check-circle" size={14} color="#059669" />
                          <Text style={styles.resetInfoText}>{resetSuccessMsg}</Text>
                        </View>
                      ) : null}

                      {renderTermsCheckbox()}

                      <TouchableOpacity
                        style={styles.submitBtn}
                        onPress={handleEmailAuth}
                        disabled={isFirebaseBusy}
                        activeOpacity={0.85}
                      >
                        {isFirebaseBusy ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : (
                          <View style={styles.btnContentRow}>
                            <Text style={styles.submitBtnText}>
                              {isEmailSignup
                                ? pickLang(language, 'ईमेल से नया खाता बनाएं', 'Create Account with Email', 'Email se Naya Account Banayein')
                                : pickLang(language, 'ईमेल से साइन इन करें', 'Sign In with Email', 'Email se Sign In Karein')}
                            </Text>
                            <SetuIcon name="arrow-right" size={16} color="#FFFFFF" />
                          </View>
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.emailModeSwitchBtn}
                        onPress={() => toggleSignupMode(!isEmailSignup)}
                      >
                        <Text style={styles.emailModeSwitchText}>
                          {isEmailSignup
                            ? pickLang(language, 'पहले से खाता है? साइन इन करें', 'Already have an account? Sign In', 'Pehle se account hai? Sign In karein')
                            : pickLang(language, 'नए यूज़र हैं? नया ईमेल खाता बनाएं', 'New here? Create Email Account', 'Naye user hain? Create Email Account')}
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              ) : step === 'VERIFY_EMAIL' ? (
                <View>
                  <Text style={styles.inputLabel}>
                    {pickLang(
                      language,
                      `${email.trim()} पर सत्यापन लिंक भेजा गया है। कृपया Gmail / Inbox या Spam में लिंक पर क्लिक करें।`,
                      `Verification link sent to ${email.trim()}. Click the link in Inbox/Spam before logging in.`,
                      `${email.trim()} par verification link bheja gaya hai. Inbox ya Spam check karke verify karein.`
                    )}
                  </Text>

                  <TouchableOpacity
                    style={[styles.submitBtn, { backgroundColor: '#059669', marginTop: 8 }]}
                    onPress={handleConfirmEmailVerified}
                    disabled={isFirebaseBusy}
                    activeOpacity={0.85}
                  >
                    {isFirebaseBusy ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <View style={styles.btnContentRow}>
                        <SetuIcon name="check-circle" size={16} color="#FFFFFF" />
                        <Text style={styles.submitBtnText}>
                          {pickLang(language, 'ईमेल सत्यापित हो गया — आगे बढ़ें', 'I Verified My Email — Continue', 'Email Verify Ho Gaya — Aage Badhein')}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.emailModeSwitchBtn}
                    onPress={handleResendEmailVerification}
                    disabled={isFirebaseBusy}
                  >
                    <View style={styles.btnContentRow}>
                      <SetuIcon name="refresh" size={13} color="#EA580C" />
                      <Text style={styles.emailModeSwitchText}>
                        {pickLang(language, 'वेरिफिकेशन लिंक दोबारा भेजें', 'Resend Verification Email', 'Verification Link Dubara Bhejein')}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.emailModeSwitchBtn} onPress={() => setStep('PHONE')}>
                    <View style={styles.btnContentRow}>
                      <SetuIcon name="arrow-left" size={13} color="#475569" />
                      <Text style={[styles.emailModeSwitchText, { color: '#475569' }]}>
                        {pickLang(language, 'लॉगिन विकल्प बदलें', 'Change Login Method', 'Login Method Badlein')}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              ) : step === 'COMPLETE_PHONE' ? (
                <View>
                  <Text style={styles.inputLabel}>
                    {pickLang(
                      language,
                      'अकाउंट सत्यापित! संपर्क व ऑर्डर अलर्ट के लिए 10-अंकीय मोबाइल नंबर डालें:',
                      'Verified! Enter your 10-digit Indian mobile number to continue:',
                      'Account verified! Order alert ke liye 10-digit mobile number daalein:'
                    )}
                  </Text>
                  <View style={[styles.phoneInputRow, fieldErrors.completePhone && styles.inputBorderError]}>
                    <View style={styles.flagBox}>
                      <Text style={styles.flagText}>IN +91</Text>
                    </View>
                    <TextInput
                      style={styles.phoneInput}
                      placeholder="98XXXXXXXX"
                      placeholderTextColor="#94A3B8"
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={phone}
                      onChangeText={(txt) => {
                        setPhone(txt.replace(/\D/g, '').slice(0, 10));
                        clearError('completePhone');
                      }}
                      autoFocus
                    />
                  </View>
                  {fieldErrors.completePhone ? (
                    <Text style={styles.errorText}>{fieldErrors.completePhone}</Text>
                  ) : null}

                  <TextInput
                    style={[styles.nameInput, fieldErrors.completeName && styles.inputBorderError]}
                    placeholder={pickLang(language, 'आपका पूरा नाम (जैसे: अमित सिंह)', 'Full Name (e.g. Amit Singh)', 'Poora Naam (e.g. Amit Singh)')}
                    placeholderTextColor="#94A3B8"
                    value={name}
                    onChangeText={(v) => {
                      setName(v);
                      clearError('completeName');
                    }}
                  />
                  {fieldErrors.completeName ? (
                    <Text style={styles.errorText}>{fieldErrors.completeName}</Text>
                  ) : null}

                  {(activeRoleTab === 'KARIGAR' || activeRoleTab === 'CONTRACTOR') && (
                    <TextInput
                      style={styles.nameInput}
                      placeholder={pickLang(
                        language,
                        'कारीगरी विधा (जैसे: बढ़ई, प्लंबर, राजमिस्त्री)',
                        'Trade / Skill (e.g. Carpenter, Plumber, Mason)',
                        'Skill / Trade (e.g. Plumber, Mistri, Electrician)'
                      )}
                      placeholderTextColor="#94A3B8"
                      value={tradeOrShop}
                      onChangeText={setTradeOrShop}
                    />
                  )}

                  {activeRoleTab === 'VENDOR' && (
                    <TextInput
                      style={styles.nameInput}
                      placeholder={pickLang(
                        language,
                        'दुकान या व्यापार का नाम (जैसे: गुप्ता हार्डवेयर)',
                        'Shop / Business Name (e.g. Gupta Hardware)',
                        'Dukaan / Store Name'
                      )}
                      placeholderTextColor="#94A3B8"
                      value={tradeOrShop}
                      onChangeText={setTradeOrShop}
                    />
                  )}

                  <TouchableOpacity
                    style={styles.submitBtn}
                    onPress={handleCompleteGooglePhone}
                    disabled={isFirebaseBusy}
                    activeOpacity={0.85}
                  >
                    {isFirebaseBusy ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <View style={styles.btnContentRow}>
                        <Text style={styles.submitBtnText}>
                          {pickLang(language, 'नंबर सेव करें और आगे बढ़ें', 'Save & Enter SETU', 'Save Karein & Aage Badhein')}
                        </Text>
                        <SetuIcon name="arrow-right" size={16} color="#FFFFFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <View style={styles.otpHeaderRow}>
                    <Text style={styles.inputLabel}>
                      {pickLang(
                        language,
                        `+91 ${phone} पर आया ${otpProvider === 'FIREBASE' ? 6 : 4}-अंकीय OTP दर्ज करें:`,
                        `Enter ${otpProvider === 'FIREBASE' ? 6 : 4}-Digit OTP sent to +91 ${phone}:`,
                        `+91 ${phone} par aaya ${otpProvider === 'FIREBASE' ? 6 : 4}-digit OTP daalein:`
                      )}
                    </Text>
                    <TouchableOpacity onPress={() => setStep('PHONE')}>
                      <Text style={styles.changePhoneText}>
                        {pickLang(language, 'नंबर बदलें', 'Change', 'Badlein')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <TextInput
                    style={[styles.otpInput, fieldErrors.otp && styles.inputBorderError]}
                    placeholder={otpProvider === 'FIREBASE' ? '123456' : '1234'}
                    placeholderTextColor="#CBD5E1"
                    keyboardType="number-pad"
                    maxLength={otpProvider === 'FIREBASE' ? 6 : 4}
                    value={otp}
                    onChangeText={(v) => {
                      setOtp(v.replace(/\D/g, ''));
                      clearError('otp');
                    }}
                    autoFocus
                  />
                  {fieldErrors.otp ? <Text style={styles.errorText}>{fieldErrors.otp}</Text> : null}

                  <TextInput
                    style={styles.nameInput}
                    placeholder={pickLang(language, 'आपका पूरा नाम (जैसे: अमित सिंह)', 'Full Name (e.g. Amit Singh)', 'Poora Naam (e.g. Amit Singh)')}
                    placeholderTextColor="#94A3B8"
                    value={name}
                    onChangeText={setName}
                  />

                  {(activeRoleTab === 'KARIGAR' || activeRoleTab === 'CONTRACTOR') && (
                    <TextInput
                      style={styles.nameInput}
                      placeholder={pickLang(
                        language,
                        'कारीगरी विधा (जैसे: बढ़ई, प्लंबर, राजमिस्त्री)',
                        'Trade / Skill (e.g. Carpenter, Plumber, Mason)',
                        'Skill / Trade (e.g. Plumber, Carpenter)'
                      )}
                      placeholderTextColor="#94A3B8"
                      value={tradeOrShop}
                      onChangeText={setTradeOrShop}
                    />
                  )}

                  {activeRoleTab === 'VENDOR' && (
                    <TextInput
                      style={styles.nameInput}
                      placeholder={pickLang(
                        language,
                        'दुकान या व्यापार का नाम (जैसे: गुप्ता हार्डवेयर)',
                        'Shop / Business Name (e.g. Gupta Hardware)',
                        'Dukaan / Store Name'
                      )}
                      placeholderTextColor="#94A3B8"
                      value={tradeOrShop}
                      onChangeText={setTradeOrShop}
                    />
                  )}

                  <TouchableOpacity
                    style={styles.submitBtn}
                    onPress={handleVerifyOtp}
                    disabled={isVerifyingOtp}
                    activeOpacity={0.85}
                  >
                    {isVerifyingOtp ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <View style={styles.btnContentRow}>
                        <Text style={styles.submitBtnText}>{t.verifyOtp}</Text>
                        <SetuIcon name="arrow-right" size={16} color="#FFFFFF" />
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* Primary Portal Action: Onboarding on Partner App, Explore as Guest on Customer / Unified Web */}
              {isPartnerPortal ? (
                <TouchableOpacity
                  style={[
                    styles.guestBtn,
                    {
                      backgroundColor: isDark ? 'rgba(234,88,12,0.16)' : '#FFF7ED',
                      borderColor: '#EA580C',
                    },
                  ]}
                  onPress={() => {
                    if (onOpenPartnerOnboarding) {
                      onOpenPartnerOnboarding(activeRoleTab === 'CUSTOMER' ? 'KARIGAR' : activeRoleTab);
                    }
                  }}
                  activeOpacity={0.85}
                >
                  <View style={styles.btnContentRow}>
                    <Text style={[styles.guestBtnText, { color: isDark ? '#FDBA74' : '#C2410C' }]}>
                      {pickLang(
                        language,
                        'नए पार्टनर? 2 मिनट में पंजीकरण करें',
                        'New Partner? Complete 2-Min Onboarding',
                        'Naye Partner? 2-Min Onboarding Karein'
                      )}
                    </Text>
                    <SetuIcon name="arrow-right" size={14} color={isDark ? '#FDBA74' : '#C2410C'} />
                  </View>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.guestBtn, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: colors.cardBorder }]}
                  onPress={onContinueAsGuest}
                  activeOpacity={0.85}
                >
                  <View style={styles.btnContentRow}>
                    <Text style={[styles.guestBtnText, { color: colors.text }]}>{t.browseAsGuest}</Text>
                    <SetuIcon name="arrow-right" size={14} color={colors.textSecondary} />
                  </View>
                </TouchableOpacity>
              )}

              {onSwitchAppVariant && Platform.OS === 'web' && (
                <TouchableOpacity
                  style={styles.adminEntryBtn}
                  onPress={() => onSwitchAppVariant(isPartnerPortal ? 'customer' : 'partner')}
                  activeOpacity={0.78}
                >
                  <SetuIcon name={isPartnerPortal ? 'user' : 'briefcase'} size={13} color={colors.trustBlue} />
                  <Text style={[styles.adminEntryText, { color: colors.trustBlue }]}>
                    {isPartnerPortal
                      ? pickLang(language, 'ग्राहक साइट (SETU Home) पर जाएँ', 'Switch to Customer Website (SETU)', 'Customer Site Par Jaayein')
                      : pickLang(language, 'पार्टनर हैं? SETU Partner ऐप पोर्टल खोलें', 'Are you a Partner? Open SETU Partner Portal', 'Partner Portal Kholein')}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.adminEntryBtn}
                onPress={onRequestAdmin}
                activeOpacity={0.75}
              >
                <SetuIcon name="shield-check" size={13} color={colors.textMuted} />
                <Text style={[styles.adminEntryText, { color: colors.textMuted }]}>
                  {pickLang(language, 'प्रतिबंधित एडमिन साइन-इन', 'Restricted Admin Sign-In', 'Restricted Admin Sign-In')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {Platform.OS === 'web' && (
          <View
            nativeID="setu-landing-recaptcha"
            style={{ position: 'absolute', left: -9999, top: -9999, width: 1, height: 1, overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}
          />
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topBar: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  topBarInnerDesktop: {
    maxWidth: 1120,
    alignSelf: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topLogoBadgeContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  topLogoImage: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  brandSub: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  langBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  langBtnActive: {
    backgroundColor: '#EA580C',
  },
  langBtnText: {
    color: '#475569',
    fontSize: 11.5,
    fontWeight: '700',
  },
  langBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  langDivider: {
    color: '#CBD5E1',
    fontSize: 11,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 42,
    alignItems: 'center',
    flexGrow: 1,
  },
  scrollContentDesktop: {
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 28,
  },
  authGrid: {
    width: '100%',
    maxWidth: 480,
    alignItems: 'center',
  },
  authGridDesktop: {
    maxWidth: 1080,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 48,
  },
  authRightCol: {
    width: '100%',
    maxWidth: 460,
    alignItems: 'center',
  },
  authRightColDesktop: {
    flex: 1,
    maxWidth: 480,
  },
  smsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    width: '100%',
    gap: 10,
  },
  smsIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smsTitle: {
    color: '#1D4ED8',
    fontSize: 11,
    fontWeight: '800',
  },
  smsBody: {
    color: '#1E293B',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  welcomeCard: {
    width: '100%',
    maxWidth: 460,
    alignItems: 'center',
    paddingVertical: 14,
    marginBottom: 14,
  },
  welcomeCardDesktop: {
    flex: 1,
    maxWidth: 520,
    alignItems: 'flex-start',
    paddingVertical: 20,
    marginBottom: 0,
  },
  welcomeLogoContainer: {
    width: 78,
    height: 78,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    ...Platform.select({
      web: {
        boxShadow: '0 10px 24px rgba(234, 88, 12, 0.18)',
      },
      default: {
        elevation: 6,
      },
    }),
  },
  welcomeLogoImage: {
    width: '100%',
    height: '100%',
  },
  trustPillarsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  trustPillar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 5,
  },
  trustPillarDesktop: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trustPillarText: {
    color: '#0F172A',
    fontSize: 11.5,
    fontWeight: '700',
  },
  welcomeTitle: {
    fontSize: 23,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
    textAlign: 'center',
  },
  welcomeTagline: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#EA580C',
    marginBottom: 6,
    textAlign: 'center',
  },
  welcomeDesc: {
    fontSize: 12.5,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
  },
  roleTabsWrap: {
    width: '100%',
    marginBottom: 12,
  },
  roleTabsLabel: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  roleTabsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 5,
  },
  roleTab: {
    flexGrow: 1,
    minWidth: '22%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 5,
    backgroundColor: '#F8FAFC',
  },
  roleTabActive: {
    backgroundColor: '#0F172A',
  },
  roleTabText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  roleTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  formCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    ...Platform.select({
      web: {
        boxShadow: '0 8px 30px rgba(15, 23, 42, 0.06)',
      },
      default: {
        elevation: 4,
      },
    }),
  },
  inputLabel: {
    color: '#334155',
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 6,
  },
  labelRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  forgotLink: {
    color: '#EA580C',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 8,
    overflow: 'hidden',
  },
  flagBox: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
  },
  flagText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
  otpHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  changePhoneText: {
    color: '#EA580C',
    fontSize: 12,
    fontWeight: '800',
  },
  otpInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#EA580C',
    paddingVertical: 12,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 8,
    marginBottom: 10,
  },
  nameInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '600',
    marginBottom: 10,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 10,
    paddingRight: 8,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '600',
  },
  eyeBtn: {
    padding: 8,
  },
  inputBorderError: {
    borderColor: '#DC2626',
    borderWidth: 1.5,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: -4,
    marginBottom: 10,
  },
  termsWrap: {
    marginTop: 2,
    marginBottom: 12,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  checkboxBoxError: {
    borderColor: '#DC2626',
  },
  termsText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  resetInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 9,
    padding: 9,
    marginBottom: 10,
  },
  resetInfoText: {
    flex: 1,
    color: '#065F46',
    fontSize: 12,
    fontWeight: '600',
  },
  submitBtn: {
    backgroundColor: '#EA580C',
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  guestBtn: {
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  guestBtnText: {
    color: '#334155',
    fontSize: 12.5,
    fontWeight: '700',
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  googleBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBadgeText: {
    color: '#2563EB',
    fontSize: 13,
    fontWeight: '900',
  },
  googleBtnText: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '800',
  },
  orDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  orDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  orDividerText: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '700',
  },
  channelToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 4,
    gap: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  channelPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 8,
  },
  channelPillActive: {
    backgroundColor: '#0F172A',
  },
  channelPillText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  channelPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  emailModeSwitchBtn: {
    alignItems: 'center',
    paddingVertical: 7,
    marginBottom: 4,
  },
  emailModeSwitchText: {
    color: '#EA580C',
    fontSize: 12,
    fontWeight: '700',
  },
  adminEntryBtn: {
    marginTop: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  adminEntryText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
  },
});
