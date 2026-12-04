import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getSupplyCategory, supplyGroups } from '../data/supplyCatalog';
import { Language } from '../i18n/translations';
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
  return (
    <View style={styles.root}>
      <HorizontalScrollChips contentContainerStyle={styles.scrollRow}>
        {supplyGroups.map((entry) => (
          <TouchableOpacity
            key={entry.id}
            accessibilityRole="button"
            accessibilityState={{ selected: entry.id === group.id }}
            style={[styles.chip, entry.id === group.id && styles.active]}
            onPress={() => setGroupId(entry.id)}
          >
            <Text style={styles.text}>
              {effectiveLang === 'en' ? ((entry as any).nameEn || entry.nameHi) : entry.nameHi}
            </Text>
          </TouchableOpacity>
        ))}
      </HorizontalScrollChips>
      <HorizontalScrollChips contentContainerStyle={styles.scrollRow}>
        {group.items.map((item) => (
          <TouchableOpacity
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: value === item.id }}
            style={[styles.chip, value === item.id && styles.active]}
            onPress={() => onChange(item.id)}
          >
            <Text style={styles.text}>
              {effectiveLang === 'en' ? item.nameEn : item.nameHi}
            </Text>
          </TouchableOpacity>
        ))}
      </HorizontalScrollChips>
      {category && (
        <Text style={styles.hint}>
          {effectiveLang === 'en' ? category.examplesEn : category.examplesHi}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, marginBottom: 12 },
  scrollRow: { paddingVertical: 2 },
  chip: { borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 11, paddingVertical: 8, backgroundColor: '#FFFFFF', minHeight: 36, justifyContent: 'center' },
  active: { borderColor: '#0F766E', backgroundColor: '#CCFBF1' },
  text: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 12 },
  hint: { color: '#475569', fontSize: 12, lineHeight: 18 },
});
