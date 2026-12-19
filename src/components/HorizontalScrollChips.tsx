import React, { useRef, useState, useCallback } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, webSnapScrollProps } from '../theme/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';

interface HorizontalScrollChipsProps {
  children: React.ReactNode;
  contentContainerStyle?: ViewStyle;
  containerStyle?: ViewStyle;
  stepPx?: number;
  arrowColor?: string;
}

/**
 * Accessible horizontal scrollable row with touch swipe, flanking Left/Right stepper arrows
 * (zero padding layout feedback loops), keyboard ArrowLeft/ArrowRight navigation, and edge hints.
 */
export const HorizontalScrollChips: React.FC<HorizontalScrollChipsProps> = ({
  children,
  contentContainerStyle,
  containerStyle,
  stepPx = 220,
  arrowColor,
}) => {
  const { colors } = useTheme();
  const { isTabletOrDesktop } = useResponsive();
  const effectiveArrowColor = arrowColor || colors.text;
  const scrollRef = useRef<any>(null);
  const [scrollX, setScrollX] = useState(0);
  const [viewportW, setViewportW] = useState(0);
  const [contentW, setContentW] = useState(0);

  const canScrollLeft = scrollX > 6;
  const canScrollRight = contentW > viewportW + 8 && scrollX + viewportW < contentW - 6;

  const scrollBy = useCallback(
    (delta: number) => {
      const nextX = Math.max(0, Math.min(Math.max(0, contentW - viewportW), scrollX + delta));
      scrollRef.current?.scrollTo({ x: nextX, animated: true });
      setScrollX(nextX);
    },
    [contentW, viewportW, scrollX]
  );

  const webKeyProps: any =
    Platform.OS === 'web'
      ? {
          tabIndex: 0,
          onKeyDown: (e: any) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault?.();
              scrollBy(stepPx);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault?.();
              scrollBy(-stepPx);
            }
          },
        }
      : {};

  return (
    <View style={[styles.wrap, containerStyle]} {...webKeyProps}>
      {isTabletOrDesktop && canScrollLeft && (
        <TouchableOpacity
          onPress={() => scrollBy(-stepPx)}
          style={[styles.arrowBtn, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
          accessibilityLabel="Scroll categories left"
          activeOpacity={0.85}
        >
          <Ionicons name="chevron-back" size={16} color={effectiveArrowColor} />
        </TouchableOpacity>
      )}

      <ScrollView
        ref={scrollRef}
        horizontal
        {...webSnapScrollProps()}
        style={styles.scrollArea}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          setViewportW((prev) => (Math.abs(prev - w) > 2 ? w : prev));
        }}
        onContentSizeChange={(w) => {
          const cw = Math.round(w);
          setContentW((prev) => (Math.abs(prev - cw) > 2 ? cw : prev));
        }}
        onScroll={(e) => setScrollX(Math.round(e.nativeEvent.contentOffset.x))}
        contentContainerStyle={[styles.innerContent, contentContainerStyle]}
      >
        {children}
      </ScrollView>

      {isTabletOrDesktop && canScrollRight && (
        <TouchableOpacity
          onPress={() => scrollBy(stepPx)}
          style={[styles.arrowBtn, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}
          accessibilityLabel="Scroll categories right"
          activeOpacity={0.85}
        >
          <Ionicons name="chevron-forward" size={16} color={effectiveArrowColor} />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: '100%',
    overflow: 'hidden',
    gap: 4,
  },
  scrollArea: {
    flex: 1,
    minWidth: 0,
  },
  innerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  arrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...Platform.select({
      web: { boxShadow: '0 2px 6px rgba(15, 23, 42, 0.10)' },
      default: { elevation: 2 },
    }),
  },
});
