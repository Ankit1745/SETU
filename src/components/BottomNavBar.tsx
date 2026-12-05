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
  const { colors } = useTheme();

  // Desktop (>= 1024px) displays navigation directly in the top Header bar
  if (isDesktop) {
    return null;
  }

  return (
    <View
      style={[
        styles.outerWrap,
        {
          backgroundColor: colors.bottomBarBg,
          borderTopColor: colors.headerBorder,
        },
        isTabletOrDesktop && styles.outerWrapTablet,
      ]}
    >
      <View style={[styles.container, isTabletOrDesktop && styles.containerTablet]}>
        {/* 1. Home */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('home')}
        >
          <View style={[styles.iconWrap, activeTab === 'home' && styles.iconWrapActive]}>
            <SetuIcon
              name="home"
              size={19}
              color={activeTab === 'home' ? '#FFFFFF' : '#94A3B8'}
            />
          </View>
          <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]} numberOfLines={1}>
            {t.navExplore}
          </Text>
        </TouchableOpacity>

        {/* 2. SETU AI */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('estimator')}
        >
          <View style={[styles.iconWrap, activeTab === 'estimator' && styles.iconWrapActive]}>
            <SetuIcon
              name="sparkles"
              size={19}
              color={activeTab === 'estimator' ? '#FFFFFF' : '#F59E0B'}
            />
          </View>
          <Text style={[styles.tabLabel, activeTab === 'estimator' && styles.tabLabelActive]} numberOfLines={1}>
            {t.navEstimator}
          </Text>
        </TouchableOpacity>

        {/* 3. Post Job (Primary Construction Orange Action) */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.85}
          onPress={() => onTabPress('post_job')}
        >
          <View style={[styles.postJobCircle, activeTab === 'post_job' && styles.postJobCircleActive]}>
            <SetuIcon name="plus" size={18} color="#FFFFFF" strokeWidth={2.6} />
          </View>
          <Text
            style={[
              styles.tabLabel,
              { color: activeTab === 'post_job' ? '#FB923C' : '#FDBA74', fontWeight: '800' },
            ]}
            numberOfLines={1}
          >
            {pickLang(language, 'काम पोस्ट', 'Post Job', 'Post Job')}
          </Text>
        </TouchableOpacity>

        {/* 4. Bookings */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('bookings')}
        >
          <View style={[styles.iconWrap, activeTab === 'bookings' && styles.iconWrapActive]}>
            <SetuIcon
              name="receipt"
              size={19}
              color={activeTab === 'bookings' ? '#FFFFFF' : '#94A3B8'}
            />
          </View>
          <Text style={[styles.tabLabel, activeTab === 'bookings' && styles.tabLabelActive]} numberOfLines={1}>
            {pickLang(language, 'बुकिंग्स', 'Bookings', 'Bookings')}
          </Text>
        </TouchableOpacity>

        {/* 5. Account */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.8}
          onPress={() => onTabPress('profile')}
        >
          <View style={[styles.iconWrap, activeTab === 'profile' && styles.iconWrapActive]}>
            <SetuIcon
              name="user"
              size={19}
              color={activeTab === 'profile' ? '#FFFFFF' : '#94A3B8'}
            />
          </View>
          <Text style={[styles.tabLabel, activeTab === 'profile' && styles.tabLabelActive]} numberOfLines={1}>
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
    backgroundColor: '#0F172A',
    ...Platform.select({
      web: {
        position: 'sticky' as any,
        bottom: 0,
        zIndex: 100,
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
        backdropFilter: 'blur(18px)',
        paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' as any,
        boxShadow: '0 -6px 24px rgba(2, 6, 23, 0.45)',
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
  },
  iconWrap: {
    padding: 4,
    borderRadius: 8,
  },
  iconWrapActive: {
    backgroundColor: '#EA580C',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(234, 88, 12, 0.45)',
      },
    }),
  },
  postJobCircle: {
    backgroundColor: '#EA580C',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        boxShadow: '0 2px 10px rgba(234, 88, 12, 0.5)',
      },
      default: {
        elevation: 4,
      },
    }),
  },
  postJobCircleActive: {
    backgroundColor: '#C2410C',
  },
  tabLabel: {
    fontSize: 10.5,
    lineHeight: 13,
    color: '#94A3B8',
    fontWeight: '700',
    marginTop: 3,
  },
  tabLabelActive: {
    color: '#FB923C',
    fontWeight: '800',
  },
});
