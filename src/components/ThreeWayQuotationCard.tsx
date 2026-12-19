import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { ThreeWayQuotationData, ThreeWayQuoteItem } from '../data/supplierShowroom';
import { Contractor } from '../data/mockData';
import { openWhatsAppChat } from '../utils/whatsapp';
import { downloadPdfQuote } from '../utils/pdfQuoteGenerator';

export type QuoteModeKey = 'only_karigar' | 'material_and_karigar' | 'only_material';

interface ThreeWayQuotationCardProps {
  quotation: ThreeWayQuotationData;
  matchedPro?: Contractor;
  language?: string;
  onBookMode: (
    mode: QuoteModeKey,
    amount: number,
    summaryText: string,
    editedItems?: ThreeWayQuoteItem[],
    editedLabor?: number,
    editedMaterial?: number
  ) => void;
  onPostOpenRequest?: (summaryText: string, budget: number) => void;
  onSaveQuote?: (snapshot: ThreeWayQuotationData) => void;
  onAdjustBudget?: () => void;
  onChangeMaterials?: () => void;
}

interface EditableBoqRow extends ThreeWayQuoteItem {
  baseQty: number;
  baseUnitRate: number;
  qty: number;
  enabled: boolean;
}

function parseItemQtyAndRate(item: ThreeWayQuoteItem): { qty: number; unitRate: number } {
  const amt = Math.max(0, Number(item.amount || 0));
  const txt = String(item.qtyRate || '');
  const m = txt.match(/(\d+(?:\.\d+)?)\s*(?:×|x|X)?/);
  const qty = m && Number(m[1]) > 0 ? Math.min(999, Math.max(1, Math.round(Number(m[1])))) : 1;
  const unitRate = amt > 0 ? Math.round(amt / qty) : 0;
  return { qty, unitRate };
}

export const ThreeWayQuotationCard: React.FC<ThreeWayQuotationCardProps> = ({
  quotation,
  matchedPro,
  language = 'hi',
  onBookMode,
  onPostOpenRequest,
  onSaveQuote,
  onAdjustBudget,
  onChangeMaterials,
}) => {
  const isEn = language === 'en';
  const isDigitalService = useMemo(() => {
    const hay = `${quotation.projectTitle || ''} ${quotation.dimensionsSummary || ''} ${(quotation.onlyMaterial?.items || []).map((i) => i.name).join(' ')}`;
    return /website|web\s*app|react|next\.?js|seo|digital\s*marketing|software|app\s*dev|वेबसाइट|डिजिटल|सॉफ्टवेयर|वेब\s*स्टैक/i.test(hay);
  }, [quotation]);
  const [selectedTab, setSelectedTab] = useState<QuoteModeKey>('material_and_karigar');
  const [isEditingBoq, setIsEditingBoq] = useState<boolean>(false);
  const [showBudgetTradeoffs, setShowBudgetTradeoffs] = useState<boolean>(false);
  const [boqOverrides, setBoqOverrides] = useState<Record<number, { qty: number; enabled: boolean }>>({});
  const [laborMultPct, setLaborMultPct] = useState<number>(100);

  const sourceItems = useMemo(
    () => quotation?.materialAndKarigar?.items || quotation?.onlyMaterial?.items || [],
    [quotation]
  );

  const editableRows: EditableBoqRow[] = useMemo(() => {
    return sourceItems.map((it, idx) => {
      const parsed = parseItemQtyAndRate(it);
      const ov = boqOverrides[idx];
      const qty = ov ? ov.qty : parsed.qty;
      const enabled = ov ? ov.enabled : true;
      const amount = enabled ? qty * parsed.unitRate : 0;
      return {
        ...it,
        baseQty: parsed.qty,
        baseUnitRate: parsed.unitRate,
        qty,
        enabled,
        qtyRate: `${qty} × ₹${parsed.unitRate.toLocaleString('en-IN')}`,
        amount,
      };
    });
  }, [sourceItems, boqOverrides]);

  if (!quotation || !quotation.includeQuotation) return null;

  const cleanLoc = (quotation.locality || 'भोपाल').split('•')[0].trim();
  const detQuote = quotation.deterministicQuote;
  const isProvisionalQuote = Boolean(detQuote?.isProvisional ?? true);
  const quoteRev = quotation.quoteRevision || detQuote?.revision || 1;
  const missingQuoteRate = Boolean((detQuote as any)?.rateMissing);
  const hasAnyOverrides = Object.keys(boqOverrides).length > 0 || laborMultPct !== 100;

  const baseMaterialTotal =
    selectedTab === 'only_material'
      ? Number(quotation.onlyMaterial?.materialTotal || 0)
      : Number(quotation.materialAndKarigar?.materialTotal || 0);
  const baseLaborTotal = Number(
    selectedTab === 'only_karigar'
      ? quotation.onlyKarigar?.laborTotal || 0
      : quotation.materialAndKarigar?.laborTotal || 0
  );

  const activeMaterialTotal = hasAnyOverrides
    ? editableRows.reduce((s, r) => s + r.amount, 0)
    : baseMaterialTotal;
  const activeLaborTotal =
    selectedTab === 'only_material'
      ? 0
      : Math.round((baseLaborTotal * laborMultPct) / 100);
  const activeGrandTotal =
    selectedTab === 'only_karigar'
      ? activeLaborTotal
      : selectedTab === 'only_material'
      ? activeMaterialTotal
      : activeMaterialTotal + activeLaborTotal + Number(quotation.deliveryCharge || 0);

  const formatRsOrAsk = (amt?: number | null, missingRate?: boolean) => {
    const val = Number(amt || 0);
    if (missingRate && val <= 0) {
      return isEn ? 'Ask for quote' : 'भाव पूछें (Ask for quote)';
    }
    return `₹${val.toLocaleString('en-IN')}`;
  };

  const budgetGap =
    quotation.customerBudget && quotation.customerBudget > 0 && activeGrandTotal > quotation.customerBudget
      ? activeGrandTotal - quotation.customerBudget
      : 0;

  const updateRowBoq = (idx: number, patch: Partial<{ qty: number; enabled: boolean }>) => {
    const cur = editableRows[idx];
    if (!cur) return;
    setBoqOverrides((prev) => ({
      ...prev,
      [idx]: {
        qty: Math.max(1, patch.qty !== undefined ? patch.qty : prev[idx]?.qty ?? cur.qty),
        enabled: patch.enabled !== undefined ? patch.enabled : prev[idx]?.enabled ?? cur.enabled,
      },
    }));
  };

  const handleDownloadPdf = async () => {
    const modeLabel = isDigitalService
      ? selectedTab === 'only_karigar'
        ? 'डेवलपमेंट व सेटअप (Development Only)'
        : selectedTab === 'only_material'
        ? 'टेक स्टैक व होस्टिंग (Stack & Hosting)'
        : 'पूरा डिजिटल पैकेज (Full Package)'
      : selectedTab === 'only_karigar'
      ? 'केवल कारीगर (Labor Only)'
      : selectedTab === 'only_material'
      ? 'केवल कच्चा माल (Materials Only)'
      : 'कच्चा माल + कारीगर (Combined Package)';
    const itemsToPrint =
      selectedTab === 'only_karigar'
        ? []
        : editableRows.filter((r) => r.enabled);
    await downloadPdfQuote({
      projectTitle: quotation.projectTitle,
      revision: quoteRev,
      validityDays: 7,
      locality: quotation.locality,
      modeLabel,
      dimensionsSummary: quotation.dimensionsSummary,
      estimatedDuration: quotation.estimatedDuration,
      items: itemsToPrint,
      materialTotal: selectedTab === 'only_karigar' ? 0 : activeMaterialTotal,
      laborTotal: activeLaborTotal,
      deliveryCharge: quotation.deliveryCharge || 0,
      grandTotal: activeGrandTotal,
      language,
    });
  };

  const handleShareAllWhatsApp = () => {
    const itemsText = editableRows
      .filter((r) => r.enabled)
      .map(
        (it) =>
          `• ${it.name}${it.gradeOrBrand ? ` [${it.gradeOrBrand}]` : ''} (${it.qtyRate}) — ₹${Number(it.amount || 0).toLocaleString('en-IN')}`
      )
      .join('\n');

    const msg = `नमस्ते${matchedPro ? ` ${matchedPro.name} जी` : ''},
मैंने *SETU Master AI* पर काम का 3-टाइप स्मार्ट कोटेशन बनवाया है (Revision v${quoteRev}):

🏠 *कार्य:* ${quotation.projectTitle}
📐 *नाप / अवधि:* ${quotation.dimensionsSummary} (${quotation.estimatedDuration})
📍 *लोकेशन:* ${quotation.locality}
${quotation.customerBudget ? `💰 *ग्राहक बजट:* ₹${Number(quotation.customerBudget).toLocaleString('en-IN')}\n` : ''}
━━━━━━━━━━━━━━━
*1️⃣ केवल कारीगर:* ₹${Number(quotation.onlyKarigar?.laborTotal || 0).toLocaleString('en-IN')}
*2️⃣ माल + कारीगर:* ₹${(activeMaterialTotal + Number(quotation.materialAndKarigar?.laborTotal || 0)).toLocaleString('en-IN')}
*3️⃣ केवल कच्चा माल:* ₹${activeMaterialTotal.toLocaleString('en-IN')}

🪵 *कच्चा माल विवरण:*
${itemsText}

📌 *नोट:* यह अनुमानित कोटेशन है (वैधता 7 दिन)। फैब्रिकेशन से पहले साइट माप जरूरी है।`;

    openWhatsAppChat(matchedPro?.phone || '', msg);
  };

  const handleOrderRawMaterialWhatsApp = () => {
    const itemsText = editableRows
      .filter((r) => r.enabled)
      .map(
        (it, idx) =>
          `${idx + 1}. ${it.name} (${it.gradeOrBrand || 'Standard'}) — ${it.qtyRate} = ₹${Number(it.amount || 0).toLocaleString('en-IN')} [${it.supplierStore || cleanLoc}]`
      )
      .join('\n');

    const msg = `नमस्ते सप्लायर जी,
मुझे *SETU* से नीचे दिए कच्चे माल ("Only Raw Material") का कोटेशन/ऑर्डर चाहिए:

🏠 *प्रोजेक्ट:* ${quotation.projectTitle}
📍 *डिलीवरी लोकेशन:* ${quotation.locality}

🪵 *ज़रूरी कच्चा माल (BOM):*
${itemsText}

📦 *कुल अनुमानित BOM:* ₹${activeMaterialTotal.toLocaleString('en-IN')} (+ वास्तविक भाड़ा/GST)।`;

    openWhatsAppChat('', msg);
  };

  const pkgTotal = activeMaterialTotal + activeLaborTotal;

  return (
    <View style={styles.container}>
      {/* Header Banner */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Text style={styles.title}>📋 {quotation.projectTitle}</Text>
            <View style={styles.provisionalBadge}>
              <Text style={styles.provisionalBadgeText}>
                {isProvisionalQuote
                  ? isEn
                    ? `Provisional • v${quoteRev}`
                    : `अनुमानित • v${quoteRev}`
                  : `v${quoteRev}`}
              </Text>
            </View>
          </View>
          <Text style={styles.metaText}>
            📐 {quotation.dimensionsSummary} ({isEn ? 'Approx' : 'अनुमानित'}) • ⏱️ {quotation.estimatedDuration} • 📍 {cleanLoc}
          </Text>
        </View>
        {quotation.customerBudget && quotation.customerBudget > 0 ? (
          <View style={[styles.budgetBadge, budgetGap > 0 && styles.budgetBadgeWarn]}>
            <Text style={[styles.budgetBadgeText, budgetGap > 0 && styles.budgetBadgeWarnText]}>
              {isEn ? 'Budget: ' : 'बजट: '}₹{Number(quotation.customerBudget).toLocaleString('en-IN')}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Budget Fit Banner */}
      {quotation.budgetFitNote ? (
        <View style={[styles.fitBanner, budgetGap === 0 && quotation.isWithinBudget !== false && styles.fitBannerGreen]}>
          <Text style={[styles.fitBannerText, budgetGap === 0 && quotation.isWithinBudget !== false && styles.fitBannerGreenText]}>
            {quotation.budgetFitNote}
          </Text>
        </View>
      ) : null}

      {/* Mode Switcher Tabs (Labour/Dev Only / Combined / Materials or Tech Stack) */}
      <Text style={styles.chooseTabLabel}>
        {isDigitalService
          ? isEn
            ? 'Choose scope mode & inspect deliverables:'
            : '👇 पैकेज तरीका चुनें (डेवलपमेंट, पूरा पैकेज या स्टैक):'
          : isEn
          ? 'Choose quote mode & inspect BOQ:'
          : '👇 अपना तरीका चुनें (लेबर, कॉम्बो या सिर्फ माल):'}
      </Text>
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.modeCardTab, selectedTab === 'only_karigar' && styles.modeCardTabActive]}
          onPress={() => setSelectedTab('only_karigar')}
          activeOpacity={0.85}
        >
          <Text style={styles.modeTabIcon}>{isDigitalService ? '👨‍💻' : '👷'}</Text>
          <Text style={[styles.modeTabTitle, selectedTab === 'only_karigar' && styles.modeTabTitleActive]}>
            {isDigitalService
              ? isEn ? 'Dev Only' : 'केवल डेवलपमेंट'
              : isEn ? 'Labour Only' : 'सिर्फ कारीगर'}
          </Text>
          <Text style={styles.modeTabPrice}>
            {formatRsOrAsk(baseLaborTotal, missingQuoteRate)}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.modeCardTab, selectedTab === 'material_and_karigar' && styles.modeCardTabActive]}
          onPress={() => setSelectedTab('material_and_karigar')}
          activeOpacity={0.85}
        >
          <View style={styles.recPill}>
            <Text style={styles.recPillText}>{isEn ? 'BEST' : 'संपूर्ण'}</Text>
          </View>
          <Text style={styles.modeTabIcon}>{isDigitalService ? '🚀' : '🛠️'}</Text>
          <Text style={[styles.modeTabTitle, selectedTab === 'material_and_karigar' && styles.modeTabTitleActive]}>
            {isDigitalService
              ? isEn ? 'Full Package' : 'पूरा पैकेज'
              : isEn ? 'Combined' : 'माल + कारीगर'}
          </Text>
          <Text style={styles.modeTabPrice}>
            {formatRsOrAsk(pkgTotal, missingQuoteRate && activeMaterialTotal <= 0)}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.modeCardTab, selectedTab === 'only_material' && styles.modeCardTabActive]}
          onPress={() => setSelectedTab('only_material')}
          activeOpacity={0.85}
        >
          <Text style={styles.modeTabIcon}>{isDigitalService ? '💻' : '🧱'}</Text>
          <Text style={[styles.modeTabTitle, selectedTab === 'only_material' && styles.modeTabTitleActive]}>
            {isDigitalService
              ? isEn ? 'Stack & Infra' : 'स्टैक व होस्टिंग'
              : isEn ? 'Materials Only' : 'केवल माल BOM'}
          </Text>
          <Text style={styles.modeTabPrice}>
            ₹{activeMaterialTotal.toLocaleString('en-IN')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Active Mode Panel */}
      {selectedTab === 'only_karigar' && (
        <View style={styles.detailPanel}>
          <Text style={styles.panelTitle}>{quotation.onlyKarigar?.title || '1. बिना माल — केवल कारीगर'}</Text>
          <Text style={styles.panelSub}>{quotation.onlyKarigar?.subtitle || 'सिर्फ मजदूरी • मटीरियल आपका'}</Text>

          <View style={styles.bulletsBox}>
            {(quotation.onlyKarigar?.breakdown || []).map((line, i) => (
              <Text key={i} style={styles.bulletLine}>• {line}</Text>
            ))}
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{isEn ? 'Labour Charge Only' : 'कुल कारीगरी (बिना माल)'}</Text>
            <Text style={styles.totalAmount}>
              {formatRsOrAsk(activeLaborTotal, missingQuoteRate)}
            </Text>
          </View>
        </View>
      )}

      {(selectedTab === 'material_and_karigar' || selectedTab === 'only_material') && (
        <View style={styles.detailPanel}>
          <View style={styles.boqPanelHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.panelTitle}>
                {selectedTab === 'only_material'
                  ? quotation.onlyMaterial?.title || '3. केवल कच्चा माल BOM'
                  : quotation.materialAndKarigar?.title || '2. कच्चा माल + कारीगर'}
              </Text>
              <Text style={styles.panelSub}>
                {isEn ? 'Validity: 7 days • Approx until contractor site measurement' : 'वैधता: 7 दिन • पक्का माप ठेकेदार जांच पर तय होगा'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.editBoqToggleBtn}
              onPress={() => setIsEditingBoq((v) => !v)}
            >
              <Ionicons name={isEditingBoq ? 'checkmark' : 'create-outline'} size={13} color="#FDE68A" />
              <Text style={styles.editBoqToggleText}>
                {isEditingBoq ? (isEn ? 'Done' : 'हो गया') : (isEn ? 'Edit BOQ' : 'BOQ बदलें')}
              </Text>
            </TouchableOpacity>
          </View>

          {editableRows.map((item, idx) => (
            <View key={idx} style={[styles.bomRow, !item.enabled && { opacity: 0.45 }]}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {isEditingBoq && (
                    <TouchableOpacity
                      onPress={() => updateRowBoq(idx, { enabled: !item.enabled })}
                      style={[styles.checkSquare, item.enabled && styles.checkSquareActive]}
                    >
                      {item.enabled && <Ionicons name="checkmark" size={11} color="#0F172A" />}
                    </TouchableOpacity>
                  )}
                  <Text style={styles.bomName}>{item.name}</Text>
                </View>
                <Text style={styles.bomSub}>
                  {item.gradeOrBrand ? `${item.gradeOrBrand} • ` : ''}{item.qtyRate}
                  {item.supplierStore ? ` • 🏪 ${item.supplierStore}` : ''}
                </Text>
                {isEditingBoq && item.enabled && (
                  <View style={styles.qtyControlRow}>
                    <TouchableOpacity
                      style={styles.qtyStepBtn}
                      onPress={() => updateRowBoq(idx, { qty: Math.max(1, item.qty - 1) })}
                    >
                      <Text style={styles.qtyStepText}>－</Text>
                    </TouchableOpacity>
                    <Text style={styles.qtyValText}>Qty: {item.qty}</Text>
                    <TouchableOpacity
                      style={styles.qtyStepBtn}
                      onPress={() => updateRowBoq(idx, { qty: item.qty + 1 })}
                    >
                      <Text style={styles.qtyStepText}>＋</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <Text style={styles.bomPrice}>₹{Number(item.amount || 0).toLocaleString('en-IN')}</Text>
            </View>
          ))}

          <View style={styles.divider} />

          <View style={styles.subRow}>
            <Text style={styles.subLabel}>{isEn ? 'Materials Subtotal:' : 'कच्चा माल कुल:'}</Text>
            <Text style={styles.subVal}>₹{activeMaterialTotal.toLocaleString('en-IN')}</Text>
          </View>

          {selectedTab === 'material_and_karigar' && (
            <View style={styles.subRow}>
              <Text style={styles.subLabel}>{isEn ? 'Skilled Karigar Labour:' : 'कुशल कारीगर मजदूरी:'}</Text>
              <Text style={styles.subVal}>{formatRsOrAsk(activeLaborTotal, missingQuoteRate)}</Text>
            </View>
          )}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>
              {selectedTab === 'only_material'
                ? isEn ? 'Materials BOQ Total' : 'कच्चा माल बिल कुल'
                : isEn ? 'Combined Total (Provisional)' : 'सम्पूर्ण पैकेज कुल (अनुमानित)'}
            </Text>
            <Text style={styles.totalAmount}>
              {formatRsOrAsk(activeGrandTotal, missingQuoteRate && activeMaterialTotal <= 0)}
            </Text>
          </View>

          {hasAnyOverrides && (
            <TouchableOpacity
              onPress={() => {
                setBoqOverrides({});
                setLaborMultPct(100);
              }}
              style={{ alignSelf: 'flex-end', marginBottom: 6 }}
            >
              <Text style={{ color: '#93C5FD', fontSize: 10, fontWeight: '700' }}>
                ↺ {isEn ? 'Reset to Original BOQ' : 'मूल BOQ रीसेट करें'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Fit Within My Budget: Propose Trade-offs & Apply ONLY After Approval */}
      {showBudgetTradeoffs && (
        <View style={styles.tradeoffCard}>
          <Text style={styles.tradeoffTitle}>
            💡 {isEn ? 'Proposed Cost-Saving Trade-offs (Preview Before Applying)' : 'बजट में फिट करने के प्रस्तावित विकल्प (आपकी अनुमति के बाद लागू):'}
          </Text>
          <Text style={styles.tradeoffLine}>
            • {isEn ? 'Switch Marine Ply (IS:710) -> Semi-waterproof BWR (IS:303): ~18% savings on body cost' : 'मरीन BWP प्लाई की जगह सेमी-वॉटरप्रूफ BWR ग्रेड (~18% सामग्री बचत)'}
          </Text>
          <Text style={styles.tradeoffLine}>
            • {isEn ? 'Standard 0.8mm Laminate instead of Acrylic finish: ~22% savings on shutters' : 'एक्रेलिक की जगह 0.8mm मैट लैमिनेट (~22% शटर खर्च में बचत)'}
          </Text>
          <View style={styles.tradeoffActions}>
            <TouchableOpacity
              style={styles.tradeoffApplyBtn}
              onPress={() => {
                setShowBudgetTradeoffs(false);
                if (onAdjustBudget) {
                  onAdjustBudget();
                } else {
                  setLaborMultPct(90);
                }
              }}
            >
              <Text style={styles.tradeoffApplyText}>✓ {isEn ? 'Apply Budget Alternatives' : 'प्रस्ताव लागू करें'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.tradeoffCancelBtn} onPress={() => setShowBudgetTradeoffs(false)}>
              <Text style={styles.tradeoffCancelText}>{isEn ? 'Keep Current' : 'रद्द करें'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Primary Action Strip: Book / Open Request + PDF + Save + WhatsApp (explicit) */}
      <View style={styles.actionStack}>
        <TouchableOpacity
          style={styles.primaryActionBtn}
          onPress={() =>
            onBookMode(
              selectedTab,
              activeGrandTotal,
              `${quotation.projectTitle} — ${selectedTab === 'only_karigar' ? 'केवल कारीगर' : selectedTab === 'only_material' ? 'केवल कच्चा माल' : 'माल + कारीगर'} (अनुमान: ₹${activeGrandTotal.toLocaleString('en-IN')}, Revision v${quoteRev})`,
              editableRows.filter((r) => r.enabled),
              activeLaborTotal,
              selectedTab === 'only_karigar' ? 0 : activeMaterialTotal
            )
          }
          activeOpacity={0.88}
        >
          <Ionicons name="checkmark-circle" size={16} color="#0F172A" />
          <Text style={styles.primaryActionText}>
            {isEn ? 'Book This Estimate (Matched Pro)' : '✅ इस एस्टीमेट के साथ कारीगर बुक करें'}
          </Text>
        </TouchableOpacity>

        <View style={styles.secondaryGridRow}>
          <TouchableOpacity style={styles.pdfBtn} onPress={handleDownloadPdf} activeOpacity={0.85}>
            <Ionicons name="document-text-outline" size={14} color="#0F172A" />
            <Text style={styles.pdfBtnText}>{isEn ? 'Download PDF Quote' : 'PDF कोटेशन डाउनलोड'}</Text>
          </TouchableOpacity>

          {onSaveQuote ? (
            <TouchableOpacity
              style={styles.saveQuoteBtn}
              onPress={() => onSaveQuote(quotation)}
              activeOpacity={0.85}
            >
              <Ionicons name="bookmark-outline" size={14} color="#FDE68A" />
              <Text style={styles.saveQuoteText}>{isEn ? 'Save' : 'सेव करें'}</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.waBtnCompact}
            onPress={selectedTab === 'only_material' ? handleOrderRawMaterialWhatsApp : handleShareAllWhatsApp}
            activeOpacity={0.85}
          >
            <FontAwesome5 name="whatsapp" size={13} color="#FFFFFF" />
            <Text style={styles.waBtnText}>{isEn ? 'Share' : 'WhatsApp'}</Text>
          </TouchableOpacity>
        </View>

        {onPostOpenRequest && (
          <TouchableOpacity
            style={styles.openPostEstimateBtn}
            onPress={() =>
              onPostOpenRequest(
                `${quotation.projectTitle} (${quotation.dimensionsSummary}) — कुल अनुमान: ₹${activeGrandTotal.toLocaleString('en-IN')}`,
                activeGrandTotal > 0 ? activeGrandTotal : Number(quotation.customerBudget || 0)
              )
            }
          >
            <Ionicons name="megaphone-outline" size={14} color="#93C5FD" />
            <Text style={styles.openPostEstimateText}>
              {isEn ? 'Post This Estimate As Open Request' : '📢 इसे ओपन कोटेशन अनुरोध के रूप में पोस्ट करें'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Footer Utility Row: Swap Material / Fit Within Budget */}
      <View style={styles.utilityRow}>
        {onChangeMaterials ? (
          <TouchableOpacity style={styles.utilityBtn} onPress={onChangeMaterials}>
            <Ionicons name="color-palette-outline" size={13} color="#FBBF24" />
            <Text style={styles.utilityText}>
              {isEn ? 'Change Raw Materials' : 'कच्चा माल / ग्रेड बदलें'}
            </Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity style={styles.utilityBtn} onPress={() => setShowBudgetTradeoffs((v) => !v)}>
          <Ionicons name="options-outline" size={13} color="#34D399" />
          <Text style={[styles.utilityText, { color: '#34D399' }]}>
            {isEn ? 'Fit Within Budget' : 'बजट में फिट करें'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    color: '#FBBF24',
    fontSize: 13.5,
    fontWeight: '900',
  },
  provisionalBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderWidth: 1,
    borderColor: '#60A5FA',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  provisionalBadgeText: {
    color: '#BFDBFE',
    fontSize: 9.5,
    fontWeight: '800',
  },
  metaText: {
    color: '#CBD5E1',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  budgetBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    borderWidth: 1,
    borderColor: '#10B981',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  budgetBadgeWarn: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: '#F59E0B',
  },
  budgetBadgeText: {
    color: '#6EE7B7',
    fontSize: 10,
    fontWeight: '800',
  },
  budgetBadgeWarnText: {
    color: '#FDE68A',
  },
  fitBanner: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderRadius: 9,
    padding: 8,
    marginBottom: 10,
  },
  fitBannerGreen: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  fitBannerText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 16,
  },
  fitBannerGreenText: {
    color: '#A7F3D0',
  },
  chooseTabLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  modeCardTab: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderWidth: 1.5,
    borderColor: '#334155',
    borderRadius: 11,
    paddingVertical: 8,
    paddingHorizontal: 5,
    alignItems: 'center',
    position: 'relative',
  },
  modeCardTabActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  recPill: {
    position: 'absolute',
    top: -6,
    right: 6,
    backgroundColor: '#16A34A',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  recPillText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
  },
  modeTabIcon: {
    fontSize: 15,
    marginBottom: 2,
  },
  modeTabTitle: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '900',
    textAlign: 'center',
  },
  modeTabTitleActive: {
    color: '#0F172A',
  },
  modeTabPrice: {
    color: '#34D399',
    fontSize: 11.5,
    fontWeight: '900',
    marginTop: 4,
  },
  detailPanel: {
    backgroundColor: '#0F172A',
    borderRadius: 11,
    padding: 10,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 8,
  },
  boqPanelHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  editBoqToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  editBoqToggleText: {
    color: '#FDE68A',
    fontSize: 10.5,
    fontWeight: '800',
  },
  panelTitle: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  panelSub: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
    marginBottom: 8,
  },
  bulletsBox: {
    gap: 4,
    marginBottom: 8,
  },
  bulletLine: {
    color: '#E2E8F0',
    fontSize: 11,
    lineHeight: 16,
  },
  bomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: '#1E293B',
  },
  checkSquare: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSquareActive: {
    backgroundColor: '#34D399',
    borderColor: '#34D399',
  },
  bomName: {
    color: '#F1F5F9',
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  bomSub: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
  },
  qtyControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  qtyStepBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  qtyStepText: {
    color: '#FDE68A',
    fontSize: 12,
    fontWeight: '900',
  },
  qtyValText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  bomPrice: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
  },
  divider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 7,
  },
  subRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  subLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
  },
  subVal: {
    color: '#F8FAFC',
    fontSize: 11.5,
    fontWeight: '800',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
    marginTop: 4,
    marginBottom: 4,
  },
  totalLabel: {
    color: '#A7F3D0',
    fontSize: 11.5,
    fontWeight: '800',
  },
  totalAmount: {
    color: '#34D399',
    fontSize: 15,
    fontWeight: '900',
  },
  tradeoffCard: {
    backgroundColor: '#172554',
    borderWidth: 1,
    borderColor: '#60A5FA',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    gap: 4,
  },
  tradeoffTitle: {
    color: '#FDE68A',
    fontSize: 11.5,
    fontWeight: '900',
  },
  tradeoffLine: {
    color: '#E2E8F0',
    fontSize: 10.5,
    lineHeight: 15,
  },
  tradeoffActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  tradeoffApplyBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 7,
    alignItems: 'center',
  },
  tradeoffApplyText: {
    color: '#022C22',
    fontSize: 11,
    fontWeight: '900',
  },
  tradeoffCancelBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'center',
  },
  tradeoffCancelText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  actionStack: {
    gap: 7,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#F59E0B',
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryActionText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '900',
  },
  secondaryGridRow: {
    flexDirection: 'row',
    gap: 6,
  },
  pdfBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#93C5FD',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  pdfBtnText: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '900',
  },
  saveQuoteBtn: {
    flex: 0.9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  saveQuoteText: {
    color: '#FDE68A',
    fontSize: 11,
    fontWeight: '800',
  },
  waBtnCompact: {
    flex: 0.9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#15803D',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  waBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  openPostEstimateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 9,
    paddingVertical: 8,
  },
  openPostEstimateText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '800',
  },
  utilityRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  utilityBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 7,
    borderRadius: 9,
  },
  utilityText: {
    color: '#FDE68A',
    fontSize: 10.5,
    fontWeight: '800',
  },
});
