import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

interface FullPageOverlayProps {
  visible: boolean;
  onRequestClose?: () => void;
  zIndex?: number;
  backgroundColor?: string;
  children: React.ReactNode;
}

function renderWebPortal(node: React.ReactNode): React.ReactNode {
  if (Platform.OS === 'web' && typeof document !== 'undefined' && document.body) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const ReactDOM = require('react-dom');
      if (ReactDOM && typeof ReactDOM.createPortal === 'function') {
        return ReactDOM.createPortal(node, document.body);
      }
    } catch {
      // fallback to inline rendering
    }
  }
  return node;
}

/**
 * Opaque Full-Page Overlay rendered via a Web DOM portal directly on document.body
 * so underlying Headers, BottomNavBars, or Homepage cards never clip or bleed through.
 */
export const FullPageOverlay: React.FC<FullPageOverlayProps> = ({
  visible,
  onRequestClose,
  zIndex = 99990,
  backgroundColor,
  children,
}) => {
  const { colors } = useTheme();
  if (!visible) return null;
  const resolvedBg = !backgroundColor || backgroundColor === '#F8FAFC' || backgroundColor === '#F4F6F9'
    ? colors.bg
    : backgroundColor;

  if (Platform.OS === 'web') {
    return renderWebPortal(
      <View
        style={[
          styles.webOverlay,
          { zIndex, backgroundColor: resolvedBg },
        ]}
      >
        {children}
      </View>
    ) as React.ReactElement;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onRequestClose}
    >
      <View style={[styles.nativeOverlay, { backgroundColor: resolvedBg }]}>
        {children}
      </View>
    </Modal>
  );
};

interface PortalDialogBackdropProps {
  visible: boolean;
  onClose: () => void;
  zIndex?: number;
  maxWidth?: number;
  children: React.ReactNode;
}

/**
 * Centered responsive dialog wrapper rendered into document.body on Web (z-index 100000+)
 * so form pickers & info popups never overflow off-screen or hide behind overlays.
 */
export const PortalDialogBackdrop: React.FC<PortalDialogBackdropProps> = ({
  visible,
  onClose,
  zIndex = 100000,
  maxWidth = 520,
  children,
}) => {
  const { isDark, colors } = useTheme();
  if (!visible) return null;

  const content = (
    <Pressable
      style={[
        styles.dialogBackdrop,
        {
          zIndex,
          backgroundColor: isDark ? 'rgba(2, 6, 23, 0.84)' : 'rgba(15, 23, 42, 0.72)',
        },
      ]}
      onPress={onClose}
    >
      <Pressable
        style={[
          styles.dialogInnerWrap,
          { maxWidth, backgroundColor: colors.surface, borderRadius: 20 },
        ]}
        onPress={(e: any) => e?.stopPropagation?.()}
      >
        {children}
      </Pressable>
    </Pressable>
  );

  if (Platform.OS === 'web') {
    return renderWebPortal(content) as React.ReactElement;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {content}
    </Modal>
  );
};

const styles = StyleSheet.create({
  webOverlay: {
    position: 'fixed' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100vw' as any,
    height: '100dvh' as any,
    flexDirection: 'column',
    overflow: 'hidden' as any,
  },
  nativeOverlay: {
    flex: 1,
  },
  dialogBackdrop: {
    position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 12,
    ...Platform.select({
      web: {
        width: '100vw' as any,
        height: '100dvh' as any,
        backdropFilter: 'blur(6px)',
      },
    }),
  },
  dialogInnerWrap: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      web: {
        maxHeight: '88dvh' as any,
        boxShadow: '0 24px 48px rgba(2, 6, 23, 0.32)',
      },
      default: {
        elevation: 18,
      },
    }),
  },
});
