import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, Image } from 'react-native';
import { Language, TRANSLATIONS, pickLang, toCleanDisplayText } from '../i18n/translations';
import { getSetuLogo } from '../constants/logos';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme } from '../theme/ThemeContext';
import { SetuIcon } from './SetuIcon';

export type NavTabType = 'home' | 'quick' | 'estimator' | 'jobs' | 'post_job' | 'bookings' | 'partner' | 'profile';

interface HeaderProps {
  currentLocation: string;
  onLocationPress: () => void;
  onQuickModePress?: () => void;
  onOpenWorkWithUs: () => void;
  onOpenProfile: () => void;
  onLogout?: () => void;
  user: any;
  language: Language;
  onToggleLanguage?: () => void;
  onSelectLanguage?: (lang: Language) => void;
  activeTab?: NavTabType;
  onTabPress?: (tab: NavTabType) => void;
  unreadNotifications?: number;
  onOpenNotifications?: () => void;
  showPartnerButton?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentLocation,
  onLocationPress,
  onOpenWorkWithUs,
  onOpenProfile,
  user,
  language,
  onSelectLanguage,
  activeTab = 'home',
  onTabPress,
  unreadNotifications = 0,
  onOpenNotifications,
  showPartnerButton = true,
}) => {
  const logoSource = getSetuLogo(language);
  const { width, isCompactPhone, isTabletOrDesktop, isDesktop, shellStyle } = useResponsive();
  const { isDark, toggleTheme, colors } = useTheme();
  const isTightMobile = width < 440;
  const t = TRANSLATIONS[language];
  const rawCity =
    currentLocation.split('•')[0].split(',')[0].replace(/\s*\([^)]*\)\s*/g, ' ').trim() ||
    currentLocation;
  const shortCity = language === 'hi' ? rawCity : toCleanDisplayText(rawCity, rawCity);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.headerBg,
          borderBottomColor: colors.headerBorder,
        },
        isTightMobile && { paddingHorizontal: 8 },
        isTabletOrDesktop && styles.containerDesktop,
      ]}
    >
      <View style={shellStyle}>
        <View style={[styles.topRow, isTightMobile && { gap: 8 }]}>
          <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }, isTightMobile && { gap: 6, flex: 1 }]}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="SETU Home"
              style={[styles.brandContainer, isTightMobile && { gap: 6 }]}
              activeOpacity={0.85}
              onPress={() => onTabPress?.('home')}
            >
              <View style={[styles.logoBadgeContainer, (isCompactPhone || isTightMobile) && styles.logoBadgeCompact]}>
                <Image source={logoSource} style={styles.logoImage} resizeMode="cover" />
              </View>
              <Text style={[styles.brandTitle, { color: colors.headerText }, isTightMobile && { fontSize: 15 }]}>
                {language === 'hi' ? 'सेतु' : 'SETU'}
              </Text>
            </TouchableOpacity>

            {!isTightMobile && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Select city, currently ${shortCity}`}
                style={[
                  styles.locationChip,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.07)' : '#F1F5F9',
                    borderColor: colors.cardBorder,
                  },
                ]}
                activeOpacity={0.8}
                onPress={onLocationPress}
              >
                <SetuIcon name="map-pin" size={12} color={isDark ? '#FACC15' : '#0F172A'} />
                <Text style={[styles.locationChipText, { color: colors.text }]} numberOfLines={1}>
                  {shortCity}
                </Text>
                <SetuIcon name="chevron-down" size={12} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {isDesktop && onTabPress && (
            <View
              style={[
                styles.desktopNavGroup,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F1F5F9',
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              {[
                { id: 'home' as const, icon: 'compass', label: pickLang(language, 'काम व कारीगर', 'Hire Pros', 'Hire Pros'), color: colors.textSecondary },
                { id: 'quick' as const, icon: 'zap', label: pickLang(language, '15 मिनट विज़िट', 'Quick 15m', 'Quick 15m'), color: '#16A34A' },
                { id: 'estimator' as const, icon: 'sparkles', label: t.navEstimator, color: isDark ? '#FACC15' : '#B45309' },
                { id: 'bookings' as const, icon: 'receipt', label: t.navBookings, color: colors.textSecondary },
              ].map((navItem) => {
                const isActive = activeTab === navItem.id;
                return (
                  <TouchableOpacity
                    key={navItem.id}
                    accessibilityRole="button"
                    accessibilityLabel={navItem.label}
                    style={[
                      styles.desktopNavItem,
                      isActive && {
                        backgroundColor:
                          navItem.id === 'estimator'
                            ? colors.goldCta
                            : navItem.id === 'quick'
                            ? '#16A34A'
                            : isDark
                            ? '#1E293B'
                            : '#0F172A',
                        transform: [{ scale: 1.02 }],
                      },
                    ]}
                    onPress={() => onTabPress(navItem.id)}
                    activeOpacity={0.85}
                  >
                    <SetuIcon
                      name={navItem.icon as any}
                      size={14}
                      color={
                        isActive
                          ? navItem.id === 'estimator'
                            ? colors.goldCtaText
                            : '#FFFFFF'
                          : navItem.color
                      }
                      animated={navItem.id === 'estimator' ? 'sparkle' : undefined}
                    />
                    <Text
                      style={[
                        styles.desktopNavText,
                        {
                          color: isActive
                            ? navItem.id === 'estimator'
                              ? colors.goldCtaText
                              : '#FFFFFF'
                            : colors.textSecondary,
                        },
                        isActive && styles.desktopNavTextActive,
                      ]}
                    >
                      {navItem.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <View style={[styles.actionsRight, isTightMobile && { gap: 4 }]}>
            {onSelectLanguage && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.cardBorder,
                  backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                  padding: 2,
                  gap: isTightMobile ? 1 : 2,
                }}
              >
                {([
                  { id: 'hi', label: 'हिं' },
                  { id: 'en', label: 'EN' },
                  { id: 'hinglish', label: 'Hing' },
                ] as const).map((opt) => {
                  const active = language === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      accessibilityRole="button"
                      onPress={() => onSelectLanguage(opt.id)}
                      activeOpacity={0.85}
                      style={{
                        paddingHorizontal: isTightMobile ? 6 : 8,
                        paddingVertical: 4,
                        borderRadius: 8,
                        backgroundColor: active ? colors.goldCta : 'transparent',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: isTightMobile ? 10 : 11,
                          fontWeight: active ? '700' : '500',
                          color: active ? colors.goldCtaText : colors.textSecondary,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              style={[
                styles.iconActionBtn,
                isTightMobile && { width: 29, height: 29, borderRadius: 8 },
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#EDF1F7',
                  borderColor: colors.cardBorder,
                },
              ]}
              onPress={toggleTheme}
              activeOpacity={0.82}
              accessibilityLabel={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              <View
                style={
                  Platform.OS === 'web'
                    ? ({
                        transform: [{ rotate: isDark ? '0deg' : '180deg' }],
                        transition: 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                      } as any)
                    : undefined
                }
              >
                <SetuIcon name={isDark ? 'sun' : 'moon'} size={15} color={isDark ? '#FACC15' : '#334155'} animated="theme" />
              </View>
            </TouchableOpacity>

            {onOpenNotifications && (
              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.iconActionBtn,
                  isTightMobile && { width: 29, height: 29, borderRadius: 8 },
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
                    borderColor: colors.cardBorder,
                  },
                ]}
                onPress={onOpenNotifications}
                activeOpacity={0.82}
                accessibilityLabel="Notifications"
              >
                <SetuIcon
                  name="bell"
                  size={15}
                  color={unreadNotifications > 0 ? colors.danger : colors.textSecondary}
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

            {isTabletOrDesktop && showPartnerButton && (
              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.partnerSoftBtn,
                  {
                    borderColor: isDark ? 'rgba(250,204,21,0.4)' : '#CBD5E1',
                    backgroundColor: isDark ? 'rgba(250,204,21,0.08)' : '#FFFFFF',
                  },
                ]}
                onPress={onOpenWorkWithUs}
                activeOpacity={0.85}
              >
                <Text style={[styles.partnerSoftBtnText, { color: isDark ? '#FACC15' : '#0F172A' }]}>
                  {pickLang(language, 'पार्टनर पोर्टल', 'Partner Portal', 'Partner Portal')}
                </Text>
              </TouchableOpacity>
            )}

            {user ? (
              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.userProfilePill,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: colors.cardBorder,
                  },
                ]}
                onPress={onOpenProfile}
                activeOpacity={0.8}
              >
                <View style={styles.avatarMiniCircle}>
                  <Text style={styles.avatarMiniText}>
                    {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                  </Text>
                </View>
                {!isTightMobile && (
                  <Text style={[styles.userMiniName, { color: colors.text }]} numberOfLines={1}>
                    {user.name?.split(' ')[0]}
                  </Text>
                )}
              </TouchableOpacity>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[
                    styles.loginPillBtn,
                    { backgroundColor: colors.goldCta },
                    isTightMobile && { paddingHorizontal: 10, paddingVertical: 6, gap: 4 },
                  ]}
                  onPress={onOpenProfile}
                  activeOpacity={0.85}
                >
                  <SetuIcon name="log-in" size={13} color={colors.goldCtaText} />
                  <Text style={[styles.loginPillText, { color: colors.goldCtaText }]}>
                    {pickLang(language, 'लॉगिन', 'Login', 'Login')}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: 8,
    paddingBottom: 9,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    ...Platform.select({
      web: {
        position: 'sticky' as any,
        top: 0,
        zIndex: 100,
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)' as any,
        boxShadow: '0 4px 20px rgba(15, 23, 42, 0.06)',
      },
    }),
  },
  containerDesktop: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 42,
    gap: 10,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadgeContainer: {
    width: 34,
    height: 34,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: 'rgba(234, 88, 12, 0.4)',
  },
  logoBadgeCompact: {
    width: 26,
    height: 26,
    borderRadius: 8,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 185,
    flexShrink: 1,
    minWidth: 0,
  },
  locationChipText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  desktopNavGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  desktopNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  desktopNavText: {
    fontSize: 12,
    fontWeight: '700',
  },
  desktopNavTextActive: {
    fontWeight: '800',
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  iconActionBtn: {
    position: 'relative',
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeCount: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeCountText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  userProfilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 10,
    paddingLeft: 4,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  avatarMiniCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMiniText: {
    color: '#FACC15',
    fontSize: 12,
    fontWeight: '700',
  },
  userMiniName: {
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 90,
  },
  loginPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EAB308',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  loginPillText: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '700',
  },
  partnerSoftBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  partnerSoftBtnText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '600',
  },
});
