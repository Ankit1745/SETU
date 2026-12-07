/**
 * SETU Unified Versioned Quote & Calculation Engine (Shared by Backend & Frontend)
 * Single source of truth for budget parsing, multi-turn item/labor preservation,
 * provisional vs confirmed totals, and zero hidden defaults.
 */

const WORD_NUM_MAP = {
  एक: 1, one: 1,
  दो: 2, two: 2,
  तीन: 3, three: 3,
  चार: 4, four: 4,
  पांच: 5, पाँच: 5, five: 5,
  छह: 6, छह्: 6, six: 6,
  सात: 7, seven: 7,
  आठ: 8, eight: 8,
  नौ: 9, nine: 9,
  दस: 10, ten: 10,
  ग्यारह: 11, eleven: 11,
  बारह: 12, twelve: 12,
  तेरह: 13, चौदह: 14,
  पंद्रह: 15, fifteen: 15,
  बीस: 20, twenty: 20,
  पच्चीस: 25, तीस: 30, चालीस: 40,
  पचास: 50, fifty: 50,
  साठ: 60, सत्तर: 70, अस्सी: 80, नब्बे: 90,
  सौ: 100, hundred: 100,
};

function roundMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function roundWholeRupee(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n);
}

function parseNumberToken(tok) {
  if (tok === undefined || tok === null) return null;
  const raw = String(tok).trim().toLowerCase().replace(/,/g, '');
  if (!raw) return null;
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : null;
  }
  if (Object.prototype.hasOwnProperty.call(WORD_NUM_MAP, raw)) {
    return WORD_NUM_MAP[raw];
  }
  return null;
}

/**
 * Strips unit-rate phrases (₹900/day, at ₹2,450 each, helper ₹500/day, 450 x 100 plates)
 * before attempting contextual budget extraction so item rates NEVER overwrite the customer's budget.
 */
function stripRateTokensForBudget(rawText = '') {
  return String(rawText || '')
    .replace(/,/g, '')
    // "₹2,450 each", "₹900/day", "900 / दिन", "₹450 per plate"
    .replace(/(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?\s*(?:\/\s*[a-zA-Z\u0900-\u097F.]+|each\b|per\s+[a-zA-Z\u0900-\u097F]+|प्रति\s+[a-zA-Z\u0900-\u097F]+)/gi, ' ')
    // "at ₹2,450", "@ ₹900", "of ₹4200"
    .replace(/\b(?:at|@)\s*(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?(?:\s*(?:each\b|\/\w+|per\s+\w+))?/gi, ' ')
    // "helper ₹500", "carpenter ₹900", "material ₹3100"
    .replace(/\b(?:helper|helpers|carpenter|mistri|mason|plumber|electrician|painter|welder|driver|worker|हेल्पर|कारीगर|मिस्त्री|मजदूर)\s*(?:at|@|:|=)?\s*(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?/gi, ' ')
    // "450 x 100", "100 * 450"
    .replace(/\d+(?:\.\d+)?\s*[x×*]\s*\d+(?:\.\d+)?/gi, ' ')
    // "delivery ₹300"
    .replace(/\b(?:delivery|transport|shipping|भाड़ा|डिलीवरी)\s*(?:charge|charges|fee)?\s*(?:of|is|:|=)?\s*(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?/gi, ' ');
}

function parseSingleExplicitBudget(candidateText = '') {
  const cleanRaw = String(candidateText || '').replace(/,/g, '').trim();
  if (!cleanRaw) return null;
  if (/(?:बजट|budget|rs|₹)\s*[:=]?\s*-\d+/i.test(cleanRaw)) return null;

  // Check if the message is ONLY describing unit rates / follow-up day count without budget keywords
  const hasRatePattern = /(?:\/\s*(?:day|din|दिन|hr|sqft|sheet|plate|pc|unit)|\beach\b|\bper\s+(?:day|sheet|plate|unit|sqft)\b|प्रति\s+(?:दिन|शीट|प्लेट)|at\s*₹?\s*\d)/i.test(cleanRaw);
  const hasExplicitBudgetWord = /(?:बजट|budget|total\s+budget|max\s+budget|under\b|अंदर|तक\s+का|में\s+बन|में\s+कर|set\s+budget)/i.test(cleanRaw);

  const sanitizedForBudget = stripRateTokensForBudget(cleanRaw);

  // Colloquial Hindi lakhs/crores (apply across full string if explicit budget OR if no conflicting rate pattern)
  const targetForMultipliers = hasRatePattern && !hasExplicitBudgetWord ? sanitizedForBudget : cleanRaw;

  if (/डेढ़\s*(?:लाख|lakh|lac)/i.test(targetForMultipliers)) return 150000;
  if (/सवा\s*(?:लाख|lakh|lac)/i.test(targetForMultipliers)) return 125000;
  if (/ढाई\s*(?:लाख|lakh|lac)/i.test(targetForMultipliers)) return 250000;
  if (/आधा\s*(?:लाख|lakh|lac)/i.test(targetForMultipliers)) return 50000;
  if (/पौने\s*दो\s*(?:लाख|lakh|lac)/i.test(targetForMultipliers)) return 175000;
  if (/डेढ़\s*(?:हजार|हज़ार|hajar)/i.test(targetForMultipliers)) return 1500;

  // Compound e.g. "एक लाख पचास हजार"
  const compoundLakhHajar = targetForMultipliers.match(/(\S+)\s*(?:लाख|lakh|lac)\s+(\S+)\s*(?:हजार|हज़ार|hajar)/i);
  if (compoundLakhHajar) {
    const l = parseNumberToken(compoundLakhHajar[1]);
    const h = parseNumberToken(compoundLakhHajar[2]);
    if (l && h) return Math.round(l * 100000 + h * 1000);
  }

  // Word multipliers ("बारह हजार", "पचास हजार", "दो लाख")
  for (const [w, n] of Object.entries(WORD_NUM_MAP)) {
    if (n > 90) continue;
    if (new RegExp(`${w}\\s*(?:लाख|lakh|lac)`, 'i').test(targetForMultipliers)) {
      const val = n * 100000;
      if (val >= 1000 && val <= 50000000) return val;
    }
    if (new RegExp(`${w}\\s*(?:हजार|हज़ार|hajar)`, 'i').test(targetForMultipliers)) {
      const val = n * 1000;
      if (val >= 500 && val <= 50000000) return val;
    }
  }

  const crMatch = targetForMultipliers.match(/(\d+(?:\.\d+)?)\s*(?:करोड़|करोड|crore|cr\b)/i);
  if (crMatch) {
    const val = Math.round(parseFloat(crMatch[1]) * 10000000);
    if (val >= 100000 && val <= 50000000) return val;
  }

  const sadheLakh = targetForMultipliers.match(/साढ़े\s*(\d+(?:\.\d+)?)\s*(?:लाख|lakh|lac)/i);
  if (sadheLakh) {
    const val = Math.round((parseFloat(sadheLakh[1]) + 0.5) * 100000);
    if (val >= 50000 && val <= 50000000) return val;
  }

  const lakhMatch = targetForMultipliers.match(/(\d+(?:\.\d+)?)\s*(?:लाख|lakh|lac)/i);
  if (lakhMatch) {
    const val = Math.round(parseFloat(lakhMatch[1]) * 100000);
    if (val >= 1000 && val <= 50000000) return val;
  }

  const kMatch = targetForMultipliers.match(/(\d+(?:\.\d+)?)\s*(?:हजार|हज़ार|hajar|k\b)/i);
  if (kMatch) {
    const val = Math.round(parseFloat(kMatch[1]) * 1000);
    if (val >= 500 && val <= 50000000) return val;
  }

  // Explicit budget keyword before/after numeric rupees (using sanitizedForBudget!)
  const explicitMatch =
    sanitizedForBudget.match(/(?:बजट|budget|under|अंदर|के\s*अंदर)\s*(?:is|to|of|at|around|करीब|लगभग|[:=])?\s*(?:₹|rs\.?|inr)?\s*(\d{3,7})\b/i) ||
    sanitizedForBudget.match(/\b(\d{4,7})\s*(?:रुपये|रुपए|rs\.?|rupees?)?\s*(?:तक\s*का\s*बजट|का\s*बजट|budget\b|के\s*अंदर)/i);
  if (explicitMatch) {
    const val = Number(explicitMatch[1]);
    if (val >= 500 && val <= 50000000) return val;
  }

  // Only accept bare `₹12000 me / ₹12000` when text does NOT describe unit rates (`at ₹2450`, `/day`)
  if (!hasRatePattern) {
    const bareRupeeMatch = sanitizedForBudget.match(/(?:₹|rs\.?|inr)\s*(\d{4,7})\b(?!\s*(?:\/|each|per|प्रति))/i);
    if (bareRupeeMatch) {
      const val = Number(bareRupeeMatch[1]);
      if (val >= 1000 && val <= 50000000) return val;
    }
  }

  return null;
}

function parseExplicitBudget(text = '', currentBudget = 0, fallbackHistoryTexts = []) {
  const latestExplicit = parseSingleExplicitBudget(text);
  if (latestExplicit !== null) return latestExplicit;

  const uiVal = Number(currentBudget);
  if (Number.isFinite(uiVal) && uiVal >= 500 && uiVal <= 50000000) {
    return Math.round(uiVal);
  }

  if (Array.isArray(fallbackHistoryTexts)) {
    for (let i = fallbackHistoryTexts.length - 1; i >= 0; i -= 1) {
      const histVal = parseSingleExplicitBudget(fallbackHistoryTexts[i]);
      if (histVal !== null) return histVal;
    }
  }
  return null;
}

const QTY_TOKEN = '(\\d+(?:\\.\\d+)?|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|one|two|three|four|five|six|seven|eight|nine|ten)';

/**
 * Extracts deterministic labor, material line items, unit counts, delivery charges & no-extras flags
 * while preserving unspecified fields from prevState across follow-up turns (e.g. "Ab 3 din ka?").
 */
function parseStructuredQuoteInputs(text = '', prevState = null) {
  const raw = String(text || '').replace(/,/g, '').trim();
  const base = prevState && typeof prevState === 'object' ? prevState : {};

  let days = base.days || null;
  let dailyRate = base.dailyRate || 0;
  let helperRate = base.helperRate || 0;
  let materials = Array.isArray(base.materials) ? base.materials.map((m) => ({ ...m })) : [];
  let deliveryCharge = base.deliveryCharge !== undefined ? base.deliveryCharge : null;
  let deliveryKnown = Boolean(base.deliveryKnown);
  let assumeNoExtras = Boolean(base.assumeNoExtras);
  let taxPercent = Number(base.taxPercent) || 0;
  let discountAmount = Number(base.discountAmount) || 0;

  if (/assume\s+no\s+extras|no\s+extras|कोई\s+अतिरिक्त\s+नहीं/i.test(raw)) {
    assumeNoExtras = true;
  }

  // 1. Parse days ("2 days", "3 din", "तीन दिन", "Ab 3 din ka?")
  const daysMatch = raw.match(new RegExp(`${QTY_TOKEN}\\s*(?:days?|din|दिन)\\b`, 'i'));
  if (daysMatch) {
    const dVal = parseNumberToken(daysMatch[1]);
    if (dVal && dVal > 0 && dVal <= 365) days = dVal;
  }

  // 2. Parse helper rate ("helper ₹500/day", "हेल्पर 500")
  const helperMatch =
    raw.match(/\b(?:helper|helpers|हेल्पर)\s*(?:at|@|rate|is|:|=)?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/i) ||
    raw.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(?:day|din|दिन))?\s*(?:for\s*)?(?:helper|हेल्पर)\b/i);
  if (helperMatch) {
    const hr = Number(helperMatch[1]);
    if (Number.isFinite(hr) && hr >= 0) helperRate = roundMoney(hr);
  }

  // 3. Parse primary karigar daily rate ("₹900/day", "2 days at ₹900/day", excluding helper already matched)
  const textWithoutHelper = raw
    .replace(/\b(?:helper|helpers|हेल्पर)\s*(?:at|@|rate|is|:|=)?\s*(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?(?:\s*\/\s*(?:day|din|दिन))?/gi, ' ')
    .replace(/(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?\s*(?:\/\s*(?:day|din|दिन))?\s*(?:for\s*)?(?:helper|हेल्पर)\b/gi, ' ');

  const dailyRateMatch =
    textWithoutHelper.match(/(?:carpenter|mason|plumber|electrician|painter|karigar|कारीगर|बढ़ई|मिस्त्री)?\s*(?:at|@)?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(?:\/\s*(?:day|din|दिन)|per\s+day|प्रति\s*दिन)/i) ||
    textWithoutHelper.match(/\b(?:days?|din|दिन)\s*(?:at|@)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/i);
  if (dailyRateMatch) {
    const dr = Number(dailyRateMatch[1]);
    if (Number.isFinite(dr) && dr > 0) dailyRate = roundMoney(dr);
  }

  // Also detect formula pattern "(850 + 500) x 2 + 3100" (including trailing material sum!)
  const comboFormula = raw.match(/\(?\s*(?:₹|rs\.?)?\s*(\d+)\s*\+\s*(?:₹|rs\.?)?\s*(\d+)\s*\)?\s*[x×*]\s*(\d+)(?:\s*\+\s*(?:₹|rs\.?)?\s*(\d+))?/i);
  if (comboFormula) {
    dailyRate = Number(comboFormula[1]) || dailyRate;
    helperRate = Number(comboFormula[2]) || helperRate;
    days = Number(comboFormula[3]) || days;
    if (comboFormula[4]) {
      const matLump = roundWholeRupee(Number(comboFormula[4]));
      if (matLump > 0) {
        materials.push({
          id: 'item_formula_material',
          name: 'निर्धारित सामग्री पैकेज',
          qty: 1,
          unitRate: matLump,
          unit: 'लॉट',
          amount: matLump,
        });
      }
    }
  }

  // 4. Parse explicit material/package/plate line items ("2 plywood sheets at ₹2,450 each", "1 bathroom package at ₹4,200", "2 प्लाई शीट ₹2450 प्रति शीट")
  const extractedItems = [];
  const itemPattern1 = new RegExp(
    `${QTY_TOKEN}\\s+([a-zA-Z\\u0900-\\u097F][a-zA-Z\\u0900-\\u097F\\s-]{1,36}?)\\s+(?:(?:at|@|of|costing)\\s*(?:₹|rs\\.?|inr)?\\s*|(?:की\\s*दर\\s*से|भाव\\s*)?(?:₹|rs\\.?|inr)\\s*)(\\d+(?:\\.\\d+)?)(?:\\s*(?:each|per\\s+[a-zA-Z]+|\\/[a-zA-Z]+|प्रति\\s+[\\u0900-\\u097Fa-zA-Z]+))?`,
    'gi'
  );
  let m;
  while ((m = itemPattern1.exec(raw)) !== null) {
    const q = parseNumberToken(m[1]);
    const label = String(m[2] || '').trim().replace(/\s+/g, ' ');
    const rate = Number(m[3]);
    // Ignore day rates caught accidentally
    if (!q || !label || !Number.isFinite(rate) || rate <= 0) continue;
    if (/^(?:days?|din|दिन|budget|बजट)$/i.test(label)) continue;
    if (/^(?:delivery|transport|भाड़ा|डिलीवरी)/i.test(label)) continue;
    const normId = label.toLowerCase().replace(/s$/, '').replace(/[^a-z0-9\u0900-\u097f]+/g, '_');
    extractedItems.push({
      id: `item_${normId}`,
      name: label,
      qty: q,
      unitRate: roundMoney(rate),
      unit: label.split(' ').pop() || 'unit',
      amount: roundWholeRupee(q * rate),
    });
  }

  // Pattern 2: "catering at ₹450 x 100 plates" or "₹450 × 100 plates"
  const itemPattern2 = /(?:([a-zA-Z\u0900-\u097F]{3,24})\s+(?:at|@)\s*)?(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*([a-zA-Z\u0900-\u097F]{2,20})?/gi;
  while ((m = itemPattern2.exec(raw)) !== null) {
    const label = String(m[1] || m[4] || 'आइटम').trim();
    const rate = Number(m[2]);
    const q = Number(m[3]);
    if (q > 0 && rate > 0) {
      const normId2 = label.toLowerCase().replace(/s$/, '').replace(/[^a-z0-9\u0900-\u097f]+/g, '_');
      extractedItems.push({
        id: `item_${normId2}`,
        name: m[1] ? `${m[1]} (${m[4] || 'unit'})` : label,
        qty: q,
        unitRate: roundMoney(rate),
        unit: m[4] || 'unit',
        amount: roundWholeRupee(q * rate),
      });
    }
  }

  if (extractedItems.length > 0) {
    // Merge/replace by item id while preserving previously mentioned items not contradicted
    const map = new Map(materials.map((it) => [it.id, it]));
    for (const ex of extractedItems) {
      map.set(ex.id, ex);
    }
    materials = Array.from(map.values());
  }

  // 5. Parse explicit delivery / transport charge ("delivery ₹300", "transport charge 450")
  const delivMatch = raw.match(/\b(?:delivery|transport|freight|shipping|डिलीवरी|भाड़ा)\s*(?:charge|charges|fee)?\s*(?:is|of|at|:|=)?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\b/i);
  if (delivMatch) {
    deliveryCharge = roundWholeRupee(Number(delivMatch[1]));
    deliveryKnown = true;
  } else if (/\b(?:free\s+delivery|zero\s+delivery|मुफ्त\s+डिलीवरी)\b/i.test(raw)) {
    deliveryCharge = 0;
    deliveryKnown = true;
  }

  const taxMatch = raw.match(/\b(?:gst|tax)\s*(?:is|at|@|:|=)?\s*(\d+(?:\.\d+)?)\s*%/i);
  if (taxMatch) {
    taxPercent = Math.max(0, Math.min(28, Number(taxMatch[1])));
  }

  const discMatch = raw.match(/\b(?:discount|छूट)\s*(?:of|is|:|=)?\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/i);
  if (discMatch) {
    discountAmount = Math.max(0, roundWholeRupee(Number(discMatch[1])));
  }

  const nextRevision = (Number(base.revision) || 0) + 1;
  const budget = parseExplicitBudget(raw, base.budget || 0, []);

  return {
    revision: nextRevision,
    budget,
    days,
    dailyRate,
    helperRate,
    materials,
    deliveryCharge: deliveryCharge !== null ? deliveryCharge : 0,
    deliveryKnown,
    assumeNoExtras,
    taxPercent,
    discountAmount,
    hasExplicitSpec: Boolean(days || dailyRate || helperRate || materials.length > 0 || deliveryKnown),
  };
}

/**
 * Computes authoritative totals cleanly from structured QuoteDraftState.
 */
function calculateDeterministicQuote(state = {}) {
  const days = Number(state.days) || 0;
  const dailyRate = Number(state.dailyRate) || 0;
  const helperRate = Number(state.helperRate) || 0;
  const materials = Array.isArray(state.materials) ? state.materials : [];
  const deliveryCharge = state.deliveryKnown ? Math.max(0, roundWholeRupee(state.deliveryCharge)) : 0;
  const discountAmount = Math.max(0, roundWholeRupee(state.discountAmount || 0));
  const taxPercent = Math.max(0, Number(state.taxPercent || 0));
  const budget = state.budget && Number(state.budget) > 0 ? roundWholeRupee(state.budget) : null;

  const effDays = days > 0 ? days : (dailyRate > 0 || helperRate > 0 ? 1 : 0);
  const carpenterTotal = roundWholeRupee(effDays * dailyRate);
  const helperTotal = roundWholeRupee(effDays * helperRate);
  const laborTotal = carpenterTotal + helperTotal;

  const computedItems = materials.map((it) => {
    const qty = Math.max(0, Number(it.qty) || 0);
    const unitRate = Math.max(0, Number(it.unitRate) || 0);
    return {
      ...it,
      qty,
      unitRate,
      amount: roundWholeRupee(qty * unitRate),
    };
  });
  const materialTotal = computedItems.reduce((s, it) => s + it.amount, 0);

  const subtotal = laborTotal + materialTotal;
  const taxAmount = taxPercent > 0 ? roundWholeRupee((subtotal * taxPercent) / 100) : 0;
  const grandTotal = Math.max(0, subtotal + deliveryCharge + taxAmount - discountAmount);
  const remainingBudget = budget !== null ? budget - grandTotal : null;
  const isOverBudget = budget !== null && grandTotal > budget;

  const pendingCharges = [];
  if (!state.assumeNoExtras) {
    if (!state.deliveryKnown) pendingCharges.push('डिलीवरी/ट्रांसपोर्ट शुल्क');
    if (taxPercent <= 0) pendingCharges.push('लागू टैक्स (GST यदि लागू हो)');
  }

  return {
    revision: Number(state.revision) || 1,
    isProvisional: true,
    budget,
    days: effDays,
    dailyRate,
    helperRate,
    carpenterTotal,
    helperTotal,
    laborTotal,
    materials: computedItems,
    materialTotal,
    deliveryCharge,
    deliveryKnown: Boolean(state.deliveryKnown),
    taxPercent,
    taxAmount,
    discountAmount,
    subtotal,
    grandTotal,
    remainingBudget,
    isOverBudget,
    overBudgetBy: isOverBudget ? grandTotal - budget : 0,
    assumeNoExtras: Boolean(state.assumeNoExtras),
    pendingCharges,
    pendingChargesLabelHi:
      pendingCharges.length > 0
        ? `उपरोक्त उप-कुल (Subtotal) के अलावा ${pendingCharges.join(' व ')} वास्तविक अनुसार अलग रहेंगे।`
        : 'कोई छिपा हुआ अतिरिक्त शुल्क शामिल नहीं है।',
  };
}

/**
 * Unified unit-rate booking calculator shared by BookingModal & backend /api/bookings.
 * Never invents missing contractor rates or universal 150 defaults.
 */
function calculateUnitBookingTotal({
  qty = 1,
  unitRate = null,
  helperRate = null,
  isDailyLike = false,
  includeHelper = false,
  materialTotal = 0,
  deliveryCharge = 0,
  taxAmount = 0,
}) {
  const safeQty = Number(qty);
  const validQty = Number.isFinite(safeQty) && safeQty > 0 ? safeQty : 0;
  const masterRate = unitRate !== null && unitRate !== undefined ? Number(unitRate) : 0;
  const helperUnit = helperRate !== null && helperRate !== undefined ? Number(helperRate) : 0;
  const mat = Math.max(0, roundWholeRupee(materialTotal));
  const deliv = Math.max(0, roundWholeRupee(deliveryCharge));
  const tax = Math.max(0, roundWholeRupee(taxAmount));

  if (!Number.isFinite(masterRate) || masterRate <= 0) {
    return {
      rateMissing: true,
      priceDisplayHi: 'भाव पूछें (Ask for quote)',
      laborTotal: 0,
      materialTotal: mat,
      deliveryCharge: deliv,
      taxAmount: tax,
      grandTotal: mat + deliv + tax,
      isProvisional: true,
    };
  }

  const effectiveDailyAdd = isDailyLike && includeHelper && Number.isFinite(helperUnit) && helperUnit > 0 ? helperUnit : 0;
  const laborTotal = validQty > 0 ? roundWholeRupee(validQty * (masterRate + effectiveDailyAdd)) : 0;
  const grandTotal = laborTotal + mat + deliv + tax;

  return {
    rateMissing: false,
    priceDisplayHi: `₹${grandTotal.toLocaleString('en-IN')}`,
    laborTotal,
    materialTotal: mat,
    deliveryCharge: deliv,
    taxAmount: tax,
    grandTotal,
    isProvisional: true,
  };
}

module.exports = {
  WORD_NUM_MAP,
  roundMoney,
  roundWholeRupee,
  stripRateTokensForBudget,
  parseSingleExplicitBudget,
  parseExplicitBudget,
  parseStructuredQuoteInputs,
  calculateDeterministicQuote,
  calculateUnitBookingTotal,
};
