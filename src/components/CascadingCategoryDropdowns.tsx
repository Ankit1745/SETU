import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  Platform,
} from 'react-native';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { Language, pickLang, transliterateDevanagariToHinglish } from '../i18n/translations';
import { SetuIcon } from './SetuIcon';
import { PortalDialogBackdrop } from './FullPageOverlay';
import { pushBackHandler, removeBackHandler } from '../utils/webBackHandler';
import {
  SERVICE_CATEGORIES,
  MainServiceCategory,
  ServiceSubcategoryItem,
  getMainCategoryById,
} from '../data/serviceCatalog';

interface CascadingCategoryDropdownsProps {
  selectedMainId: string;
  selectedSubId: string;
  customWorkText?: string;
  categories?: MainServiceCategory[];
  onChangeMain: (main: MainServiceCategory, defaultSub: ServiceSubcategoryItem) => void;
  onChangeSub: (sub: ServiceSubcategoryItem) => void;
  onChangeCustomWork?: (txt: string) => void;
  language?: Language | string;
}

export const CascadingCategoryDropdowns: React.FC<CascadingCategoryDropdownsProps> = ({
  selectedMainId,
  selectedSubId,
  customWorkText = '',
  categories = SERVICE_CATEGORIES,
  onChangeMain,
  onChangeSub,
  onChangeCustomWork,
  language = 'hi',
}) => {
  const { isDark, colors: themeColors } = useTheme();
  const lang: Language = (language === 'en' || language === 'hinglish' ? language : 'hi');
  const [openDropdown, setOpenDropdown] = useState<'MAIN' | 'SUB' | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!openDropdown) return;
    const unreg = pushBackHandler('cascading_cat_dropdown', () => {
      setOpenDropdown(null);
      return true;
    });
    return () => {
      unreg();
      removeBackHandler('cascading_cat_dropdown');
    };
  }, [openDropdown]);

  const activeMain = useMemo(() => getMainCategoryById(selectedMainId, categories), [selectedMainId, categories]);
  const activeSub = useMemo(
    () => activeMain.subcategories.find((s) => s.id === selectedSubId) || activeMain.subcategories[0],
    [activeMain, selectedSubId]
  );

  const filteredMains = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (m) =>
        m.nameEn.toLowerCase().includes(q) ||
        m.nameHi.toLowerCase().includes(q) ||
        m.subcategories.some((s) => s.nameEn.toLowerCase().includes(q) || s.nameHi.toLowerCase().includes(q))
    );
  }, [searchTerm, categories]);

  const filteredSubs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return activeMain.subcategories;
    return activeMain.subcategories.filter(
      (s) => s.nameEn.toLowerCase().includes(q) || s.nameHi.toLowerCase().includes(q)
    );
  }, [activeMain, searchTerm]);

  const showCustomInput = Boolean(activeSub?.isCustom || selectedMainId === 'other_custom');

  return (
    <View style={styles.container}>
      {/* DROPDOWN 1: MAIN CATEGORY */}
      <Text style={[styles.fieldLabel, { color: themeColors.text }]}>
        {pickLang(lang, '1. मुख्य श्रेणी (Main Category)', '1. Main Category', '1. Main Category')}
        <Text style={[styles.reqStar, { color: themeColors.danger }]}> *</Text>
      </Text>
      <TouchableOpacity
        style={[styles.dropdownBox, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder }]}
        activeOpacity={0.85}
        onPress={() => {
          setSearchTerm('');
          setOpenDropdown('MAIN');
        }}
      >
        <View style={[styles.catBadge, { backgroundColor: `${activeMain.color}18` }]}>
          <SetuIcon name="layers" size={17} color={activeMain.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.dropdownValuePrimary, { color: themeColors.text }]} numberOfLines={1}>
            {activeMain.number}. {pickLang(lang, activeMain.nameHi, activeMain.nameEn, activeMain.nameEn)}
          </Text>
          <Text style={[styles.dropdownValueSecondary, { color: themeColors.textMuted }]} numberOfLines={1}>
            {pickLang(lang, activeMain.nameEn, `${activeMain.subcategories.length} specialties`, `${activeMain.subcategories.length} specialties`)}
          </Text>
        </View>
        <SetuIcon name="chevron-down" size={18} color={themeColors.textMuted} />
      </TouchableOpacity>

      {/* DROPDOWN 2: SUBCATEGORY */}
      <Text style={[styles.fieldLabel, { marginTop: 10, color: themeColors.text }]}>
        {pickLang(lang, '2. उप-श्रेणी (Subcategory)', '2. Specific Subcategory', '2. Specific Subcategory')}
        <Text style={[styles.reqStar, { color: themeColors.danger }]}> *</Text>
      </Text>
      <TouchableOpacity
        style={[styles.dropdownBox, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder }]}
        activeOpacity={0.85}
        onPress={() => {
          setSearchTerm('');
          setOpenDropdown('SUB');
        }}
      >
        <View style={[styles.subDot, { backgroundColor: activeMain.color }]} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.dropdownValuePrimary, { color: themeColors.text }]} numberOfLines={1}>
            {pickLang(lang, activeSub.nameHi, activeSub.nameEn, activeSub.nameEn)}
          </Text>
          <Text style={[styles.dropdownValueSecondary, { color: themeColors.textMuted }]} numberOfLines={1}>
            {pickLang(
              lang,
              activeSub.nameEn,
              transliterateDevanagariToHinglish(activeSub.rateRangeHi || ''),
              transliterateDevanagariToHinglish(activeSub.rateRangeHi || '')
            )}
          </Text>
        </View>
        <SetuIcon name="chevron-down" size={18} color={themeColors.trustBlue} />
      </TouchableOpacity>

      {/* OPTIONAL / MANDATORY CUSTOM SKILL INPUT */}
      {showCustomInput && onChangeCustomWork && (
        <View style={{ marginTop: 10 }}>
          <Text style={[styles.fieldLabel, { color: themeColors.text }]}>
            {pickLang(lang, 'अपना सटीक काम / कौशल लिखें', 'Specify Exact Work / Skill', 'Apna Exact Kaam / Skill Likhein')}
            <Text style={[styles.reqStar, { color: themeColors.danger }]}> *</Text>
          </Text>
          <TextInput
            style={[styles.customInput, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder, color: themeColors.text }]}
            placeholder={pickLang(lang, 'उदा. सोलर पैनल फिटिंग / टेलर / अन्य विशेष कार्य', 'e.g. Solar Inverter Setup / Tailor / Freelancer', 'Example: Solar Panel Fitting / Tailor')}
            placeholderTextColor={themeColors.textMuted}
            value={customWorkText}
            onChangeText={onChangeCustomWork}
          />
        </View>
      )}

      {/* SEARCHABLE DROPDOWN DIALOG (rendered via Portal on Web, strictly inside viewport) */}
      <PortalDialogBackdrop
        visible={openDropdown !== null}
        onClose={() => setOpenDropdown(null)}
        maxWidth={560}
      >
        <View style={[styles.modalCard, { maxHeight: '100%', backgroundColor: themeColors.surface, borderWidth: 1, borderColor: themeColors.cardBorder }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {openDropdown === 'MAIN'
                    ? pickLang(
                        lang,
                        `मुख्य श्रेणी चुनें (सभी ${categories.length} श्रेणियाँ)`,
                        `Select Main Category (${categories.length})`,
                        `Main Category Chunein (${categories.length})`
                      )
                    : `${activeMain.number}. ${pickLang(lang, activeMain.nameHi, activeMain.nameEn, activeMain.nameEn)}`}
                </Text>
                <Text style={styles.modalSub}>
                  {openDropdown === 'MAIN'
                    ? pickLang(lang, 'अपना मुख्य कार्य क्षेत्र चुनें', 'Choose broad industry domain', 'Apna main domain chunein')
                    : pickLang(lang, 'इस श्रेणी के अंतर्गत अपनी उप-श्रेणी चुनें', 'Select exact specialty in this category', 'Is category me exact kaam chunein')}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={(e: any) => {
                  e?.stopPropagation?.();
                  setOpenDropdown(null);
                }}
              >
                <SetuIcon name="x" size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* Quick Filter */}
            <View style={[styles.searchBar, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder }]}>
              <SetuIcon name="search" size={16} color={themeColors.textMuted} />
              <TextInput
                style={[styles.searchInput, { color: themeColors.text }]}
                placeholder={pickLang(lang, 'श्रेणी या काम खोजें (जैसे: Plumber, Painter)...', 'Search skill or category...', 'Category ya kaam search karein...')}
                placeholderTextColor={themeColors.textMuted}
                value={searchTerm}
                onChangeText={setSearchTerm}
              />
              {searchTerm.length > 0 && (
                <TouchableOpacity onPress={() => setSearchTerm('')}>
                  <SetuIcon name="x" size={15} color={themeColors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={styles.optionsList} showsVerticalScrollIndicator={false}>
              {openDropdown === 'MAIN'
                ? filteredMains.map((main) => {
                    const isSelected = main.id === activeMain.id;
                    return (
                      <TouchableOpacity
                        key={main.id}
                        style={[
                          styles.optionRow,
                          { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                          isSelected && {
                            backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#EFF6FF',
                            borderColor: themeColors.trustBlue,
                          },
                        ]}
                        onPress={() => {
                          onChangeMain(main, main.subcategories[0]);
                          setSearchTerm('');
                          setOpenDropdown(null);
                        }}
                      >
                        <View style={[styles.catBadge, { backgroundColor: `${main.color}18` }]}>
                          <SetuIcon name="layers" size={17} color={main.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.optionTitle, { color: isSelected ? themeColors.trustBlue : themeColors.text }]}>
                            {main.number}. {pickLang(lang, main.nameHi, main.nameEn, main.nameEn)}
                          </Text>
                          <Text style={[styles.optionSub, { color: themeColors.textMuted }]}>
                            {pickLang(lang, main.nameEn, `${main.subcategories.length} options`, `${main.subcategories.length} options`)}
                          </Text>
                        </View>
                        {isSelected ? (
                          <SetuIcon name="check-circle" size={19} color={themeColors.trustBlue} />
                        ) : (
                          <SetuIcon name="chevron-right" size={16} color={themeColors.textMuted} />
                        )}
                      </TouchableOpacity>
                    );
                  })
                : filteredSubs.map((sub) => {
                    const isSelected = sub.id === activeSub.id;
                    return (
                      <TouchableOpacity
                        key={sub.id}
                        style={[
                          styles.optionRow,
                          { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                          isSelected && {
                            backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#EFF6FF',
                            borderColor: themeColors.trustBlue,
                          },
                        ]}
                        onPress={() => {
                          onChangeSub(sub);
                          setOpenDropdown(null);
                        }}
                      >
                        <View style={[styles.subDot, { backgroundColor: isSelected ? themeColors.trustBlue : activeMain.color }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.optionTitle, { color: isSelected ? themeColors.trustBlue : themeColors.text }]}>
                            {pickLang(lang, sub.nameHi, sub.nameEn, sub.nameEn)}
                          </Text>
                          {Boolean(sub.rateRangeHi) && (
                            <Text style={[styles.optionSub, { color: themeColors.trustBlue, fontWeight: '700', marginTop: 2 }]} numberOfLines={1}>
                              {pickLang(lang, sub.rateRangeHi || '', transliterateDevanagariToHinglish(sub.rateRangeHi || ''), transliterateDevanagariToHinglish(sub.rateRangeHi || ''))}
                            </Text>
                          )}
                        </View>
                        {isSelected && <SetuIcon name="check-circle" size={19} color={themeColors.trustBlue} />}
                      </TouchableOpacity>
                    );
                  })}
              <View style={{ height: 24 }} />
            </ScrollView>
          </View>
      </PortalDialogBackdrop>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 6,
    marginBottom: 4,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 5,
  },
  reqStar: {
    color: '#DC2626',
    fontWeight: '900',
  },
  dropdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  catBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginHorizontal: 4,
  },
  dropdownValuePrimary: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  dropdownValueSecondary: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  customInput: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: '#0F172A',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    width: '100%',
    ...Platform.select({
      web: {
        boxShadow: '0 22px 44px rgba(15, 23, 42, 0.35)',
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '900',
  },
  modalSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 12,
    paddingHorizontal: 12,
    height: 40,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
  },
  optionsList: {
    flex: 1,
    paddingHorizontal: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    backgroundColor: '#FFFFFF',
  },
  optionRowActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  optionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  optionTitleActive: {
    color: '#1D4ED8',
  },
  optionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
});
