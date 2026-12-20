import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiService } from '../services/api';
import { SupplyCartItem } from '../data/mockData';
import { Language } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { useTheme } from '../theme/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { pushBackHandler } from '../utils/webBackHandler';
import { showAppAlert, showAppToast } from '../utils/appAlert';

interface SupplyCartModalProps {
  visible: boolean;
  onClose: () => void;
  cartItems: SupplyCartItem[];
  onUpdateQty: (materialId: string, qty: number) => void;
  onRemoveItem: (materialId: string) => void;
  onClearCart: () => void;
  currentLocation: string;
  currentUser?: any;
  language?: Language;
  onRequestLogin?: () => void;
  onOpenChat?: (scopeId: string, peerName: string) => void;
}

const escapeHtml = (val: unknown): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const SupplyCartModal: React.FC<SupplyCartModalProps> = ({
  visible,
  onClose,
  cartItems = [],
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  currentLocation,
  currentUser,
  language = 'hi',
  onRequestLogin,
  onOpenChat,
}) => {
  const { colors: themeColors } = useTheme();
  const { getModalStyles } = useResponsive();
  const { overlayStyle, containerStyle } = getModalStyles({
    maxWidth: 820,
    fixedHeight: true,
    mobileHeight: '90%',
    desktopHeight: '86%',
  });

  const [tab, setTab] = useState<'CART' | 'ORDERS'>('CART');
  const [orderType, setOrderType] = useState<'QUOTE_CART' | 'DIRECT_ORDER' | 'SAMPLE_REQUEST'>('QUOTE_CART');
  const [deliveryAddress, setDeliveryAddress] = useState(currentLocation || 'भोपाल');
  const [stockCheckResult, setStockCheckResult] = useState<any>(null);
  const [checkingStock, setCheckingStock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      return pushBackHandler('supply_cart', () => {
        onCloseRef.current();
        return true;
      }, 'cart');
    }
  }, [visible]);

  useEffect(() => {
    let alive = true;
    if (visible && tab === 'ORDERS' && ApiService.getAuthToken()) {
      ApiService.getSupplyOrders().then((res) => {
        if (alive && res?.success && Array.isArray(res.data)) {
          setOrders(res.data);
        }
      }).catch(() => {});
    }
    return () => { alive = false; };
  }, [visible, tab]);

  const tr = (hi: string, en: string, hg: string) =>
    language === 'en' ? en : language === 'hinglish' ? hg : hi;

  const loadOrders = async () => {
    if (!ApiService.getAuthToken()) return;
    setLoadingOrders(true);
    try {
      const res = await ApiService.getSupplyOrders();
      if (res?.success && Array.isArray(res.data)) {
        setOrders(res.data);
      }
    } finally {
      setLoadingOrders(false);
    }
  };

  // Group cart items cleanly by supplier/store so customer compares side-by-side
  const storeGroups = React.useMemo(() => {
    const map = new Map<string, { storeName: string; items: SupplyCartItem[] }>();
    for (const ci of cartItems) {
      const key = String(ci.material.supplierId || ci.material.vendorId || ci.material.storeName || 'store_default');
      if (!map.has(key)) {
        map.set(key, { storeName: ci.material.storeName || 'SETU Supplier Store', items: [] });
      }
      map.get(key)!.items.push(ci);
    }
    return Array.from(map.entries());
  }, [cartItems]);

  const handleCheckStock = async () => {
    if (cartItems.length === 0) return;
    setCheckingStock(true);
    try {
      const res = await ApiService.checkSupplyStock(
        cartItems.map((c) => ({ materialId: c.material.id, qty: c.qty }))
      );
      if (res?.success) {
        setStockCheckResult(res);
      } else {
        showAppAlert('जांच विफल', res?.error || 'स्टॉक जांच नहीं हो सकी।');
      }
    } finally {
      setCheckingStock(false);
    }
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) return;
    if (!ApiService.getAuthToken()) {
      showAppAlert(tr('🔒 लॉगिन आवश्यक', 'Login Required', 'Login Required'), tr('कोटेशन या ऑर्डर भेजने के लिए कृपया लॉगिन करें।', 'Please login to submit quote cart or direct order.', 'Order bhejne ke liye login karein.'), [
        { text: tr('लॉगिन करें', 'Login', 'Login'), onPress: () => { onClose(); onRequestLogin?.(); } },
        { text: tr('बाद में', 'Later', 'Later'), style: 'cancel' },
      ]);
      return;
    }
    setSubmitting(true);
    try {
      const chk = await ApiService.checkSupplyStock(
        cartItems.map((c) => ({ materialId: c.material.id, qty: c.qty }))
      );
      if (chk?.success) setStockCheckResult(chk);

      if (orderType === 'DIRECT_ORDER' && chk?.success && !chk.allAvailable) {
        showAppAlert(
          tr('स्टॉक या MOQ समस्या', 'Availability / MOQ Issue', 'Stock ya MOQ issue'),
          tr('कृपया लाल चिह्न वाले आइटम की मात्रा, स्टॉक या Quote-Only स्थिति जांचें।', 'Some items lack live stock or fail MOQ for direct instant order. Use Quote Cart instead.', 'Kuch items stock/MOQ par fit nahi hain; Quote Cart use karein.')
        );
        return;
      }

      const res = await ApiService.createSupplyOrder({
        items: cartItems.map((c) => ({ materialId: c.material.id, qty: c.qty })),
        orderType,
        deliveryAddress: deliveryAddress.trim() || currentLocation,
        customerName: currentUser?.name,
        idempotencyKey: `ord_${Date.now()}_${cartItems.length}`,
      });
      if (res?.success && res.order) {
        onClearCart();
        setStockCheckResult(null);
        setTab('ORDERS');
        await loadOrders();
        showAppToast(
          orderType === 'DIRECT_ORDER' ? tr('✅ ऑर्डर दर्ज हुआ!', 'Order Confirmed!', 'Order Placed!') : tr('📩 कोटेशन कार्ट भेजा गया!', 'Quote Request Sent!', 'Quote Sent!'),
          tr(`${res.order.stores?.length || 1} स्टोर को अलग-अलग विवरण भेजा गया।`, `Sent cleanly across ${res.order.stores?.length || 1} store slice(s).`, 'Store ko request bhej di gayi.'),
          'success'
        );
      } else {
        showAppAlert('ऑर्डर विफल', res?.error || 'सप्लाई ऑर्डर नहीं भेजा जा सका।');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const downloadGstInvoiceHtml = (order: any) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      showAppAlert('GST चालान', `Invoice #${order.stores?.[0]?.invoiceNumber || order.id} • Total ₹${Number(order.grandTotal || 0).toLocaleString('en-IN')}`);
      return;
    }
    const html = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><title>SETU GST Invoice</title>
<style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f1f5f9}.right{text-align:right}</style>
</head><body><h2>SETU Supply Tax Invoice / Quotation</h2>
<p><strong>Order ID:</strong> ${escapeHtml(order.id)} | <strong>Type:</strong> ${escapeHtml(order.orderType)} | <strong>Address:</strong> ${escapeHtml(order.deliveryAddress)}</p>
${(order.stores || []).map((st: any) => `<h3>Store: ${escapeHtml(st.storeName)} (${escapeHtml(st.invoiceNumber || '')})</h3>
<table><thead><tr><th>Material</th><th>Qty</th><th class="right">Unit ₹</th><th class="right">Total ₹</th></tr></thead><tbody>
${(st.items || []).map((it: any) => `<tr><td>${escapeHtml(it.name)}</td><td>${escapeHtml(it.qty)} ${escapeHtml(it.unit)}</td><td class="right">${Number(it.unitPrice) > 0 ? '₹' + Number(it.unitPrice) : 'Ask'}</td><td class="right">${Number(it.lineTotal) > 0 ? '₹' + Number(it.lineTotal) : 'Quote'}</td></tr>`).join('')}
</tbody></table>
<p>Subtotal: ₹${Number(st.subTotal) || 0} | GST: ₹${Number(st.gstTotal) || 0} | Delivery: ₹${Number(st.deliveryCharge) || 0} | <strong>Store Total: ₹${Number(st.grandTotal) || 0}</strong></p>`).join('<hr/>')}
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SETU-Invoice-${order.id.slice(-8)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Modal visible={visible} transparent animationType={Platform.OS === 'web' ? 'none' : 'slide'} onRequestClose={onClose}>
      <Pressable
        style={[styles.overlay, overlayStyle, { backgroundColor: 'rgba(2, 6, 23, 0.80)' }]}
        onPress={(e) => {
          if (Platform.OS !== 'web' || e.target === e.currentTarget) onClose();
        }}
      >
        <View style={[styles.card, containerStyle, { backgroundColor: themeColors.surface }]}>
          <View style={[styles.header, { borderBottomColor: themeColors.cardBorder }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>
                {tr('🛒 सामग्री कोटेशन कार्ट व मल्टी-स्टोर ऑर्डर', '🛒 Supply Quote Cart & Store Orders', '🛒 Supply Cart & Store Orders')}
              </Text>
              <Text style={styles.subtitle}>
                {tr('अलग-अलग स्टोर के दर, MOQ, GST और डिलीवरी चार्ज पारदर्शी रूप से देखें', 'Compare normalized ₹/unit rates, MOQ, GST & stock across stores', 'Multi-store material cart & live stock check')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <Ionicons name="close" size={22} color="#1E293B" />
            </TouchableOpacity>
          </View>

          <View style={styles.tabs}>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'CART' && styles.tabBtnActive]}
              onPress={() => setTab('CART')}
            >
              <Text style={[styles.tabText, tab === 'CART' && styles.tabTextActive]}>
                {tr(`मेरा कार्ट (${cartItems.length})`, `Quote Cart (${cartItems.length})`, `Cart (${cartItems.length})`)}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'ORDERS' && styles.tabBtnActive]}
              onPress={() => setTab('ORDERS')}
            >
              <Text style={[styles.tabText, tab === 'ORDERS' && styles.tabTextActive]}>
                {tr(`मेरे ऑर्डर व ऑफर (${orders.length})`, `Store Orders & Offers`, `Orders & Offers`)}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 12 }}>
            {tab === 'CART' ? (
              cartItems.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="cart-outline" size={44} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>{tr('आपका सामग्री कार्ट खाली है', 'Your quote cart is empty', 'Supply cart khaali hai')}</Text>
                  <Text style={styles.emptySub}>{tr('किसी भी मटेरियल या सप्लायर कार्ड पर "+ कार्ट में जोड़ें" चुनें।', 'Tap "+ Add to Cart" on any material listing.', 'Material card par "+ Add to Cart" dabayein.')}</Text>
                </View>
              ) : (
                <>
                  <View style={styles.modeRow}>
                    {([
                      { id: 'QUOTE_CART', label: tr('📄 कोटेशन कार्ट', 'Quote Request', 'Quote Cart') },
                      { id: 'DIRECT_ORDER', label: tr('⚡ डायरेक्ट ऑर्डर', 'Direct Order', 'Direct Order') },
                      { id: 'SAMPLE_REQUEST', label: tr('🧪 सैंपल मंगाएं', 'Request Sample', 'Sample') },
                    ] as const).map((m) => (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.modeChip, orderType === m.id && styles.modeChipActive]}
                        onPress={() => setOrderType(m.id)}
                      >
                        <Text style={[styles.modeText, orderType === m.id && { color: '#FFFFFF' }]}>{m.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>{tr('डिलीवरी पता / साइट लोकेशन', 'Delivery Site Address', 'Delivery Address')}</Text>
                  <TextInput
                    style={styles.input}
                    value={deliveryAddress}
                    onChangeText={setDeliveryAddress}
                    placeholder={currentLocation || 'Your City'}
                    placeholderTextColor="#94A3B8"
                  />

                  {storeGroups.map(([storeKey, grp]) => (
                    <View key={storeKey} style={styles.storeCard}>
                      <Text style={styles.storeTitle}>🏬 {grp.storeName}</Text>
                      {grp.items.map(({ material, qty }) => {
                        const unitRate = Number(material.sellingPrice) || 0;
                        const moq = Number(material.minOrderQty) || 1;
                        const stockMatch = stockCheckResult?.items?.find((x: any) => x.materialId === material.id);
                        return (
                          <View key={material.id} style={styles.itemRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.itemName}>{material.name}</Text>
                              <Text style={styles.itemMeta}>
                                {unitRate > 0 ? `₹${unitRate.toLocaleString('en-IN')} / ${material.unit}` : tr('भाव पूछें (Quote Only)', 'Ask Price', 'Bhav Poochen')}
                                {' • MOQ: '}{moq}
                                {material.listingMode ? ` • ${material.listingMode}` : ''}
                              </Text>
                              {stockMatch && (
                                <Text style={[styles.stockTag, { color: stockMatch.available ? '#047857' : '#B91C1C' }]}>
                                  {stockMatch.quoteOnly
                                    ? tr('📋 सप्लायर कोटेशन पर', '📋 Quote-only item', '📋 Quote-only')
                                    : stockMatch.available
                                    ? `✓ स्टॉक उपलब्ध (${stockMatch.freeStock} शेष)`
                                    : `⚠️ स्टॉक/MOQ सीमा: ${stockMatch.freeStock} उपलब्ध (MOQ ${stockMatch.moq})`}
                                </Text>
                              )}
                            </View>
                            <View style={styles.qtyCtrl}>
                              <TouchableOpacity
                                style={styles.qtyBtn}
                                onPress={() => onUpdateQty(material.id, Math.max(1, qty - 1))}
                              >
                                <Text style={styles.qtyBtnText}>-</Text>
                              </TouchableOpacity>
                              <Text style={styles.qtyVal}>{qty}</Text>
                              <TouchableOpacity
                                style={styles.qtyBtn}
                                onPress={() => onUpdateQty(material.id, qty + 1)}
                              >
                                <Text style={styles.qtyBtnText}>+</Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => onRemoveItem(material.id)} style={{ marginLeft: 4 }}>
                                <Ionicons name="trash-outline" size={18} color="#DC2626" />
                              </TouchableOpacity>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ))}

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, checkingStock && { opacity: 0.6 }]}
                      disabled={checkingStock}
                      onPress={handleCheckStock}
                    >
                      <Text style={styles.secondaryBtnText}>
                        {checkingStock ? tr('जांच जारी...', 'Checking...', 'Checking...') : tr('🔍 स्टॉक व भाव जांचें', '🔍 Check Stock & Rates', '🔍 Stock Check')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
                      disabled={submitting}
                      onPress={handleCheckout}
                    >
                      {submitting ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={styles.primaryBtnText}>
                          {orderType === 'DIRECT_ORDER' ? tr('⚡ ऑर्डर कन्फर्म करें', '⚡ Place Direct Order', '⚡ Order Karein') : tr('📩 स्टोर को भेजें', '📩 Send to Stores', '📩 Send Request')}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )
            ) : loadingOrders ? (
              <ActivityIndicator size="large" color={COLORS.primary} style={{ marginVertical: 24 }} />
            ) : orders.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>{tr('अभी कोई स्टोर ऑर्डर या कोटेशन नहीं', 'No supply orders yet', 'Abhi koi supply order nahi hai')}</Text>
              </View>
            ) : (
              orders.map((ord) => (
                <View key={ord.id} style={styles.orderCard}>
                  <View style={styles.orderTop}>
                    <View>
                      <Text style={styles.orderId}>#{ord.id.slice(-8)} • {ord.orderType}</Text>
                      <Text style={styles.orderMeta}>📍 {ord.deliveryAddress} • {ord.status}</Text>
                    </View>
                    <TouchableOpacity style={styles.invBtn} onPress={() => downloadGstInvoiceHtml(ord)}>
                      <Text style={styles.invBtnText}>🧾 GST Invoice</Text>
                    </TouchableOpacity>
                  </View>

                  {(ord.stores || []).map((st: any, sIdx: number) => (
                    <View key={sIdx} style={styles.storeSlice}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={styles.storeSliceName}>🏬 {st.storeName}</Text>
                        <Text style={styles.storeSliceTot}>₹{Number(st.grandTotal || 0).toLocaleString('en-IN')}</Text>
                      </View>
                      <Text style={styles.storeSliceMeta}>
                        Offer: {st.offerStatus} • Dispatch: {st.dispatchStatus}
                        {st.offerExpiry ? ` • वैधता: ${st.offerExpiry}` : ''}
                      </Text>
                      {(st.items || []).map((it: any, idx: number) => (
                        <Text key={idx} style={styles.sliceItemLine}>
                          • {it.name} ({it.qty} {it.unit}) — {it.unitPrice > 0 ? `₹${it.unitPrice}/u = ₹${it.lineTotal}` : 'भाव बाकी'}
                          {it.substitutionStatus === 'PROPOSED' ? ` [वैकल्पिक सुझाव: ${it.substituteNote}]` : ''}
                        </Text>
                      ))}

                      <View style={styles.orderBtnRow}>
                        {st.offerStatus === 'QUOTED' && ord.status !== 'CANCELLED' && (
                          <TouchableOpacity
                            style={[styles.smallAct, { backgroundColor: '#DCFCE7' }]}
                            onPress={async () => {
                              const r = await ApiService.confirmSupplyOrder(ord.id, { storeIndex: sIdx, approveSubstitutions: true });
                              if (r?.success) await loadOrders();
                              else showAppAlert('त्रुटि', r?.error || 'स्वीकृति विफल');
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#047857' }}>✅ {tr('ऑफर स्वीकार करें', 'Confirm Offer', 'Accept Offer')}</Text>
                          </TouchableOpacity>
                        )}
                        {st.dispatchStatus === 'DELIVERED' && (
                          <TouchableOpacity
                            style={[styles.smallAct, { backgroundColor: '#FEF3C7' }]}
                            onPress={async () => {
                              const firstIt = st.items?.[0];
                              if (!firstIt) return;
                              const r = await ApiService.actOnSupplyReturn(ord.id, {
                                action: 'REQUEST',
                                storeIndex: sIdx,
                                materialId: firstIt.materialId,
                                qty: 1,
                                reason: 'क्षतिग्रस्त/गलत सामग्री वापसी अनुरोध',
                              });
                              if (r?.success) {
                                await loadOrders();
                                showAppToast('वापसी अनुरोध दर्ज', 'स्टोर को रिप्लेसमेंट/रिटर्न अनुरोध भेज दिया गया है।', 'info');
                              }
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400E' }}>↩️ {tr('रिटर्न अनुरोध', 'Request Return', 'Return')}</Text>
                          </TouchableOpacity>
                        )}
                        {onOpenChat && (
                          <TouchableOpacity
                            style={[styles.smallAct, { backgroundColor: '#EFF6FF' }]}
                            onPress={() => onOpenChat(ord.id, st.storeName)}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#1D4ED8' }}>💬 {tr('स्टोर चैट', 'Chat Store', 'Chat')}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  ))}

                  {ord.status !== 'CANCELLED' && ord.status !== 'COMPLETED' && (
                    <TouchableOpacity
                      style={{ alignSelf: 'flex-end', marginTop: 4 }}
                      onPress={async () => {
                        const r = await ApiService.cancelSupplyOrder(ord.id);
                        if (r?.success) await loadOrders();
                        else showAppAlert('त्रुटि', r?.error || 'रद्द नहीं हो सका');
                      }}
                    >
                      <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '700' }}>✕ {tr('ऑर्डर रद्द करें', 'Cancel Order', 'Cancel')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, maxHeight: '90%', width: '95%', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#F8FAFC' },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  tabBtnActive: { borderBottomWidth: 3, borderBottomColor: COLORS.primary, backgroundColor: '#EFF6FF' },
  tabText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  tabTextActive: { color: COLORS.primary, fontWeight: '800' },
  emptyBox: { alignItems: 'center', paddingVertical: 36, gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center' },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC' },
  modeChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  modeText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  label: { fontSize: 12, fontWeight: '600', color: '#1E293B' },
  input: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: '#0F172A' },
  storeCard: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 10, gap: 8 },
  storeTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF', padding: 8, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0', gap: 8 },
  itemName: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  itemMeta: { fontSize: 12, color: '#64748B', marginTop: 2 },
  stockTag: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  qtyCtrl: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qtyBtn: { width: 26, height: 26, borderRadius: 6, backgroundColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  qtyBtnText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  qtyVal: { fontSize: 13, fontWeight: '800', color: '#0F172A', minWidth: 20, textAlign: 'center' },
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  secondaryBtn: { flex: 1, minWidth: 140, borderWidth: 1, borderColor: COLORS.primary, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  secondaryBtnText: { color: COLORS.primary, fontWeight: '800', fontSize: 13 },
  primaryBtn: { flex: 1, minWidth: 160, backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  orderCard: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, gap: 8 },
  orderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderId: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  orderMeta: { fontSize: 12, color: '#64748B' },
  invBtn: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  invBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  storeSlice: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', gap: 4 },
  storeSliceName: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  storeSliceTot: { fontSize: 13, fontWeight: '700', color: '#047857' },
  storeSliceMeta: { fontSize: 12, color: '#64748B' },
  sliceItemLine: { fontSize: 12, color: '#334155' },
  orderBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  smallAct: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
});
