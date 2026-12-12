const skillCatalog = require('../shared/indiaSkillCatalog.json');
const projectCatalog = require('../shared/indiaProjectCatalog.json');
const supplyCatalog = require('../shared/indiaSupplyCatalog.json');

const CITY_LOOKUP = [
  { rx: /\b(?:bhopal|भोपाल)\b/i, city: 'भोपाल', en: 'Bhopal' },
  { rx: /\b(?:indore|इंदौर)\b/i, city: 'इंदौर', en: 'Indore' },
  { rx: /\b(?:jaipur|जयपुर)\b/i, city: 'जयपुर', en: 'Jaipur' },
  { rx: /\b(?:lucknow|लखनऊ)\b/i, city: 'लखनऊ', en: 'Lucknow' },
  { rx: /\b(?:delhi|ncr|दिल्ली)\b/i, city: 'दिल्ली', en: 'Delhi' },
  { rx: /\b(?:mumbai|मुंबई)\b/i, city: 'मुंबई', en: 'Mumbai' },
  { rx: /\b(?:pune|पुणे)\b/i, city: 'पुणे', en: 'Pune' },
];

const LOCALITY_LOOKUP = [
  { rx: /kolar(?:\s*road)?|कोलार/i, hi: 'कोलार रोड', en: 'Kolar Road' },
  { rx: /mp\s*nagar|एमपी\s*नगर/i, hi: 'एमपी नगर', en: 'MP Nagar' },
  { rx: /arera|अरेरा/i, hi: 'अरेरा कॉलोनी', en: 'Arera Colony' },
  { rx: /shahpura|शाहपुरा/i, hi: 'शाहपुरा', en: 'Shahpura' },
  { rx: /hoshangabad|होशंगाबाद/i, hi: 'होशंगाबाद रोड', en: 'Hoshangabad Road' },
  { rx: /govindpura|गोविंदपुरा/i, hi: 'गोविंदपुरा', en: 'Govindpura' },
  { rx: /ayodhya|अयोध्या/i, hi: 'अयोध्या बायपास', en: 'Ayodhya Bypass' },
  { rx: /vijay\s*nagar|विजय\s*नगर/i, hi: 'विजय नगर', en: 'Vijay Nagar' },
];

const KEYWORD_TO_SKILL_ID = [
  { rx: /plumb|nal|pipe|bathroom|प्लंबर|नल|पाइप|टॉयलेट/i, subId: 'plumber', mainId: 'construction_home' },
  { rx: /carpent|furniture|badhai|wardrobe|door|बढ़ई|फर्नीचर|अलमारी|दरवाजा/i, subId: 'carpenter', mainId: 'construction_home' },
  { rx: /electr|wiring|switch|bijli|मसीबी|वायरिंग|बिजली|इलेक्ट्रीशियन/i, subId: 'electrician', mainId: 'construction_home' },
  { rx: /paint|putty|polish|पेंट|पुट्टी|पॉलिश/i, subId: 'painter', mainId: 'construction_home' },
  { rx: /tile|marble|granite|floor|टाइल|मार्बल|फ्लोरिंग/i, subId: 'tiling_marble', mainId: 'construction_home' },
  { rx: /mason|rajmistri|chinai|plaster|मिस्त्री|राजमिस्त्री|चिनाई/i, subId: 'rajmistri', mainId: 'construction_home' },
  { rx: /\bac\b|cooling|fridge|repair|एसी|मरम्मत/i, subId: 'ac_tech', mainId: 'repair_appliances' },
  { rx: /waterproof|seepage|सीपेज|वॉटरप्रूफिंग/i, subId: 'waterproofing', mainId: 'construction_home' },
  { rx: /weld|grill|gate|fabrication|वेल्डिंग|ग्रिल|गेट/i, subId: 'welding_fab', mainId: 'construction_home' },
  { rx: /ceiling|pop|gypsum|सीलिंग|पीओपी/i, subId: 'false_ceiling', mainId: 'construction_home' },
  { rx: /solar|सोलर/i, subId: 'solar_installer', mainId: 'construction_home' },
  { rx: /cctv|camera|network|कैमरा/i, subId: 'cctv_security', mainId: 'it_digital' },
  { rx: /tent|event|wedding|cater|टेंट|शादी|इवेंट/i, subId: 'wedding_tent', mainId: 'events_hospitality' },
];

function findCatalogSkillMatch(text = '') {
  const lower = String(text || '').toLowerCase();
  const groups = Array.isArray(skillCatalog.groups) ? skillCatalog.groups : [];
  for (const g of groups) {
    for (const sub of g.subcategories || []) {
      const hay = `${sub.id} ${sub.nameEn || ''} ${sub.nameHi || ''}`.toLowerCase();
      if (lower.includes(String(sub.nameEn || '').toLowerCase()) && sub.nameEn) {
        return { mainId: g.id, subId: sub.id, label: sub.nameEn, labelHi: sub.nameHi };
      }
      if (sub.nameHi && text.includes(sub.nameHi)) {
        return { mainId: g.id, subId: sub.id, label: sub.nameEn, labelHi: sub.nameHi };
      }
      if (hay && lower.split(/\s+/).some((w) => w.length >= 4 && hay.includes(w))) {
        return { mainId: g.id, subId: sub.id, label: sub.nameEn, labelHi: sub.nameHi };
      }
    }
  }
  for (const rule of KEYWORD_TO_SKILL_ID) {
    if (rule.rx.test(lower)) {
      for (const g of groups) {
        for (const sub of g.subcategories || []) {
          if (sub.id.includes(rule.subId) || String(sub.nameEn || '').toLowerCase().includes(rule.subId.replace('_', ' '))) {
            return { mainId: g.id, subId: sub.id, label: sub.nameEn, labelHi: sub.nameHi };
          }
        }
      }
    }
  }
  const firstG = groups[0] || { id: 'construction_home', subcategories: [] };
  const firstSub = firstG.subcategories?.[0] || { id: 'masonry_civil', nameEn: 'Mason', nameHi: 'राजमिस्त्री' };
  return { mainId: firstG.id, subId: firstSub.id, label: firstSub.nameEn, labelHi: firstSub.nameHi };
}

function findTurnkeyMatch(text = '') {
  const lower = String(text || '').toLowerCase();
  const groups = Array.isArray(projectCatalog.groups) ? projectCatalog.groups : [];
  for (const g of groups) {
    for (const sub of g.subcategories || []) {
      const nameEn = String(sub.nameEn || '').toLowerCase();
      if ((nameEn && lower.includes(nameEn)) || (sub.nameHi && text.includes(sub.nameHi))) {
        return { mainId: g.id, subId: sub.id, label: sub.nameEn, labelHi: sub.nameHi };
      }
    }
  }
  const firstG = groups[0] || { id: 'turnkey_building', subcategories: [] };
  const firstSub = firstG.subcategories?.[0] || { id: 'full_house', nameEn: 'Full House Construction', nameHi: 'संपूर्ण मकान निर्माण' };
  return { mainId: firstG.id, subId: firstSub.id, label: firstSub.nameEn, labelHi: firstSub.nameHi };
}

function findSupplyMatch(text = '') {
  const lower = String(text || '').toLowerCase();
  const groups = Array.isArray(supplyCatalog.groups) ? supplyCatalog.groups : [];
  for (const g of groups) {
    for (const item of g.items || []) {
      if ((item.nameEn && lower.includes(item.nameEn.toLowerCase())) || (item.nameHi && text.includes(item.nameHi))) {
        return { groupId: g.id, categoryId: item.id, label: item.nameEn || item.nameHi };
      }
    }
  }
  const firstG = groups[0] || { id: 'civil', items: [] };
  const firstItem = firstG.items?.[0] || { id: 'cement_sand', nameEn: 'Cement & Sand' };
  return { groupId: firstG.id, categoryId: firstItem.id, label: firstItem.nameEn || firstItem.nameHi };
}

function findMultipleCatalogSkillMatches(text = '') {
  const lower = String(text || '').toLowerCase();
  const groups = Array.isArray(skillCatalog.groups) ? skillCatalog.groups : [];
  const found = [];
  const seenSub = new Set();

  for (const g of groups) {
    for (const sub of g.subcategories || []) {
      const nameEn = String(sub.nameEn || '').toLowerCase();
      const nameHi = String(sub.nameHi || '');
      if ((nameEn && nameEn.length >= 3 && lower.includes(nameEn)) || (nameHi && text.includes(nameHi))) {
        if (!seenSub.has(sub.id)) {
          seenSub.add(sub.id);
          found.push({ mainId: g.id, subId: sub.id, label: sub.nameEn, labelHi: sub.nameHi });
        }
      }
    }
  }
  for (const rule of KEYWORD_TO_SKILL_ID) {
    if (rule.rx.test(lower)) {
      for (const g of groups) {
        for (const sub of g.subcategories || []) {
          if (sub.id.includes(rule.subId) || String(sub.nameEn || '').toLowerCase().includes(rule.subId.replace('_', ' '))) {
            if (!seenSub.has(sub.id)) {
              seenSub.add(sub.id);
              found.push({ mainId: g.id, subId: sub.id, label: sub.nameEn, labelHi: sub.nameHi });
            }
            break;
          }
        }
      }
    }
  }
  return found.slice(0, 8);
}

function extractFormFieldsDeterministic(transcript = '', partnerTier = 'SKILLED_WORKER', language = 'hi') {
  const raw = String(transcript || '').trim();
  const phoneMatch = raw.match(/(?:\+?91[\s-]?)?([6-9]\d{9})\b/);
  const phone = phoneMatch ? phoneMatch[1] : '';

  const pinMatch = raw.match(/\b([1-9]\d{5})\b/);
  const pinCode = pinMatch ? pinMatch[1] : '';

  const expMatch = raw.match(/(\d{1,2})\s*(?:saal|sal|year|years|yr|yrs|साल|वर्ष)/i);
  const experienceYears = expMatch ? expMatch[1] : '';

  const rateMatch = raw.match(/(?:rate|charge|dihadi|fees|budget|बजट|दर|रेट|रुपए|rupay|rs\.?|₹)\s*[:=-]?\s*₹?\s*(\d{2,7})/i)
    || raw.match(/(\d{2,6})\s*(?:rupay|rupees|rs|₹|रुपए|रुपये)/i);
  const amount = rateMatch ? rateMatch[1] : '';

  const helperMatch = raw.match(/(?:helper|सहयोगी|लेबर)\s*(?:rate|charge|रुपए|₹)?\s*[:=-]?\s*₹?\s*(\d{2,5})/i);
  const helperRate = helperMatch ? helperMatch[1] : '';

  const teamMatch = raw.match(/(\d{1,3})\s*(?:karigar|worker|members|team|लोग|मिस्त्री|कारीगर|टीम)/i);
  const teamSize = teamMatch ? teamMatch[1] : '';

  const upiMatch = raw.match(/\b([a-zA-Z0-9.\-_]{2,40}@[a-zA-Z]{2,20})\b/);
  const upiId = upiMatch ? upiMatch[1] : '';

  const gstMatch = raw.match(/\b(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/i);
  const gstin = gstMatch ? gstMatch[1].toUpperCase() : '';

  let unit = 'day';
  if (/sq\.?\s*ft|sqft|वर्ग\s*फुट|per\s*ft/i.test(raw)) unit = 'sqft';
  else if (/point|पॉइंट/i.test(raw)) unit = 'point';
  else if (/visit|विजिट/i.test(raw)) unit = 'visit';
  else if (/lumpsum|theka|ठेका|package|पैकेज/i.test(raw)) unit = 'lumpsum';

  let city = '';
  for (const c of CITY_LOOKUP) {
    if (c.rx.test(raw)) {
      city = language === 'en' || language === 'hinglish' ? c.en : c.city;
      break;
    }
  }
  let locality = '';
  for (const loc of LOCALITY_LOOKUP) {
    if (loc.rx.test(raw)) {
      locality = language === 'en' || language === 'hinglish' ? loc.en : loc.hi;
      break;
    }
  }
  const address = [locality, city].filter(Boolean).join(', ');

  let name = '';
  const namePatterns = [
    /(?:mera naam|my name is|name is|main|i am|मेरा नाम)\s+([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+){0,2})/i,
    /(?:shop|store|dukaan|agency|company|firm)\s+(?:ka naam|name is|is)?\s*([a-zA-Z0-9\u0900-\u097F&\s]{3,40})/i,
  ];
  for (const rx of namePatterns) {
    const m = raw.match(rx);
    if (m && m[1]) {
      name = m[1]
        .replace(/\b(?:hai|hoon|hu|from|se|in|me|हूँ|है)\b.*$/i, '')
        .trim();
      if (name.length >= 2) break;
    }
  }

  let detectedTier = partnerTier;
  if (/thekedar|turnkey|contractor|ठेकेदार|बिल्डर|full\s*house/i.test(raw)) detectedTier = 'TURNKEY_CONTRACTOR';
  else if (/shop|store|dukaan|supplier|hardware|cement|सप्लायर|दुकान|स्टोर/i.test(raw)) detectedTier = 'SUPPLIER';

  const multiSkills = findMultipleCatalogSkillMatches(raw);
  const skill = multiSkills[0] || findCatalogSkillMatch(raw);
  const turnkey = findTurnkeyMatch(raw);
  const supply = findSupplyMatch(raw);

  return {
    name,
    phone,
    pinCode,
    city,
    locality,
    address,
    experienceYears,
    rate: amount,
    helperRate,
    teamSize,
    upiId,
    gstin,
    partnerTier: detectedTier,
    quickServiceEnabled: /quick|urgent|15\s*m|emergency|तुरंत|इमरजेंसी/i.test(raw) || Boolean(amount),
    budget: amount,
    rateUnit: unit,
    mainCategoryId: detectedTier === 'TURNKEY_CONTRACTOR' ? turnkey.mainId : skill.mainId,
    subCategoryId: detectedTier === 'TURNKEY_CONTRACTOR' ? turnkey.subId : skill.subId,
    categoryLabel: detectedTier === 'TURNKEY_CONTRACTOR' ? turnkey.label : skill.label,
    services: multiSkills.length > 0 ? multiSkills : [skill],
    supplyGroupId: supply.groupId,
    supplyCategoryId: supply.categoryId,
    description: raw,
    title: raw.length > 8 ? raw.slice(0, 80) : `${skill.label} Work`,
  };
}

async function parseVoiceOrTextForm({
  transcript = '',
  formType = 'onboarding',
  language = 'hi',
  partnerTier = 'SKILLED_WORKER',
  fetchGeminiJsonWithCascade,
  apiKey,
}) {
  const det = extractFormFieldsDeterministic(transcript, partnerTier, language);
  if (!transcript || transcript.trim().length < 4) {
    return { success: true, source: 'deterministic', fields: det };
  }

  if (typeof fetchGeminiJsonWithCascade === 'function' && apiKey) {
    const prompt = `Extract structured Indian service marketplace form fields from the user transcript.
Transcript: "${String(transcript).slice(0, 800)}"
Form type: ${formType}, Tier: ${partnerTier}, Language: ${language}.
Return STRICT RFC-8259 JSON with keys:
{
  "name": string (person or shop/company name, "" if unknown),
  "phone": string (10-digit Indian mobile starting 6-9, "" if absent),
  "city": string (any Indian city e.g. "Bhopal", "Indore", "Delhi"),
  "locality": string,
  "pinCode": string (6-digit PIN code if mentioned, else ""),
  "experienceYears": string (digits only),
  "rate": string (digits only, rate or budget),
  "helperRate": string (digits only, "" if unmentioned),
  "rateUnit": "day" | "sqft" | "point" | "visit" | "lumpsum",
  "teamSize": string (digits only),
  "upiId": string,
  "gstin": string,
  "partnerTier": "SKILLED_WORKER" | "TURNKEY_CONTRACTOR" | "SUPPLIER",
  "title": string (short project/job title if post_job),
  "tradeKeyword": string (primary service keyword),
  "tradeKeywords": string[] (array of ALL services mentioned e.g. ["plumber", "electrician", "ac repair"]),
  "description": string (clean bio / work summary)
}`;
    try {
      const llm = await fetchGeminiJsonWithCascade({
        apiKey,
        parts: [{ text: prompt }],
        timeoutMs: 8500,
        label: 'VoiceFormParser',
      });
      if (llm?.ok && llm.parsed && typeof llm.parsed === 'object') {
        const p = llm.parsed;
        const resolvedTier = ['SKILLED_WORKER', 'TURNKEY_CONTRACTOR', 'SUPPLIER'].includes(p.partnerTier)
          ? p.partnerTier
          : det.partnerTier || partnerTier;
        const kwText = [p.tradeKeyword || '', ...(Array.isArray(p.tradeKeywords) ? p.tradeKeywords : []), transcript].join(' ');
        const multiSkills = findMultipleCatalogSkillMatches(kwText);
        const skill = multiSkills[0] || findCatalogSkillMatch(kwText);
        const turnkey = findTurnkeyMatch(kwText);
        const supply = findSupplyMatch(kwText);
        const merged = {
          name: String(p.name || det.name || '').trim(),
          phone: /^[6-9]\d{9}$/.test(String(p.phone || '').replace(/\D/g, '').slice(-10))
            ? String(p.phone).replace(/\D/g, '').slice(-10)
            : det.phone,
          pinCode: /^\d{6}$/.test(String(p.pinCode || '').replace(/\D/g, '')) ? String(p.pinCode).replace(/\D/g, '') : det.pinCode,
          city: String(p.city || det.city || '').trim(),
          locality: String(p.locality || det.locality || '').trim(),
          address: [p.locality || det.locality, p.city || det.city].filter(Boolean).join(', '),
          experienceYears: String(p.experienceYears || det.experienceYears || '').replace(/\D/g, ''),
          rate: String(p.rate || det.rate || '').replace(/\D/g, ''),
          helperRate: String(p.helperRate || det.helperRate || '').replace(/\D/g, ''),
          teamSize: String(p.teamSize || det.teamSize || '').replace(/\D/g, ''),
          upiId: String(p.upiId || det.upiId || '').trim(),
          gstin: String(p.gstin || det.gstin || '').trim(),
          partnerTier: resolvedTier,
          quickServiceEnabled: det.quickServiceEnabled,
          budget: String(p.rate || det.budget || '').replace(/\D/g, ''),
          rateUnit: p.rateUnit || det.rateUnit,
          mainCategoryId: resolvedTier === 'TURNKEY_CONTRACTOR' ? turnkey.mainId : skill.mainId,
          subCategoryId: resolvedTier === 'TURNKEY_CONTRACTOR' ? turnkey.subId : skill.subId,
          categoryLabel: resolvedTier === 'TURNKEY_CONTRACTOR' ? turnkey.label : skill.label,
          services: multiSkills.length > 0 ? multiSkills : [skill],
          supplyGroupId: supply.groupId,
          supplyCategoryId: supply.categoryId,
          title: String(p.title || det.title || '').trim(),
          description: String(p.description || det.description || transcript).trim(),
        };
        return { success: true, source: 'ai+deterministic', fields: merged };
      }
    } catch {
      // fall through cleanly
    }
  }

  return { success: true, source: 'deterministic', fields: det };
}

const {
  VALID_ITEM_TYPES,
  normalizeHexColor,
  inferDetectedSpaceFromPrompt,
  computeSpaceClearances,
  lockItemsInsideBounds,
  buildAdaptiveSceneAndSteps,
} = require('./studioSceneBuilder');

function buildDefaultSceneItemsAndSteps(mode, detectedSpace, dims, lang, userPrompt = '') {
  return buildAdaptiveSceneAndSteps(mode, detectedSpace, dims, lang, userPrompt);
}

function buildDeterministicStudioBlueprint(params = {}) {
  const mode = params.mode === 'room_interior' ? 'room_interior' : 'plot_to_home';
  const detectedSpace = inferDetectedSpaceFromPrompt(params);
  const widthFt = Math.min(80, Math.max(6, Number(params.widthFt) || (mode === 'plot_to_home' ? 25 : 12)));
  const lengthFt = Math.min(120, Math.max(6, Number(params.lengthFt) || (mode === 'plot_to_home' ? 40 : 12)));
  const floors = mode === 'plot_to_home' ? Math.min(4, Math.max(1, Number(params.floors) || 2)) : 1;
  const frontShops = mode === 'plot_to_home' ? Math.min(4, Math.max(0, Number(params.frontShops) || 0)) : 0;
  const rentalRooms = mode === 'plot_to_home' ? Math.min(6, Math.max(0, Number(params.rentalRooms) || 0)) : 0;
  const hasGarden = mode === 'plot_to_home' ? Boolean(params.hasGarden) : false;
  const hasParking = mode === 'plot_to_home' ? params.hasParking !== false : false;
  const roomType = String(params.roomType || detectedSpace || 'living_room');
  const style = String(params.style || 'Modern Indian');
  const facing = String(params.facing || 'East');
  const city = String(params.city || 'Bhopal');
  const lang = params.language || 'hi';
  const userPrompt = String(params.userPrompt || '').trim();

  const footprintSqFt = Math.round(widthFt * lengthFt);
  const totalBuiltUpSqFt = Math.round(footprintSqFt * floors * 0.85);

  const budgetRate = mode === 'plot_to_home' ? 1420 : 780;
  const standardRate = mode === 'plot_to_home' ? 1680 : 1120;
  const luxuryRate = mode === 'plot_to_home' ? 2150 : 1650;

  const boqTiers = [
    {
      id: 'budget',
      label: lang === 'en' ? 'Economy Spec' : lang === 'hinglish' ? 'Economy Spec' : 'इकॉनमी पैकेज',
      ratePerSqFt: budgetRate,
      totalCost: totalBuiltUpSqFt * budgetRate,
      highlights: mode === 'plot_to_home'
        ? ['Red brick masonry & PPC cement', 'Ceramic floor tiles', 'Standard electrical & UPVC plumbing']
        : ['Commercial BWR ply & 0.8mm laminate', 'Basic LED track lighting', 'Standard matte putty & emulsion'],
    },
    {
      id: 'standard',
      label: lang === 'en' ? 'Standard City Spec' : lang === 'hinglish' ? 'Standard City Spec' : 'स्टैंडर्ड मानक पैकेज',
      ratePerSqFt: standardRate,
      totalCost: totalBuiltUpSqFt * standardRate,
      highlights: mode === 'plot_to_home'
        ? ['RCC M25 frame + Fe550D steel', 'Vitrified 2x4 tiles & Jaquar sanitary', 'Concealed copper wiring & Royale finish']
        : ['Marine BWP 710 plywood & soft-close hinges', 'Warm cove & LED profile lights', 'Modular quartz/granite & custom storage'],
    },
    {
      id: 'luxury',
      label: lang === 'en' ? 'Premium Turnkey' : lang === 'hinglish' ? 'Premium Turnkey' : 'प्रीमियम टर्नकी पैकेज',
      ratePerSqFt: luxuryRate,
      totalCost: totalBuiltUpSqFt * luxuryRate,
      highlights: mode === 'plot_to_home'
        ? ['Architectural elevation + Italian marble lobby', 'False ceiling & smart automation', 'Weatherproof exterior + solar ready roof']
        : ['Acrylic/PU finish cabinetry + fluted wall panels', 'Designer false ceiling + warm ambient scenes', 'Custom woodwork & luxury fittings'],
    },
  ];

  const stdTotal = boqTiers[1].totalCost;
  const { items, buildSteps, spaceCalculation } = buildDefaultSceneItemsAndSteps(
    mode,
    detectedSpace,
    { widthFt, lengthFt, floors, frontShops, rentalRooms, hasGarden, hasParking },
    lang,
    userPrompt
  );

  const totalStepCount = Math.max(1, buildSteps.length);
  const costSteps = buildSteps.map((st, idx) => ({
    phase: idx < Math.ceil(totalStepCount * 0.35) ? 1 : idx < Math.ceil(totalStepCount * 0.72) ? 2 : 3,
    step: st.step,
    label: st.title,
    cumulativeCost: Math.round(stdTotal * ((idx + 1) / totalStepCount)),
  }));

  const standardLakhs = (stdTotal / 100000).toFixed(1);
  const narrationScript = {
    phase1: buildSteps[0]?.voiceLine || '',
    phase2: buildSteps[Math.floor(totalStepCount / 2)]?.voiceLine || buildSteps[1]?.voiceLine || '',
    phase3: buildSteps[totalStepCount - 1]?.voiceLine || '',
    full: buildSteps.map((s) => s.voiceLine).filter(Boolean).join(' '),
  };

  return {
    mode,
    detectedSpace,
    city,
    style,
    facing,
    spaceCalculation,
    photoObservation: userPrompt
      ? (lang === 'en'
          ? `Building ${totalStepCount}-step space-locked ${widthFt}x${lengthFt} ft 3D design for: "${userPrompt}"`
          : lang === 'hinglish'
          ? `Aapki demand "${userPrompt}" ke hisab se ${widthFt}x${lengthFt} ft ka ${totalStepCount}-step space-locked 3D model taiyaar hai.`
          : `आपकी मांग "${userPrompt}" के अनुसार ${widthFt}×${lengthFt} फीट जगह के अंदर ${totalStepCount}-चरण 3D मॉडल तैयार है।`)
      : (lang === 'en'
          ? `${totalStepCount}-step ${widthFt}x${lengthFt} ft ${style} space-locked 3D model ready.`
          : `${widthFt}×${lengthFt} फीट ${style} का ${totalStepCount}-चरण 3D डिज़ाइन तैयार है।`),
    palette: {
      wallHex: '#F8FAFC',
      floorHex: '#E2E8F0',
      accentHex: '#EA580C',
      cabinetHex: '#92400E',
      roofHex: '#94A3B8',
    },
    dimensions: { widthFt, lengthFt, ceilingFt: 10, floors, frontShops, rentalRooms, hasGarden, hasParking, roomType, footprintSqFt, totalBuiltUpSqFt },
    boqTiers,
    buildSteps,
    costSteps,
    sceneItems3D: items,
    narrationScript,
    estimatedBudgetSummary: `${standardLakhs} Lakh`,
    rooms: [{ name: detectedSpace.replace(/_/g, ' '), widthFt, lengthFt }],
  };
}

function parseCleanImageDataUri(rawImg = '') {
  const s = String(rawImg || '').trim();
  if (!s) return null;
  const m = s.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (m && m[2] && m[2].length > 80) {
    return { mimeType: m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase(), cleanBase64: m[2] };
  }
  if (/^[A-Za-z0-9+/=]{100,}$/.test(s)) {
    return { mimeType: 'image/jpeg', cleanBase64: s };
  }
  return null;
}

async function generateStudioBlueprint(params = {}, fetchGeminiJsonWithCascade, apiKey) {
  const base = buildDeterministicStudioBlueprint(params);
  const imgParsed = parseCleanImageDataUri(params.imageBase64);
  const lang = params.language || 'hi';
  const langName = lang === 'en' ? 'simple clear English' : lang === 'hinglish' ? 'simple easy Hinglish' : 'simple spoken Hindi (Devanagari)';

  if (typeof fetchGeminiJsonWithCascade === 'function' && apiKey) {
    const hasPhoto = Boolean(imgParsed);
    const lockDims = Boolean(params.lockDimensions);
    const explicitUserSpace = inferDetectedSpaceFromPrompt({
      userPrompt: params.userPrompt || params.prompt,
      roomType: params.roomType,
      noFallback: true,
    });
    const spaceLockedPromptRule = explicitUserSpace
      ? `CRITICAL RULE 3 (STRICT SPACE MATCH): User explicitly requested "${base.detectedSpace}". Design ONLY furniture and fixtures belonging to "${base.detectedSpace}" — NEVER switch to living_room or add an unrelated sofa/bed unless requested.`
      : '';
    const prompt = hasPhoto
      ? `You are SETU Master Architect & Vision AI.
CRITICAL RULE 1 (STRUCTURE & SPACE LOCK): Look carefully at the attached REAL PHOTO/LIVE CAMERA FRAME! Existing walls, boundary edges, windows, doors, beams, columns, stairs and room perimeter MUST STAY IN STEP 1 WITH "locked": true and NEVER move!
CRITICAL RULE 2 (MEASURE & FIT INSIDE): Target interior dimensions are ${base.dimensions.widthFt}x${base.dimensions.lengthFt} ft${lockDims ? ' (STRICTLY LOCKED by user — calculate all furniture & clear walkways inside these exact bounds!)' : ' (estimate true visible widthFt x lengthFt accurately if room size differs)'}. Never place oversized items past walls; keep >= 2.2 ft walkway clearance.
${spaceLockedPromptRule}
User goal: "${String(params.userPrompt || params.roomType || 'Design and improve this exact visible space step-by-step').slice(0, 320)}"
City: ${base.city}, Language: ${langName}.

Produce a REALISTIC 10-TO-12 STEP Construction & Assembly 3D Blueprint in STRICT RFC-8259 JSON (just like an architectural timelapse: Step 1 locked structure -> Step 2-3 surface prep & flooring -> Step 4-6 structural sub-frames/stairs/mezzanine/pergola/counters -> Step 7-9 main furniture & storage -> Step 10-12 lighting, greens & reveal):
{
  "detectedSpace": "courtyard_aangan" | "loft_studio" | "shop_counter" | "modular_kitchen" | "master_bedroom" | "living_room" | "bathroom_remodel" | "office_study" | "dining_room" | "pooja_mandir" | "plot_to_home",
  "photoObservation": "2 clear sentences in ${langName} describing the exact visible space, locked walls/openings, calculated clear area & upgrade plan",
  "widthFt": number (between 6 and 80),
  "lengthFt": number (between 6 and 120),
  "palette": {
    "wallHex": "#RRGGBB",
    "floorHex": "#RRGGBB",
    "accentHex": "#RRGGBB",
    "cabinetHex": "#RRGGBB"
  },
  "sceneItems3D": [
    {
      "type": "floor"|"wall_back"|"wall_left"|"wall_right"|"window"|"door"|"cabinet_base"|"cabinet_upper"|"glass_shelf"|"counter"|"island"|"wardrobe"|"bed"|"sofa"|"tv_unit"|"dining_table"|"shop_shutter"|"staircase"|"cove_light"|"plant"|"roof_slab"|"column"|"desk"|"pergola"|"water_feature"|"rug"|"railing"|"ac_unit"|"fridge"|"sink_counter"|"planter_box"|"mirror"|"ceiling_frame"|"joist_beam"|"wall_art",
      "label": "short item label",
      "x": number (-widthFt/2 to +widthFt/2, in feet),
      "y": number (0 to 10, base height in feet),
      "z": number (-lengthFt/2 to +lengthFt/2, in feet),
      "w": number (width in feet, >0.2),
      "h": number (height in feet, >0.12),
      "d": number (depth in feet, >0.2),
      "colorHex": "#RRGGBB",
      "locked": boolean (true for existing walls/floor/windows/doors in step 1),
      "step": number (1 to 12)
    }
  ],
  "buildSteps": [
    { "step": 1, "title": "short step title", "instruction": "clear actionable guide in ${langName}", "materials": "key materials", "voiceLine": "1 concise spoken sentence in ${langName}" }
  ],
  "estimatedTotalCostInr": number
}`
      : `You are SETU Lead Architect AI. Customize a realistic 10 to 12 step construction/assembly plan in ${langName}:
Mode: ${base.mode}, Space: ${base.detectedSpace}, City: ${base.city}, Locked Size: ${base.dimensions.widthFt}x${base.dimensions.lengthFt} ft (${base.spaceCalculation?.areaSqFt || ''} sq.ft), Floors: ${base.dimensions.floors}, Shops: ${base.dimensions.frontShops}, Style: ${base.style}.
User prompt: "${String(params.userPrompt || '').slice(0, 260)}"
Return STRICT RFC-8259 JSON with 10 to 12 buildSteps matching real physical construction sequence:
{
  "photoObservation": "1-2 sentences in ${langName} noting exact space calculation & step plan",
  "buildSteps": [
    { "step": 1, "title": string, "instruction": string, "materials": string, "voiceLine": string }
  ]
}`;

    const parts = [{ text: prompt }];
    if (imgParsed) {
      parts.push({ inline_data: { mime_type: imgParsed.mimeType, data: imgParsed.cleanBase64 } });
    }

    try {
      const res = await fetchGeminiJsonWithCascade({
        apiKey,
        parts,
        timeoutMs: hasPhoto ? 22000 : 12000,
        label: hasPhoto ? 'Vision3DBlueprint' : 'StudioBlueprint',
      });

      if (res?.ok && res.parsed && typeof res.parsed === 'object') {
        const p = res.parsed;
        if (p.photoObservation) base.photoObservation = String(p.photoObservation).slice(0, 320);
        if (!explicitUserSpace && p.detectedSpace) {
          base.detectedSpace = String(p.detectedSpace);
        }

        const aiW = Number(p.widthFt);
        const aiL = Number(p.lengthFt);
        if (hasPhoto && !lockDims && Number.isFinite(aiW) && aiW >= 6 && aiW <= 80 && Number.isFinite(aiL) && aiL >= 6 && aiL <= 120) {
          base.dimensions.widthFt = Math.round(aiW);
          base.dimensions.lengthFt = Math.round(aiL);
          base.dimensions.footprintSqFt = Math.round(aiW * aiL);
          base.dimensions.totalBuiltUpSqFt = Math.round(aiW * aiL * (base.dimensions.floors || 1) * 0.85);
          base.spaceCalculation = computeSpaceClearances(base.dimensions.widthFt, base.dimensions.lengthFt);
        }

        if (p.palette && typeof p.palette === 'object') {
          base.palette = {
            wallHex: normalizeHexColor(p.palette.wallHex, base.palette.wallHex),
            floorHex: normalizeHexColor(p.palette.floorHex, base.palette.floorHex),
            accentHex: normalizeHexColor(p.palette.accentHex, base.palette.accentHex),
            cabinetHex: normalizeHexColor(p.palette.cabinetHex, base.palette.cabinetHex),
            roofHex: base.palette.roofHex,
          };
        }

        if (Array.isArray(p.buildSteps) && p.buildSteps.length >= 6) {
          base.buildSteps = p.buildSteps.slice(0, 14).map((st, idx) => ({
            step: Number(st.step) || idx + 1,
            lockedStructure: idx === 0 || Boolean(st.lockedStructure),
            title: String(st.title || `Step ${idx + 1}`).slice(0, 90),
            instruction: String(st.instruction || '').slice(0, 240),
            materials: String(st.materials || '').slice(0, 120),
            voiceLine: String(st.voiceLine || st.instruction || '').slice(0, 200),
          }));
        }

        const maxAllowedStep = Math.max(10, base.buildSteps.length || 12);
        if (Array.isArray(p.sceneItems3D) && p.sceneItems3D.length >= 4) {
          const validItems = p.sceneItems3D
            .slice(0, 48)
            .filter((it) => it && typeof it === 'object')
            .map((it) => ({
              type: VALID_ITEM_TYPES.has(String(it.type)) ? String(it.type) : 'cabinet_base',
              label: String(it.label || 'Module').slice(0, 50),
              x: Math.max(-40, Math.min(40, Number(it.x) || 0)),
              y: Math.max(0, Math.min(35, Number(it.y) || 0)),
              z: Math.max(-60, Math.min(60, Number(it.z) || 0)),
              w: Math.max(0.2, Math.min(80, Number(it.w) || 2)),
              h: Math.max(0.12, Math.min(25, Number(it.h) || 2)),
              d: Math.max(0.2, Math.min(120, Number(it.d) || 1.5)),
              colorHex: normalizeHexColor(it.colorHex, '#CBD5E1'),
              locked: Boolean(it.locked || Number(it.step) === 1),
              step: Math.max(1, Math.min(maxAllowedStep, Math.round(Number(it.step) || 2))),
            }));
          const userPromptLower = String(params.userPrompt || '').toLowerCase();
          const disallowSofa =
            explicitUserSpace &&
            ['modular_kitchen', 'bathroom_remodel', 'master_bedroom', 'office_study', 'dining_room', 'pooja_mandir', 'shop_counter'].includes(base.detectedSpace) &&
            !/sofa|couch|सोफा/.test(userPromptLower);
          const disallowBed =
            explicitUserSpace &&
            ['modular_kitchen', 'bathroom_remodel', 'living_room', 'dining_room', 'pooja_mandir', 'shop_counter'].includes(base.detectedSpace) &&
            !/\bbed\b|पलंग/.test(userPromptLower);
          const filteredItems = validItems.filter((it) => {
            if (disallowSofa && it.type === 'sofa') return false;
            if (disallowBed && it.type === 'bed') return false;
            return true;
          });
          if (filteredItems.length >= 4) {
            base.sceneItems3D = lockItemsInsideBounds(filteredItems, base.dimensions.widthFt, base.dimensions.lengthFt);
          }
        }

        const aiCost = Number(p.estimatedTotalCostInr);
        const stepLen = Math.max(1, base.buildSteps.length);
        if (hasPhoto && Number.isFinite(aiCost) && aiCost >= 5000 && aiCost <= 50000000) {
          const stdCost = Math.round(aiCost);
          base.boqTiers = [
            { ...base.boqTiers[0], totalCost: Math.round(stdCost * 0.8) },
            { ...base.boqTiers[1], totalCost: stdCost },
            { ...base.boqTiers[2], totalCost: Math.round(stdCost * 1.35) },
          ];
          base.costSteps = base.buildSteps.map((st, idx) => ({
            phase: idx < Math.ceil(stepLen * 0.35) ? 1 : idx < Math.ceil(stepLen * 0.72) ? 2 : 3,
            step: st.step,
            label: st.title,
            cumulativeCost: Math.round(stdCost * ((idx + 1) / stepLen)),
          }));
        } else {
          const stdCost = base.boqTiers[1]?.totalCost || 100000;
          base.costSteps = base.buildSteps.map((st, idx) => ({
            phase: idx < Math.ceil(stepLen * 0.35) ? 1 : idx < Math.ceil(stepLen * 0.72) ? 2 : 3,
            step: st.step,
            label: st.title,
            cumulativeCost: Math.round(stdCost * ((idx + 1) / stepLen)),
          }));
        }

        if (base.buildSteps.length >= 3) {
          base.narrationScript = {
            phase1: base.buildSteps[0]?.voiceLine || base.narrationScript.phase1,
            phase2: base.buildSteps[Math.floor(stepLen / 2)]?.voiceLine || base.buildSteps[1]?.voiceLine || base.narrationScript.phase2,
            phase3: base.buildSteps[stepLen - 1]?.voiceLine || base.narrationScript.phase3,
            full: base.buildSteps.map((s) => s.voiceLine).filter(Boolean).join(' '),
          };
        }

        return {
          success: true,
          photoMatched: hasPhoto,
          engine: hasPhoto ? `Gemini Vision 3D (${res.modelName || 'Flash'})` : `Gemini Architect (${res.modelName || 'Flash'})`,
          blueprint: base,
        };
      }
    } catch {
      // fallback cleanly to deterministic blueprint
    }
  }

  return {
    success: true,
    photoMatched: false,
    engine: 'SETU Spatial 3D Engine',
    blueprint: base,
  };
}

module.exports = {
  parseVoiceOrTextForm,
  generateStudioBlueprint,
  buildDeterministicStudioBlueprint,
};
