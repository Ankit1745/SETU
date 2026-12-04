import { Platform, Share } from 'react-native';
import { ThreeWayQuoteItem } from '../data/supplierShowroom';

export interface PrintableQuotePayload {
  quoteId?: string;
  projectTitle: string;
  revision?: number;
  validityDays?: number;
  locality: string;
  customerName?: string;
  modeLabel: string;
  dimensionsSummary?: string;
  estimatedDuration?: string;
  items: ThreeWayQuoteItem[];
  materialTotal: number;
  laborTotal: number;
  deliveryCharge?: number;
  grandTotal: number;
  measurementNote?: string;
  exclusions?: string[];
  language?: string;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildQuoteHtmlDocument(data: PrintableQuotePayload): string {
  const rev = data.revision || 1;
  const validDays = data.validityDays || 7;
  const issueDate = new Date().toLocaleDateString('hi-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const quoteId = data.quoteId || `SETU-Q-${Date.now().toString().slice(-6)}`;
  const exclusions =
    Array.isArray(data.exclusions) && data.exclusions.length > 0
      ? data.exclusions
      : [
          'GST व थोक माल परिवहन/लोडिंग शुल्क वास्तविक बिल के अनुसार अलग से लागू हो सकते हैं।',
          'नया काम शुरू करने व फैब्रिकेशन से पहले ठेकेदार द्वारा साइट पर पक्का माप सत्यापन अनिवार्य है।',
          'अतिरिक्त छिपी टूट-फूट या ग्राहक द्वारा डिज़ाइन बदलाव अलग से जोड़े जाएंगे।',
        ];

  const rowsHtml = (data.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <strong>${escapeHtml(it.name)}</strong>
          ${it.gradeOrBrand ? `<div class="sub">${escapeHtml(it.gradeOrBrand)}</div>` : ''}
          ${it.supplierStore ? `<div class="store">सप्लायर: ${escapeHtml(it.supplierStore)}</div>` : ''}
        </td>
        <td>${escapeHtml(it.qtyRate || '-')}</td>
        <td class="num">₹${Number(it.amount || 0).toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(quoteId)} — ${escapeHtml(data.projectTitle)}</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700;800&family=Noto+Sans:wght@400;600;700;800&display=swap" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Noto Sans Devanagari', 'Noto Sans', Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      margin: 0;
      padding: 24px;
      font-size: 13px;
      line-height: 1.5;
    }
    .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #CBD5E1; border-radius: 10px; padding: 22px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F172A; padding-bottom: 12px; margin-bottom: 14px; }
    .brand { font-size: 20px; font-weight: 800; color: #0F172A; }
    .brand small { display: block; font-size: 11px; color: #475569; font-weight: 600; }
    .meta { text-align: right; font-size: 12px; }
    .badge { display: inline-block; background: #DBEAFE; color: #1E40AF; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 11px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; background: #F8FAFC; padding: 10px 12px; border-radius: 8px; border: 1px solid #E2E8F0; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; }
    th, td { border-bottom: 1px solid #E2E8F0; padding: 8px 6px; text-align: left; vertical-align: top; }
    th { background: #F1F5F9; font-weight: 800; font-size: 12px; color: #1E293B; }
    td.num, th.num { text-align: right; white-space: nowrap; font-weight: 700; }
    .sub { font-size: 11px; color: #475569; }
    .store { font-size: 11px; color: #047857; font-weight: 600; }
    .totals { margin-left: auto; max-width: 340px; border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; background: #F8FAFC; }
    .trow { display: flex; justify-content: space-between; margin: 4px 0; }
    .tgrand { border-top: 2px solid #0F172A; padding-top: 6px; margin-top: 6px; font-size: 16px; font-weight: 800; color: #065F46; }
    .note { margin-top: 14px; background: #FFFBEB; border: 1px solid #FDE68A; padding: 10px 12px; border-radius: 8px; font-size: 12px; }
    .note ul { margin: 4px 0 0 18px; padding: 0; }
    .ftr { margin-top: 16px; border-top: 1px dashed #CBD5E1; padding-top: 8px; font-size: 11px; color: #64748B; display: flex; justify-content: space-between; }
    @media print {
      body { padding: 0; }
      .sheet { border: none; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hdr">
      <div class="brand">
        SETU • सेतु कोटेशन एस्टीमेट
        <small>सत्यापित कारीगर, टर्नकी ठेका एवं सप्लायर नेटवर्क</small>
      </div>
      <div class="meta">
        <div><strong>Quote ID:</strong> ${escapeHtml(quoteId)}</div>
        <div><span class="badge">अनुमानित (Provisional) • Revision v${rev}</span></div>
        <div><strong>दिनांक:</strong> ${escapeHtml(issueDate)} | <strong>वैधता:</strong> ${validDays} दिन</div>
      </div>
    </div>

    <div class="grid">
      <div><strong>प्रोजेक्ट:</strong> ${escapeHtml(data.projectTitle)}</div>
      <div><strong>मोड:</strong> ${escapeHtml(data.modeLabel)}</div>
      <div><strong>स्थान / शहर:</strong> ${escapeHtml(data.locality)}</div>
      <div><strong>अनुमानित माप व समय:</strong> ${escapeHtml(data.dimensionsSummary || 'साइट जांच अनुसार')} • ${escapeHtml(data.estimatedDuration || 'निर्धारित समय')}</div>
      ${data.customerName ? `<div><strong>ग्राहक:</strong> ${escapeHtml(data.customerName)}</div>` : ''}
      <div><strong>माप स्थिति:</strong> ${escapeHtml(data.measurementNote || 'अनुमानित (फैब्रिकेशन से पहले पक्का माप जरूरी)')}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:32px">#</th>
          <th>सामग्री / कार्य विवरण (Brand / Grade)</th>
          <th>मात्रा व दर</th>
          <th class="num">राशि (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="4">सिर्फ कारीगर / लेबर मोड चयनित — कच्चा माल शामिल नहीं।</td></tr>'}
      </tbody>
    </table>

    <div class="totals">
      <div class="trow"><span>सामग्री कुल (Materials Total):</span><strong>₹${Number(data.materialTotal || 0).toLocaleString('en-IN')}</strong></div>
      <div class="trow"><span>कारीगर मजदूरी (Labor Total):</span><strong>₹${Number(data.laborTotal || 0).toLocaleString('en-IN')}</strong></div>
      ${data.deliveryCharge && data.deliveryCharge > 0 ? `<div class="trow"><span>डिलीवरी शुल्क:</span><strong>₹${Number(data.deliveryCharge).toLocaleString('en-IN')}</strong></div>` : ''}
      <div class="trow tgrand"><span>अनुमानित कुल योग (Grand Total):</span><span>₹${Number(data.grandTotal || 0).toLocaleString('en-IN')}</span></div>
    </div>

    <div class="note">
      <strong>अतिरिक्त शर्तें व शामिल न होने वाले शुल्क (Exclusions):</strong>
      <ul>
        ${exclusions.map((ex) => `<li>${escapeHtml(ex)}</li>`).join('')}
      </ul>
    </div>

    <div class="no-print" style="margin-bottom:12px;text-align:right;">
      <button onclick="window.print()" style="background:#0F172A;color:#fff;border:none;padding:8px 14px;border-radius:6px;font-weight:700;cursor:pointer;">🖨️ Print / Save as PDF</button>
    </div>
    <div class="ftr">
      <span>यह अनुमानित कोटेशन है — यह पक्की बुकिंग (Confirmed Booking) नहीं है।</span>
      <span>support@setu-karigar.in</span>
    </div>
  </div>
</body>
</html>`;
}

export async function downloadPdfQuote(data: PrintableQuotePayload): Promise<boolean> {
  const html = buildQuoteHtmlDocument(data);
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SETU-Quote-v${data.revision || 1}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return true;
    } catch {
      return false;
    }
  }

  try {
    const summaryText = [
      `SETU Quote (v${data.revision || 1}) — ${data.projectTitle}`,
      `Mode: ${data.modeLabel} | Location: ${data.locality}`,
      ...(data.items || []).map((it) => `• ${it.name} (${it.qtyRate}): ₹${Number(it.amount || 0).toLocaleString('en-IN')}`),
      `Materials: ₹${Number(data.materialTotal || 0).toLocaleString('en-IN')}`,
      `Labor: ₹${Number(data.laborTotal || 0).toLocaleString('en-IN')}`,
      `Grand Total (Provisional): ₹${Number(data.grandTotal || 0).toLocaleString('en-IN')}`,
      `Validity: ${data.validityDays || 7} days`,
    ].join('\n');
    await Share.share({
      title: `SETU Quote — ${data.projectTitle}`,
      message: summaryText,
    });
    return true;
  } catch {
    return false;
  }
}
