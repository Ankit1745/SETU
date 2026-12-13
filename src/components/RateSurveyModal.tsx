import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { INDIAN_RATES_SURVEY } from '../data/indianRatesSurvey';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { Language, pickLang, transliterateDevanagariToHinglish } from '../i18n/translations';
import { SetuIcon } from './SetuIcon';
import { FullPageOverlay } from './FullPageOverlay';
import { pushBackHandler, removeBackHandler } from '../utils/webBackHandler';

interface RateSurveyModalProps {
  visible: boolean;
  onClose: () => void;
  selectedTradeId?: string;
  language?: Language;
}

export const RateSurveyModal: React.FC<RateSurveyModalProps> = ({
  visible,
  onClose,
  selectedTradeId = 'mason',
  language = 'hi',
}) => {
  const { colors: themeColors } = useTheme();
  const [userPickedTrade, setUserPickedTrade] = useState<string | null>(null);
  const activeTrade = userPickedTrade || selectedTradeId || 'mason';
  const tradeData = INDIAN_RATES_SURVEY.find((t) => t.tradeId === activeTrade) || INDIAN_RATES_SURVEY[0];

  useEffect(() => {
    if (!visible) return;
    const unreg = pushBackHandler('rate_survey', () => {
      onClose();
      return true;
    }, 'rates');
    return () => {
      unreg();
      removeBackHandler('rate_survey');
    };
  }, [visible, onClose]);

  return (
    <FullPageOverlay visible={visible} onRequestClose={onClose} zIndex={9050} backgroundColor={themeColors.bg}>
      <View style={[styles.container, { backgroundColor: themeColors.bg }]}>
        <View style={[styles.header, { backgroundColor: themeColors.surface, borderBottomColor: themeColors.cardBorder }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, paddingRight: 8 }}>
            <View style={[styles.iconCircle, { backgroundColor: themeColors.goldCta }]}>
              <SetuIcon name="trending-up" size={18} color="#111827" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { color: themeColors.text }]} numberOfLines={1}>
                {pickLang(language, 'ऑल-इंडिया फेयर रेट सर्वे (Rate Index)', 'All-India Fair Rate Index', 'All-India Fair Rate Index')}
              </Text>
              <Text style={[styles.headerSub, { color: themeColors.textMuted }]} numberOfLines={1}>
                {pickLang(language, 'भारतीय राज्यों के अनुसार मानक ठेका व दिहाड़ी दरें', 'Verified city & regional labor and turnkey benchmarks', 'City ke hisaab se verified dihadi aur theka rates')}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <SetuIcon name="x" size={20} color={themeColors.text} />
          </TouchableOpacity>
        </View>

        <View style={[styles.tradeTabsWrapper, { backgroundColor: themeColors.surfaceAlt, borderBottomColor: themeColors.cardBorder }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tradeTabs}>
            {INDIAN_RATES_SURVEY.map((item) => (
              <TouchableOpacity
                key={item.tradeId}
                style={[
                  styles.tradeTab,
                  { backgroundColor: themeColors.surface, borderColor: themeColors.cardBorder },
                  activeTrade === item.tradeId && [styles.tradeTabActive, { backgroundColor: themeColors.goldCta, borderColor: themeColors.goldCta }],
                ]}
                onPress={() => setUserPickedTrade(item.tradeId)}
                activeOpacity={0.8}
              >
                <Text style={[styles.tradeTabText, { color: themeColors.text }, activeTrade === item.tradeId && styles.tradeTabTextActive]}>
                  {pickLang(language, item.tradeNameHindi.split(' ')[0], item.tradeNameEng, item.tradeNameEng)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={{ maxWidth: 880, width: '100%', alignSelf: 'center', paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
          <View style={styles.tradeTitleCard}>
            <Text style={styles.tradeName}>
              {pickLang(language, tradeData.tradeNameHindi, tradeData.tradeNameEng, tradeData.tradeNameEng)}
            </Text>
            <Text style={styles.tradeSub}>
              {tradeData.tradeNameEng} • {pickLang(language, 'मानक माप इकाइयाँ:', 'Standard Units:', 'Standard Units:')}
            </Text>
            <View style={styles.unitsRow}>
              {tradeData.commonUnits.map((u, i) => (
                <View key={i} style={styles.unitChip}>
                  <SetuIcon name="sliders" size={12} color="#C2410C" />
                  <Text style={styles.unitChipText}>
                    {pickLang(language, u, transliterateDevanagariToHinglish(u), transliterateDevanagariToHinglish(u))}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <Text style={styles.sectionHeader}>
            {pickLang(language, 'राज्यवार दर विश्लेषण (Regional Benchmarks):', 'Regional Rate Benchmarks:', 'Regional Rate Benchmarks:')}
          </Text>
          {tradeData.benchmarksByRegion.map((region, idx) => (
            <View key={idx} style={styles.regionCard}>
              <View style={styles.regionHeader}>
                <SetuIcon name="map-pin" size={14} color="#EA580C" />
                <Text style={styles.regionTitle}>
                  {pickLang(language, region.region, transliterateDevanagariToHinglish(region.region), transliterateDevanagariToHinglish(region.region))}
                </Text>
              </View>

              <View style={styles.shiftRateRow}>
                <View style={styles.shiftCol}>
                  <Text style={styles.shiftLabel}>
                    {pickLang(language, 'मास्टर कारीगर दिहाड़ी (8 घंटे):', 'Master Artisan Shift (8 hr):', 'Master Karigar Shift (8 hr):')}
                  </Text>
                  <Text style={styles.shiftVal}>
                    {pickLang(language, region.dailyWageMaster, transliterateDevanagariToHinglish(region.dailyWageMaster), transliterateDevanagariToHinglish(region.dailyWageMaster))}
                  </Text>
                </View>
                <View style={styles.shiftDivider} />
                <View style={styles.shiftCol}>
                  <Text style={styles.shiftLabel}>
                    {pickLang(language, 'सहायक / हेल्पर दिहाड़ी:', 'Helper Daily Shift:', 'Helper Dihadi:')}
                  </Text>
                  <Text style={styles.shiftVal}>
                    {pickLang(language, region.dailyWageHelper, transliterateDevanagariToHinglish(region.dailyWageHelper), transliterateDevanagariToHinglish(region.dailyWageHelper))}
                  </Text>
                </View>
              </View>

              <View style={styles.unitTable}>
                <Text style={styles.tableHead}>
                  {pickLang(language, 'ठेका व यूनिट दरें:', 'Turnkey & Unit Rates:', 'Theka aur Unit Rates:')}
                </Text>
                {region.contractUnitRates.map((c, cIdx) => (
                  <View key={cIdx} style={styles.tableRow}>
                    <View style={{ flex: 1.2 }}>
                      <Text style={styles.tableUnitName}>
                        {pickLang(language, c.unit, transliterateDevanagariToHinglish(c.unit), transliterateDevanagariToHinglish(c.unit))}
                      </Text>
                      <Text style={styles.tableUnitNote}>
                        {pickLang(language, c.note, transliterateDevanagariToHinglish(c.note), transliterateDevanagariToHinglish(c.note))}
                      </Text>
                    </View>
                    <View style={styles.tableRatePill}>
                      <Text style={styles.tableRateText}>
                        {pickLang(language, c.range, transliterateDevanagariToHinglish(c.range), transliterateDevanagariToHinglish(c.range))}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}

          <View style={styles.tipsBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <SetuIcon name="shield-check" size={18} color="#059669" />
              <Text style={styles.tipsTitle}>
                {pickLang(language, 'SETU गुणवत्ता व सही मूल्य सलाह', 'SETU Fair Pricing & Quality Guide', 'SETU Fair Pricing & Quality Guide')}
              </Text>
            </View>
            {tradeData.fairPricingTips.map((tip, idx) => (
              <Text key={idx} style={styles.tipItem}>
                • {pickLang(language, tip, transliterateDevanagariToHinglish(tip), transliterateDevanagariToHinglish(tip))}
              </Text>
            ))}
          </View>

          <View style={{ height: 30 }} />
        </ScrollView>
      </View>
    </FullPageOverlay>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EAB308',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSub: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  closeBtn: {
    padding: 4,
  },
  tradeTabsWrapper: {
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 8,
  },
  tradeTabs: {
    paddingHorizontal: 12,
    gap: 8,
  },
  tradeTab: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tradeTabActive: {
    backgroundColor: '#EAB308',
    borderColor: '#EAB308',
  },
  tradeTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tradeTabTextActive: {
    color: '#111827',
    fontWeight: '900',
  },
  body: {
    flex: 1,
    padding: 14,
  },
  tradeTitleCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 14,
  },
  tradeName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  tradeSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  unitsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  unitChip: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  unitChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#1E293B',
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  regionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    overflow: 'hidden',
  },
  regionHeader: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  regionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  shiftRateRow: {
    flexDirection: 'row',
    padding: 10,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F6',
  },
  shiftCol: {
    flex: 1,
  },
  shiftLabel: {
    fontSize: 9.5,
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  shiftVal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.accent,
  },
  shiftDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 8,
  },
  unitTable: {
    padding: 10,
  },
  tableHead: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginBottom: 6,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  tableUnitName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  tableUnitNote: {
    fontSize: 9.5,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  tableRatePill: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  tableRateText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C2410C',
  },
  tipsBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginTop: 4,
  },
  tipsTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803D',
  },
  tipItem: {
    fontSize: 11,
    color: '#166534',
    lineHeight: 16,
    marginTop: 3,
  },
});
