import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getSupplyCategory } from '../data/supplyCatalog';
import { Language, pickLang, toCleanDisplayText } from '../i18n/translations';
import { SetuIcon } from './SetuIcon';
import { useTheme } from '../theme/ThemeContext';

export function WorkSupplyList({
  ids,
  isEn,
  language,
  onSelectSupply,
}: {
  ids: Iterable<string>;
  isEn: boolean;
  language?: Language;
  onSelectSupply?: (supplyId: string) => void;
}) {
  const effectiveLang: Language = language || (isEn ? 'en' : 'hi');
  const { colors, isDark } = useTheme();
  const list = [...ids].filter(Boolean);
  if (!list.length) return null;
  return (
    <View style={[styles.box, { backgroundColor: isDark ? 'rgba(15,118,110,0.14)' : '#F0FDFA', borderColor: isDark ? 'rgba(94,234,212,0.28)' : '#CCFBF1' }]}>
      <Text style={[styles.title, { color: isDark ? '#5EEAD4' : '#115E59' }]}>
        {pickLang(
          effectiveLang,
          'इस काम से जुड़ी सप्लाई श्रेणियाँ (संबंधित सप्लायर देखने के लिए टैप करें)',
          'Relevant supply categories & suppliers (tap to view stores)',
          'Is kaam se jude material suppliers (tap karke stores dekhein)'
        )}
      </Text>
      {list.flatMap((id) => {
        const category = getSupplyCategory(id);
        return category ? [
          <TouchableOpacity
            key={id}
            accessibilityRole="button"
            disabled={!onSelectSupply}
            onPress={() => onSelectSupply?.(id)}
            style={onSelectSupply ? [styles.itemCardInteractive, { backgroundColor: colors.surface, borderColor: isDark ? 'rgba(94,234,212,0.25)' : '#99F6E4' }] : undefined}
            activeOpacity={0.8}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <SetuIcon name="store" size={14} color={isDark ? '#5EEAD4' : '#0F766E'} />
              <Text style={[styles.label, { color: colors.text }]}>
                {pickLang(effectiveLang, category.nameHi, category.nameEn, category.nameEn)}
              </Text>
            </View>
            <Text style={[styles.examples, { color: colors.textSecondary }]}>
              {pickLang(
                effectiveLang,
                category.examplesHi,
                category.examplesEn,
                toCleanDisplayText(category.examplesEn || category.examplesHi)
              )}
            </Text>
          </TouchableOpacity>,
        ] : [];
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  box: { gap: 7, padding: 12, backgroundColor: '#F0FDFA', borderRadius: 10, marginVertical: 8, borderWidth: 1, borderColor: '#CCFBF1' },
  title: { fontSize: 14, fontWeight: '800', color: '#115E59' },
  itemCardInteractive: { backgroundColor: '#FFFFFF', padding: 9, borderRadius: 8, borderWidth: 1, borderColor: '#99F6E4', gap: 3 },
  label: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  examples: { fontSize: 12, color: '#475569', lineHeight: 18 },
});
