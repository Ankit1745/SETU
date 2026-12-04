import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Image } from 'react-native';
import { MaterialIcons, Ionicons, FontAwesome5 } from '@expo/vector-icons';
import { Language, TRANSLATIONS } from '../i18n/translations';
import { getSetuLogo } from '../constants/logos';
import { useResponsive } from '../hooks/useResponsive';

interface HeaderProps {
  currentLocation: string;
  onLocationPress: () => void;
  onQuickModePress: () => void;
  onOpenWorkWithUs: () => void;
  onOpenProfile: () => void;
  onLogout?: () => void;
  user: any;
  language: Language;
  onToggleLanguage: () => void;
  onSelectLanguage?: (lang: Language) => void;
  activeTab?: 'home' | 'quick' | 'estimator' | 'bookings' | 'partner' | 'profile';
  onTabPress?: (tab: 'home' | 'quick' | 'estimator' | 'bookings' | 'partner' | 'profile') => void;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLocation,
  onLocationPress,
  onQuickModePress,
  onOpenWorkWithUs,
  onOpenProfile,
  onLogout,
  user,
  language,
  onToggleLanguage,
  onSelectLanguage,
  activeTab = 'home',
  onTabPress,
  unreadNotifications = 0,
  onOpenNotifications,
}) => {
  // Dynamic official brand logo based on active language
  const logoSource = getSetuLogo(language);
  const { width, isCompactPhone, isTabletOrDesktop, isDesktop, shellStyle } = useResponsive();
  const isTightMobile = width < 440;
  const t = TRANSLATIONS[language];

  return (
    <View style={[styles.container, isTightMobile && { paddingHorizontal: 10 }, isTabletOrDesktop && styles.containerDesktop]}>
      <View style={shellStyle}>
        {/* Top Brand & Actions Bar */}
        <View style={[styles.topRow, isTightMobile && { gap: 4 }]}>
          {/* Official Brand Identity */}
          <TouchableOpacity
            style={[styles.brandContainer, isTightMobile && { gap: 6 }]}
            activeOpacity={0.88}
            onPress={() => onTabPress?.('home')}
          >
            <View style={[styles.logoBadgeContainer, (isCompactPhone || isTightMobile) && styles.logoBadgeCompact]}>
              <Image source={logoSource} style={styles.logoImage} resizeMode="cover" />
            </View>
            <View style={styles.brandTextWrap}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={[styles.brandTitle, isTightMobile && { fontSize: 15 }]}>
                  {language === 'hi' ? 'सेतु' : 'SETU'}
                </Text>
                <View style={styles.brandVerifiedDot} />
              </View>
              {!isTightMobile && (
                <Text style={styles.brandSubtitle}>
                  {language === 'en'
                    ? 'Pros • Materials • 15m'
                    : language === 'hinglish'
                    ? 'Karigar • Samaan • 15m'
                    : 'कारीगर • सामग्री • 15m'}
                </Text>
              )}
            </View>
          </TouchableOpacity>

          {/* Desktop Primary Navigation Links (>= 1024px) */}
          {isDesktop && onTabPress && (
            <View style={styles.desktopNavGroup}>
              <TouchableOpacity
                style={[styles.desktopNavItem, activeTab === 'home' && styles.desktopNavItemActive]}
                onPress={() => onTabPress('home')}
                activeOpacity={0.85}
              >
                <Ionicons
                  name={activeTab === 'home' ? 'compass' : 'compass-outline'}
                  size={15}
                  color={activeTab === 'home' ? '#FFFFFF' : '#CBD5E1'}
                />
                <Text style={[styles.desktopNavText, activeTab === 'home' && styles.desktopNavTextActive]}>
                  {t.navExplore}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.desktopNavItem, activeTab === 'estimator' && styles.desktopNavItemAiActive]}
                onPress={() => onTabPress('estimator')}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="sparkles"
                  size={15}
                  color={activeTab === 'estimator' ? '#FFFFFF' : '#FBBF24'}
                />
                <Text style={[styles.desktopNavText, activeTab === 'estimator' && styles.desktopNavTextActive]}>
                  {t.navEstimator}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.desktopNavItem, activeTab === 'quick' && styles.desktopNavItemSosActive]}
                onPress={() => onTabPress('quick')}
                activeOpacity={0.85}
              >
                <Ionicons name="flash" size={14} color="#F87171" />
                <Text style={[styles.desktopNavText, { color: '#FCA5A5' }]}>
                  {t.navQuick}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.desktopNavItem, activeTab === 'bookings' && styles.desktopNavItemActive]}
                onPress={() => onTabPress('bookings')}
                activeOpacity={0.85}
              >
                <Ionicons
                  name={activeTab === 'bookings' ? 'receipt' : 'receipt-outline'}
                  size={15}
                  color={activeTab === 'bookings' ? '#FFFFFF' : '#CBD5E1'}
                />
                <Text style={[styles.desktopNavText, activeTab === 'bookings' && styles.desktopNavTextActive]}>
                  {t.navBookings}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.desktopNavItem, activeTab === 'partner' && styles.desktopNavItemActive]}
                onPress={() => onTabPress('partner')}
                activeOpacity={0.85}
              >
                <MaterialIcons
                  name="business-center"
                  size={15}
                  color={activeTab === 'partner' ? '#FFFFFF' : '#CBD5E1'}
                />
                <Text style={[styles.desktopNavText, activeTab === 'partner' && styles.desktopNavTextActive]}>
                  {t.navPartner}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Right Action Icons (Interactive Language Selector, Profile, Partner Hub) */}
          <View style={[styles.actionsRight, isTightMobile && { gap: 4 }]}>
            {/* Tri-lingual Interactive Language Switcher */}
            <View style={styles.langPillContainer}>
              <TouchableOpacity
                style={[styles.langChoiceBtn, isTightMobile && { paddingHorizontal: 4 }, language === 'hi' && styles.langChoiceBtnActive]}
                onPress={() => onSelectLanguage ? onSelectLanguage('hi') : onToggleLanguage()}
                activeOpacity={0.8}
              >
                <Text style={[styles.langChoiceText, language === 'hi' && styles.langChoiceTextActive]}>
                  हिं
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.langChoiceBtn, isTightMobile && { paddingHorizontal: 4 }, language === 'en' && styles.langChoiceBtnActive]}
                onPress={() => onSelectLanguage ? onSelectLanguage('en') : onToggleLanguage()}
                activeOpacity={0.8}
              >
                <Text style={[styles.langChoiceText, language === 'en' && styles.langChoiceTextActive]}>
                  EN
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.langChoiceBtn, isTightMobile && { paddingHorizontal: 4 }, language === 'hinglish' && styles.langChoiceBtnActive]}
                onPress={() => onSelectLanguage ? onSelectLanguage('hinglish') : onToggleLanguage()}
                activeOpacity={0.8}
              >
                <Text style={[styles.langChoiceText, language === 'hinglish' && styles.langChoiceTextActive]}>
                  {isTightMobile ? 'Hg' : 'Hing'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* In-App Notification Bell */}
            {onOpenNotifications && (
              <TouchableOpacity
                style={[styles.notifBellBtn, isTightMobile && { width: 29, height: 29 }]}
                onPress={onOpenNotifications}
                activeOpacity={0.82}
                accessibilityLabel="Notifications"
              >
                <Ionicons
                  name={unreadNotifications > 0 ? 'notifications' : 'notifications-outline'}
                  size={15}
                  color={unreadNotifications > 0 ? '#FBBF24' : '#CBD5E1'}
                />
                {unreadNotifications > 0 && (
                  <View style={styles.notifBadgeCount}>
                    <Text style={styles.notifBadgeCountText}>
                      {unreadNotifications > 9 ? '9+' : unreadNotifications}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}

            {/* User Profile or High-Contrast Login Pill */}
            {user ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <TouchableOpacity
                  style={styles.userProfilePill}
                  onPress={onOpenProfile}
                  activeOpacity={0.8}
                >
                  <View style={styles.avatarMiniCircle}>
                    <Text style={styles.avatarMiniText}>
                      {user.name ? user.name.charAt(0) : 'U'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.userMiniName,
                      { maxWidth: isTabletOrDesktop ? 130 : isTightMobile ? 46 : 72 },
                    ]}
                    numberOfLines={1}
                  >
                    {user.name?.split(' ')[0]}
                  </Text>
                  <View style={styles.pointsMiniBadge}>
                    <FontAwesome5 name="coins" size={9} color="#D97706" />
                    <Text style={styles.pointsMiniText}>{user.rewardPoints ?? 250}</Text>
                  </View>
                </TouchableOpacity>
                {onLogout && (
                  <TouchableOpacity
                    style={styles.logoutMiniBtn}
                    onPress={onLogout}
                    activeOpacity={0.7}
                    accessibilityLabel="Logout"
                  >
                    <Ionicons name="exit-outline" size={13} color="#DC2626" />
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.loginPillBtn, isTightMobile && { paddingHorizontal: 6, paddingVertical: 5 }]}
                onPress={onOpenProfile}
                activeOpacity={0.85}
              >
                <Ionicons name="log-in" size={12} color="#FFFFFF" />
                <Text style={[styles.loginPillText, isTightMobile && { fontSize: 10.5 }]}>
                  {language === 'en' ? 'Login' : language === 'hinglish' ? 'Login' : 'लॉगिन'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Partner Hub Button */}
            {(!isDesktop || !onTabPress) && (
              <TouchableOpacity
                style={[styles.workWithUsBtn, isTightMobile && { paddingHorizontal: 6, paddingVertical: 5 }]}
                onPress={onOpenWorkWithUs}
                activeOpacity={0.85}
                accessibilityLabel="Partner Hub"
              >
                <MaterialIcons name="business-center" size={12} color="#FFFFFF" />
                {(!isTightMobile || !user) && (
                  <Text style={[styles.workWithUsText, isTightMobile && { fontSize: 10 }]}>
                    {language === 'en' ? 'Partner' : language === 'hinglish' ? 'Partner' : 'पार्टनर'}
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Location Bar & Quick Repair SOS Bar */}
        <View style={[styles.bottomBar, isTabletOrDesktop && styles.bottomBarDesktop]}>
          {/* Location selector with 3D glass accent */}
          <TouchableOpacity
            style={[styles.locationSection, isTabletOrDesktop && { flex: 0, minWidth: 280, paddingHorizontal: 12, paddingVertical: 6 }]}
            activeOpacity={0.8}
            onPress={onLocationPress}
          >
            <View style={styles.locationIconWrap}>
              <Ionicons name="location" size={12} color="#EA580C" />
            </View>
            <Text style={styles.locationText} numberOfLines={1}>
              {currentLocation}
            </Text>
            <MaterialIcons name="keyboard-arrow-down" size={15} color="#64748B" />
          </TouchableOpacity>

          {isTabletOrDesktop && (
            <View style={styles.desktopTrustBanner}>
              <Ionicons name="shield-checkmark" size={13} color="#34D399" />
              <Text style={styles.desktopTrustBannerText}>
                {language === 'en'
                  ? 'Verified Professionals • SETU Rate Standard • Escrow Safe'
                  : language === 'hinglish'
                  ? 'Verified Pros • SETU Sahi Rate • Escrow Secure'
                  : 'सत्यापित प्रोफेशनल्स • SETU मानक दर • एस्क्रो सुरक्षित'}
              </Text>
            </View>
          )}

          {/* SETU Quick Instant 15m SOS */}
          <TouchableOpacity
            style={[styles.quickSosPill, isTabletOrDesktop && { paddingHorizontal: 12, paddingVertical: 6 }]}
            activeOpacity={0.85}
            onPress={onQuickModePress}
          >
            <Ionicons name="flash" size={11} color="#FFFFFF" />
            <Text style={styles.quickSosText}>{TRANSLATIONS[language].quickSos}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F172A',
    paddingTop: Platform.OS === 'web' ? 8 : 8,
    paddingBottom: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
    ...Platform.select({
      web: {
        position: 'sticky' as any,
        top: 0,
        zIndex: 100,
        backdropFilter: 'blur(18px)',
        boxShadow: '0 6px 24px -4px rgba(2, 6, 23, 0.45)',
      },
    }),
  },
  containerDesktop: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 42,
    gap: 8,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadgeContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 122, 0, 0.5)',
    ...Platform.select({
      web: {
        boxShadow: '0 0 14px rgba(255, 122, 0, 0.4), inset 0 0 8px rgba(2, 132, 199, 0.4)',
      },
      default: {
        shadowColor: '#FF7A00',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
        elevation: 6,
      },
    }),
  },
  logoBadgeCompact: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  desktopNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  desktopNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  desktopNavItemActive: {
    backgroundColor: '#2563EB',
  },
  desktopNavItemAiActive: {
    backgroundColor: '#7C3AED',
  },
  desktopNavItemSosActive: {
    backgroundColor: 'rgba(220, 38, 38, 0.28)',
  },
  desktopNavText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  desktopNavTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  bottomBarDesktop: {
    marginTop: 10,
    paddingTop: 8,
    gap: 12,
  },
  desktopTrustBanner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  desktopTrustBannerText: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTextWrap: {
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  brandVerifiedDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#22C55E',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  notifBellBtn: {
    position: 'relative',
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeCount: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#0F172A',
  },
  notifBadgeCountText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '900',
  },
  brandSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    fontWeight: '600',
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  langPillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    padding: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  langChoiceBtn: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  langChoiceBtnActive: {
    backgroundColor: '#2563EB',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.5)',
      },
    }),
  },
  langChoiceText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
  },
  langChoiceTextActive: {
    color: '#FFFFFF',
    fontWeight: '900',
  },
  userProfilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    gap: 4,
  },
  avatarMiniCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarMiniText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  userMiniName: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F8FAFC',
    maxWidth: 55,
  },
  pointsMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 8,
    gap: 2,
  },
  pointsMiniText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FBBF24',
  },
  logoutMiniBtn: {
    backgroundColor: 'rgba(220, 38, 38, 0.15)',
    padding: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.3)',
  },
  loginPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: '#3B82F6',
    ...Platform.select({
      web: {
        boxShadow: '0 3px 10px rgba(37, 99, 235, 0.4)',
      },
    }),
  },
  loginPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  workWithUsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EA580C',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: '#F97316',
    ...Platform.select({
      web: {
        boxShadow: '0 3px 10px rgba(234, 88, 12, 0.4)',
      },
    }),
  },
  workWithUsText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    gap: 8,
  },
  locationSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 5,
  },
  locationIconWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(234, 88, 12, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationText: {
    flex: 1,
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  quickSosPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16A34A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
    borderWidth: 1,
    borderColor: '#22C55E',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(34, 197, 94, 0.4)',
      },
    }),
  },
  quickSosText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});
