import React, { useEffect, useState, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Pressable,
  ScrollView,
} from 'react-native';
import { SetuIcon, SetuIconName } from './SetuIcon';
import { useTheme } from '../theme/ThemeContext';
import {
  AlertButton,
  AlertTone,
  AppAlertPayload,
  AppToastPayload,
  subscribeAppAlerts,
} from '../utils/appAlert';

function renderWebOverlayNode(node: React.ReactNode): React.ReactNode {
  if (Platform.OS === 'web' && typeof document !== 'undefined' && document.body) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const ReactDOM = require('react-dom');
      if (ReactDOM && typeof ReactDOM.createPortal === 'function') {
        return ReactDOM.createPortal(node, document.body);
      }
    } catch {}
  }
  return node;
}

const TONE_THEME: Record<
  AlertTone,
  { icon: SetuIconName; bg: string; color: string; accent: string; border: string }
> = {
  success: {
    icon: 'check-circle',
    bg: '#ECFDF5',
    color: '#059669',
    accent: '#10B981',
    border: '#A7F3D0',
  },
  warning: {
    icon: 'shield-check',
    bg: '#FFFBEB',
    color: '#D97706',
    accent: '#F59E0B',
    border: '#FDE68A',
  },
  error: {
    icon: 'alert',
    bg: '#FEF2F2',
    color: '#DC2626',
    accent: '#EF4444',
    border: '#FECACA',
  },
  info: {
    icon: 'sparkles',
    bg: '#EFF6FF',
    color: '#2563EB',
    accent: '#3B82F6',
    border: '#BFDBFE',
  },
};

export const AppAlertHost: React.FC = () => {
  const { colors, isDark } = useTheme();
  const [alertQueue, setAlertQueue] = useState<AppAlertPayload[]>([]);
  const [activeToast, setActiveToast] = useState<AppToastPayload | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsub = subscribeAppAlerts({
      onAlert: (payload) => {
        setAlertQueue((prev) => [...prev, payload]);
      },
      onToast: (toast) => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setActiveToast(toast);
        toastTimerRef.current = setTimeout(() => {
          setActiveToast(null);
        }, 4200);
      },
    });
    return () => {
      unsub();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const currentAlert = alertQueue[0] || null;
  const toneStyle = currentAlert ? TONE_THEME[currentAlert.tone] : TONE_THEME.info;
  const toastTheme = activeToast ? TONE_THEME[activeToast.tone] : TONE_THEME.info;

  const dismissCurrentAlert = (btn?: AlertButton) => {
    setAlertQueue((prev) => prev.slice(1));
    if (btn?.onPress) {
      setTimeout(() => {
        try {
          btn.onPress?.();
        } catch (err) {
          console.warn('Alert action error:', err);
        }
      }, 20);
    }
  };

  const renderAlertCard = () => {
    if (!currentAlert) return null;
    return (
      <Pressable
        style={styles.overlay}
        onPress={() => {
          if (currentAlert.buttons.length <= 1) {
            dismissCurrentAlert(currentAlert.buttons[0]);
          }
        }}
      >
        <Pressable style={[styles.dialogCard, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]} onPress={() => {}}>
          <View style={styles.dialogHeaderRow}>
            <View style={styles.brandChip}>
              <View style={styles.brandDot} />
              <Text style={styles.brandChipText}>SETU</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() =>
                dismissCurrentAlert(currentAlert.buttons.find((b) => b.style === 'cancel') || currentAlert.buttons[0])
              }
              style={[styles.closeIconBtn, { backgroundColor: colors.surfaceAlt }]}
            >
              <SetuIcon name="x" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={styles.bodyCenter}>
            <View style={[styles.heroIconWrap, { backgroundColor: toneStyle.bg, borderColor: toneStyle.border }]}>
              <SetuIcon name={toneStyle.icon} size={26} color={toneStyle.color} />
            </View>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>{currentAlert.title}</Text>
            {currentAlert.message ? (
              <ScrollView
                style={styles.messageScrollWrap}
                contentContainerStyle={{ paddingBottom: 4 }}
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.dialogMessage, { color: colors.textSecondary }]}>{currentAlert.message}</Text>
              </ScrollView>
            ) : null}
          </View>

          <View
            style={[
              styles.buttonRow,
              currentAlert.buttons.length > 2 && styles.buttonColumn,
            ]}
          >
            {currentAlert.buttons.map((btn, idx) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              const isSingle = currentAlert.buttons.length === 1;
              return (
                <TouchableOpacity
                  accessibilityRole="button"
                  key={`${idx}_${btn.text || 'ok'}`}
                  activeOpacity={0.86}
                  onPress={() => dismissCurrentAlert(btn)}
                  style={[
                    styles.actionBtn,
                    !isSingle && currentAlert.buttons.length <= 2 && { flex: 1 },
                    isCancel
                      ? [styles.cancelBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.cardBorder }]
                      : isDestructive
                      ? styles.destructiveBtn
                      : [styles.primaryBtn, { backgroundColor: currentAlert.tone === 'error' ? '#DC2626' : isDark ? '#FACC15' : '#0F172A' }],
                  ]}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      isCancel
                        ? [styles.cancelBtnText, { color: colors.text }]
                        : [styles.primaryBtnText, currentAlert.tone !== 'error' && isDark && { color: '#0F172A' }],
                    ]}
                  >
                    {btn.text || (isCancel ? 'Cancel' : 'OK')}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    );
  };

  const toastNode = activeToast ? (
    <View style={styles.toastWrapper} pointerEvents="box-none">
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => setActiveToast(null)}
        style={[styles.toastCard, { borderLeftColor: toastTheme.accent }]}
      >
        <View style={[styles.toastIconCircle, { backgroundColor: toastTheme.bg }]}>
          <SetuIcon name={toastTheme.icon} size={17} color={toastTheme.color} />
        </View>
        <View style={styles.toastTextWrap}>
          <Text style={styles.toastTitle} numberOfLines={1}>
            {activeToast.title}
          </Text>
          {activeToast.message ? (
            <Text style={styles.toastMessage} numberOfLines={2}>
              {activeToast.message}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          onPress={() => setActiveToast(null)}
          style={styles.toastCloseBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <SetuIcon name="x" size={16} color="#94A3B8" />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  ) : null;

  const alertNode = currentAlert ? (
    Platform.OS === 'web' ? (
      renderWebOverlayNode(<View style={styles.webAlertBackdrop}>{renderAlertCard()}</View>)
    ) : (
      <Modal
        visible={true}
        transparent
        animationType="none"
        onRequestClose={() => dismissCurrentAlert(currentAlert.buttons.find((b) => b.style === 'cancel'))}
      >
        {renderAlertCard()}
      </Modal>
    )
  ) : null;

  return (
    <>
      {Platform.OS === 'web' ? renderWebOverlayNode(toastNode) : toastNode}
      {alertNode}
    </>
  );
};

const styles = StyleSheet.create({
  toastWrapper: {
    position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
    top: Platform.OS === 'web' ? 14 : 44,
    left: 12,
    right: 12,
    alignItems: 'center',
    zIndex: 110000,
  },
  toastCard: {
    width: '100%',
    maxWidth: 460,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0F172A',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderLeftWidth: 4,
    ...Platform.select({
      web: {
        boxShadow: '0 14px 32px rgba(2, 6, 23, 0.45)',
        backdropFilter: 'blur(12px)',
      },
      default: {
        elevation: 10,
      },
    }),
  },
  toastIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastTextWrap: {
    flex: 1,
  },
  toastTitle: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '800',
  },
  toastMessage: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
    lineHeight: 15,
  },
  toastCloseBtn: {
    padding: 4,
  },
  webAlertBackdrop: {
    position: 'fixed' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100vw' as any,
    height: '100dvh' as any,
    zIndex: 100001,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
    ...Platform.select({
      web: {
        backdropFilter: 'blur(6px)',
      },
    }),
  },
  dialogCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      web: {
        maxHeight: '86dvh' as any,
        boxShadow: '0 24px 48px rgba(2, 6, 23, 0.32)',
      },
      default: {
        elevation: 14,
      },
    }),
  },
  messageScrollWrap: {
    width: '100%',
    maxHeight: 300,
    marginTop: 2,
  },
  dialogHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EAB308',
  },
  brandChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.7,
  },
  closeIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyCenter: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  heroIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 22,
  },
  dialogMessage: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  buttonColumn: {
    flexDirection: 'column',
  },
  actionBtn: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    backgroundColor: '#0F172A',
  },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  destructiveBtn: {
    backgroundColor: '#DC2626',
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  primaryBtnText: {
    color: '#FFFFFF',
  },
  cancelBtnText: {
    color: '#334155',
  },
});
