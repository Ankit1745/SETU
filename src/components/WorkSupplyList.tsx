import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getSupplyCategory } from '../data/supplyCatalog';

export function WorkSupplyList({
  ids,
  isEn,
  onSelectSupply,
}: {
  ids: Iterable<string>;
  isEn: boolean;
  onSelectSupply?: (supplyId: string) => void;
}) {
  const list = [...ids].filter(Boolean);
  if (!list.length) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{isEn ? 'Relevant supply categories & suppliers' : 'इस काम से जुड़ी सप्लाई श्रेणियाँ (संबंधित सप्लायर देखने के लिए टैप करें)'}</Text>
      {list.flatMap((id) => {
        const category = getSupplyCategory(id);
        return category ? [
          <TouchableOpacity
            key={id}
            disabled={!onSelectSupply}
            onPress={() => onSelectSupply?.(id)}
            style={onSelectSupply ? styles.itemCardInteractive : undefined}
            activeOpacity={0.8}
          >
            <Text style={styles.label}>🏪 {isEn ? category.nameEn : category.nameHi}</Text>
            <Text style={styles.examples}>{isEn ? category.examplesEn : category.examplesHi}</Text>
          </TouchableOpacity>,
        ] : [];
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  box: { gap: 7, padding: 12, backgroundColor: '#F0FDFA', borderRadius: 10, marginVertical: 8, borderWidth: 1, borderColor: '#CCFBF1' },
  title: { fontSize: 13.5, fontWeight: '800', color: '#115E59' },
  itemCardInteractive: { backgroundColor: '#FFFFFF', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#99F6E4' },
  label: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  examples: { fontSize: 12, color: '#475569', lineHeight: 18 },
});
