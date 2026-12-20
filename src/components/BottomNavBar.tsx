import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Language, TRANSLATIONS, pickLang } from '../i18n/translations';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme } from '../theme/ThemeContext';
import { SetuIcon } from './SetuIcon';
import { NavTabType } from './Header';
export type { NavTabType };

interface BottomNavBarProps {
  language: Language;
  activeTab: NavTabType;
  onTabPress: (tab: NavTabType) => void;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  language,
  activeTab,
  onTabPress,
}) => {
  const t = TRANSLATIONS[language];
  const { isDesktop, isTabletOrDesktop } = useResponsive();
  const { colors, isDark } = useTheme();

  // Desktop (>= 1024px) displays navigation directly in the top Header bar
  if (isDesktop) {
    return null;
  }

  return (
    <View
      style={[
        styles.outerWrap,
        !isTabletOrDesktop && { backgroundColor: 'transparent' },
        isTabletOrDesktop && styles.outerWrapTablet,
      ]}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.bottomBarBg,
            borderTopColor: colors.glassBorder,
          },
          isTabletOrDesktop && [
            styles.containerTablet,
            { borderColor: colors.glassBorder },
          ],
        ]}
      >
        {/* 1. Home */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('home')}
        >
          <View style={[styles.iconWrap, activeTab === 'home' && [styles.iconWrapActive, { backgroundColor: colors.goldCta, transform: [{ scale: 1.06 }] }]]}>
            <SetuIcon
              name="home"
              size={19}
              color={activeTab === 'home' ? colors.goldCtaText : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              { color: colors.textMuted },
              activeTab === 'home' && [styles.tabLabelActive, { color: isDark ? '#FACC15' : '#0F172A' }],
            ]}
            numberOfLines={1}
          >
            {t.navExplore}
          </Text>
        </TouchableOpacity>

        {/* 2. SETU AI */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('estimator')}
        >
          <View style={[styles.iconWrap, activeTab === 'estimator' && [styles.iconWrapActive, { backgroundColor: colors.goldCta, transform: [{ scale: 1.06 }] }]]}>
            <SetuIcon
              name="sparkles"
              size={19}
              color={activeTab === 'estimator' ? colors.goldCtaText : isDark ? '#FACC15' : '#CA8A04'}
              animated="sparkle"
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              { color: colors.textMuted },
              activeTab === 'estimator' && [styles.tabLabelActive, { color: isDark ? '#FACC15' : '#0F172A' }],
            ]}
            numberOfLines={1}
          >
            {t.navEstimator}
          </Text>
        </TouchableOpacity>

        {/* 3. Quick 15m Emergency / Instant Visit (Customer Only) */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.85}
          onPress={() => onTabPress('quick')}
        >
          <View
            style={[
              styles.postJobCircle,
              { backgroundColor: '#16A34A' },
              activeTab === 'quick' && [styles.postJobCircleActive, { backgroundColor: '#15803D', transform: [{ scale: 1.1 }] }],
            ]}
          >
            <SetuIcon name="zap" size={16} color="#FFFFFF" strokeWidth={2.4} />
          </View>
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'quick' ? '#16A34A' : isDark ? '#86EFAC' : '#15803D', fontWeight: '800' },
            ]}
            numberOfLines={1}
          >
            {pickLang(language, '15 मिनट सेवा', 'Quick 15m', 'Quick 15m')}
          </Text>
        </TouchableOpacity>

        {/* 4. Bookings */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('bookings')}
        >
          <View style={[styles.iconWrap, activeTab === 'bookings' && [styles.iconWrapActive, { backgroundColor: colors.goldCta, transform: [{ scale: 1.06 }] }]]}>
            <SetuIcon
              name="receipt"
              size={19}
              color={activeTab === 'bookings' ? colors.goldCtaText : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              { color: colors.textMuted },
              activeTab === 'bookings' && [styles.tabLabelActive, { color: isDark ? '#FACC15' : '#0F172A' }],
            ]}
            numberOfLines={1}
          >
            {pickLang(language, 'बुकिंग्स', 'Bookings', 'Bookings')}
          </Text>
        </TouchableOpacity>

        {/* 5. Account */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('profile')}
        >
          <View style={[styles.iconWrap, activeTab === 'profile' && [styles.iconWrapActive, { backgroundColor: colors.goldCta, transform: [{ scale: 1.06 }] }]]}>
            <SetuIcon
              name="user"
              size={19}
              color={activeTab === 'profile' ? colors.goldCtaText : colors.textMuted}
            />
          </View>
          <Text
            style={[
              styles.tabLabel,
              { color: colors.textMuted },
              activeTab === 'profile' && [styles.tabLabelActive, { color: isDark ? '#FACC15' : '#0F172A' }],
            ]}
            numberOfLines={1}
          >
            {t.navProfile}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    width: '100%',
    backgroundColor: 'transparent',
    ...Platform.select({
      web: {
        position: 'fixed' as any,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1000,
      },
    }),
  },
  outerWrapTablet: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  container: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    paddingTop: 8,
    paddingBottom: Platform.OS === 'web' ? 12 : 8,
    paddingHorizontal: 8,
    minHeight: 62,
    justifyContent: 'space-around',
    alignItems: 'center',
    ...Platform.select({
      web: {
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)' as any,
        paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' as any,
        boxShadow: '0 -6px 24px rgba(15, 23, 42, 0.12)',
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 10,
      },
    }),
  },
  containerTablet: {
    maxWidth: 560,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: 48,
  },
  iconWrap: {
    padding: 4,
    borderRadius: 8,
  },
  iconWrapActive: {
    backgroundColor: '#EAB308',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 10px rgba(234, 179, 8, 0.38)',
      },
    }),
  },
  postJobCircle: {
    backgroundColor: '#16A34A',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 10px rgba(22, 163, 74, 0.42)',
      },
      default: {
        elevation: 4,
      },
    }),
  },
  postJobCircleActive: {
    backgroundColor: '#15803D',
  },
  tabLabel: {
    fontSize: 12,
    lineHeight: 16,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 4,
  },
  tabLabelActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
});
