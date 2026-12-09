import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { getSupplyCategory, supplyGroups } from '../data/supplyCatalog';
import { Language, pickLang, transliterateDevanagariToHinglish } from '../i18n/translations';
import { PortalDialogBackdrop } from './FullPageOverlay';
import { SetuIcon } from './SetuIcon';
import { useTheme } from '../theme/ThemeContext';
import { useCategoryVisibility } from '../utils/categoryConfigStore';

interface Props {
  value: string;
  onChange: (id: string) => void;
  isEn?: boolean;
  language?: Language;
  groups?: typeof supplyGroups;
}

export function SupplyCategoryPicker({ value, onChange, isEn = false, language, groups }: Props) {
  const { isDark, colors: themeColors } = useTheme();
  const { visibleSupplyGroups } = useCategoryVisibility();
  const activeGroups = groups && groups.length > 0 ? groups : visibleSupplyGroups;
  const effectiveLang: Language = language || (isEn ? 'en' : 'hi');
  const [modalOpen, setModalOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const category = getSupplyCategory(value);

  const renderGroupLabel = (entry: any) => {
    const enTitle = entry.nameEn || transliterateDevanagariToHinglish(entry.nameHi);
    return pickLang(effectiveLang, entry.nameHi, enTitle, enTitle);
  };

  const renderItemLabel = (item: any) => {
    const enTitle = item.nameEn || transliterateDevanagariToHinglish(item.nameHi);
    return pickLang(effectiveLang, item.nameHi, enTitle, enTitle);
  };

  const selectedGroup = activeGroups.find((g) => g.items.some((i) => i.id === value)) || activeGroups[0];

  const filteredGroups = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return activeGroups;
    return activeGroups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter((it) =>
          `${grp.nameHi} ${(grp as any).nameEn || ''} ${it.nameHi} ${it.nameEn || ''} ${it.examplesHi || ''} ${it.examplesEn || ''}`
            .toLowerCase()
            .includes(q)
        ),
      }))
      .filter((grp) => grp.items.length > 0);
  }, [searchText, activeGroups]);

  return (
    <View style={styles.root}>
      <TouchableOpacity
        style={[
          styles.selectorBtn,
          {
            backgroundColor: isDark ? 'rgba(20, 184, 166, 0.14)' : '#F0FDFA',
            borderColor: themeColors.verified,
          },
        ]}
        onPress={() => setModalOpen(true)}
        activeOpacity={0.85}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.selectorGroupText, { color: themeColors.verified }]} numberOfLines={1}>
            {renderGroupLabel(selectedGroup)}
          </Text>
          <Text style={[styles.selectorValText, { color: themeColors.text }]} numberOfLines={1}>
            {category ? renderItemLabel(category) : pickLang(effectiveLang, 'सप्लाई श्रेणी चुनें...', 'Select Supply Category...', 'Category Chunein...')}
          </Text>
        </View>
        <SetuIcon name="chevron-down" size={16} color={themeColors.verified} />
      </TouchableOpacity>

      {category && (
        <Text style={[styles.hint, { color: themeColors.textMuted }]}>
          {pickLang(
            effectiveLang,
            category.examplesHi,
            category.examplesEn,
            transliterateDevanagariToHinglish(category.examplesEn || category.examplesHi)
          )}
        </Text>
      )}

      <PortalDialogBackdrop visible={modalOpen} onClose={() => setModalOpen(false)} maxWidth={560}>
        <View style={[styles.modalCard, { backgroundColor: themeColors.surface, borderWidth: 1, borderColor: themeColors.cardBorder }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: themeColors.text }]}>
              {pickLang(effectiveLang, 'सप्लाई व सामग्री श्रेणी चुनें', 'Select Supply Category', 'Supply Category Chunein')}
            </Text>
            <TouchableOpacity onPress={() => setModalOpen(false)} style={[styles.closeBtn, { backgroundColor: themeColors.surfaceAlt }]}>
              <SetuIcon name="x" size={18} color={themeColors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.searchBox, { backgroundColor: themeColors.inputBg, borderColor: themeColors.inputBorder }]}>
            <SetuIcon name="search" size={15} color={themeColors.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: themeColors.text }]}
              placeholder={pickLang(effectiveLang, 'सीमेंट, प्लाईवुड, इलेक्ट्रिकल, JCB खोजें...', 'Search cement, plywood, electrical, tools...', 'Search category...')}
              placeholderTextColor={themeColors.textMuted}
              value={searchText}
              onChangeText={setSearchText}
            />
          </View>

          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator>
            {filteredGroups.map((grp) => (
              <View key={grp.id} style={styles.groupBlock}>
                <Text style={[styles.groupHeading, { color: themeColors.verified }]}>{renderGroupLabel(grp)}</Text>
                {grp.items.map((item) => {
                  const active = value === item.id;
                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[
                        styles.optionRow,
                        { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.cardBorder },
                        active && {
                          backgroundColor: isDark ? 'rgba(34, 197, 94, 0.16)' : '#CCFBF1',
                          borderColor: themeColors.verified,
                        },
                      ]}
                      onPress={() => {
                        onChange(item.id);
                        setModalOpen(false);
                        setSearchText('');
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.optionTitle, { color: active ? themeColors.verified : themeColors.text }]}>
                          {renderItemLabel(item)}
                        </Text>
                        <Text style={[styles.optionSub, { color: themeColors.textMuted }]} numberOfLines={1}>
                          {pickLang(effectiveLang, item.examplesHi, item.examplesEn || item.examplesHi, item.examplesEn || item.examplesHi)}
                        </Text>
                      </View>
                      {active && <SetuIcon name="check" size={16} color={themeColors.verified} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      </PortalDialogBackdrop>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6, marginBottom: 12 },
  selectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDFA',
    borderWidth: 1.5,
    borderColor: '#0F766E',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  selectorGroupText: { fontSize: 10.5, fontWeight: '700', color: '#0F766E' },
  selectorValText: { fontSize: 13.5, fontWeight: '800', color: '#0F172A', marginTop: 1 },
  hint: { fontSize: 11, color: '#475569', lineHeight: 16 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, width: '100%', gap: 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  closeBtn: { padding: 6, borderRadius: 8, backgroundColor: '#F1F5F9' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    gap: 8,
  },
  searchInput: { flex: 1, height: 38, fontSize: 13, color: '#0F172A' },
  groupBlock: { marginBottom: 10, gap: 4 },
  groupHeading: { fontSize: 11, fontWeight: '800', color: '#0F766E', paddingHorizontal: 4, marginTop: 4 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  optionRowActive: { backgroundColor: '#CCFBF1', borderColor: '#0F766E' },
  optionTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  optionTitleActive: { color: '#115E59', fontWeight: '900' },
  optionSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
});
