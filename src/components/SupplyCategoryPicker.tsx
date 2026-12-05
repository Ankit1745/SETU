import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getSupplyCategory, supplyGroups } from '../data/supplyCatalog';
import { Language, pickLang, transliterateDevanagariToHinglish } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { HorizontalScrollChips } from './HorizontalScrollChips';

interface Props {
  value: string;
  onChange: (id: string) => void;
  isEn?: boolean;
  language?: Language;
}

export function SupplyCategoryPicker({ value, onChange, isEn = false, language }: Props) {
  const effectiveLang: Language = language || (isEn ? 'en' : 'hi');
  const initialGroup = supplyGroups.find((group) => group.items.some((item) => item.id === value));
  const [groupId, setGroupId] = useState<string | null>(null);
  const group = (groupId && supplyGroups.find((entry) => entry.id === groupId)) || initialGroup || supplyGroups[0];
  const category = getSupplyCategory(value);

  const renderGroupLabel = (entry: any) => {
    const enTitle = entry.nameEn || transliterateDevanagariToHinglish(entry.nameHi);
    return pickLang(effectiveLang, entry.nameHi, enTitle, enTitle);
  };

  const renderItemLabel = (item: any) => {
    const enTitle = item.nameEn || transliterateDevanagariToHinglish(item.nameHi);
    return pickLang(effectiveLang, item.nameHi, enTitle, enTitle);
  };

  return (
    <View style={styles.root}>
      <Text style={styles.sectionLabel}>
        {pickLang(effectiveLang, '1. मुख्य सप्लाई वर्ग:', '1. Main Supply Group:', '1. Main Supply Group:')}
      </Text>
      <HorizontalScrollChips contentContainerStyle={styles.scrollRow}>
        {supplyGroups.map((entry) => (
          <TouchableOpacity
            key={entry.id}
            accessibilityRole="button"
            accessibilityState={{ selected: entry.id === group.id }}
            style={[styles.chip, entry.id === group.id && styles.active]}
            onPress={() => {
              setGroupId(entry.id);
              const firstItem = entry.items?.[0];
              if (firstItem && !entry.items.some((it) => it.id === value)) {
                onChange(firstItem.id);
              }
            }}
          >
            <Text style={[styles.text, entry.id === group.id && styles.textActive]}>
              {renderGroupLabel(entry)}
            </Text>
          </TouchableOpacity>
        ))}
      </HorizontalScrollChips>

      <Text style={[styles.sectionLabel, { marginTop: 4 }]}>
        {pickLang(effectiveLang, '2. सटीक सप्लाई श्रेणी:', '2. Supply Category:', '2. Supply Category:')}
      </Text>
      <HorizontalScrollChips contentContainerStyle={styles.scrollRow}>
        {group.items.map((item) => (
          <TouchableOpacity
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: value === item.id }}
            style={[styles.chip, value === item.id && styles.active]}
            onPress={() => onChange(item.id)}
          >
            <Text style={[styles.text, value === item.id && styles.textActive]}>
              {renderItemLabel(item)}
            </Text>
          </TouchableOpacity>
        ))}
      </HorizontalScrollChips>

      {category && (
        <Text style={styles.hint}>
          {pickLang(
            effectiveLang,
            category.examplesHi,
            category.examplesEn,
            transliterateDevanagariToHinglish(category.examplesEn || category.examplesHi)
          )}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6, marginBottom: 12 },
  sectionLabel: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  scrollRow: { paddingVertical: 2 },
  chip: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
    minHeight: 34,
    justifyContent: 'center',
  },
  active: { borderColor: '#EA580C', backgroundColor: '#FFF7ED' },
  text: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 12 },
  textActive: { color: '#C2410C' },
  hint: { color: '#475569', fontSize: 12, lineHeight: 18, marginTop: 2 },
});
