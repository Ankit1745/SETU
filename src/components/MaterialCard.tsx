import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import { MaterialItem } from '../data/mockData';
import { Language, toCleanDisplayText } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { useTheme, web3DCardProps, web3DCtaProps } from '../theme/ThemeContext';

interface MaterialCardProps {
  item: MaterialItem;
  onAddToCart: (item: MaterialItem) => void;
  onPressCard?: (item: MaterialItem) => void;
  language?: Language;
  isFavourite?: boolean;
  onToggleFavourite?: (item: MaterialItem) => void;
  cartQty?: number;
}

export const MaterialCard: React.FC<MaterialCardProps> = ({
  item,
  onAddToCart,
  onPressCard,
  language = 'hi',
  isFavourite = false,
  onToggleFavourite,
  cartQty = 0,
}) => {
  const { colors, isDark } = useTheme();
  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;
  const [imgFailed, setImgFailed] = React.useState(false);
  const safeMrp = Number(item.mrp) || 0;
  const safePrice = Math.max(0, Number(item.sellingPrice) || 0);
  const isQuoteOnly = Boolean(item.quoteOnly || safePrice <= 0);
  const isDemo = Boolean((item as any).demo);
  const discountPercent =
    !isQuoteOnly && safeMrp > 0 && safeMrp > safePrice
      ? Math.round(((safeMrp - safePrice) / safeMrp) * 100)
      : 0;

  return (
    <TouchableOpacity accessibilityRole="button"
      {...web3DCardProps()}
      activeOpacity={onPressCard ? 0.88 : 1}
      disabled={!onPressCard}
      onPress={() => onPressCard?.(item)}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.cardBorder,
        },
      ]}
    >
      <View style={[styles.imageContainer, { backgroundColor: colors.surfaceAlt }]}>
        {item.image && !imgFailed ? (
          <Image source={{ uri: item.image }} style={styles.image} resizeMode="cover" onError={() => setImgFailed(true)} />
        ) : (
          <View style={[styles.image, { alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? '#1E293B' : '#EFF6FF' }]}>
            <MaterialCommunityIcons name="package-variant-closed" size={32} color={colors.trustBlue} />
          </View>
        )}
        {discountPercent > 0 && (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>
              {discountPercent}% {tr('छूट', 'OFF', 'OFF')}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.content}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 }}>
            <Text style={[styles.brandText, { color: colors.amber }]} numberOfLines={1}>{item.brand}</Text>
            {item.listingMode && item.listingMode !== 'RETAIL' && (
              <View style={{ backgroundColor: isDark ? 'rgba(96,165,250,0.16)' : '#EFF6FF', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                <Text style={{ fontSize: 8.5, fontWeight: '800', color: colors.trustBlue }}>{item.listingMode}</Text>
              </View>
            )}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {isDemo ? (
              <View style={{ backgroundColor: colors.surfaceAlt, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, borderWidth: 1, borderColor: colors.cardBorder }}>
                <Text style={{ fontSize: 9, fontWeight: '800', color: colors.textMuted }}>
                  {tr('उदाहरण', 'Sample Demo', 'Sample')}
                </Text>
              </View>
            ) : null}
            {onToggleFavourite && (
              <TouchableOpacity accessibilityRole="button" onPress={() => onToggleFavourite(item)} accessibilityLabel="Favourite item">
                <Ionicons name={isFavourite ? 'heart' : 'heart-outline'} size={16} color={isFavourite ? '#F43F5E' : '#94A3B8'} />
              </TouchableOpacity>
            )}
          </View>
        </View>
        <Text style={[styles.nameText, { color: colors.text }]} numberOfLines={2}>
          {item.name}
        </Text>

        <View style={styles.priceRow}>
          {isQuoteOnly ? (
            <View style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: '#FDE68A' }}>
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400E' }}>
                {tr('भाव पूछें', 'Ask for quote', 'Bhav Puchhein')}
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.sellingPrice, { color: colors.text }]}>₹{safePrice}</Text>
              {safeMrp > safePrice && <Text style={styles.mrpText}>₹{safeMrp}</Text>}
            </>
          )}
          <Text style={[styles.unitText, { color: colors.textMuted }]}>
            {language === 'hi' ? item.unit : toCleanDisplayText(item.unit || '')}
          </Text>
        </View>

        {item.bulkOffer ? (
          <View style={styles.bulkOfferPill}>
            <MaterialCommunityIcons name="tag-outline" size={12} color="#C2410C" />
            <Text style={styles.bulkOfferText} numberOfLines={1}>
              {language === 'hi' ? item.bulkOffer : toCleanDisplayText(item.bulkOffer)}
            </Text>
          </View>
        ) : null}

        <View style={styles.storeInfoRow}>
          <MaterialCommunityIcons name="storefront" size={13} color={colors.textMuted} />
          <Text style={[styles.storeName, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.storeName} • {language === 'hi' ? item.storeDistance : toCleanDisplayText(item.storeDistance)}
            {item.minOrderQty && item.minOrderQty > 1 ? ` • MOQ ${item.minOrderQty}` : ''}
            {item.stockQty !== undefined ? ` • Stock: ${Math.max(0, item.stockQty - (item.reservedQty || 0))}` : ''}
          </Text>
        </View>

        <TouchableOpacity accessibilityRole="button"
          {...web3DCtaProps()}
          style={[
            styles.orderButton,
            {
              backgroundColor: colors.goldCta,
              minHeight: 48,
              borderRadius: 12,
              borderBottomWidth: 3,
              borderBottomColor: '#CA8A04',
            },
            isQuoteOnly && { backgroundColor: colors.verified, borderBottomColor: '#15803D' },
            cartQty > 0 && { backgroundColor: colors.trustBlue, borderBottomColor: '#1D4ED8' },
          ]}
          onPress={() => onAddToCart(item)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name={isQuoteOnly ? 'message-text-outline' : 'cart-plus'}
            size={15}
            color={isQuoteOnly || cartQty > 0 ? '#FFFFFF' : colors.goldCtaText}
          />
          <Text style={[styles.orderButtonText, !isQuoteOnly && cartQty === 0 && { color: colors.goldCtaText, fontWeight: '900' }]}>
            {cartQty > 0
              ? tr(`कार्ट में जुड़ा (${cartQty}) • + जोड़ें`, `In Cart (${cartQty}) • + Add`, `In Cart (${cartQty})`)
              : isQuoteOnly
              ? tr('भाव व कार्ट में जोड़ें', 'Ask Quote / Add to Cart', 'Add to Quote Cart')
              : tr('कार्ट में जोड़ें / ऑर्डर', 'Add to Cart / Order', 'Add to Cart')}
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    gap: 12,
  },
  imageContainer: {
    width: 90,
    height: 90,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#F1F5F9',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  discountBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: COLORS.danger,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
  },
  brandText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
  },
  nameText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 4,
  },
  sellingPrice: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  mrpText: {
    fontSize: 11,
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  unitText: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  bulkOfferPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 4,
    marginTop: 4,
  },
  bulkOfferText: {
    fontSize: 10,
    color: '#C2410C',
    fontWeight: '700',
  },
  storeInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  storeName: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  orderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.secondary,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 6,
    gap: 6,
    marginTop: 6,
  },
  orderButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
