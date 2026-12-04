const RATE_UNIT_CATALOG = [
  { id: 'hourly', labelEn: 'Per Hour', labelHi: 'प्रति घंटा', group: 'time', approxSqFtEquiv: null, hoursEquiv: 1 },
  { id: 'half_day', labelEn: 'Half Day (4h)', labelHi: 'आधा दिन (4 घंटे)', group: 'time', approxSqFtEquiv: null, hoursEquiv: 4 },
  { id: 'day', labelEn: 'Per Day (8h)', labelHi: 'प्रति दिन (दिहाड़ी)', group: 'time', approxSqFtEquiv: null, hoursEquiv: 8 },
  { id: 'shift', labelEn: 'Per Shift', labelHi: 'प्रति शिफ्ट', group: 'time', approxSqFtEquiv: null, hoursEquiv: 8 },
  { id: 'visit', labelEn: 'Per Visit', labelHi: 'प्रति विज़िट', group: 'service', approxSqFtEquiv: null, hoursEquiv: 1.5 },
  { id: 'point', labelEn: 'Per Point', labelHi: 'प्रति पॉइंट', group: 'unit', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'piece', labelEn: 'Per Piece', labelHi: 'प्रति पीस', group: 'unit', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'sheet', labelEn: 'Per Sheet (8x4)', labelHi: 'प्रति शीट', group: 'unit', approxSqFtEquiv: 32, hoursEquiv: null },
  { id: 'room', labelEn: 'Per Room', labelHi: 'प्रति कमरा', group: 'space', approxSqFtEquiv: 120, hoursEquiv: null },
  { id: 'bathroom', labelEn: 'Per Bathroom', labelHi: 'प्रति बाथरूम', group: 'space', approxSqFtEquiv: 45, hoursEquiv: null },
  { id: 'running_ft', labelEn: 'Per Running Ft', labelHi: 'प्रति रनिंग फीट', group: 'linear', approxSqFtEquiv: 1, hoursEquiv: null },
  { id: 'sq_ft', labelEn: 'Per Sq. Ft', labelHi: 'प्रति वर्ग फीट (Sq.ft)', group: 'area', approxSqFtEquiv: 1, hoursEquiv: null },
  { id: 'cubic_ft', labelEn: 'Per Cubic Ft (Cft)', labelHi: 'प्रति घन फुट (Cft)', group: 'volume', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'kg', labelEn: 'Per Kg', labelHi: 'प्रति किलोग्राम (Kg)', group: 'weight', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'acre', labelEn: 'Per Acre', labelHi: 'प्रति एकड़', group: 'land', approxSqFtEquiv: 43560, hoursEquiv: null },
  { id: 'plate', labelEn: 'Per Plate', labelHi: 'प्रति प्लेट', group: 'event', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'person', labelEn: 'Per Person', labelHi: 'प्रति व्यक्ति', group: 'event', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'event', labelEn: 'Per Event', labelHi: 'प्रति इवेंट / समारोह', group: 'event', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'km', labelEn: 'Per Km', labelHi: 'प्रति किमी', group: 'transport', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'trip', labelEn: 'Per Trip', labelHi: 'प्रति ट्रिप / फेरा', group: 'transport', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'sample', labelEn: 'Per Sample', labelHi: 'प्रति सैंपल', group: 'audit', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'inspection', labelEn: 'Per Inspection', labelHi: 'प्रति निरीक्षण', group: 'audit', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'audit', labelEn: 'Per Audit', labelHi: 'प्रति ऑडिट', group: 'audit', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'monthly', labelEn: 'Monthly Retainer', labelHi: 'मासिक अनुबंध', group: 'retainer', approxSqFtEquiv: null, hoursEquiv: 208 },
  { id: 'milestone', labelEn: 'Per Milestone', labelHi: 'प्रति माइलस्टोन चरण', group: 'project', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'package', labelEn: 'Turnkey Package', labelHi: 'पूर्ण प्रोजेक्ट पैकेज', group: 'project', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'percentage_base', labelEn: '% of Base Value', labelHi: 'निर्धारित बेस राशि का %', group: 'project', approxSqFtEquiv: null, hoursEquiv: null },
  { id: 'custom_quote', labelEn: 'Custom Quote (भाव पूछें)', labelHi: 'कस्टम कोटेशन (काम देखकर तय)', group: 'custom', approxSqFtEquiv: null, hoursEquiv: null },
];

const RATE_UNIT_BY_ID = Object.fromEntries(RATE_UNIT_CATALOG.map((u) => [u.id, u]));

function getRateUnitMeta(unitId = '') {
  return RATE_UNIT_BY_ID[String(unitId || '').trim().toLowerCase()] || RATE_UNIT_BY_ID.custom_quote;
}

/**
 * Returns local conversions for comparable pricing across contractors / suppliers.
 */
function computeLocalUnitConversions(rateAmount, unitId) {
  const amount = Number(rateAmount);
  if (!Number.isFinite(amount) || amount <= 0) return [];
  const u = String(unitId || '').trim().toLowerCase();
  const conversions = [];
  if (u === 'sq_ft') {
    conversions.push({ label: '100 sq.ft', value: Math.round(amount * 100) });
    conversions.push({ label: '1 Brass (100 sq.ft)', value: Math.round(amount * 100) });
  } else if (u === 'day') {
    conversions.push({ label: 'Est. Hourly', value: Math.round(amount / 8) });
    conversions.push({ label: 'Half Day (4h)', value: Math.round(amount * 0.55) });
    conversions.push({ label: 'Weekly (6 days)', value: Math.round(amount * 6) });
  } else if (u === 'hourly') {
    conversions.push({ label: '8h Day Equiv', value: Math.round(amount * 8) });
  } else if (u === 'half_day') {
    conversions.push({ label: 'Full Day (8h)', value: Math.round(amount * 1.85) });
  } else if (u === 'acre') {
    conversions.push({ label: 'Per Bigha (~0.62 Acre)', value: Math.round(amount * 0.62) });
  } else if (u === 'sheet') {
    conversions.push({ label: 'Approx ₹/sq.ft (32 sq.ft)', value: Math.round(amount / 32) });
  } else if (u === 'room') {
    conversions.push({ label: 'Approx ₹/sq.ft (~120 sq.ft)', value: Math.round(amount / 120) });
  } else if (u === 'kg') {
    conversions.push({ label: 'Per Quintal (100 kg)', value: Math.round(amount * 100) });
    conversions.push({ label: 'Per Ton (1000 kg)', value: Math.round(amount * 1000) });
  }
  return conversions;
}

function normalizeComparablePrice(rateAmount, unitId) {
  const amount = Number(rateAmount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const u = String(unitId || '').trim().toLowerCase();
  if (u === 'hourly') return { amount: Math.round(amount * 8), basis: '/day equiv' };
  if (u === 'half_day') return { amount: Math.round(amount * 2), basis: '/day equiv' };
  if (u === 'monthly') return { amount: Math.round(amount / 26), basis: '/day equiv' };
  if (u === 'sheet') return { amount: Math.round(amount / 32), basis: '/sq.ft equiv' };
  return { amount: Math.round(amount), basis: RATE_UNIT_BY_ID[u]?.labelEn || unitId || '' };
}

module.exports = {
  RATE_UNIT_CATALOG,
  RATE_UNIT_BY_ID,
  getRateUnitMeta,
  computeLocalUnitConversions,
  normalizeComparablePrice,
};
