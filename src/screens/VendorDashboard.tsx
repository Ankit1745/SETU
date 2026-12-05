import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { MaterialItem } from '../data/mockData';
import { SUPPLIER_STORE_CATEGORIES } from '../data/serviceCatalog';
import { COLORS } from '../theme/colors';
import { Language, pickLang } from '../i18n/translations';
import { showAppAlert, showAppToast } from '../utils/appAlert';
import { useResponsive } from '../hooks/useResponsive';
import { useTheme } from '../theme/ThemeContext';
import { pickImageFromGallery } from '../utils/mediaPicker';
import { ApiService } from '../services/api';
import { PartnerChatModal } from '../components/PartnerChatModal';

interface VendorDashboardProps {
  materials: MaterialItem[];
  onUpdateMaterial: (updated: MaterialItem) => void;
  onAddNewMaterial: (newItem: MaterialItem) => void;
  onDeleteMaterial?: (id: string) => void;
  vendorId?: string;
  vendorName?: string;
  language?: Language;
  currentUser?: any;
}

function createMaterialId(): string {
  return `m_${Date.now()}`;
}

function createSkuCode(): string {
  return `SKU-${Date.now().toString().slice(-5)}`;
}

export const VendorDashboard: React.FC<VendorDashboardProps> = ({
  materials,
  onUpdateMaterial,
  onAddNewMaterial,
  onDeleteMaterial,
  vendorId = 'v1',
  vendorName,
  language = 'hi',
  currentUser,
}) => {
  const tr = (hi: string, en: string, hg: string) => pickLang(language, hi, en, hg);
  const { colors: themeColors } = useTheme();
  const currentVendorId = vendorId || 'v1';
  const storeMaterials = materials.filter(
    (m) => (m.vendorId || 'v1') === currentVendorId || (currentUser?.supplierId && (m as any).supplierId === currentUser.supplierId)
  );

  const [vendorTab, setVendorTab] = useState<'INVENTORY' | 'ORDERS' | 'SETTINGS'>('INVENTORY');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState<string>('');
  const [editMrp, setEditMrp] = useState<string>('');
  const [editBulkOffer, setEditBulkOffer] = useState<string>('');
  const [editStockQty, setEditStockQty] = useState<string>('50');
  const [editMoq, setEditMoq] = useState<string>('1');
  const [editListingMode, setEditListingMode] = useState<'RETAIL' | 'WHOLESALE' | 'RENTAL' | 'QUOTE_ONLY'>('RETAIL');
  const [editGstPercent, setEditGstPercent] = useState<string>('18');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newCategory, setNewCategory] = useState<string>(SUPPLIER_STORE_CATEGORIES[0].id);
  const [newListingMode, setNewListingMode] = useState<'RETAIL' | 'WHOLESALE' | 'RENTAL' | 'QUOTE_ONLY'>('RETAIL');
  const [newSku, setNewSku] = useState('');
  const [newHsn, setNewHsn] = useState('');
  const [newMrp, setNewMrp] = useState('');
  const [newSellingPrice, setNewSellingPrice] = useState('');
  const [newUnit, setNewUnit] = useState('प्रति बोरी/शीट');
  const [newStockQty, setNewStockQty] = useState('50');
  const [newMoq, setNewMoq] = useState('1');
  const [newGstPercent, setNewGstPercent] = useState('18');
  const [newDeliveryFee, setNewDeliveryFee] = useState('0');
  const [newBulk, setNewBulk] = useState('');
  const [newProductImageUrl, setNewProductImageUrl] = useState('');
  const [isUploadingMatPhoto, setIsUploadingMatPhoto] = useState(false);

  const [orders, setOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [offerDrafts, setOfferDrafts] = useState<Record<string, { deliveryCharge: string; expiry: string; unitPriceOverride: string; subNote: string }>>({});
  const [challanDrafts, setChallanDrafts] = useState<Record<string, string>>({});
  const [chatOrder, setChatOrder] = useState<{ id: string; customerName: string } | null>(null);

  const [storeHours, setStoreHours] = useState('09:00 AM - 08:00 PM');
  const [storeRadius, setStoreRadius] = useState('15');
  const [storeGstin, setStoreGstin] = useState(currentUser?.gstin || '');
  const [storeFreeAbove, setStoreFreeAbove] = useState('3000');

  const loadVendorOrders = async () => {
    if (!ApiService.getAuthToken()) return;
    setLoadingOrders(true);
    try {
      const r = await ApiService.getSupplyOrders();
      if (r?.success && Array.isArray(r.data)) setOrders(r.data);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    let alive = true;
    if (vendorTab === 'ORDERS' && ApiService.getAuthToken()) {
      ApiService.getSupplyOrders().then((r) => {
        if (alive && r?.success && Array.isArray(r.data)) setOrders(r.data);
      }).catch(() => {});
    }
    return () => { alive = false; };
  }, [vendorTab]);

  const handleStartEdit = (item: MaterialItem) => {
    setEditingItemId(item.id);
    setEditPrice(item.sellingPrice.toString());
    setEditMrp(item.mrp > 0 ? item.mrp.toString() : '');
    setEditBulkOffer(item.bulkOffer || '');
    setEditStockQty(String(item.stockQty ?? 50));
    setEditMoq(String(item.minOrderQty ?? 1));
    setEditListingMode(item.listingMode || 'RETAIL');
    setEditGstPercent(String(item.gstPercent ?? 18));
  };

  const handleSaveEdit = (item: MaterialItem) => {
    const parsed = editListingMode === 'QUOTE_ONLY' ? 0 : Number(editPrice.trim());
    if (editListingMode !== 'QUOTE_ONLY' && (!Number.isFinite(parsed) || parsed <= 0)) {
      showAppAlert('अमान्य कीमत', 'कृपया वैध धनात्मक विक्रय मूल्य (> 0) दर्ज करें अथवा QUOTE_ONLY चुनें।');
      return;
    }
    const updatedPrice = Math.round(parsed);
    const parsedMrpRaw = editMrp.trim() ? Number(editMrp.trim()) : 0;
    if (!Number.isFinite(parsedMrpRaw) || parsedMrpRaw < 0) {
      showAppAlert('अमान्य MRP', 'कृपया वैध MRP दर्ज करें या अज्ञात MRP के लिए खाली छोड़ें।');
      return;
    }
    const updatedMrp = Math.round(parsedMrpRaw);
    if (updatedPrice > 0 && updatedMrp > 0 && updatedPrice > updatedMrp) {
      showAppAlert(
        'कीमत / MRP टकराव',
        `विक्रय मूल्य (₹${updatedPrice}) दर्ज की गई MRP (₹${updatedMrp}) से अधिक नहीं हो सकता। कृपया MRP अपडेट करें या सेलिंग प्राइस ठीक करें।`
      );
      return;
    }
    const parsedStock = Math.max(0, Math.round(Number(editStockQty) || 0));
    onUpdateMaterial({
      ...item,
      mrp: updatedMrp,
      sellingPrice: updatedPrice,
      bulkOffer: editBulkOffer.trim(),
      stockQty: parsedStock,
      inStock: parsedStock > 0,
      minOrderQty: Math.max(1, Math.round(Number(editMoq) || 1)),
      listingMode: editListingMode,
      quoteOnly: editListingMode === 'QUOTE_ONLY' || updatedPrice === 0,
      gstPercent: Math.max(0, Math.min(28, Number(editGstPercent) || 0)),
    });
    setEditingItemId(null);
    showAppAlert('✅ प्रोडक्ट अपडेट हुआ', `"${item.name}" का नया स्टॉक, MOQ व रेट ग्राहकों को लाइव दिख रहा है।`);
  };

  const handleToggleStock = (item: MaterialItem) => {
    onUpdateMaterial({
      ...item,
      inStock: !item.inStock,
    });
  };

  const handleCreateNewProduct = () => {
    const isQuote = newListingMode === 'QUOTE_ONLY';
    const selling = isQuote ? 0 : Number(newSellingPrice.trim());
    const parsedMrp = newMrp.trim() ? Number(newMrp.trim()) : 0;

    if (!newName.trim() || (!isQuote && (!Number.isFinite(selling) || selling <= 0))) {
      showAppAlert('अधूरी / अमान्य जानकारी', 'कृपया प्रोडक्ट का नाम और वैध धनात्मक सेलिंग प्राइस (> 0) दर्ज करें (अथवा Quote-Only चुनें)।');
      return;
    }
    if (!Number.isFinite(parsedMrp) || parsedMrp < 0) {
      showAppAlert('अमान्य MRP', 'कृपया वैध MRP मूल्य दर्ज करें या अज्ञात होने पर खाली छोड़ें।');
      return;
    }
    if (!isQuote && parsedMrp > 0 && selling > parsedMrp) {
      showAppAlert(
        'कीमत / MRP टकराव',
        `विक्रय मूल्य (₹${Math.round(selling)}) आपकी MRP (₹${Math.round(parsedMrp)}) से अधिक नहीं हो सकता।`
      );
      return;
    }

    const displayStoreName = vendorName || storeMaterials[0]?.storeName || 'मेरी हार्डवेयर & मटेरियल दुकान';
    const stockVal = Math.max(0, Math.round(Number(newStockQty) || 50));
    const newItem: MaterialItem = {
      id: createMaterialId(),
      vendorId: currentVendorId,
      supplierId: currentUser?.supplierId || currentVendorId,
      name: newName.trim(),
      brand: newBrand.trim() || 'Generic',
      category: newCategory,
      listingMode: newListingMode,
      quoteOnly: isQuote,
      sku: newSku.trim() || createSkuCode(),
      hsnCode: newHsn.trim(),
      gstPercent: Math.max(0, Math.min(28, Number(newGstPercent) || 18)),
      minOrderQty: Math.max(1, Math.round(Number(newMoq) || 1)),
      stockQty: stockVal,
      reservedQty: 0,
      deliveryFee: Math.max(0, Math.round(Number(newDeliveryFee) || 0)),
      mrp: parsedMrp > 0 ? Math.round(parsedMrp) : 0,
      sellingPrice: Math.round(selling),
      unit: newUnit.trim() || 'प्रति नग',
      bulkOffer: newBulk.trim(),
      storeName: displayStoreName,
      storeDistance: '0.5 km दूर',
      inStock: stockVal > 0,
      image: newProductImageUrl || '',
    };

    onAddNewMaterial(newItem);
    setShowAddForm(false);
    setNewName('');
    setNewBrand('');
    setNewSku('');
    setNewHsn('');
    setNewMrp('');
    setNewSellingPrice('');
    setNewBulk('');
    setNewProductImageUrl('');
    showAppAlert(
      tr('🎉 नया सामान लिस्ट हुआ!', '🎉 Product Listed!', '🎉 Product List Hua!'),
      `"${newItem.name}" (SKU: ${newItem.sku})`
    );
  };

  const handleUploadMaterialPhoto = async () => {
    setIsUploadingMatPhoto(true);
    try {
      const picked = await pickImageFromGallery();
      if (!picked || !picked.base64) {
        setIsUploadingMatPhoto(false);
        return;
      }
      const res = await ApiService.uploadFile(picked.base64, picked.name || 'material.jpg', 'shop', false);
      setIsUploadingMatPhoto(false);
      if (res?.success) {
        setNewProductImageUrl(res.fullUrl || res.url);
        showAppToast(tr('✅ फोटो अपलोड हुई', '✅ Photo Uploaded', '✅ Photo Upload Hui'), tr('अब सामान पब्लिश करें।', 'Ready to publish.', 'Ab publish karein.'), 'success');
      } else {
        showAppAlert('Error', res?.error || 'Photo upload failed');
      }
    } catch (e: any) {
      setIsUploadingMatPhoto(false);
      showAppAlert('Error', e?.message || 'Upload error');
    }
  };

  const downloadInvoice = (ord: any, slice: any) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      showAppAlert('GST चालान', `${slice.invoiceNumber || ord.id} • ₹${slice.grandTotal || 0}`);
      return;
    }
    const html = `<!doctype html><html lang="hi"><head><meta charset="utf-8"><title>SETU Seller GST Invoice</title>
<style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #cbd5e1;padding:8px;font-size:13px}th{background:#f1f5f9}</style></head>
<body><h2>${slice.storeName} — GST Invoice (${slice.invoiceNumber || ord.id.slice(-8)})</h2>
<p>Customer: ${ord.customerName} | Delivery: ${ord.deliveryAddress} | Challan: ${slice.challanNo || 'N/A'}</p>
<table><thead><tr><th>Item</th><th>Qty</th><th>Delivered</th><th>Unit ₹</th><th>Line ₹</th></tr></thead><tbody>
${(slice.items || []).map((it: any) => `<tr><td>${it.name}</td><td>${it.qty} ${it.unit}</td><td>${it.fulfilledQty || 0}</td><td>₹${it.unitPrice}</td><td>₹${it.lineTotal}</td></tr>`).join('')}
</tbody></table><p><strong>Subtotal: ₹${slice.subTotal} | GST: ₹${slice.gstTotal} | Delivery: ₹${slice.deliveryCharge} | Grand Total: ₹${slice.grandTotal}</strong></p></body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = `Invoice-${slice.invoiceNumber || ord.id.slice(-6)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };

  const inStockCount = storeMaterials.filter((m) => m.inStock).length;
  const shopDisplayTitle = vendorName || storeMaterials[0]?.storeName || 'SETU वेरिफाइड हार्डवेयर स्टोर';
  const { isTabletOrDesktop, isDesktop, horizontalPadding, shellStyle, getGridItemWidth } = useResponsive();
  const itemColWidth = getGridItemWidth(isDesktop ? 2 : 2, 2);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: themeColors.bg }]}
      contentContainerStyle={{ padding: horizontalPadding, paddingBottom: 48 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={shellStyle}>
      {currentUser && currentUser.kycVerified !== true && (
        <View
          style={{
            backgroundColor: '#FFFBEB',
            borderWidth: 1.5,
            borderColor: '#FCD34D',
            borderRadius: 14,
            padding: 13,
            marginBottom: 12,
          }}
        >
          <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#92400E' }}>
            ⏳ {tr('दुकान एडमिन सत्यापन प्रतीक्षित (Pending Admin Approval)', 'Store Pending Admin Approval', 'Dukaan Admin Approval Pending Hai')}
          </Text>
          <Text style={{ fontSize: 12, color: '#78350F', marginTop: 3 }}>
            {tr(
              'एडमिन अनुमोदन के बाद ही आपकी दुकान व सामान ग्राहकों को लाइव दिखेंगे। तब तक आप अपना स्टॉक जोड़ सकते हैं।',
              'Your store and items stay hidden until Super Admin approves KYC. You can still add inventory now.',
              'Admin approve karne ke baad hi aapka store live dikhega. Tab tak aap stock add kar sakte hain.'
            )}
          </Text>
        </View>
      )}
      {/* Shop Profile Banner */}
      <View style={styles.shopCard}>
        <View style={styles.shopTopRow}>
          <View style={styles.shopIcon}>
            <MaterialCommunityIcons name="storefront" size={26} color={COLORS.secondary} />
          </View>
          <View style={styles.shopInfo}>
            <Text style={styles.shopName}>{shopDisplayTitle}</Text>
            <Text style={styles.shopLocation}>📍 विक्रेता ID: {currentVendorId} • भोपाल मंडी रेट्स</Text>
            <View style={styles.shopStatsRow}>
              <Text style={styles.statPill}>📦 {storeMaterials.length} सूचीबद्ध आइटम</Text>
              <Text style={styles.statPill}>✅ {inStockCount} स्टॉक में उपलब्ध</Text>
            </View>
          </View>
        </View>

        {/* Live inventory summary */}
        <View style={styles.revenueRow}>
          <View style={styles.revCol}>
            <Text style={styles.revLabel}>स्टॉक में उपलब्ध</Text>
            <Text style={styles.revVal}>{inStockCount} / {storeMaterials.length}</Text>
          </View>
          <View style={styles.revDivider} />
          <View style={styles.revCol}>
            <Text style={styles.revLabel}>औसत लिस्टिंग मूल्य</Text>
            <Text style={[styles.revVal, { color: COLORS.accent }]}>
              ₹{storeMaterials.length > 0 ? Math.round(storeMaterials.reduce((s, m) => s + (m.sellingPrice || 0), 0) / storeMaterials.length).toLocaleString('en-IN') : 0}
            </Text>
          </View>
        </View>
      </View>

      {/* Vendor P3 Portal Navigation Tabs */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {([
          { id: 'INVENTORY', label: `📦 कैटलॉग व स्टॉक (${storeMaterials.length})` },
          { id: 'ORDERS', label: `🧾 ऑर्डर व कोटेशन (${orders.length})` },
          { id: 'SETTINGS', label: '⚙️ दुकान प्रोफाइल & डिलीवरी' },
        ] as const).map((t) => (
          <TouchableOpacity
            key={t.id}
            style={{
              flex: 1,
              paddingVertical: 10,
              paddingHorizontal: 8,
              borderRadius: 10,
              backgroundColor: vendorTab === t.id ? '#0F172A' : '#FFFFFF',
              borderWidth: 1,
              borderColor: vendorTab === t.id ? '#0F172A' : '#CBD5E1',
              alignItems: 'center',
            }}
            onPress={() => setVendorTab(t.id)}
          >
            <Text style={{ fontSize: 11.5, fontWeight: '800', color: vendorTab === t.id ? '#FFFFFF' : '#334155', textAlign: 'center' }}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {vendorTab === 'ORDERS' && (
        <View style={[styles.inventorySection, { marginBottom: 14 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={styles.inventoryTitle}>🧾 आए हुए सप्लाई ऑर्डर व कोटेशन</Text>
            <TouchableOpacity onPress={loadVendorOrders}>
              <Text style={{ color: COLORS.primary, fontWeight: '800', fontSize: 12 }}>↻ रिफ्रेश</Text>
            </TouchableOpacity>
          </View>
          {loadingOrders ? (
            <ActivityIndicator color={COLORS.primary} />
          ) : orders.length === 0 ? (
            <Text style={{ fontSize: 12.5, color: '#64748B', textAlign: 'center', paddingVertical: 18 }}>
              अभी कोई ग्राहक ऑर्डर या कोटेशन अनुरोध नहीं आया है।
            </Text>
          ) : (
            orders.map((ord) => {
              const sIdx = Math.max(0, (ord.stores || []).findIndex((st: any) => st.supplierId === currentVendorId || st.storeName === vendorName));
              const slice = ord.stores?.[sIdx] || ord.stores?.[0];
              if (!slice) return null;
              const draft = offerDrafts[ord.id] || { deliveryCharge: String(slice.deliveryCharge || 0), expiry: slice.offerExpiry || '', unitPriceOverride: '', subNote: '' };
              const pendingReturns = (slice.returnRequests || []).filter((r: any) => r.status === 'REQUESTED');

              return (
                <View key={ord.id} style={[styles.itemCard, { marginBottom: 10 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={styles.itemName}>#{ord.id.slice(-8)} • {ord.customerName} ({ord.orderType})</Text>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#047857' }}>₹{Number(slice.grandTotal || 0).toLocaleString('en-IN')}</Text>
                  </View>
                  <Text style={{ fontSize: 11.5, color: '#475569' }}>
                    📍 {ord.deliveryAddress} • Offer: {slice.offerStatus} • Dispatch: {slice.dispatchStatus}
                  </Text>
                  {(slice.items || []).map((it: any, idx: number) => (
                    <Text key={idx} style={{ fontSize: 12, color: '#0F172A', marginTop: 2 }}>
                      • {it.name} ({it.qty} {it.unit}) — {it.unitPrice > 0 ? `₹${it.unitPrice}` : 'भाव बाकी'} • Delivered: {it.fulfilledQty || 0}
                    </Text>
                  ))}

                  {slice.offerStatus === 'PENDING' && (
                    <View style={[styles.editPriceBox, { marginTop: 8 }]}>
                      <View style={styles.editPriceRow}>
                        <Text style={styles.editPriceLabel}>नया यूनिट भाव (₹ पहला आइटम):</Text>
                        <TextInput
                          style={styles.editPriceInput}
                          keyboardType="numeric"
                          value={draft.unitPriceOverride}
                          onChangeText={(v) => setOfferDrafts((p) => ({ ...p, [ord.id]: { ...draft, unitPriceOverride: v } }))}
                          placeholder={String(slice.items?.[0]?.unitPrice || 400)}
                        />
                      </View>
                      <View style={styles.editPriceRow}>
                        <Text style={styles.editPriceLabel}>डिलीवरी शुल्क (₹):</Text>
                        <TextInput
                          style={styles.editPriceInput}
                          keyboardType="numeric"
                          value={draft.deliveryCharge}
                          onChangeText={(v) => setOfferDrafts((p) => ({ ...p, [ord.id]: { ...draft, deliveryCharge: v } }))}
                        />
                      </View>
                      <View style={styles.editPriceRow}>
                        <Text style={styles.editPriceLabel}>वैकल्पिक ब्रांड नोट:</Text>
                        <TextInput
                          style={styles.editOfferInput}
                          value={draft.subNote}
                          onChangeText={(v) => setOfferDrafts((p) => ({ ...p, [ord.id]: { ...draft, subNote: v } }))}
                          placeholder="जैसे: ACC गोल्ड उपलब्ध है"
                        />
                      </View>
                      <TouchableOpacity
                        style={styles.saveEditBtn}
                        onPress={async () => {
                          const firstIt = slice.items?.[0];
                          const upPrice = Number(draft.unitPriceOverride) || Number(firstIt?.unitPrice) || 400;
                          const r = await ApiService.sendSupplyOffer(ord.id, {
                            storeIndex: sIdx,
                            deliveryCharge: Number(draft.deliveryCharge) || 0,
                            offerExpiry: draft.expiry || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
                            itemPrices: firstIt ? [{ materialId: firstIt.materialId, unitPrice: upPrice, substituteNote: draft.subNote }] : [],
                          });
                          if (r?.success) {
                            await loadVendorOrders();
                            showAppToast('📩 कोटेशन ऑफर भेजा गया', 'ग्राहक को नया रेट मिल गया है।', 'success');
                          }
                        }}
                      >
                        <Text style={styles.saveEditText}>📜 ऑफर व मूल्य भेजें</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    <TextInput
                      style={[styles.editPriceInput, { width: 120, textAlign: 'left', paddingHorizontal: 8 }]}
                      value={challanDrafts[ord.id] || ''}
                      onChangeText={(v) => setChallanDrafts((p) => ({ ...p, [ord.id]: v }))}
                      placeholder="Challan No."
                    />
                    <TouchableOpacity
                      style={[styles.saveEditBtn, { backgroundColor: '#0369A1', flex: 1 }]}
                      onPress={async () => {
                        const r = await ApiService.fulfillSupplyOrder(ord.id, {
                          storeIndex: sIdx,
                          challanNo: challanDrafts[ord.id] || `CH-${Date.now().toString().slice(-4)}`,
                          delivered: true,
                        });
                        if (r?.success) {
                          await loadVendorOrders();
                          showAppToast('🚚 डिस्पैच / डिलीवरी पूर्ण', 'इन्वेंटरी और चालान अपडेट हो गए।', 'success');
                        }
                      }}
                    >
                      <Text style={styles.saveEditText}>🚚 चालान व डिलीवरी पूर्ण</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.editPriceBtn}
                      onPress={() => downloadInvoice(ord, slice)}
                    >
                      <Text style={styles.editPriceBtnText}>🧾 GST बिल</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.editPriceBtn, { backgroundColor: '#EFF6FF' }]}
                      onPress={() => setChatOrder({ id: ord.id, customerName: ord.customerName || 'Customer' })}
                    >
                      <Text style={styles.editPriceBtnText}>💬 चैट</Text>
                    </TouchableOpacity>
                  </View>

                  {pendingReturns.map((ret: any) => (
                    <View key={ret.id} style={{ backgroundColor: '#FEF3C7', padding: 8, borderRadius: 8, marginTop: 6 }}>
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#92400E' }}>
                        ↩️ वापसी अनुरोध ({ret.qty} नग): {ret.reason}
                      </Text>
                      <TouchableOpacity
                        style={[styles.saveEditBtn, { backgroundColor: '#047857', marginTop: 4 }]}
                        onPress={async () => {
                          await ApiService.actOnSupplyReturn(ord.id, { action: 'APPROVED', storeIndex: sIdx, returnId: ret.id });
                          await loadVendorOrders();
                        }}
                      >
                        <Text style={styles.saveEditText}>✅ स्वीकार & स्टॉक वापस जोड़ें</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              );
            })
          )}
        </View>
      )}

      {vendorTab === 'SETTINGS' && (
        <View style={[styles.inventorySection, { marginBottom: 14 }]}>
          <Text style={styles.inventoryTitle}>⚙️ स्टोर प्रोफाइल, डिलीवरी व GST सेटिंग्स</Text>
          <Text style={styles.inputLabel}>दुकान खुलने का समय:</Text>
          <TextInput style={styles.textInput} value={storeHours} onChangeText={setStoreHours} />
          <Text style={styles.inputLabel}>डिलीवरी दायरा (km):</Text>
          <TextInput style={styles.textInput} keyboardType="numeric" value={storeRadius} onChangeText={setStoreRadius} />
          <Text style={styles.inputLabel}>फ्री डिलीवरी न्यूनतम आर्डर (₹):</Text>
          <TextInput style={styles.textInput} keyboardType="numeric" value={storeFreeAbove} onChangeText={setStoreFreeAbove} />
          <Text style={styles.inputLabel}>GSTIN:</Text>
          <TextInput style={styles.textInput} autoCapitalize="characters" value={storeGstin} onChangeText={setStoreGstin} placeholder="23AAACG1234F1Z5" />
          <TouchableOpacity
            style={styles.saveNewBtn}
            onPress={async () => {
              const sid = currentUser?.supplierId || currentVendorId;
              const r = await ApiService.updateSupplierProfile(sid, {
                workingHours: storeHours,
                coverageRadiusKm: Number(storeRadius) || 10,
                gstin: storeGstin.trim().toUpperCase(),
                deliveryRules: { freeAboveAmount: Number(storeFreeAbove) || 3000 },
              });
              if (r?.success) showAppToast('✅ स्टोर प्रोफाइल सेव हुई', 'डिलीवरी नियम अपडेट हो गए।', 'success');
              else showAppAlert('त्रुटि', r?.error || 'स्टोर प्रोफाइल अपडेट नहीं हो सकी।');
            }}
          >
            <Text style={styles.saveNewBtnText}>✓ सेटिंग्स सहेजें</Text>
          </TouchableOpacity>
        </View>
      )}

      {vendorTab === 'INVENTORY' && (
      <>
      {/* Add new item button */}
      <TouchableOpacity
        style={styles.addNewBtn}
        onPress={() => setShowAddForm(!showAddForm)}
        activeOpacity={0.8}
      >
        <Ionicons name={showAddForm ? 'close' : 'add-circle'} size={18} color="#FFFFFF" />
        <Text style={styles.addNewBtnText}>
          {showAddForm ? 'फॉर्म बंद करें' : '+ नया सामान (Product) कैटलॉग में जोड़ें'}
        </Text>
      </TouchableOpacity>

      {/* Add New Product Form */}
      {showAddForm && (
        <View style={styles.addFormCard}>
          <Text style={styles.formTitle}>नया सामान जोड़ें (SKU, MOQ, GST व स्टॉक सहित)</Text>

          <Text style={styles.inputLabel}>लिस्टिंग प्रकार (Listing Mode):</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {(['RETAIL', 'WHOLESALE', 'RENTAL', 'QUOTE_ONLY'] as const).map((lm) => (
              <TouchableOpacity
                key={lm}
                onPress={() => setNewListingMode(lm)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 12,
                  backgroundColor: newListingMode === lm ? '#0F172A' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: newListingMode === lm ? '#FFFFFF' : '#334155' }}>
                  {lm}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>दुकान सामग्री / रेंटल श्रेणी चुनें:</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {SUPPLIER_STORE_CATEGORIES.map((sCat) => {
              const isSelected = newCategory === sCat.id;
              return (
                <TouchableOpacity
                  key={sCat.id}
                  onPress={() => setNewCategory(sCat.id)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 12,
                    backgroundColor: isSelected ? sCat.color || COLORS.secondary : '#E2E8F0',
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: isSelected ? '#FFF' : '#334155' }}>
                    {sCat.nameHi}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {(() => {
            const activeSup =
              SUPPLIER_STORE_CATEGORIES.find((s) => s.id === newCategory) ||
              SUPPLIER_STORE_CATEGORIES[0];
            return (
              <Text style={{ fontSize: 10.5, color: '#64748B', marginBottom: 8 }}>
                उदाहरण सामान: {activeSup.itemsExampleHi}
              </Text>
            );
          })()}

          <Text style={styles.inputLabel}>सामान / उपकरण का नाम:</Text>
          <TextInput
            style={styles.textInput}
            placeholder="उदा. OPC 53 ग्रेड सीमेंट (50 kg बैग)"
            value={newName}
            onChangeText={setNewName}
          />

          <View style={styles.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>ग्रेड / मॉडल / गुणवत्ता:</Text>
              <TextInput
                style={styles.textInput}
                placeholder="उदा. 53 ग्रेड / मानक भारतीय ग्रेड"
                value={newBrand}
                onChangeText={setNewBrand}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.inputLabel}>इकाई (Unit):</Text>
              <TextInput
                style={styles.textInput}
                placeholder="प्रति बोरी/शीट"
                value={newUnit}
                onChangeText={setNewUnit}
              />
            </View>
          </View>

          <View style={styles.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>MRP (अंकित मूल्य — अज्ञात हो तो खाली):</Text>
              <TextInput
                style={styles.textInput}
                placeholder="₹ 420 (वैकल्पिक)"
                keyboardType="numeric"
                value={newMrp}
                onChangeText={setNewMrp}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.inputLabel}>SETU सेलिंग प्राइस (₹):</Text>
              <TextInput
                style={[styles.textInput, { borderColor: COLORS.accent, borderWidth: 1.5 }]}
                placeholder="₹ 385"
                keyboardType="numeric"
                value={newSellingPrice}
                onChangeText={setNewSellingPrice}
              />
            </View>
          </View>

          <Text style={styles.inputLabel}>बल्क डिस्काउंट ऑफर (Optional):</Text>
          <TextInput
            style={styles.textInput}
            placeholder="उदा. 50 बोरी लेने पर ₹10 प्रति बोरी की छूट"
            value={newBulk}
            onChangeText={setNewBulk}
          />

          <View style={styles.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>स्टॉक मात्रा (Stock Qty):</Text>
              <TextInput style={styles.textInput} keyboardType="numeric" value={newStockQty} onChangeText={setNewStockQty} placeholder="50" />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.inputLabel}>न्यूनतम ऑर्डर (MOQ):</Text>
              <TextInput style={styles.textInput} keyboardType="numeric" value={newMoq} onChangeText={setNewMoq} placeholder="1" />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.inputLabel}>GST %:</Text>
              <TextInput style={styles.textInput} keyboardType="numeric" value={newGstPercent} onChangeText={setNewGstPercent} placeholder="18" />
            </View>
          </View>

          <View style={styles.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>SKU कोड:</Text>
              <TextInput style={styles.textInput} value={newSku} onChangeText={setNewSku} placeholder="SKU-101" />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.inputLabel}>HSN कोड:</Text>
              <TextInput style={styles.textInput} value={newHsn} onChangeText={setNewHsn} placeholder="2523" />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.inputLabel}>डिलीवरी भाड़ा (₹):</Text>
              <TextInput style={styles.textInput} keyboardType="numeric" value={newDeliveryFee} onChangeText={setNewDeliveryFee} placeholder="0" />
            </View>
          </View>

          <Text style={styles.inputLabel}>{tr('सामान की असली फोटो (गैलरी से चुनें):', 'Real Product Photo (Pick from Gallery):', 'Product Ki Photo Upload Karein:')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <TouchableOpacity
              style={{ backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 }}
              onPress={() => void handleUploadMaterialPhoto()}
              disabled={isUploadingMatPhoto}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#1D4ED8' }}>
                {isUploadingMatPhoto ? '...' : tr('📷 गैलरी से फोटो चुनें', '📷 Pick Product Photo', '📷 Photo Chunein')}
              </Text>
            </TouchableOpacity>
            {Boolean(newProductImageUrl) && (
              <Image source={{ uri: newProductImageUrl }} style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: '#E2E8F0' }} />
            )}
          </View>

          <TouchableOpacity style={styles.saveNewBtn} onPress={handleCreateNewProduct}>
            <Text style={styles.saveNewBtnText}>{tr('लाइव स्टोर पर पब्लिश करें ➔', 'Publish to Store ➔', 'Store Par Publish Karein ➔')}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Inventory & Pricing List */}
      <View style={styles.inventorySection}>
        <Text style={styles.inventoryTitle}>
          🏪 आपकी दुकान का इन्वेंट्री & रेट-कार्ड ({storeMaterials.length} आइटम्स)
        </Text>
        <Text style={styles.inventorySub}>
          दुकानदार अपना सेलिंग प्राइस और डिस्काउंट खुद सेट कर सकता है:
        </Text>

        {storeMaterials.length === 0 ? (
          <View style={{ backgroundColor: '#FFF', padding: 20, borderRadius: 12, alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#475569' }}>
              अभी आपकी दुकान ({currentVendorId}) में कोई आइटम सूचीबद्ध नहीं है। ऊपर दिए बटन से पहला प्रोडक्ट जोड़ें!
            </Text>
          </View>
        ) : (
        <View style={isTabletOrDesktop ? styles.inventoryGridDesktop : undefined}>
          {storeMaterials.map((item) => {
            const isEditing = editingItemId === item.id;
            return (
              <View
                key={item.id}
                style={[
                  styles.itemCard,
                  isTabletOrDesktop && { width: itemColWidth, marginBottom: 0 },
                ]}
              >
              <View style={styles.itemHeader}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.itemBrand}>{item.brand}</Text>
                    {item.sku ? <Text style={{ fontSize: 9.5, color: '#64748B', fontWeight: '700' }}>#{item.sku}</Text> : null}
                    {item.listingMode ? <Text style={{ fontSize: 9.5, color: '#1D4ED8', fontWeight: '800' }}>{item.listingMode}</Text> : null}
                    {item.stockQty !== undefined && Math.max(0, item.stockQty - (item.reservedQty || 0)) <= 5 && (
                      <Text style={{ fontSize: 9.5, color: '#DC2626', fontWeight: '900' }}>⚠️ Low Stock</Text>
                    )}
                  </View>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={{ fontSize: 10.5, color: '#475569' }}>
                    Stock: {Math.max(0, (item.stockQty ?? 50) - (item.reservedQty || 0))} (Reserved: {item.reservedQty || 0}) • MOQ: {item.minOrderQty || 1} • GST: {item.gstPercent ?? 18}%
                  </Text>
                </View>

                {/* In Stock toggle */}
                <View style={styles.stockCol}>
                  <Text style={[styles.stockStatusText, { color: item.inStock ? COLORS.accent : COLORS.danger }]}>
                    {item.inStock ? 'स्टॉक में है' : 'खत्म (Out)'}
                  </Text>
                  <Switch
                    value={item.inStock}
                    onValueChange={() => handleToggleStock(item)}
                    trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                    thumbColor={item.inStock ? COLORS.accent : '#94A3B8'}
                  />
                </View>
              </View>

              {/* Price section */}
              {isEditing ? (
                <View style={styles.editPriceBox}>
                  <View style={styles.editPriceRow}>
                    <Text style={styles.editPriceLabel}>SETU सेलिंग प्राइस (₹):</Text>
                    <TextInput
                      style={styles.editPriceInput}
                      value={editPrice}
                      onChangeText={setEditPrice}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.editPriceRow}>
                    <Text style={styles.editPriceLabel}>अंकित MRP (वैकल्पिक ₹):</Text>
                    <TextInput
                      style={styles.editPriceInput}
                      value={editMrp}
                      onChangeText={setEditMrp}
                      placeholder="अज्ञात हेतु खाली"
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.editPriceRow}>
                    <Text style={styles.editPriceLabel}>ऑफर टैग:</Text>
                    <TextInput
                      style={styles.editOfferInput}
                      value={editBulkOffer}
                      onChangeText={setEditBulkOffer}
                      placeholder="उदा. 10 लेने पर 5% छूट"
                    />
                  </View>
                  <View style={styles.editPriceRow}>
                    <Text style={styles.editPriceLabel}>स्टॉक व MOQ:</Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TextInput style={[styles.editPriceInput, { width: 64 }]} value={editStockQty} onChangeText={setEditStockQty} keyboardType="numeric" placeholder="Qty" />
                      <TextInput style={[styles.editPriceInput, { width: 54 }]} value={editMoq} onChangeText={setEditMoq} keyboardType="numeric" placeholder="MOQ" />
                      <TextInput style={[styles.editPriceInput, { width: 50 }]} value={editGstPercent} onChangeText={setEditGstPercent} keyboardType="numeric" placeholder="GST%" />
                    </View>
                  </View>
                  <View style={styles.editPriceRow}>
                    <Text style={styles.editPriceLabel}>मोड:</Text>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      {(['RETAIL', 'WHOLESALE', 'RENTAL', 'QUOTE_ONLY'] as const).map((mOpt) => (
                        <TouchableOpacity
                          key={mOpt}
                          onPress={() => setEditListingMode(mOpt)}
                          style={{ paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, backgroundColor: editListingMode === mOpt ? '#0F172A' : '#E2E8F0' }}
                        >
                          <Text style={{ fontSize: 9.5, fontWeight: '700', color: editListingMode === mOpt ? '#FFF' : '#334155' }}>{mOpt}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                  <View style={styles.editActions}>
                    <TouchableOpacity
                      style={styles.cancelEditBtn}
                      onPress={() => setEditingItemId(null)}
                    >
                      <Text style={styles.cancelEditText}>रद्द करें</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.saveEditBtn}
                      onPress={() => handleSaveEdit(item)}
                    >
                      <Text style={styles.saveEditText}>सेव करें ✓</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={styles.itemFooter}>
                  <View>
                    <View style={styles.priceDisplayRow}>
                      <Text style={styles.itemSellingPrice}>₹{item.sellingPrice}</Text>
                      {item.mrp > 0 && item.mrp > item.sellingPrice ? (
                        <Text style={styles.itemMrp}>MRP ₹{item.mrp}</Text>
                      ) : item.mrp > 0 ? (
                        <Text style={styles.itemUnit}>MRP ₹{item.mrp}</Text>
                      ) : null}
                      <Text style={styles.itemUnit}>({item.unit})</Text>
                    </View>
                    {item.bulkOffer ? (
                      <Text style={styles.itemOfferBadge}>🏷️ {item.bulkOffer}</Text>
                    ) : null}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={styles.editPriceBtn}
                      onPress={() => handleStartEdit(item)}
                    >
                      <Text style={styles.editPriceBtnText}>रेट / स्टॉक ✎</Text>
                    </TouchableOpacity>
                    {onDeleteMaterial && (
                      <TouchableOpacity
                        style={[styles.editPriceBtn, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}
                        onPress={() => onDeleteMaterial(item.id)}
                      >
                        <Text style={[styles.editPriceBtnText, { color: '#B91C1C' }]}>🗑️</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
              </View>
            );
          })}
        </View>
        )}
      </View>
      </>
      )}
      </View>
      <View style={{ height: 40 }} />
      <PartnerChatModal
        visible={Boolean(chatOrder)}
        scopeType="ORDER"
        scopeId={chatOrder?.id || ''}
        peerName={chatOrder?.customerName || 'Customer'}
        onClose={() => setChatOrder(null)}
        currentUser={currentUser}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  inventoryGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  shopCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  shopTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  shopIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopInfo: {
    flex: 1,
    marginLeft: 12,
  },
  shopName: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  shopLocation: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  shopStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  statPill: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  revenueRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
  },
  revCol: {
    flex: 1,
  },
  revLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  revVal: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  revDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 10,
  },
  addNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.secondary,
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
    marginBottom: 14,
  },
  addNewBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  addFormCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.secondary,
    marginBottom: 14,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.secondary,
    marginBottom: 10,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 6,
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  formRow: {
    flexDirection: 'row',
  },
  saveNewBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  saveNewBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  inventorySection: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inventoryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  inventorySub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  itemCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemBrand: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
  },
  itemName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  stockCol: {
    alignItems: 'flex-end',
  },
  stockStatusText: {
    fontSize: 9,
    fontWeight: '700',
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  priceDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  itemSellingPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  itemMrp: {
    fontSize: 11,
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  itemUnit: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  itemOfferBadge: {
    fontSize: 10,
    color: '#C2410C',
    fontWeight: '700',
    marginTop: 2,
  },
  editPriceBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  editPriceBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  editPriceBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  editPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  editPriceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  editPriceInput: {
    width: 90,
    height: 32,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 4,
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right',
  },
  editOfferInput: {
    flex: 1,
    height: 32,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 4,
    paddingHorizontal: 8,
    fontSize: 11,
    marginLeft: 8,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  cancelEditBtn: {
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  cancelEditText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  saveEditBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 4,
  },
  saveEditText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
