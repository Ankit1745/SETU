const SYNONYM_GROUPS = [
  ['plumber', 'प्लंबर', 'plambar', 'plamber', 'plumbing', 'nal', 'नल', 'pipe', 'पाइप', 'tap', 'टपक', 'leak', 'leakage', 'लीकेज', 'पानी', 'sanitary', 'सैनिटरी', 'geyser', 'गीजर'],
  ['electrician', 'इलेक्ट्रीशियन', 'बिजली', 'bijli', 'wiring', 'वायरिंग', 'wire', 'mcb', 'switch', 'fan', 'पंखा', 'inverter', 'इन्वर्टर', 'light', 'लाइट'],
  ['carpenter', 'बढ़ई', 'badhai', 'carpentry', 'wood', 'लकड़ी', 'furniture', 'फर्नीचर', 'door', 'दरवाजा', 'दरवाज़ा', 'chaukhat', 'चौखट', 'bed', 'बेड', 'almirah', 'अलमारी', 'wardrobe', 'kitchen', 'किचन', 'modular', 'मॉड्यूलर', 'ply', 'प्लाई', 'plywood'],
  ['mason', 'मिस्त्री', 'mistri', 'राजमिस्त्री', 'rajmistri', 'brick', 'ईंट', 'plaster', 'प्लास्टर', 'cement', 'सीमेंट', 'concrete', 'लेंटर', 'house', 'घर', 'मकान', 'construction', 'निर्माण', 'civil', 'सिविल'],
  ['painter', 'पेंटर', 'paint', 'पेंट', 'putty', 'पुट्टी', 'polish', 'पॉलिश', 'whitewash', 'पुताई', 'waterproof', 'वाटरप्रूफ', 'seelan', 'सीलन', 'damp'],
  ['tiling', 'tiles', 'टाइल', 'टाइल्स', 'tyles', 'marble', 'मार्बल', 'granite', 'ग्रेनाइट', 'flooring', 'फर्श', 'stone', 'पत्थर'],
  ['welder', 'वेल्डर', 'iron', 'लोहा', 'steel', 'स्टील', 'gate', 'गेट', 'grill', 'ग्रिल', 'railing', 'रेलिंग', 'fabrication', 'फैब्रिकेशन', 'shutter', 'शटर', 'shed', 'शेड'],
  ['ac_repair', 'ac', 'एसी', 'air conditioner', 'cooling', 'कूलिंग', 'fridge', 'फ्रिज', 'refrigerator'],
  ['false_ceiling', 'ceiling', 'सीलिंग', 'pop', 'पीओपी', 'gypsum', 'जिप्सम', 'pvc'],
  ['turnkey', 'टर्नकी', 'a-to-z', 'a to z', 'contractor', 'ठेकेदार', 'thekedar', 'villa', 'duplex', 'पूरा घर', 'पक्का मकान'],
  ['solar', 'सोलर', 'panel', 'पैनल', 'battery', 'बैटरी'],
  ['gardening', 'mali', 'माली', 'lawn', 'लॉन', 'irrigation', 'सिंचाई', 'agri', 'कृषि'],
  ['wedding', 'शादी', 'event', 'इवेंट', 'tent', 'टेंट', 'catering', 'कैटरिंग', 'decor', 'सजावट'],
  ['assessment', 'audit', 'ऑडिट', 'assessor', 'असेसर', 'survey', 'सर्वे', 'inspection', 'निरीक्षण', 'tpi', 'quality'],
];

const PHONETIC_TYPO_MAP = [
  [/\bpl[aeu]mb[ae]r\b/gi, 'plumber'],
  [/\bcarpent[eo]r\b|\bcarp[ae]nt[ae]r\b|\bkarigar\b/gi, 'carpenter'],
  [/\bmistr[ey]\b/gi, 'mason'],
  [/\belectri[cs]h?[ia]+n\b|\bbijali\b/gi, 'electrician'],
  [/\bt[iy]l[e]?s?\b/gi, 'tiles'],
  [/\bse[e]?ment\b|\bsiment\b/gi, 'cement'],
  [/\bp[ea]int[ae]r\b/gi, 'painter'],
  [/\bthek[ae]da?r\b/gi, 'contractor'],
  [/\bna[al]{1,2}\b|\bnaal\b/gi, 'nal'],
  [/\ble[ae]k[ae]ge\b|\blik[ae]ge\b/gi, 'leakage'],
  [/\bbadh[ae][iy]\b/gi, 'badhai'],
  [/\bsan[ie]t[ae]ry\b/gi, 'sanitary'],
  [/\bweld[ae]r\b/gi, 'welder'],
  [/\bfabrica[st]ion\b/gi, 'fabrication'],
];

function normalizeSearchQuery(raw = '') {
  let text = String(raw || '').trim().toLowerCase();
  if (!text) return '';
  for (const [pattern, replacement] of PHONETIC_TYPO_MAP) {
    text = text.replace(pattern, replacement);
  }
  // Preserve Unicode combining marks (\p{M}) so Devanagari matras stay intact instead of splitting Hindi words!
  return text.replace(/[^\p{L}\p{M}\p{N}\s.+-]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function expandSearchTokens(raw = '') {
  const normalized = normalizeSearchQuery(raw);
  if (!normalized) return [];
  const rawTokens = normalized.split(' ').filter((t) => t.length >= 2);
  const expanded = new Set(rawTokens);

  for (const token of rawTokens) {
    for (const group of SYNONYM_GROUPS) {
      const hit = group.some(
        (term) =>
          term === token ||
          (token.length >= 3 && (term.includes(token) || token.includes(term)))
      );
      if (hit) {
        group.forEach((term) => expanded.add(term));
      }
    }
  }
  return Array.from(expanded);
}

function buildSearchableText(fields = []) {
  return normalizeSearchQuery(
    fields
      .flatMap((f) => (Array.isArray(f) ? f : [f]))
      .filter(Boolean)
      .join(' ')
  );
}

function scoreSearchMatch(query = '', fields = []) {
  const normalizedQuery = normalizeSearchQuery(query);
  if (!normalizedQuery) return 1;
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const expanded = expandSearchTokens(query);
  const haystack = buildSearchableText(fields);
  if (!haystack) return 0;

  let score = 0;
  if (haystack.includes(normalizedQuery)) score += 60;
  for (const tk of tokens) {
    if (haystack.includes(tk)) score += 25;
  }
  for (const syn of expanded) {
    if (haystack.includes(syn)) score += 8;
  }
  return score;
}

module.exports = {
  SYNONYM_GROUPS,
  normalizeSearchQuery,
  expandSearchTokens,
  buildSearchableText,
  scoreSearchMatch,
};
