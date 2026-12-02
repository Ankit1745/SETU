import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getSupplyCategory, supplyGroups } from '../data/supplyCatalog';
import { COLORS } from '../theme/colors';

interface Props {
  value: string;
  onChange: (id: string) => void;
  isEn?: boolean;
}

export function SupplyCategoryPicker({ value, onChange, isEn = false }: Props) {
  const initialGroup = supplyGroups.find((group) => group.items.some((item) => item.id === value));
  const [groupId, setGroupId] = useState<string | null>(null);
  const group = (groupId && supplyGroups.find((entry) => entry.id === groupId)) || initialGroup || supplyGroups[0];
  const category = getSupplyCategory(value);
  return (
    <View style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
        {supplyGroups.map((entry) => (
          <TouchableOpacity key={entry.id} accessibilityRole="button" accessibilityState={{ selected: entry.id === group.id }}
            style={[styles.chip, entry.id === group.id && styles.active]} onPress={() => setGroupId(entry.id)}>
            <Text style={styles.text}>{entry.nameHi}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.row}>
        {group.items.map((item) => (
          <TouchableOpacity key={item.id} accessibilityRole="button" accessibilityState={{ selected: value === item.id }}
            style={[styles.chip, value === item.id && styles.active]} onPress={() => onChange(item.id)}>
            <Text style={styles.text}>{isEn ? item.nameEn : item.nameHi}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {category && <Text style={styles.hint}>{isEn ? category.examplesEn : category.examplesHi}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8, marginBottom: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#FFFFFF' },
  active: { borderColor: '#0F766E', backgroundColor: '#CCFBF1' },
  text: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 12 },
  hint: { color: '#475569', fontSize: 12, lineHeight: 18 },
});
