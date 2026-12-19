import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  SUPPLIER_SHOWROOM,
  ShowroomGroup,
  ShowroomProduct,
  ShowroomProjectType,
  PriceTier,
  normalizeProjectType,
  PROJECT_TYPE_LABELS,
  buildLiveSupplierShowroomGroup,
} from '../data/supplierShowroom';
import { MaterialItem } from '../data/mockData';

interface VisualMaterialPickerProps {
  projectType: ShowroomProjectType | string;
  customGroups?: ShowroomGroup[] | null;
  livePlatformMaterials?: MaterialItem[];
  tradeCategory?: string;
  locality?: string;
  initialSelected?: ShowroomProduct[];
  popularMaterialIds?: string[];
  budget?: number | null;
  language?: string;
  onGenerateWithSelection: (selected: ShowroomProduct[]) => void;
  onRequestFinalQuote?: (selected: ShowroomProduct[]) => void;
  onSelectionChange?: (selected: ShowroomProduct[]) => void;
}

const TIER_META: Record<PriceTier, { hi: string; en: string; bg: string; border: string; text: string }> = {
  budget: { hi: 'किफ़ायती', en: 'Budget', bg: '#065F46', border: '#10B981', text: '#6EE7B7' },
  standard: { hi: 'स्टैंडर्ड', en: 'Standard', bg: '#1E3A8A', border: '#3B82F6', text: '#93C5FD' },
  luxury: { hi: 'प्रीमियम', en: 'Premium', bg: '#78350F', border: '#F59E0B', text: '#FDE68A' },
};

function resolveSwatchMeta(item: ShowroomProduct, locality: string) {
  const txt = `${item.name} ${item.brand || ''} ${item.qualitySpec || ''} ${item.visualDescriptor || ''}`.toLowerCase();
  let swatchHex = item.swatchHex || '#8B6F4E';
  let finishLabel = item.finish || 'मैट टेक्सचर';
  if (/sage|ग्रीन|green|hdhmr/.test(txt)) {
    swatchHex = /hdhmr/.test(txt) ? '#2E6F56' : '#8FA893';
    finishLabel = item.finish || 'सेज / ग्रीन मैट';
  } else if (/walnut|वॉलनट|सागवान|teak|wood/.test(txt)) {
    swatchHex = '#5C4033';
    finishLabel = item.finish || 'नेचुरल वुड ग्रेन';
  } else if (/black|ग्रेनाइट|granite|slate/.test(txt)) {
    swatchHex = '#1F2937';
    finishLabel = item.finish || 'पॉलिश स्टोन';
  } else if (/cream|beige|व्हाइट|white|marble|acrylic/.test(txt)) {
    swatchHex = '#EFECE6';
    finishLabel = item.finish || 'हाई-ग्लॉस / क्रीम';
  } else if (/brass|पीतल|gold/.test(txt)) {
    swatchHex = '#C5A059';
    finishLabel = item.finish || 'ब्रास / मेटैलिक';
  } else if (/ss|स्टील|steel|hydraulic|channel|hinge/.test(txt)) {
    swatchHex = '#94A3B8';
    finishLabel = item.finish || 'SS-304 ब्रश्ड स्टील';
  } else if (/grey|ग्रे/.test(txt)) {
    swatchHex = '#9CA3AF';
    finishLabel = item.finish || 'मैट ग्रे';
  }

  const thickMatch = txt.match(/(\d+(?:\.\d+)?\s*mm|\d+(?:\.\d+)?["'])/i);
  const gradeMatch = txt.match(/(IS:\s*\d+|BWP\s*\d*|BWR\s*\d*|HDHMR|SS-\d+|40D)/i);

  return {
    sku: item.sku || item.id.toUpperCase().slice(0, 12),
    swatchHex,
    finishLabel,
    thickness: item.thickness || (thickMatch ? thickMatch[1] : 'मानक मोटाई'),
    grade: item.grade || (gradeMatch ? gradeMatch[1].toUpperCase() : 'ISI ग्रेड'),
    packSize: item.packSize || item.unit || 'यूनिट',
    stockStatus: item.stockStatus || 'स्टॉक उपलब्ध',
    location: item.location || locality.split('•')[0].trim() || 'भोपाल',
    deliveryInfo: item.deliveryInfo || 'लोकल डिलीवरी 2–4h (भाड़ा अनुसार)',
    warranty: item.warranty || (item.tier === 'luxury' ? '5–10 वर्ष वारंटी' : item.tier === 'standard' ? '3 वर्ष वारंटी' : '1 वर्ष मानक'),
  };
}

export const VisualMaterialPicker: React.FC<VisualMaterialPickerProps> = ({
  projectType,
  customGroups = null,
  livePlatformMaterials = [],
  tradeCategory,
  locality = 'भोपाल',
  initialSelected = [],
  popularMaterialIds = [],
  budget = null,
  language = 'hi',
  onGenerateWithSelection,
  onRequestFinalQuote,
  onSelectionChange,
}) => {
  const isEn = language === 'en';
  const normalizedType = useMemo(() => normalizeProjectType(projectType), [projectType]);

  const groups = useMemo<ShowroomGroup[]>(() => {
    const baseGroups =
      customGroups && customGroups.length > 0
        ? customGroups
        : SUPPLIER_SHOWROOM[normalizedType] || SUPPLIER_SHOWROOM.custom;
    if (Array.isArray(livePlatformMaterials) && livePlatformMaterials.length > 0) {
      const liveGroup = buildLiveSupplierShowroomGroup({
        materials: livePlatformMaterials,
        tradeCategory,
        projectType: normalizedType,
        locality,
      });
      if (liveGroup && liveGroup.items.length > 0) {
        return [liveGroup, ...baseGroups];
      }
    }
    return baseGroups;
  }, [customGroups, normalizedType, livePlatformMaterials, tradeCategory, locality]);

  const [userOverrides, setUserOverrides] = useState<Record<string, ShowroomProduct>>({});
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});
  const [tierFilter, setTierFilter] = useState<'ALL' | PriceTier>('ALL');
  const [pendingApply, setPendingApply] = useState<boolean>(false);

  const selectedByGroup = useMemo(() => {
    const preferredTier: PriceTier =
      budget && budget > 0
        ? budget < 20000
          ? 'budget'
          : budget > 60000
          ? 'luxury'
          : 'standard'
        : 'standard';

    const resolved: Record<string, ShowroomProduct> = {};
    groups.forEach((g) => {
      const override = userOverrides[g.groupId];
      if (override && g.items.some((i) => i.id === override.id)) {
        resolved[g.groupId] = override;
        return;
      }
      const persistedMatch = initialSelected.find((sel) => g.items.some((i) => i.id === sel.id));
      if (persistedMatch) {
        resolved[g.groupId] = g.items.find((i) => i.id === persistedMatch.id)!;
        return;
      }
      const bestMatch =
        g.items.find((i) => i.tier === preferredTier) ||
        g.items.find((i) => i.tier === 'standard') ||
        g.items[0];
      if (bestMatch) resolved[g.groupId] = bestMatch;
    });
    return resolved;
  }, [groups, userOverrides, initialSelected, budget]);

  const selectedList = useMemo(() => Object.values(selectedByGroup), [selectedByGroup]);

  const approxRawMaterialTotal = useMemo(() => {
    return selectedList.reduce((acc, item) => {
      return acc + item.price * (item.approxQtyMultiplier || 1);
    }, 0);
  }, [selectedList]);

  const projectBadgeLabel =
    PROJECT_TYPE_LABELS[normalizedType]?.[isEn ? 'en' : 'hi'] ||
    (isEn ? 'Raw Materials' : 'कच्चा माल चुनें');

  // Strict real-image check: never display unrelated generic stock room photos from Unsplash!
  const isVerifiedProductPhoto = (url?: string) =>
    typeof url === 'string' &&
    /^(https?:\/\/|data:image\/)/i.test(url.trim()) &&
    !url.toLowerCase().includes('unsplash.com');

  const handleSelectItem = (groupId: string, product: ShowroomProduct) => {
    const nextOverrides = { ...userOverrides, [groupId]: product };
    setUserOverrides(nextOverrides);
    setPendingApply(true);
    if (onSelectionChange) {
      const nextList = groups
        .map((g) => {
          const ov = nextOverrides[g.groupId];
          if (ov && g.items.some((i) => i.id === ov.id)) return ov;
          return selectedByGroup[g.groupId];
        })
        .filter(Boolean);
      onSelectionChange(nextList);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Ionicons name="layers-outline" size={16} color="#F59E0B" />
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>
            {isEn
              ? `Material Specs & Suppliers — ${projectBadgeLabel}`
              : `सामग्री व सप्लायर चयन — ${projectBadgeLabel}`}
          </Text>
          <Text style={styles.headerSub}>
            {isEn
              ? 'Compare SKU, grade, thickness, supplier & price delta before applying to your design:'
              : 'SKU, ग्रेड, मोटाई, सप्लायर व दाम का अंतर जांचें — कन्फर्म करने पर ही डिज़ाइन व बिल अपडेट होगा:'}
          </Text>
        </View>
      </View>

      {/* Budget / Standard / Premium Alternatives Filter */}
      <View style={styles.tierFilterRow}>
        {(['ALL', 'budget', 'standard', 'luxury'] as const).map((tf) => {
          const active = tierFilter === tf;
          const label =
            tf === 'ALL'
              ? isEn ? 'All Tiers' : 'सभी विकल्प'
              : isEn ? TIER_META[tf].en : TIER_META[tf].hi;
          return (
            <TouchableOpacity
              key={tf}
              style={[styles.tierFilterChip, active && styles.tierFilterChipActive]}
              onPress={() => setTierFilter(tf)}
            >
              <Text style={[styles.tierFilterText, active && styles.tierFilterTextActive]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {groups.map((group) => {
        const activeItem = selectedByGroup[group.groupId];
        const activeId = activeItem?.id;
        const activeLineCost = activeItem ? activeItem.price * (activeItem.approxQtyMultiplier || 1) : 0;
        const visibleItems =
          tierFilter === 'ALL'
            ? group.items
            : group.items.filter((i) => i.tier === tierFilter).length > 0
            ? group.items.filter((i) => i.tier === tierFilter)
            : group.items;

        return (
          <View key={group.groupId} style={styles.groupBlock}>
            <Text style={styles.groupTitle}>{group.groupTitle}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.cardsRow}>
                {visibleItems.map((item) => {
                  const isSelected = activeId === item.id;
                  const tier = TIER_META[item.tier] || TIER_META.standard;
                  const hasRealPhoto = isVerifiedProductPhoto(item.imageUrl) && !failedThumbIds[item.id];
                  const meta = resolveSwatchMeta(item, locality);
                  const qty = item.approxQtyMultiplier || 1;
                  const lineCost = item.price * qty;
                  const delta = activeItem ? lineCost - activeLineCost : 0;

                  return (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.productCard, isSelected && styles.productCardActive]}
                      onPress={() => handleSelectItem(group.groupId, item)}
                      activeOpacity={0.85}
                    >
                      <View style={styles.thumbWrap}>
                        {hasRealPhoto ? (
                          <Image
                            source={{ uri: item.imageUrl }}
                            style={styles.productThumb}
                            resizeMode="contain"
                            onError={() => setFailedThumbIds((prev) => ({ ...prev, [item.id]: true }))}
                          />
                        ) : (
                          <View style={[styles.productThumb, styles.swatchTile, { backgroundColor: meta.swatchHex }]}>
                            <View style={styles.swatchOverlayPill}>
                              <Text style={styles.swatchOverlayText}>
                                {isEn ? 'Approx Texture Swatch' : 'सैंपल रंग / टेक्सचर'}
                              </Text>
                            </View>
                          </View>
                        )}
                        <View
                          style={[
                            styles.tierBadge,
                            { backgroundColor: tier.bg, borderColor: tier.border },
                          ]}
                        >
                          <Text style={[styles.tierText, { color: tier.text }]}>
                            {isEn ? tier.en : tier.hi}
                          </Text>
                        </View>
                        {isSelected && (
                          <View style={styles.selectedCheck}>
                            <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                          </View>
                        )}
                      </View>

                      <View style={styles.cardBody}>
                        {popularMaterialIds.includes(item.id) ? (
                          <View style={styles.popularBadge}>
                            <Text style={styles.popularBadgeText}>🔥 {isEn ? 'Popular' : 'लोकप्रिय'}</Text>
                          </View>
                        ) : null}

                        <Text style={styles.skuText}>SKU: {meta.sku}</Text>
                        <Text style={styles.itemName} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={styles.itemSpec} numberOfLines={2}>
                          {meta.grade} • {meta.finishLabel} • {meta.thickness}
                        </Text>

                        <Text style={styles.itemPrice}>
                          {item.price > 0
                            ? `₹${Number(item.price).toLocaleString('en-IN')}`
                            : isEn ? 'Ask for quote' : 'भाव पूछें'}
                          <Text style={styles.itemUnit}> / {meta.packSize} (×{qty})</Text>
                        </Text>

                        {!isSelected && delta !== 0 && item.price > 0 ? (
                          <Text style={[styles.deltaText, { color: delta < 0 ? '#6EE7B7' : '#FDE68A' }]}>
                            {delta > 0
                              ? `+₹${delta.toLocaleString('en-IN')} ${isEn ? 'diff' : 'अधिक'}`
                              : `-₹${Math.abs(delta).toLocaleString('en-IN')} ${isEn ? 'savings' : 'बचत'}`}
                          </Text>
                        ) : null}

                        <Text style={styles.itemMetaLine} numberOfLines={1}>
                          🏷️ {item.brand}
                        </Text>
                        <Text style={styles.itemMetaLine} numberOfLines={1}>
                          🏪 {item.supplierName} ({meta.location})
                        </Text>
                        <Text style={styles.itemMetaLine} numberOfLines={1}>
                          📦 {meta.stockStatus} • {meta.deliveryInfo}
                        </Text>
                        <Text style={styles.warrantyLine} numberOfLines={1}>
                          🛡️ {meta.warranty}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        );
      })}

      {/* Confirmation Banner & Interactive Apply */}
      <View style={styles.footerBar}>
        <View style={styles.estimateSummaryRow}>
          <Text style={styles.estimateLabel}>
            {isEn
              ? `Selected (${selectedList.length} items • Qty Total):`
              : `चयनित सामग्री (${selectedList.length} आइटम • अनुमानित):`}
          </Text>
          <Text style={styles.estimateAmount}>
            ~₹{approxRawMaterialTotal.toLocaleString('en-IN')}
          </Text>
        </View>

        {pendingApply && (
          <Text style={styles.confirmApplyHint}>
            {isEn
              ? 'New material choice ready — confirm below to update design model & quote together.'
              : 'नया मटीरियल चुना गया है — नीचे कन्फर्म बटन दबाकर डिज़ाइन व कोटेशन दोनों अपडेट करें।'}
          </Text>
        )}

        <TouchableOpacity
          style={styles.generateRealBtn}
          onPress={() => {
            setPendingApply(false);
            onGenerateWithSelection(selectedList);
          }}
          activeOpacity={0.88}
        >
          <Ionicons name="sparkles" size={16} color="#0F172A" />
          <Text style={styles.generateRealText}>
            {pendingApply
              ? isEn
                ? 'Confirm & Update Design + Totals Together'
                : 'कन्फर्म करें: डिज़ाइन व खर्च एक साथ अपडेट करें'
              : isEn
              ? 'Update Design Model From Selected Materials'
              : 'इन चुने हुए कच्चे माल से मॉडल बनाकर दिखाओ'}
          </Text>
        </TouchableOpacity>

        {onRequestFinalQuote ? (
          <TouchableOpacity
            style={styles.quoteReadyBtn}
            onPress={() => onRequestFinalQuote(selectedList)}
            activeOpacity={0.88}
          >
            <Ionicons name="document-text-outline" size={15} color="#A7F3D0" />
            <Text style={styles.quoteReadyText}>
              {isEn
                ? 'Generate 3-Way BOQ & Quotation Now'
                : 'अब 3-टाइप BOQ व पक्का एस्टीमेट पाएं'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    minWidth: 0,
    overflow: 'hidden',
    backgroundColor: '#020617',
    borderRadius: 14,
    padding: 11,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginBottom: 8,
  },
  headerTitle: {
    color: '#FBBF24',
    fontSize: 12.5,
    fontWeight: '900',
  },
  headerSub: {
    color: '#94A3B8',
    fontSize: 10.5,
    marginTop: 1,
    lineHeight: 14,
  },
  tierFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginBottom: 10,
  },
  tierFilterChip: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  tierFilterChipActive: {
    backgroundColor: '#F59E0B',
    borderColor: '#F59E0B',
  },
  tierFilterText: {
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '700',
  },
  tierFilterTextActive: {
    color: '#0F172A',
    fontWeight: '900',
  },
  groupBlock: {
    marginBottom: 12,
  },
  groupTitle: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '800',
    marginBottom: 6,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 8,
  },
  productCard: {
    width: 194,
    backgroundColor: '#0F172A',
    borderRadius: 11,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#1E293B',
  },
  productCardActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#1E293B',
  },
  thumbWrap: {
    width: '100%',
    height: 76,
    position: 'relative',
    backgroundColor: '#1E293B',
  },
  productThumb: {
    width: '100%',
    height: '100%',
  },
  swatchTile: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 6,
  },
  swatchOverlayPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  swatchOverlayText: {
    color: '#F8FAFC',
    fontSize: 8.5,
    fontWeight: '800',
  },
  tierBadge: {
    position: 'absolute',
    top: 5,
    left: 5,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  tierText: {
    fontSize: 9,
    fontWeight: '900',
  },
  selectedCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#020617',
    borderRadius: 10,
  },
  cardBody: {
    padding: 8,
    gap: 2,
  },
  popularBadge: {
    backgroundColor: '#78350F',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    alignSelf: 'flex-start',
    marginBottom: 2,
  },
  popularBadgeText: {
    color: '#FDE68A',
    fontSize: 8.5,
    fontWeight: '900',
  },
  skuText: {
    color: '#64748B',
    fontSize: 8.5,
    fontWeight: '800',
  },
  itemName: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 14.5,
  },
  itemSpec: {
    color: '#93C5FD',
    fontSize: 9.5,
    fontWeight: '600',
  },
  itemPrice: {
    color: '#34D399',
    fontSize: 12.5,
    fontWeight: '900',
    marginTop: 2,
  },
  itemUnit: {
    color: '#94A3B8',
    fontSize: 9.5,
    fontWeight: '600',
  },
  deltaText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  itemMetaLine: {
    color: '#CBD5E1',
    fontSize: 9,
    marginTop: 1,
  },
  warrantyLine: {
    color: '#A7F3D0',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 1,
  },
  footerBar: {
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 9,
    gap: 7,
  },
  estimateSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  estimateLabel: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '700',
  },
  estimateAmount: {
    color: '#FBBF24',
    fontSize: 14,
    fontWeight: '900',
  },
  confirmApplyHint: {
    color: '#FDE68A',
    fontSize: 10.5,
    fontWeight: '700',
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
  },
  generateRealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F59E0B',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  generateRealText: {
    color: '#0F172A',
    fontSize: 11.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  quoteReadyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#064E3B',
    borderWidth: 1,
    borderColor: '#10B981',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  quoteReadyText: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '900',
    textAlign: 'center',
  },
});
