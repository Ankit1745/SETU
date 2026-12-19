/**
 * Unified SETU AI Adaptive 3D Scene, Space-Calculation & Prompt-Locked Builder
 * Shared across Backend (studioBlueprintEngine.js) and Frontend (Setu3DVideoStudioModal.tsx)
 * so offline/instant/timeout paths always match the user's exact requested space.
 */

const VALID_ITEM_TYPES = new Set([
  'floor',
  'wall_back',
  'wall_left',
  'wall_right',
  'window',
  'door',
  'cabinet_base',
  'cabinet_upper',
  'glass_shelf',
  'counter',
  'island',
  'wardrobe',
  'bed',
  'sofa',
  'tv_unit',
  'dining_table',
  'dining_chair',
  'coffee_table',
  'shop_shutter',
  'staircase',
  'cove_light',
  'plant',
  'roof_slab',
  'column',
  'desk',
  'pergola',
  'water_feature',
  'rug',
  'skylight',
  'railing',
  'ac_unit',
  'fridge',
  'sink_counter',
  'planter_box',
  'mirror',
  'ceiling_frame',
  'joist_beam',
  'wall_art',
  'partition_wall',
  'wc_toilet',
  'shower_enclosure',
  'chimney',
  'curtain',
  'pendant_light',
]);

function normalizeHexColor(val, fallback) {
  const s = String(val || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function round1(n) {
  return Math.round(Number(n || 0) * 10) / 10;
}

function normalizeSpaceKeywords(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b(?:kic+h+[ae]*n|cit+ch+[ae]*n|rasoie?)\b/g, 'kitchen')
    .replace(/\b(?:badroom|beedroom|bed\s*room)\b/g, 'bedroom')
    .replace(/\b(?:almar+i+|alme+r+a+h?|war+d+r+o+b+e?)\b/g, 'wardrobe')
    .replace(/\b(?:b[ae]th+room|wash+room|toil[ae]t|latrin[ae]?)\b/g, 'bathroom')
    .replace(/\b(?:duka+n+|dukaan|shop+|stor[ey]|showr+o+m)\b/g, 'shop');
}

function detectSpaceFromText(text = '') {
  if (!text) return null;
  if (/\b(?:3\s*bhk|4\s*bhk|3\s*bed\s*room|3\s*room)\b|3\s*बीएचके|3\s*कमरे/.test(text)) {
    return 'apartment_3bhk';
  }
  if (/\b(?:2\s*bhk|2\s*bed\s*room|2\s*room|flat|apartment|floor\s*plan)\b|2\s*बीएचके|2\s*कमरे|फ्लैट/.test(text) && !/\b(?:2\s*floor|3\s*floor|duplex)\b/.test(text)) {
    return 'apartment_2bhk';
  }
  if (/\b(?:1\s*bhk|bhk|1\s*bed\s*room\s*flat|studio\s*flat)\b|1\s*बीएचके|1\s*कमरा/.test(text)) {
    return 'apartment_1bhk';
  }
  if (/\b(?:plot|duplex|2\s*floor|3\s*floor|4\s*floor|building|house\s*construction|makan|ghar\s*banana)\b|मकान|प्लॉट|मंजिल/.test(text)) {
    return 'plot_to_home';
  }
  if (
    /\b(?:aangan|courtyard|veranda|patio|terrace|chhat|garden\s*deck|pergola|gaj|deck)\b|आंगन|छत|बरामदा|गार्डन/.test(text) &&
    !/\b(?:2\s*floor|duplex|3\s*floor|house\s*construction|ghar\s*banana)\b/.test(text)
  ) {
    return 'courtyard_aangan';
  }
  if (/\b(?:loft|mezzanine|duplet|gaming)\b|लॉफ्ट|मेज़ानाइन|गेमिंग/.test(text)) {
    return 'loft_studio';
  }
  if (/\b(?:bathroom|toilet|washroom|shower|nahane|vanity)\b|sink.*mirror|बाथरूम|टॉयलेट|शौचालय/.test(text)) {
    return 'bathroom_remodel';
  }
  if (/\b(?:office|study|cabin|workspace|workstation|computer\s*table|desk|clinic)\b|दफ्तर|ऑफिस|स्टडी|पढ़ाई/.test(text) && !/\b(?:living\s*room|drawing\s*room|hall|bedroom|master\s*bed|kitchen)\b/.test(text)) {
    return 'office_study';
  }
  if (/\b(?:dining)\b|खान|डाइनिंग/.test(text) && !/\b(?:living|sofa|hall)\b/.test(text)) {
    return 'dining_room';
  }
  if (/\b(?:mandir|pooja|puja|temple)\b|मंदिर|पूजा/.test(text)) {
    return 'pooja_mandir';
  }
  if (/\b(?:house|home|floor|villa)\b/.test(text) && !/\b(?:kitchen|bedroom|wardrobe|bathroom|shop|office|dining|mandir)\b/.test(text)) {
    return 'plot_to_home';
  }
  if (/\b(?:kitchen|rasoi)\b|modular.*cabinet|किचन|रसोई/.test(text)) {
    return 'modular_kitchen';
  }
  if (/\b(?:shop|dukan|dukaan|reception|salon|kirana|showroom)\b|दुकान|शोरूम|काउंटर|सैलून|रैक/.test(text) || (/\bcounter\b/.test(text) && !/\b(?:kitchen|bathroom|vanity)\b/.test(text))) {
    return 'shop_counter';
  }
  if (/\b(?:bedroom|wardrobe|bed)\b|बेडरूम|अलमारी|बेड|पलंग/.test(text)) {
    return 'master_bedroom';
  }
  if (/\b(?:hall|living|sofa|tv\s*unit|drawing)\b|लिविंग|हॉल|सोफा/.test(text)) {
    return 'living_room';
  }
  return null;
}

function inferDetectedSpaceFromPrompt(params = {}) {
  const mode = String(params.mode || '').toLowerCase();
  const prompt = normalizeSpaceKeywords(params.prompt || params.userPrompt || '');
  const roomHint = normalizeSpaceKeywords(params.roomType || params.detectedSpace || '');

  const fromPrompt = detectSpaceFromText(prompt);
  if (fromPrompt) return fromPrompt;

  if (mode === 'plot_to_home' && !prompt && !params.noFallback) {
    return 'plot_to_home';
  }

  const fromHint = detectSpaceFromText(roomHint);
  if (fromHint) return fromHint;

  if (params.noFallback) return null;

  if (mode === 'plot_to_home') {
    return 'plot_to_home';
  }
  if (Number(params.frontShops || 0) > 0 || Number(params.floors || 1) > 1 || Number(params.widthFt || 12) >= 22) {
    return 'plot_to_home';
  }
  return 'living_room';
}

function stepLabelByLang(lang, hiObj, enObj, hingObj) {
  if (lang === 'en') return enObj;
  if (lang === 'hinglish') return hingObj;
  return hiObj;
}

function computeSpaceClearances(widthFt, lengthFt, wallH = 10) {
  const safeW = clamp(Number(widthFt) || 12, 6, 80);
  const safeD = clamp(Number(lengthFt) || 14, 6, 120);
  const safeH = clamp(Number(wallH) || 10, 8, 16);
  const areaSqFt = Math.round(safeW * safeD);
  const wallThick = 0.65;
  const clearW = Math.max(4.5, safeW - wallThick * 2);
  const clearD = Math.max(4.5, safeD - wallThick * 2);
  const minWalkwayFt = areaSqFt < 110 ? 2.2 : 3.0;
  const isCompact = safeW <= 10 || safeD <= 11 || areaSqFt <= 110;

  return {
    widthFt: safeW,
    lengthFt: safeD,
    wallH: safeH,
    areaSqFt,
    wallThick,
    clearW,
    clearD,
    minWalkwayFt,
    isCompact,
    summaryHi: `${round1(safeW)}×${round1(safeD)} फीट (${areaSqFt} वर्ग फीट) • ${minWalkwayFt} फीट चलने का खाली रास्ता सुरक्षित, दीवार व साइज लॉक`,
    summaryEn: `${round1(safeW)}×${round1(safeD)} ft (${areaSqFt} sq.ft) • ${minWalkwayFt} ft clear walkway kept, existing walls locked`,
    summaryHing: `${round1(safeW)}×${round1(safeD)} ft (${areaSqFt} sq.ft) • ${minWalkwayFt} ft chalne ki jagah safe aur walls locked`,
  };
}

function lockItemsInsideBounds(items, widthFt, lengthFt) {
  const halfW = widthFt / 2;
  const halfD = lengthFt / 2;
  return (items || []).map((item) => {
    const type = VALID_ITEM_TYPES.has(String(item.type)) ? String(item.type) : 'cabinet_base';
    const isShell = Boolean(item.locked) || ['floor', 'roof_slab', 'wall_back', 'wall_left', 'wall_right'].includes(type);
    if (isShell) {
      return { ...item, type, locked: Boolean(item.locked || item.step === 1) };
    }
    const rotY = Number(item.rotY) || 0;
    const isTurned90 = Math.abs(Math.sin(rotY)) > 0.7;
    const maxW = Math.max(0.5, (isTurned90 ? lengthFt : widthFt) - 0.8);
    const maxD = Math.max(0.5, (isTurned90 ? widthFt : lengthFt) - 0.8);
    const w = clamp(round1(item.w || 2), 0.2, maxW);
    const d = clamp(round1(item.d || 2), 0.2, maxD);
    const h = clamp(round1(item.h || 2), 0.12, 36);
    const effW = isTurned90 ? d : w;
    const effD = isTurned90 ? w : d;
    const xBound = Math.max(0.1, halfW - effW / 2 - 0.35);
    const zBound = Math.max(0.1, halfD - effD / 2 - 0.35);
    const x = clamp(round1(item.x || 0), -xBound, xBound);
    const z = clamp(round1(item.z || 0), -zBound, zBound);
    return {
      ...item,
      type,
      x,
      y: round1(Math.max(0, item.y || 0)),
      z,
      w,
      h,
      d,
      rotY,
      colorHex: normalizeHexColor(item.colorHex, '#CBD5E1'),
    };
  });
}

function buildAdaptiveSceneAndSteps(mode, detectedSpace, dims, lang = 'hi', userPrompt = '') {
  const floors = clamp(Number(dims.floors || 1), 1, 4);
  const frontShops = clamp(Number(dims.frontShops || 0), 0, 4);
  const hasGarden = Boolean(dims.hasGarden);
  const hasRental = Boolean(dims.hasRentalRooms || dims.rentalRooms);
  const hasParking = Boolean(dims.hasParking);
  const clearances = computeSpaceClearances(dims.widthFt || 12, dims.lengthFt || 14, dims.wallH || 10);
  const { widthFt, lengthFt, wallH, clearW, clearD, isCompact } = clearances;
  const items = [];
  const rawSteps = [];

  const pushStep = (hi, en, hing, mats, voiceHi, voiceEn, voiceHing, locked = false) => {
    const idx = rawSteps.length + 1;
    rawSteps.push({
      step: idx,
      lockedStructure: locked,
      title: stepLabelByLang(lang, `${idx}. ${hi}`, `${idx}. ${en}`, `${idx}. ${hing}`),
      instruction: stepLabelByLang(lang, hi, en, hing),
      materials: mats,
      voiceLine: stepLabelByLang(lang, voiceHi, voiceEn, voiceHing),
    });
    return idx;
  };

  if (detectedSpace === 'courtyard_aangan') {
    const s1 = pushStep('मौजूदा आंगन बाउंड्री व दीवारें लॉक करें', 'Lock existing courtyard walls & ground footprint', 'Courtyard walls aur ground naap lock karein', 'Boundary Brick Wall & Site Survey', `चरण 1: ${widthFt}×${lengthFt} फीट आंगन लॉक किया जा रहा है।`, `Step 1: Locking ${widthFt}x${lengthFt} ft courtyard boundary.`, `Step 1: ${widthFt}x${lengthFt} ft aangan lock ho raha hai.`, true);
    const s2 = pushStep('जमीन समतल व नमी रोक झिल्ली बिछाएं', 'Soil grading & anti-damp barrier', 'Jameen barabar aur damp-proof sheet lagayein', 'PPC Screed & Membrane', 'चरण 2: जमीन समतल हो रही है।', 'Step 2: Leveling sub-base soil.', 'Step 2: Jameen barabar kar rahe hain.');
    const s3 = pushStep('डेक बीम और स्टील/टीक जॉइस्ट फ्रेम लगाएं', 'Install deck steel & timber joists', 'Deck joist frame fit karein', 'Galvanized Frame & Teak Joists', 'चरण 3: डेक का मजबूत फ्रेम लग रहा है।', 'Step 3: Mounting structural deck joists.', 'Step 3: Wooden deck joist frame lag raha hai.');
    const s4 = pushStep('WPC वुडन डेक प्लैंक लगाएं', 'Fix weatherproof WPC hardwood deck planks', 'Weatherproof wooden deck planks lagayein', 'Grooved WPC Decking Planks', 'चरण 4: वुडन डेक प्लैंक बिछाए जा रहे हैं।', 'Step 4: Fixing WPC deck planks.', 'Step 4: Wooden deck planks fit ho rahe hain.');
    const s5 = pushStep('आउटडोर सिंक व बारबेक्यू काउंटर बनाएं', 'Build outdoor modular counter & sink station', 'Outdoor kitchen aur sink counter banayein', 'Granite Top, SS-304 Sink', 'चरण 5: आउटडोर किचन और सिंक बन रहा है।', 'Step 5: Installing outdoor kitchen counter and sink.', 'Step 5: Outdoor sink counter set ho raha hai.');
    const s6 = pushStep('पर्गोला पिलर व लूवर शेड छत खड़ी करें', 'Erect pergola columns & louvered shade slats', 'Pergola pillars aur roof slats lagayein', 'Aluminium Pillars & WPC Louvers', 'चरण 6: पर्गोला पिलर और शेड स्लैट्स लग रहे हैं।', 'Step 6: Erecting pergola pillars and shade louvers.', 'Step 6: Pergola pillars aur roof slats lag rahe hain.');
    const s7 = pushStep('वाटर फाउंटेन व पेबल बॉर्डर बनाएं', 'Build sunken courtyard water pond', 'Chhota water fountain banayein', 'Granite Coping & Liner', 'चरण 7: सुंदर वाटर फीचर बन रहा है।', 'Step 7: Adding sunken water feature.', 'Step 7: Water feature ban raha hai.');
    const s8 = pushStep('बाकी आंगन में एंटी-स्किड टाइल्स बिछाएं', 'Lay anti-skid matte vitrified tiles', 'Anti-skid matte floor tiles lagayein', '600x600mm Outdoor Tiles', 'चरण 8: आंगन में मैट टाइल्स बिछ रही हैं।', 'Step 8: Laying anti-skid tiles.', 'Step 8: Non-slip floor tiles bicha rahe hain.');
    const s9 = pushStep('आउटडोर डाइनिंग सेट व लाउंज सोफा सजाएं', 'Place outdoor lounge & dining set', 'Outdoor dining table aur sofa rakhein', 'Rattan Sofa & Teak Dining', 'चरण 9: डाइनिंग टेबल व सोफा रखा जा रहा है।', 'Step 9: Placing dining set and outdoor lounge.', 'Step 9: Dining aur lounge furniture lag raha hai.');
    const s10 = pushStep('गर्म LED स्ट्रिप व बॉलार्ड लाइटिंग', 'Wire warm pergola LED strips', 'Warm LED lights lagayein', 'IP65 Warm 3000K LED Strips', 'चरण 10: शाम की गर्म एलईडी लाइटें लग रही हैं।', 'Step 10: Switching on 3000K pergola lights.', 'Step 10: Warm LED lights lag rahi hain.');
    const s11 = pushStep('पौधे, प्लान्टर बॉक्स व फाइनल टूर', 'Add corner planters & 360° reveal', 'Corner planters aur final tour', 'Planters & Areca Palms', 'चरण 11: आपका नया आंगन बिल्कुल तैयार है!', 'Step 11: Complete courtyard reveal!', 'Step 11: Naya aangan bilkul taiyaar hai!');

    const deckW = clamp(round1(clearW * 0.44), 5, 11);
    const deckD = clamp(round1(clearD * 0.52), 6, 13);
    const deckX = round1(-widthFt / 2 + deckW / 2 + 0.8);
    const deckZ = round1(-lengthFt / 2 + deckD / 2 + 0.8);

    items.push(
      { type: 'floor', label: 'Aangan Base Slab (Locked)', x: 0, y: 0, z: 0, w: widthFt, h: 0.4, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true },
      { type: 'wall_back', label: 'Existing House Back Wall', x: 0, y: 0.4, z: -lengthFt / 2, w: widthFt, h: wallH, d: 0.7, colorHex: '#F1F5F9', step: s1, locked: true },
      { type: 'wall_left', label: 'Left Boundary Wall', x: -widthFt / 2, y: 0.4, z: 0, w: 0.7, h: wallH * 0.8, d: lengthFt, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'wall_right', label: 'Right Boundary Wall', x: widthFt / 2, y: 0.4, z: 0, w: 0.7, h: wallH * 0.8, d: lengthFt, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'door', label: 'Existing Entry Door', x: widthFt * 0.18, y: 0.4, z: -lengthFt / 2 + 0.4, w: Math.min(4, clearW * 0.25), h: 7.2, d: 0.35, colorHex: '#B8844F', step: s1, locked: true },
      { type: 'ceiling_frame', label: 'Damp Barrier & Level Bed', x: 0, y: 0.35, z: 0, w: clearW, h: 0.16, d: clearD, colorHex: '#94A3B8', step: s2 },
      { type: 'joist_beam', label: 'Deck Sub-Frame Joists', x: deckX, y: 0.5, z: deckZ, w: deckW, h: 0.35, d: deckD, colorHex: '#475569', step: s3 },
      { type: 'floor', label: 'Hardwood WPC Deck Planks', x: deckX, y: 0.85, z: deckZ, w: deckW, h: 0.28, d: deckD, colorHex: '#D2A373', step: s4 },
      { type: 'sink_counter', label: 'Outdoor Kitchen & Sink', x: deckX, y: 1.13, z: -lengthFt / 2 + 1.9, w: Math.min(deckW * 0.85, 7.5), h: 2.9, d: 2.1, colorHex: '#1E293B', step: s5 },
      { type: 'pergola', label: 'Louvered Pergola Canopy', x: deckX, y: 1.1, z: deckZ, w: deckW, h: 7.8, d: deckD, colorHex: '#334155', step: s6 },
      { type: 'water_feature', label: 'Sunken Water Feature', x: round1(widthFt * 0.2), y: 0.42, z: round1(-lengthFt * 0.08), w: Math.min(5.2, clearW * 0.32), h: 0.45, d: Math.min(5.2, clearD * 0.3), colorHex: '#0EA5E9', step: s7 },
      { type: 'floor', label: 'Anti-Skid Courtyard Tiles', x: round1(widthFt * 0.18), y: 0.42, z: round1(lengthFt * 0.14), w: clearW * 0.52, h: 0.18, d: clearD * 0.65, colorHex: '#E2E8F0', step: s8 },
      { type: 'dining_table', label: 'Teak Outdoor Dining Set', x: deckX, y: 1.13, z: round1(deckZ + 1.0), w: Math.min(4.8, deckW * 0.72), h: 2.5, d: 3.1, colorHex: '#C4915C', step: s9 },
      { type: 'sofa', label: 'Outdoor Lounge Seating', x: round1(widthFt * 0.22), y: 0.6, z: round1(lengthFt * 0.26), w: Math.min(6.0, clearW * 0.38), h: 2.6, d: 2.8, colorHex: '#D6D3D1', step: s9 },
      { type: 'cove_light', label: 'Pergola Warm LEDs', x: deckX, y: 8.5, z: deckZ, w: deckW * 0.85, h: 0.25, d: 0.3, colorHex: '#FDE047', step: s10 },
      { type: 'planter_box', label: 'Corner Palm Planters', x: round1(widthFt / 2 - 1.5), y: 0.6, z: round1(-lengthFt / 2 + 1.6), w: 2.1, h: 1.4, d: 2.1, colorHex: '#15803D', step: s11 },
      { type: 'plant', label: 'Ornamental Courtyard Tree', x: round1(-widthFt / 2 + 1.8), y: 0.6, z: round1(lengthFt / 2 - 1.8), w: 2.5, h: 5.2, d: 2.5, colorHex: '#16A34A', step: s11 }
    );
  } else if (detectedSpace === 'loft_studio') {
    const s1 = pushStep('मौजूदा कमरा व खिड़की लॉक करें', 'Lock existing room shell & window', 'Room walls aur window lock karein', 'Existing Walls & Window', `चरण 1: ${widthFt}×${lengthFt} फीट कमरा लॉक हो रहा है।`, `Step 1: Locking ${widthFt}x${lengthFt} ft room shell.`, `Step 1: ${widthFt}x${lengthFt} ft room lock ho raha hai.`, true);
    const s2 = pushStep('दीवार पुट्टी व दो-टोन पेंट', 'Wall putty & two-tone paint', 'Putty aur paint finish karein', 'Waterproof Putty & Emulsion', 'चरण 2: दीवारों पर पुट्टी और पेंट हो रहा है।', 'Step 2: Smoothing and painting walls.', 'Step 2: Walls paint ho rahi hain.');
    const s3 = pushStep('ओक वुडन प्लैंक फ्लोरिंग', 'Lay oak wood flooring planks', 'Wooden plank floor bicha dein', 'Oak Wood Planks', 'चरण 3: वुडन फ्लोरिंग बिछ रही है।', 'Step 3: Snapping wood floor planks.', 'Step 3: Oak wood floor lag raha hai.');
    const s4 = pushStep('मेज़ानाइन लॉफ्ट डेक बनाएं', 'Install steel mezzanine loft deck', 'Mezzanine loft deck banayein', 'Steel Beams & 25mm Deck', 'चरण 4: ऊपरी लॉफ्ट डेक बन रहा है।', 'Step 4: Building mezzanine loft deck.', 'Step 4: Mezzanine loft ban raha hai.');
    const s5 = pushStep('सीढ़ी व कांच रेलिंग फिट करें', 'Mount loft staircase & glass railing', 'Loft sidi aur glass railing lagayein', 'Oak Treads & Toughened Glass', 'चरण 5: सीढ़ियां व ग्लास रेलिंग लग रही है।', 'Step 5: Fitting loft stairs and railing.', 'Step 5: Sidi aur railing lag rahi hai.');
    const s6 = pushStep('नीचे कॉम्पैक्ट लाउंज व रग', 'Place under-loft lounge sofa & rug', 'Niche lounge sofa aur rug rakhein', 'Fabric Lounge & Area Rug', 'चरण 6: नीचे लाउंज सेट हो रहा है।', 'Step 6: Setting lower lounge zone.', 'Step 6: Niche sofa aur rug lag raha hai.');
    const s7 = pushStep('वर्कस्टेशन डेस्क व मॉनिटर सेटअप', 'Install dual workstation study desk', 'Study/gaming desk lagayein', 'Oak Tabletop & Steel Legs', 'चरण 7: स्टडी व कंप्यूटर डेस्क लग रहा है।', 'Step 7: Installing workstation desk.', 'Step 7: Study desk lag raha hai.');
    const s8 = pushStep('फुल-हाइट स्लाइडिंग वार्डरोब', 'Fit illuminated glass-door wardrobe', 'Full-height wardrobe fit karein', 'BWR Ply & Glass Shutters', 'चरण 8: फुल-हाइट अलमारी सेट हो रही है।', 'Step 8: Mounting illuminated wardrobe.', 'Step 8: Wardrobe fit ho rahi hai.');
    const s9 = pushStep('ऊपरी लॉफ्ट बेड व स्प्लिट AC', 'Arrange loft bed mattress & split AC', 'Upstairs bed aur split AC lagayein', 'Orthopedic Mattress & Split AC', 'चरण 9: लॉफ्ट बेड और एसी लग रहा है।', 'Step 9: Completing loft bed and split AC.', 'Step 9: Loft bed aur AC lag raha hai.');
    const s10 = pushStep('वॉल TV कंसोल व एम्बिएंट LEDs', 'Mount TV unit & cove LED lights', 'TV unit aur warm LEDs lagayein', '3000K Cove LEDs', 'चरण 10: टीवी यूनिट व लाइटिंग लग रही है।', 'Step 10: Mounting TV console and LEDs.', 'Step 10: TV unit aur LEDs lag rahi hain.');
    const s11 = pushStep('पॉट प्लांट, वॉल आर्ट व फाइनल टूर', 'Style with plants, wall art & 360° tour', 'Plants, wall art aur final reveal', 'Planters & Wall Art', 'चरण 11: पूरा लॉफ्ट स्टूडियो तैयार है!', 'Step 11: Space-smart loft studio ready!', 'Step 11: Loft studio taiyaar hai!');

    const loftD = clamp(round1(clearD * 0.44), 4.5, 7.2);
    const loftH = clamp(round1(wallH * 0.52), 5.0, 6.2);
    const loftZ = round1(-lengthFt / 2 + loftD / 2 + 0.5);

    items.push(
      { type: 'floor', label: 'Existing Bare Floor (Locked)', x: 0, y: 0, z: 0, w: widthFt, h: 0.45, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true },
      { type: 'wall_back', label: 'Existing Back Wall', x: 0, y: 0.45, z: -lengthFt / 2, w: widthFt, h: wallH, d: 0.65, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'wall_left', label: 'Existing Left Wall', x: -widthFt / 2, y: 0.45, z: 0, w: 0.65, h: wallH, d: lengthFt, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'window', label: 'Existing Window (Locked)', x: round1(widthFt * 0.16), y: 3.4, z: -lengthFt / 2 + 0.35, w: Math.min(4.2, clearW * 0.34), h: 4.4, d: 0.35, colorHex: '#38BDF8', step: s1, locked: true },
      { type: 'wall_back', label: 'Painted Accent Wall', x: 0, y: 0.48, z: -lengthFt / 2 + 0.35, w: clearW, h: wallH - 0.2, d: 0.12, colorHex: '#F8FAFC', step: s2 },
      { type: 'floor', label: 'Warm Oak Plank Flooring', x: 0, y: 0.46, z: 0, w: clearW, h: 0.14, d: clearD, colorHex: '#D2A373', step: s3 },
      { type: 'ceiling_frame', label: 'Mezzanine Loft Deck', x: round1(-widthFt * 0.08), y: loftH, z: loftZ, w: clamp(round1(clearW * 0.72), 5, 11), h: 0.42, d: loftD, colorHex: '#475569', step: s4 },
      { type: 'staircase', label: 'Box-Drawer Loft Stairs', x: round1(widthFt / 2 - 1.7), y: 0.6, z: loftZ + 0.8, w: 2.2, h: loftH - 0.4, d: clamp(round1(loftD * 0.9), 3.2, 6), colorHex: '#C4915C', step: s5 },
      { type: 'railing', label: 'Tempered Glass Loft Railing', x: round1(-widthFt * 0.08), y: loftH + 0.42, z: loftZ + loftD / 2 - 0.15, w: clamp(round1(clearW * 0.7), 4.5, 10.5), h: 2.2, d: 0.16, colorHex: '#7DD3FC', step: s5 },
      { type: 'rug', label: 'Textured Lounge Rug', x: round1(-widthFt * 0.12), y: 0.61, z: round1(lengthFt * 0.16), w: Math.min(5.5, clearW * 0.55), h: 0.08, d: Math.min(4.2, clearD * 0.36), colorHex: '#E2E8F0', step: s6 },
      { type: 'sofa', label: 'Compact Lounge Sofa', x: round1(-widthFt * 0.14), y: 0.65, z: loftZ + 0.3, w: Math.min(5.6, clearW * 0.56), h: 2.5, d: 2.4, colorHex: '#64748B', step: s6 },
      { type: 'desk', label: 'Dual Workstation Desk', x: round1(-widthFt / 2 + 1.6), y: 0.6, z: round1(lengthFt * 0.16), w: 2.1, h: 2.6, d: Math.min(5.0, clearD * 0.42), colorHex: '#D2A373', step: s7 },
      { type: 'wardrobe', label: 'Illuminated Glass Wardrobe', x: round1(widthFt / 2 - 1.6), y: 0.6, z: round1(lengthFt * 0.14), w: 2.1, h: Math.min(8.2, wallH - 1.2), d: Math.min(4.5, clearD * 0.36), colorHex: '#334155', step: s8 },
      { type: 'bed', label: 'Loft Platform Bed', x: round1(-widthFt * 0.12), y: loftH + 0.42, z: loftZ, w: Math.min(5.4, clearW * 0.56), h: 1.5, d: Math.min(4.4, loftD - 0.5), colorHex: '#F1F5F9', step: s9 },
      { type: 'ac_unit', label: 'Inverter Split AC', x: round1(-widthFt * 0.12), y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.1, h: 0.95, d: 0.75, colorHex: '#FFFFFF', step: s9 },
      { type: 'tv_unit', label: 'Wall TV Console', x: 0, y: 2.4, z: round1(lengthFt / 2 - 0.9), w: Math.min(5.2, clearW * 0.55), h: 3.8, d: 0.9, colorHex: '#334155', step: s10 },
      { type: 'cove_light', label: 'Ceiling Cove LEDs', x: round1(-widthFt * 0.08), y: wallH - 0.3, z: 0, w: clearW * 0.78, h: 0.2, d: 0.25, colorHex: '#FDE047', step: s10 },
      { type: 'wall_art', label: 'Framed Wall Canvas', x: round1(-widthFt / 2 + 0.5), y: 4.8, z: round1(lengthFt * 0.14), w: 0.15, h: 2.4, d: 2.0, colorHex: '#EA580C', step: s11 },
      { type: 'plant', label: 'Indoor Corner Planter', x: round1(widthFt / 2 - 1.4), y: 0.6, z: round1(lengthFt / 2 - 1.4), w: 1.5, h: 3.4, d: 1.5, colorHex: '#16A34A', step: s11 }
    );
  } else if (detectedSpace === 'plot_to_home' || /^apartment_/.test(detectedSpace)) {
    const isApartment = /^apartment_/.test(detectedSpace);
    const bhkCount = detectedSpace === 'apartment_3bhk' ? 3 : detectedSpace === 'apartment_1bhk' ? 1 : 2;
    const s1 = pushStep(
      isApartment ? `${bhkCount}BHK फ्लोर नाप व मुख्य दीवारें लॉक करें` : `प्लॉट (${widthFt}×${lengthFt} ft) नाप व फाउंडेशन`,
      isApartment ? `Lock ${bhkCount}BHK layout perimeter (${widthFt}x${lengthFt} ft)` : `Plot layout & plinth foundation (${widthFt}x${lengthFt} ft)`,
      isApartment ? `${bhkCount}BHK layout aur main walls lock karein` : `Plot (${widthFt}x${lengthFt} ft) plinth slab banayein`,
      isApartment ? 'RCC Slab & Brick Masonry Perimeter' : 'PCC Bed & Fe-550D Steel',
      `चरण 1: ${widthFt}×${lengthFt} फीट की बाउंड्री व मुख्य ढांचा तैयार हो रहा है।`,
      `Step 1: Setting ${widthFt}x${lengthFt} ft structural perimeter.`,
      `Step 1: ${widthFt}x${lengthFt} ft layout lock ho raha hai.`,
      true
    );
    const s2 = pushStep(
      isApartment ? 'RCC कॉलम व बाथरूम स्लैब तैयार करें' : 'RCC कॉलम (खंभे) खड़े करें',
      isApartment ? 'Raise structural RCC columns & bath waterproofing' : 'Raise structural RCC columns',
      isApartment ? 'RCC columns aur bath waterproofing karein' : 'RCC columns khade karein',
      'M25 Concrete & TMT Steel',
      'चरण 2: मजबूत आरसीसी कॉलम खड़े हो रहे हैं।',
      'Step 2: Raising structural corner columns.',
      'Step 2: Corner columns khade ho rahe hain.'
    );
    const s3 = pushStep(
      isApartment ? `${bhkCount}BHK कमरों की अंदरूनी दीवारें (Partitions) बनाएं` : 'बाहरी व अंदरूनी कमरों की दीवारें बनाएं',
      isApartment ? `Build ${bhkCount}BHK internal room partition walls` : 'Build perimeter & internal room partition walls',
      isApartment ? `${bhkCount}BHK kamron ki partition walls banayein` : 'Brick walls aur internal rooms banayein',
      'AAC Blocks & Wall Putty',
      'चरण 3: कमरों, किचन और बाथरूम के सुंदर पार्टीशन बन रहे हैं।',
      'Step 3: Constructing internal room partition walls.',
      'Step 3: Kamron ke partition walls ban rahe hain.'
    );
    const s4 = pushStep(
      'दरवाजे, UPVC खिड़कियां व पर्दे लगाएं',
      'Install doors, UPVC windows & curtains',
      'Darwaze, khidki aur curtains lagayein',
      'UPVC Glass, Teak Doors & Linen Curtains',
      'चरण 4: कमरों में दरवाजे, खिड़कियां और पर्दे लग रहे हैं।',
      'Step 4: Fitting room doors, windows and drapes.',
      'Step 4: Doors, windows aur curtains lag rahe hain.'
    );
    const s5 = pushStep(
      isApartment ? 'कमरे व हॉल में विट्रीफाइड टाइल्स व फ्लोरिंग' : 'छत स्लैब, सीढ़ी व अंदरूनी फ्लोरिंग करें',
      isApartment ? 'Lay marble tiles & oak bedroom flooring' : 'Cast RCC slab, stairs & lay floor tiles',
      isApartment ? 'Floor tiles aur wooden planks lagayein' : 'Chhat slab, sidi aur floor tiles lagayein',
      'Italian Marble Tiles & Oak Planks',
      'चरण 5: फर्श टाइल्स और वुडन फ्लोरिंग बिछ रही है।',
      'Step 5: Laying vitrified tiles and oak flooring.',
      'Step 5: Floor tiles aur wooden planks lag rahe hain.'
    );
    const s6 = pushStep(
      frontShops > 0 ? `सामने ${frontShops} दुकान व शटर लगाएं` : floors > 1 && !isApartment ? 'पहली मंजिल का पूरा ढांचा बनाएं' : 'बेडरूम बेड, वार्डरोब व बाथरूम फिटिंग लगाएं',
      frontShops > 0 ? `Build ${frontShops} front shop bays & shutters` : floors > 1 && !isApartment ? 'Build upper floor structure & balcony' : 'Fit bedroom beds, wardrobes & bath fixtures',
      frontShops > 0 ? `Aage ${frontShops} dukan shutters lagayein` : floors > 1 && !isApartment ? 'Upar wali manzil banayein' : 'Beds, wardrobes aur bathroom fit karein',
      'BWP 710 Marine Ply & Jaquar Sanitary',
      'चरण 6: बेडरूम में बेड, अलमारी और बाथरूम फिटिंग्स लग रही हैं।',
      'Step 6: Installing bedroom suites and bath sanitaryware.',
      'Step 6: Bedrooms aur bathroom set ho rahe hain.'
    );
    const s7 = pushStep(
      'मॉड्यूलर किचन, ग्रेनाइट काउंटर व चिमनी फिट करें',
      'Install modular kitchen, granite counter & chimney',
      'Modular kitchen, granite aur chimney lagayein',
      'Black Granite, Marine Ply & Auto-Clean Chimney',
      'चरण 7: मॉड्यूलर किचन और चिमनी फिट हो रही है।',
      'Step 7: Fitting modular kitchen, sink and chimney.',
      'Step 7: Modular kitchen aur chimney lag rahi hai.'
    );
    const s8 = pushStep(
      'लिविंग रूम सोफा, डाइनिंग व TV यूनिट सजाएं',
      'Arrange living room sofa, TV console & dining',
      'Living sofa, TV unit aur dining table lagayein',
      'Oak Wood Frame, Sofa & Smart TV Panel',
      'चरण 8: हॉल में सोफा, डाइनिंग और टीवी यूनिट सेट हो रहे हैं।',
      'Step 8: Furnishing living hall, TV wall and dining.',
      'Step 8: Living hall me sofa aur TV unit lag rahe hain.'
    );
    const s9 = pushStep(
      'बालकनी कांच रेलिंग, छत कटअवे व सीलिंग पेंडेंट लाइट',
      'Mount balcony glass railing, roof & pendant lights',
      'Balcony glass railing aur pendant lights lagayein',
      '12mm Toughened Glass & Warm Pendant Chandeliers',
      'चरण 9: बालकनी रेलिंग और पेंडेंट लाइटें लग रही हैं।',
      'Step 9: Mounting balcony railing and pendant lights.',
      'Step 9: Glass railing aur pendant lights lag rahi hain.'
    );
    const s10 = pushStep(
      'एम्बिएंट LED लाइट, पौधे व 360° फाइनल वॉकथ्रू',
      'Switch on warm cove LEDs, indoor plants & final tour',
      'Warm LED lights, plants aur final 360 tour',
      '3000K Cove LEDs & Indoor Planters',
      `चरण 10: आपका ${isApartment ? `${bhkCount}BHK घर` : 'ड्रीम प्रोजेक्ट'} अंदर से बाहर तक बिल्कुल तैयार है!`,
      `Step 10: Your complete ${isApartment ? `${bhkCount}BHK home` : 'dream project'} is ready!`,
      `Step 10: Aapka ${isApartment ? `${bhkCount}BHK` : 'dream home'} bilkul taiyaar hai!`
    );

    const bW = isApartment ? widthFt : widthFt * (hasGarden ? 0.72 : 0.9);
    const bD = isApartment ? lengthFt : lengthFt * (hasGarden || hasParking ? 0.72 : 0.88);
    const zMid = isApartment ? 0 : lengthFt * (hasGarden || hasParking ? -0.08 : 0);
    const inW = Math.max(8, bW - 1.5);
    const inD = Math.max(8, bD - 1.5);
    const zDiv = zMid - bD * 0.04;

    items.push({ type: 'floor', label: isApartment ? 'Slab Foundation (Locked)' : 'Plot Plinth Slab (Locked)', x: 0, y: 0, z: 0, w: widthFt, h: 0.7, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true });

    const floorCountToRender = isApartment ? 1 : floors;
    for (let f = 0; f < floorCountToRender; f += 1) {
      const fy = 0.7 + f * wallH;
      const colStep = f === 0 ? s2 : s6;
      const wallStep = f === 0 ? s1 : s6;
      items.push(
        { type: 'column', label: `F${f + 1} Corner Columns`, x: -bW / 2 + 0.5, y: fy, z: zMid - bD / 2 + 0.5, w: 0.95, h: wallH, d: 0.95, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `F${f + 1} Right Rear Column`, x: bW / 2 - 0.5, y: fy, z: zMid - bD / 2 + 0.5, w: 0.95, h: wallH, d: 0.95, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `F${f + 1} Front Left Column`, x: -bW / 2 + 0.5, y: fy, z: zMid + bD / 2 - 0.5, w: 0.95, h: wallH, d: 0.95, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `F${f + 1} Front Right Column`, x: bW / 2 - 0.5, y: fy, z: zMid + bD / 2 - 0.5, w: 0.95, h: wallH, d: 0.95, colorHex: '#94A3B8', step: colStep },
        { type: 'wall_back', label: `F${f + 1} Back Perimeter Wall`, x: 0, y: fy, z: zMid - bD / 2, w: bW, h: wallH, d: 0.65, colorHex: '#F8FAFC', step: wallStep, locked: f === 0 && isApartment },
        { type: 'wall_left', label: `F${f + 1} Left Perimeter Wall`, x: -bW / 2, y: fy, z: zMid, w: 0.65, h: wallH, d: bD, colorHex: '#F1F5F9', step: wallStep, locked: f === 0 && isApartment },
        { type: 'wall_right', label: `F${f + 1} Right Perimeter Wall`, x: bW / 2, y: fy, z: zMid, w: 0.65, h: wallH, d: bD, colorHex: '#F1F5F9', step: wallStep, locked: f === 0 && isApartment },
        { type: 'roof_slab', label: `F${f + 1} RCC Roof Slab`, x: 0, y: fy + wallH, z: zMid, w: bW + 0.8, h: 0.65, d: bD + 0.8, colorHex: '#CBD5E1', step: f === 0 ? s9 : s6 },
        { type: 'railing', label: `F${f + 1} Balcony Glass Railing`, x: bW * 0.14, y: fy + (f === 0 ? 0.1 : wallH + 0.65), z: zMid + bD / 2 - 0.2, w: bW * 0.55, h: 3.1, d: 0.22, colorHex: '#7DD3FC', step: s9 },
        { type: 'cove_light', label: `F${f + 1} Warm Ceiling LED`, x: 0, y: fy + wallH - 0.35, z: zMid + bD * 0.22, w: bW * 0.68, h: 0.25, d: 0.28, colorHex: '#FDE047', step: s10 }
      );
    }

    const gY = 0.72;
    const partH = wallH - 0.4;

    // Ground/Main Floor Tiles across Living/Hall + Bedrooms
    items.push(
      { type: 'floor', label: 'Vitrified Marble Living Tiles', x: 0, y: gY, z: zMid + bD * 0.22, w: inW, h: 0.16, d: inD * 0.52, colorHex: '#F1F5F9', step: s5 },
      { type: 'floor', label: 'Warm Oak Bedroom Flooring', x: 0, y: gY, z: zMid - bD * 0.24, w: inW, h: 0.16, d: inD * 0.48, colorHex: '#D2A373', step: s5 }
    );

    // Internal Partition Walls & Detailed Rooms (for both Apartment 1/2/3BHK and Plot Homes)
    if (frontShops === 0 || floorCountToRender > 1) {
      const mBedX = -inW * 0.3;
      const mBedWallX = -inW * 0.12;
      const bathWallX = inW * 0.11;
      const rearSpanD = inD * 0.44;
      const rearCenterZ = zMid - bD * 0.25;

      // Partition 1: Master Bedroom right divider & front wall with door gap
      items.push(
        { type: 'partition_wall', label: 'Master Bedroom Partition', zone: 'Master Bedroom', x: mBedWallX, y: gY + 0.16, z: rearCenterZ, w: 0.42, h: partH, d: rearSpanD, colorHex: '#F1F5F9', step: s3 },
        { type: 'partition_wall', label: 'Master Bedroom Front Wall', x: -inW * 0.34, y: gY + 0.16, z: zDiv, w: inW * 0.3, h: partH, d: 0.42, colorHex: '#F8FAFC', step: s3 },
        { type: 'door', label: 'Master Bedroom Door', x: mBedWallX - 1.6, y: gY + 0.16, z: zDiv, w: Math.min(3.0, inW * 0.12), h: 7.0, d: 0.36, colorHex: '#B8844F', step: s4 },
        { type: 'window', label: 'Master Bed Window', x: mBedX, y: gY + 3.2, z: zMid - bD / 2 + 0.35, w: Math.min(4.2, inW * 0.18), h: 4.0, d: 0.3, colorHex: '#38BDF8', step: s4 },
        { type: 'curtain', label: 'Bedroom Sheer Curtain', x: mBedX, y: gY + 2.0, z: zMid - bD / 2 + 0.62, w: Math.min(4.6, inW * 0.2), h: 5.8, d: 0.25, colorHex: '#E2E8F0', step: s4 },
        { type: 'bed', label: 'Master King Bed', zone: 'Master Bedroom', x: mBedX - inW * 0.04, y: gY + 0.18, z: rearCenterZ - inD * 0.06, w: clamp(round1(inW * 0.2), 4.2, 6.0), h: 1.9, d: clamp(round1(inD * 0.18), 4.6, 6.2), colorHex: '#F8FAFC', step: s6 },
        { type: 'wardrobe', label: 'Master Sliding Wardrobe', x: -inW * 0.44, y: gY + 0.18, z: rearCenterZ + inD * 0.06, w: 1.9, h: Math.min(7.8, partH - 0.8), d: clamp(round1(inD * 0.16), 3.6, 5.4), colorHex: '#C4915C', step: s6 },
        { type: 'ac_unit', label: 'Master Split AC', x: mBedX, y: gY + wallH - 1.3, z: zMid - bD / 2 + 0.65, w: 2.8, h: 0.85, d: 0.65, colorHex: '#FFFFFF', step: s8 }
      );

      // Partition 2: Modern Bathroom in rear center
      items.push(
        { type: 'partition_wall', label: 'Bathroom Side Wall', zone: 'Bath', x: bathWallX, y: gY + 0.16, z: zMid - bD * 0.3, w: 0.42, h: partH, d: inD * 0.34, colorHex: '#E2E8F0', step: s3 },
        { type: 'door', label: 'Bathroom Flush Door', x: (mBedWallX + bathWallX) / 2 - 0.4, y: gY + 0.16, z: zMid - bD * 0.12, w: Math.min(2.6, inW * 0.11), h: 6.8, d: 0.32, colorHex: '#94A3B8', step: s4 },
        { type: 'shower_enclosure', label: 'Glass Shower Cubicle', x: mBedWallX + 1.4, y: gY + 0.18, z: zMid - bD * 0.41, w: clamp(round1(inW * 0.11), 2.4, 3.4), h: 6.8, d: clamp(round1(inD * 0.11), 2.4, 3.4), colorHex: '#7DD3FC', step: s6 },
        { type: 'wc_toilet', label: 'Wall-Hung WC & Flush', zone: 'Bath', x: bathWallX - 1.2, y: gY + 0.18, z: zMid - bD * 0.4, w: 1.5, h: 2.3, d: 2.1, colorHex: '#FFFFFF', step: s6 },
        { type: 'sink_counter', label: 'Bath Vanity Basin', x: bathWallX - 1.2, y: gY + 0.18, z: zMid - bD * 0.24, w: 1.5, h: 2.6, d: 2.2, colorHex: '#0F766E', step: s6 },
        { type: 'mirror', label: 'Backlit Bath Mirror', x: bathWallX - 0.35, y: gY + 3.6, z: zMid - bD * 0.24, w: 0.16, h: 2.4, d: 2.0, colorHex: '#7DD3FC', step: s6 }
      );

      if (bhkCount >= 2 || !isApartment) {
        // Rear-Right Bedroom 2
        const b2X = inW * 0.3;
        items.push(
          { type: 'partition_wall', label: 'Bedroom 2 Front Wall', zone: 'Bedroom 2', x: inW * 0.34, y: gY + 0.16, z: zDiv, w: inW * 0.28, h: partH, d: 0.42, colorHex: '#F8FAFC', step: s3 },
          { type: 'door', label: 'Bedroom 2 Door', x: bathWallX + 1.5, y: gY + 0.16, z: zDiv, w: Math.min(2.9, inW * 0.12), h: 7.0, d: 0.36, colorHex: '#B8844F', step: s4 },
          { type: 'window', label: 'Bedroom 2 Window', x: b2X, y: gY + 3.2, z: zMid - bD / 2 + 0.35, w: Math.min(3.8, inW * 0.16), h: 4.0, d: 0.3, colorHex: '#38BDF8', step: s4 },
          { type: 'curtain', label: 'Bedroom 2 Curtain', x: b2X, y: gY + 2.0, z: zMid - bD / 2 + 0.62, w: Math.min(4.2, inW * 0.18), h: 5.8, d: 0.25, colorHex: '#E2E8F0', step: s4 },
          { type: 'bed', label: 'Queen Bedroom 2 Bed', zone: 'Bedroom 2', x: b2X + inW * 0.04, y: gY + 0.18, z: rearCenterZ - inD * 0.06, w: clamp(round1(inW * 0.18), 3.8, 5.4), h: 1.8, d: clamp(round1(inD * 0.17), 4.4, 5.8), colorHex: '#F1F5F9', step: s6 },
          { type: 'wardrobe', label: 'Bedroom 2 Wardrobe', x: inW * 0.44, y: gY + 0.18, z: rearCenterZ + inD * 0.06, w: 1.8, h: Math.min(7.6, partH - 0.8), d: clamp(round1(inD * 0.15), 3.4, 4.8), colorHex: '#D2A373', step: s6 }
        );
      }

      if (bhkCount >= 3) {
        // Front-Left Guest / Kids Room 3 for 3BHK
        items.push(
          { type: 'partition_wall', label: 'Bedroom 3 Divider Wall', zone: 'Bedroom 3', x: -inW * 0.18, y: gY + 0.16, z: zMid + bD * 0.16, w: 0.42, h: partH, d: inD * 0.3, colorHex: '#F1F5F9', step: s3 },
          { type: 'bed', label: 'Kids / Guest Bed 3', zone: 'Bedroom 3', x: -inW * 0.35, y: gY + 0.18, z: zMid + bD * 0.16, w: clamp(round1(inW * 0.15), 3.2, 4.6), h: 1.7, d: clamp(round1(inD * 0.15), 4.0, 5.2), colorHex: '#E2E8F0', step: s6 },
          { type: 'desk', label: 'Bedroom 3 Study Desk', x: -inW * 0.36, y: gY + 0.18, z: zMid + bD * 0.36, w: 3.4, h: 2.5, d: 1.8, colorHex: '#D2A373', step: s8 }
        );
      }

      // Front-Right Open Modular Kitchen + Chimney + Island
      items.push(
        { type: 'cabinet_base', label: 'Modular Kitchen Base', zone: 'Kitchen', x: inW * 0.41, y: gY + 0.18, z: zMid + bD * 0.22, w: 2.1, h: 2.8, d: clamp(round1(inD * 0.26), 5.0, 8.2), colorHex: '#0F766E', step: s7 },
        { type: 'sink_counter', label: 'Granite Counter & Steel Sink', x: inW * 0.41, y: gY + 2.98, z: zMid + bD * 0.22, w: 2.2, h: 0.3, d: clamp(round1(inD * 0.27), 5.2, 8.4), colorHex: '#1E293B', step: s7 },
        { type: 'cabinet_upper', label: 'Acrylic Upper Wall Cabinets', x: inW * 0.43, y: gY + 5.1, z: zMid + bD * 0.22, w: 1.3, h: 2.4, d: clamp(round1(inD * 0.22), 4.2, 6.8), colorHex: '#EA580C', step: s7 },
        { type: 'chimney', label: 'Auto-Clean Kitchen Chimney', x: inW * 0.41, y: gY + 5.2, z: zMid + bD * 0.14, w: 1.4, h: 2.4, d: 2.2, colorHex: '#334155', step: s7 },
        { type: 'fridge', label: 'Double-Door Refrigerator', x: inW * 0.41, y: gY + 0.18, z: zMid + bD * 0.4, w: 2.2, h: 5.8, d: 2.2, colorHex: '#475569', step: s7 },
        { type: 'island', label: 'Breakfast Counter Island', x: inW * 0.18, y: gY + 0.18, z: zMid + bD * 0.22, w: 1.8, h: 2.9, d: clamp(round1(inD * 0.18), 3.6, 5.6), colorHex: '#E2E8F0', step: s7 },
        { type: 'pendant_light', label: 'Kitchen Island Pendants', x: inW * 0.18, y: gY + 6.4, z: zMid + bD * 0.22, w: 0.8, h: 2.2, d: 3.2, colorHex: '#FBBF24', step: s9 }
      );

      // Front-Left / Center Living & Dining Lounge
      const livX = bhkCount >= 3 ? inW * 0.02 : -inW * 0.2;
      items.push(
        { type: 'tv_unit', label: 'Floating Living TV Wall', x: livX - 0.6, y: gY + 1.6, z: zDiv + 0.72, w: clamp(round1(inW * 0.18), 4.0, 5.8), h: 3.4, d: 0.75, colorHex: '#334155', step: s8 },
        { type: 'rug', label: 'Woven Living Area Rug', x: livX, y: gY + 0.19, z: zMid + bD * 0.22, w: clamp(round1(inW * 0.22), 4.6, 6.8), h: 0.08, d: clamp(round1(inD * 0.16), 3.8, 5.4), colorHex: '#E2E8F0', step: s8 },
        { type: 'sofa', label: 'Modern Linen Living Sofa', zone: 'Living Hall', x: livX, y: gY + 0.24, z: zMid + bD * 0.3, w: clamp(round1(inW * 0.22), 4.8, 7.0), h: 2.6, d: 2.7, colorHex: '#64748B', step: s8 },
        { type: 'dining_table', label: 'Oak Family Dining Set', x: inW * 0.02, y: gY + 0.18, z: zMid + bD * 0.08, w: clamp(round1(inW * 0.15), 3.6, 5.2), h: 2.5, d: 2.8, colorHex: '#C4915C', step: s8 },
        { type: 'pendant_light', label: 'Warm Chandelier Pendant', x: inW * 0.02, y: gY + 6.6, z: zMid + bD * 0.08, w: 1.4, h: 2.0, d: 1.4, colorHex: '#FDE047', step: s9 },
        { type: 'plant', label: 'Indoor Living Palm', x: -inW * 0.44, y: gY + 0.18, z: zMid + bD * 0.4, w: 1.6, h: 3.8, d: 1.6, colorHex: '#16A34A', step: s10 }
      );
    }

    if (frontShops > 0) {
      const shopSpan = Math.min(bW * 0.85, frontShops * 9.2);
      for (let i = 0; i < frontShops; i += 1) {
        items.push({ type: 'shop_shutter', label: `Shop Bay #${i + 1}`, x: -shopSpan / 2 + (i + 0.5) * (shopSpan / frontShops), y: 0.72, z: zMid + bD / 2 + 0.15, w: shopSpan / frontShops - 0.8, h: Math.min(8.5, wallH - 1), d: 0.45, colorHex: '#1E293B', step: s6 });
      }
    } else {
      items.push({ type: 'door', label: 'Main Teakwood Entry Door', x: -bW * 0.38, y: gY, z: zMid + bD / 2 - 0.2, w: 3.6, h: 7.2, d: 0.42, colorHex: '#B8844F', step: s4 });
    }

    if (!isApartment && (floors > 1 || hasRental)) {
      items.push({ type: 'staircase', label: 'Main Duplex Staircase', x: bW * 0.4, y: gY, z: zMid + bD * 0.1, w: 3.0, h: wallH, d: 5.2, colorHex: '#D2A373', step: s5 });
    }
    if (!isApartment && (hasGarden || hasParking)) {
      items.push({ type: 'plant', label: 'Front Garden & Tree', x: -widthFt * 0.32, y: 0.72, z: lengthFt * 0.4, w: 3.2, h: 5.4, d: 3.2, colorHex: '#16A34A', step: s10 });
      const s11 = pushStep('मुख्य गेट व पार्किंग शेड', 'Install gate & parking pergola canopy', 'Main gate aur parking shade lagayein', 'MS Slider Gate & WPC Canopy', 'चरण 11: मुख्य गेट और पार्किंग शेड तैयार है।', 'Step 11: Main gate and parking canopy installed.', 'Step 11: Main gate aur parking canopy ready.');
      items.push({ type: 'pergola', label: 'Parking Shade Canopy', x: -widthFt * 0.16, y: 0.72, z: lengthFt * 0.4, w: Math.min(9, widthFt * 0.44), h: 8.2, d: 4.4, colorHex: '#334155', step: s11 });
    }
  } else {
    const labelMap = {
      shop_counter: { hi: 'दुकान/काउंटर', en: 'Shop Interior' },
      modular_kitchen: { hi: 'मॉड्यूलर किचन', en: 'Modular Kitchen' },
      master_bedroom: { hi: 'बेडरूम व अलमारी', en: 'Master Bedroom' },
      bathroom_remodel: { hi: 'आधुनिक बाथरूम', en: 'Modern Bathroom' },
      office_study: { hi: 'ऑफिस / स्टडी रूम', en: 'Office & Study Cabin' },
      dining_room: { hi: 'डाइनिंग रूम', en: 'Dining Room' },
      pooja_mandir: { hi: 'पूजा मंदिर रूम', en: 'Pooja Mandir Room' },
      living_room: { hi: 'लिविंग हॉल', en: 'Living Room' },
    };
    const meta = labelMap[detectedSpace] || labelMap.living_room;

    const s1 = pushStep(`मौजूदा ${meta.hi} की दीवारें लॉक`, `Lock ${meta.en} walls & dimensions`, `${meta.en} walls aur size lock karein`, 'Room Survey', `चरण 1: ${widthFt}×${lengthFt} फीट कमरा लॉक हो रहा है।`, `Step 1: Locking ${widthFt}x${lengthFt} ft room shell.`, `Step 1: ${widthFt}x${lengthFt} ft room lock ho raha hai.`, true);
    const s2 = pushStep('दीवार पुट्टी व वाटरप्रूफ प्राइमर', 'Wall putty & primer coat', 'Walls par putty aur primer lagayein', 'Waterproof Putty & Primer', 'चरण 2: दीवारों पर पुट्टी हो रही है।', 'Step 2: Smoothing and priming walls.', 'Step 2: Putty aur primer lag raha hai.');
    const s3 = pushStep('फर्श टाइल्स / वुडन फ्लोरिंग', 'Lay vitrified tiles / wood planks', 'Floor tiles ya wooden planks lagayein', 'Vitrified Matte Tiles', 'चरण 3: फर्श पर नई टाइल्स बिछ रही हैं।', 'Step 3: Laying floor tiles.', 'Step 3: Floor tiles fit ho rahi hain.');
    const s4 = pushStep('मुख्य एक्सेंट पेंट व वॉल पैनल', 'Feature accent paint & wall cladding', 'Feature wall panelling lagayein', 'WPC Louvers & Royal Paint', 'चरण 4: मुख्य दीवार पर एक्सेंट पैनल लग रहा है।', 'Step 4: Mounting accent wall panelling.', 'Step 4: Main wall par cladding lag rahi hai.');
    const s5 = pushStep('मजबूत BWP 710 बेस संरचना', 'Build BWP 710 base carcass & plinth', 'BWP ply base structure banayein', '19mm BWP IS-710 Ply', 'चरण 5: निचला मजबूत ढांचा बन रहा है।', 'Step 5: Building base structure.', 'Step 5: Base structure ban raha hai.');
    const s6 = pushStep(`मुख्य ${meta.hi} यूनिट फिटिंग`, `Fit primary ${meta.en} focal centerpiece`, `Main ${meta.en} unit install karein`, 'Granite / BWP Ply / Fittings', 'चरण 6: मुख्य यूनिट अपनी सही जगह पर लग रही है।', `Step 6: Installing primary ${meta.en} unit.`, `Step 6: Main ${meta.en} unit fit ho rahi hai.`);
    const s7 = pushStep('वार्डरोब / ऊपरी कैबिनेट्स / स्टोरेज', 'Mount overhead storage & cabinets', 'Storage racks aur cabinets fit karein', 'Soft-Close Hinges & Glass', 'चरण 7: स्टोरेज कैबिनेट्स व शेल्व्स लग रही हैं।', 'Step 7: Installing storage cabinets.', 'Step 7: Storage racks aur cabinets lag rahe hain.');
    const s8 = pushStep('मिरर, अप्लायंसेज व सहायक फर्नीचर', 'Fit mirror, AC, appliances & side units', 'Mirror, AC aur side units lagayein', 'Tempered Glass & Concealed Wiring', 'चरण 8: सहायक अप्लायंसेज व शीशा लग रहा है।', 'Step 8: Fitting appliances and accessories.', 'Step 8: Side units aur appliances set ho rahe hain.');
    const s9 = pushStep('गर्म कोव LED व प्रोफाइल लाइटिंग', 'Wire warm cove & strip LED lights', 'Warm LED profile lights jalayein', '3000K COB & Strip LEDs', 'चरण 9: गर्म एलईडी लाइटें लग रही हैं।', 'Step 9: Illuminating warm LED strips.', 'Step 9: Warm LED lights lag rahi hain.');
    const s10 = pushStep('रग, इनडोर पौधे व फाइनल 360° टूर', 'Add area rug, plants & 360° reveal', 'Rug, indoor plants aur final tour', 'Area Rug & Planters', `चरण 10: आपका ${meta.hi} तैयार है!`, `Step 10: Your ${meta.en} is complete!`, `Step 10: Aapka ${meta.en} bilkul taiyaar hai!`);

    items.push(
      { type: 'floor', label: `${meta.en} Base Floor (Locked)`, x: 0, y: 0, z: 0, w: widthFt, h: 0.45, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true },
      { type: 'wall_back', label: 'Back Wall (Locked)', x: 0, y: 0.45, z: -lengthFt / 2, w: widthFt, h: wallH, d: 0.65, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'wall_left', label: 'Left Wall (Locked)', x: -widthFt / 2, y: 0.45, z: 0, w: 0.65, h: wallH, d: lengthFt, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'window', label: 'Room Window (Locked)', x: round1(widthFt * 0.24), y: 3.5, z: -lengthFt / 2 + 0.35, w: Math.min(3.8, clearW * 0.3), h: 4.2, d: 0.3, colorHex: '#38BDF8', step: s1, locked: true },
      { type: 'wall_back', label: 'Putty & Primer Wall', x: 0, y: 0.48, z: -lengthFt / 2 + 0.32, w: clearW, h: wallH - 0.1, d: 0.14, colorHex: '#F8FAFC', step: s2 },
      { type: 'floor', label: detectedSpace === 'master_bedroom' || detectedSpace === 'office_study' ? 'Oak Wood Floor Planks' : 'Vitrified Tile Floor', x: 0, y: 0.46, z: 0, w: clearW, h: 0.16, d: clearD, colorHex: detectedSpace === 'master_bedroom' || detectedSpace === 'office_study' ? '#D2A373' : '#F1F5F9', step: s3 },
      { type: 'wall_art', label: 'Fluted Accent Panel', x: 0, y: 1.0, z: -lengthFt / 2 + 0.45, w: clearW * 0.68, h: wallH - 1.4, d: 0.22, colorHex: detectedSpace === 'modular_kitchen' ? '#0F766E' : '#334155', step: s4 }
    );

    if (detectedSpace === 'shop_counter') {
      items.push(
        { type: 'cabinet_base', label: 'Display Counter Base', x: -widthFt * 0.14, y: 0.62, z: lengthFt * 0.16, w: clearW * 0.5, h: 2.8, d: 2.1, colorHex: '#334155', step: s5 },
        { type: 'counter', label: 'Front Shop Billing Counter', x: -widthFt * 0.14, y: 3.42, z: lengthFt * 0.16, w: clearW * 0.52, h: 0.28, d: 2.3, colorHex: '#F8FAFC', step: s6 },
        { type: 'glass_shelf', label: 'Glass Showcase Display', x: widthFt * 0.24, y: 0.62, z: lengthFt * 0.16, w: clearW * 0.34, h: 3.1, d: 2.2, colorHex: '#38BDF8', step: s6 },
        { type: 'cabinet_upper', label: 'Back Wall Storage Racks', x: 0, y: 0.9, z: -lengthFt / 2 + 1.1, w: clearW * 0.86, h: 7.4, d: 1.4, colorHex: '#C4915C', step: s7 },
        { type: 'mirror', label: 'Brand Wall Mirror Panel', x: 0, y: 4.5, z: -lengthFt / 2 + 0.6, w: clearW * 0.35, h: 2.8, d: 0.2, colorHex: '#7DD3FC', step: s8 },
        { type: 'cove_light', label: 'LED Profile Display Lights', x: 0, y: wallH - 0.5, z: -lengthFt / 2 + 1.5, w: clearW * 0.84, h: 0.28, d: 0.35, colorHex: '#FEF08A', step: s9 },
        { type: 'plant', label: 'Entrance Shop Planter', x: -widthFt * 0.34, y: 0.62, z: lengthFt * 0.34, w: 1.8, h: 3.6, d: 1.8, colorHex: '#16A34A', step: s10 }
      );
    } else if (detectedSpace === 'modular_kitchen') {
      items.push(
        { type: 'cabinet_base', label: 'BWP 710 Kitchen Base Cabinets', zone: 'Kitchen', x: 0, y: 0.62, z: -lengthFt / 2 + 1.5, w: clearW * 0.8, h: 2.9, d: 2.1, colorHex: '#0F766E', step: s5 },
        { type: 'sink_counter', label: 'Black Granite & Steel Sink', x: 0, y: 3.52, z: -lengthFt / 2 + 1.5, w: clearW * 0.82, h: 0.32, d: 2.3, colorHex: '#1E293B', step: s6 },
        { type: 'cabinet_upper', label: 'Upper Acrylic Wall Cabinets', x: -widthFt * 0.1, y: 5.5, z: -lengthFt / 2 + 1.1, w: clearW * 0.54, h: 2.6, d: 1.3, colorHex: '#EA580C', step: s7 },
        { type: 'chimney', label: 'Auto-Clean Glass Chimney', x: widthFt * 0.16, y: 5.4, z: -lengthFt / 2 + 1.35, w: Math.min(2.6, clearW * 0.2), h: 2.8, d: 1.5, colorHex: '#334155', step: s7 },
        { type: 'fridge', label: 'Double-Door Refrigerator', x: widthFt * 0.36, y: 0.62, z: -lengthFt / 2 + 1.5, w: Math.min(2.6, clearW * 0.2), h: 6.2, d: 2.2, colorHex: '#475569', step: s8 },
        { type: 'island', label: 'Breakfast Island Counter', x: 0, y: 0.62, z: lengthFt * 0.16, w: Math.min(6.4, clearW * 0.48), h: 3.0, d: 2.4, colorHex: '#E2E8F0', step: s8 },
        { type: 'pendant_light', label: 'Island Hanging Pendants', x: 0, y: 6.8, z: lengthFt * 0.16, w: Math.min(3.6, clearW * 0.32), h: 2.2, d: 0.8, colorHex: '#FBBF24', step: s9 },
        { type: 'cove_light', label: 'Under-Cabinet Warm LEDs', x: 0, y: 5.2, z: -lengthFt / 2 + 1.4, w: clearW * 0.72, h: 0.24, d: 0.28, colorHex: '#FDE047', step: s9 },
        { type: 'plant', label: 'Kitchen Herb Planter', x: -widthFt * 0.3, y: 0.62, z: lengthFt * 0.28, w: 1.6, h: 3.2, d: 1.6, colorHex: '#16A34A', step: s10 }
      );
    } else if (detectedSpace === 'master_bedroom') {
      const bedW = clamp(round1(clearW * 0.5), 4.5, 6.6);
      const bedD = clamp(round1(clearD * 0.46), 5.2, 6.8);
      items.push(
        { type: 'curtain', label: 'Window Floor-Length Drapes', x: round1(widthFt * 0.24), y: 1.2, z: -lengthFt / 2 + 0.62, w: Math.min(4.4, clearW * 0.34), h: 7.4, d: 0.28, colorHex: '#CBD5E1', step: s4 },
        { type: 'cabinet_base', label: 'Hydraulic Storage Bed Frame', zone: 'Master Bedroom', x: -widthFt * 0.08, y: 0.62, z: -lengthFt * 0.14, w: bedW, h: 1.2, d: bedD, colorHex: '#D2A373', step: s5 },
        { type: 'bed', label: 'Cushioned King Bed & Mattress', x: -widthFt * 0.08, y: 1.82, z: -lengthFt * 0.14, w: bedW - 0.2, h: 1.1, d: bedD - 0.2, colorHex: '#F8FAFC', step: s6 },
        { type: 'wardrobe', label: 'Sliding 3-Door Wardrobe', x: widthFt * 0.34, y: 0.62, z: -lengthFt * 0.05, w: Math.min(2.4, clearW * 0.22), h: Math.min(8.5, wallH - 1.1), d: Math.min(6.2, clearD * 0.5), colorHex: '#C4915C', step: s7 },
        { type: 'tv_unit', label: 'Bedroom Floating TV Console', x: -widthFt * 0.08, y: 1.6, z: lengthFt / 2 - 1.0, w: Math.min(5.6, clearW * 0.5), h: 3.6, d: 0.9, colorHex: '#334155', step: s8 },
        { type: 'ac_unit', label: 'Inverter Split AC', x: -widthFt * 0.08, y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.0, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Ceiling Warm Cove Lights', x: 0, y: wallH - 0.35, z: 0, w: clearW * 0.78, h: 0.25, d: 0.25, colorHex: '#FEF08A', step: s9 },
        { type: 'rug', label: 'Plush Bedroom Area Rug', x: -widthFt * 0.08, y: 0.63, z: lengthFt * 0.08, w: bedW + 1.2, h: 0.08, d: isCompact ? 3.2 : 4.2, colorHex: '#E2E8F0', step: s10 },
        { type: 'plant', label: 'Indoor Corner Plant', x: -widthFt * 0.34, y: 0.62, z: lengthFt * 0.28, w: 1.8, h: 3.8, d: 1.8, colorHex: '#16A34A', step: s10 }
      );
    } else if (detectedSpace === 'bathroom_remodel') {
      items.push(
        { type: 'cabinet_base', label: 'Floating Vanity Cabinet', zone: 'Bath Vanity', x: -widthFt * 0.2, y: 1.3, z: -lengthFt / 2 + 1.2, w: Math.min(4.2, clearW * 0.42), h: 1.8, d: 1.7, colorHex: '#C4915C', step: s5 },
        { type: 'sink_counter', label: 'Quartz Basin Counter & Tap', x: -widthFt * 0.2, y: 3.1, z: -lengthFt / 2 + 1.2, w: Math.min(4.4, clearW * 0.44), h: 0.35, d: 1.8, colorHex: '#1E293B', step: s6 },
        { type: 'shower_enclosure', label: 'Toughened Glass Shower & Rainhead', zone: 'Shower', x: widthFt * 0.22, y: 0.62, z: -lengthFt * 0.08, w: Math.min(3.6, clearW * 0.34), h: 7.4, d: Math.min(4.6, clearD * 0.44), colorHex: '#7DD3FC', step: s7 },
        { type: 'mirror', label: 'Backlit Vanity LED Mirror', x: -widthFt * 0.2, y: 4.1, z: -lengthFt / 2 + 0.55, w: Math.min(3.4, clearW * 0.34), h: 3.0, d: 0.16, colorHex: '#7DD3FC', step: s8 },
        { type: 'wc_toilet', label: 'Wall-Hung Ceramic WC & Flush', zone: 'WC', x: -widthFt * 0.22, y: 0.62, z: lengthFt * 0.18, w: 1.7, h: 2.5, d: 2.2, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Waterproof Mirror & Cove LED', x: -widthFt * 0.2, y: wallH - 0.5, z: -lengthFt / 2 + 1.1, w: clearW * 0.6, h: 0.22, d: 0.25, colorHex: '#FEF08A', step: s9 },
        { type: 'plant', label: 'Moisture-Loving Bath Fern', x: widthFt * 0.32, y: 0.62, z: lengthFt * 0.3, w: 1.4, h: 2.6, d: 1.4, colorHex: '#16A34A', step: s10 }
      );
    } else if (detectedSpace === 'office_study') {
      items.push(
        { type: 'cabinet_base', label: 'Low File Storage Credenza', x: 0, y: 0.62, z: -lengthFt / 2 + 1.2, w: clearW * 0.68, h: 2.3, d: 1.5, colorHex: '#334155', step: s5 },
        { type: 'desk', label: 'Executive Dual-Monitor Desk', x: -widthFt * 0.08, y: 0.62, z: lengthFt * 0.1, w: Math.min(6.2, clearW * 0.56), h: 2.6, d: 2.6, colorHex: '#D2A373', step: s6 },
        { type: 'wardrobe', label: 'Full-Height Bookshelf & Locker', x: widthFt * 0.34, y: 0.62, z: -lengthFt * 0.06, w: 2.0, h: Math.min(8.0, wallH - 1.4), d: Math.min(5.0, clearD * 0.4), colorHex: '#C4915C', step: s7 },
        { type: 'ac_unit', label: 'Silent Split AC', x: 0, y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.1, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Anti-Glare Linear Profile LED', x: 0, y: wallH - 0.35, z: 0, w: clearW * 0.76, h: 0.22, d: 0.25, colorHex: '#FEF08A', step: s9 },
        { type: 'rug', label: 'Under-Desk Acoustic Carpet', x: -widthFt * 0.06, y: 0.63, z: lengthFt * 0.1, w: clearW * 0.56, h: 0.08, d: clearD * 0.42, colorHex: '#CBD5E1', step: s10 },
        { type: 'plant', label: 'Office Desk Palm', x: -widthFt * 0.34, y: 0.62, z: lengthFt * 0.28, w: 1.6, h: 3.6, d: 1.6, colorHex: '#16A34A', step: s10 }
      );
    } else if (detectedSpace === 'dining_room') {
      items.push(
        { type: 'cabinet_base', label: 'Crockery Buffet Console', x: 0, y: 0.62, z: -lengthFt / 2 + 1.2, w: clearW * 0.62, h: 2.9, d: 1.6, colorHex: '#C4915C', step: s5 },
        { type: 'dining_table', label: '6-Seater Teak Dining Table', x: 0, y: 0.62, z: lengthFt * 0.08, w: Math.min(6.8, clearW * 0.56), h: 2.6, d: Math.min(3.8, clearD * 0.34), colorHex: '#D2A373', step: s6 },
        { type: 'glass_shelf', label: 'Glass Crockery Display', x: 0, y: 3.55, z: -lengthFt / 2 + 1.0, w: clearW * 0.56, h: 3.8, d: 1.1, colorHex: '#7DD3FC', step: s7 },
        { type: 'ac_unit', label: 'Dining Zone Split AC', x: 0, y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.0, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Warm Chandelier Cove LEDs', x: 0, y: wallH - 0.4, z: lengthFt * 0.08, w: clearW * 0.65, h: 0.25, d: 0.25, colorHex: '#FDE047', step: s9 },
        { type: 'rug', label: 'Dining Area Woven Rug', x: 0, y: 0.63, z: lengthFt * 0.08, w: clearW * 0.64, h: 0.08, d: clearD * 0.46, colorHex: '#E2E8F0', step: s10 },
        { type: 'plant', label: 'Corner Indoor Ficus', x: widthFt * 0.34, y: 0.62, z: -lengthFt * 0.28, w: 1.8, h: 4.0, d: 1.8, colorHex: '#16A34A', step: s10 }
      );
    } else if (detectedSpace === 'pooja_mandir') {
      items.push(
        { type: 'cabinet_base', label: 'White Marble Raised Platform', x: 0, y: 0.62, z: -lengthFt / 2 + 1.4, w: clearW * 0.56, h: 1.2, d: 2.2, colorHex: '#F8FAFC', step: s5 },
        { type: 'wardrobe', label: 'Carved Teak Pooja Mandir', x: 0, y: 1.82, z: -lengthFt / 2 + 1.2, w: clearW * 0.48, h: 6.2, d: 1.8, colorHex: '#D2A373', step: s6 },
        { type: 'glass_shelf', label: 'Brass Bell & Lamp Niche', x: 0, y: 3.2, z: -lengthFt / 2 + 1.3, w: clearW * 0.42, h: 2.8, d: 1.2, colorHex: '#FBBF24', step: s7 },
        { type: 'cove_light', label: 'Backlit Jaali Warm Halo', x: 0, y: 7.8, z: -lengthFt / 2 + 1.0, w: clearW * 0.6, h: 0.25, d: 0.25, colorHex: '#FDE047', step: s9 },
        { type: 'rug', label: 'Prayer Mat / Wool Rug', x: 0, y: 0.63, z: lengthFt * 0.12, w: clearW * 0.44, h: 0.08, d: 3.4, colorHex: '#FDBA74', step: s10 },
        { type: 'plant', label: 'Indoor Tulsi Planter', x: widthFt * 0.3, y: 0.62, z: lengthFt * 0.22, w: 1.5, h: 3.0, d: 1.5, colorHex: '#16A34A', step: s10 }
      );
    } else {
      // Modern Living Room — architectural cutaway staging:
      // Back wall (-z): sage-emerald sofa facing forward + sunlit window drapes + side credenza
      // Left wall (-x): single cohesive fluted-oak TV unit facing +x (never blocks camera lens!)
      // Center: dedicated low oak coffee_table (zero dining chairs!) on textured woven area rug
      items.push(
        { type: 'curtain', label: 'Window Floor-Length Drapes', x: round1(widthFt * 0.24), y: 1.2, z: -lengthFt / 2 + 0.62, w: Math.min(4.2, clearW * 0.32), h: 7.4, d: 0.28, colorHex: '#EFE9DE', step: s4 },
        { type: 'cabinet_base', label: 'Window Side Oak Credenza', x: round1(widthFt * 0.24), y: 0.62, z: -lengthFt / 2 + 1.05, w: Math.min(3.8, clearW * 0.34), h: 1.9, d: 1.25, colorHex: '#C4915C', step: s5 },
        { type: 'sofa', label: 'Sage Linen Lounge Sofa', zone: 'Living Lounge', x: round1(-widthFt * 0.08), y: 0.62, z: round1(-lengthFt / 2 + 2.25), w: Math.min(6.8, clearW * 0.6), h: 2.75, d: 2.85, colorHex: '#486A60', step: s6 },
        { type: 'tv_unit', label: 'Fluted Oak TV Feature Wall', x: round1(-widthFt / 2 + 1.05), y: 0.62, z: round1(lengthFt * 0.14), w: Math.min(6.2, clearD * 0.5), h: 4.8, d: 1.15, rotY: Math.PI / 2, colorHex: '#334155', step: s7 },
        { type: 'coffee_table', label: 'Low Oak Center Coffee Table', x: round1(-widthFt * 0.04), y: 0.62, z: round1(-lengthFt * 0.05), w: Math.min(3.6, clearW * 0.34), h: 1.35, d: 2.1, colorHex: '#C99A69', step: s8 },
        { type: 'pendant_light', label: 'Center Pendant Chandelier', x: round1(-widthFt * 0.04), y: wallH - 2.3, z: round1(-lengthFt * 0.05), w: 1.5, h: 2.0, d: 1.5, colorHex: '#FDE047', step: s9 },
        { type: 'ac_unit', label: 'Split AC Unit', x: round1(-widthFt * 0.08), y: wallH - 1.35, z: -lengthFt / 2 + 0.65, w: 3.0, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Concealed Ceiling Cove LEDs', x: 0, y: wallH - 0.35, z: 0, w: clearW * 0.82, h: 0.25, d: 0.25, colorHex: '#FDE047', step: s9 },
        { type: 'rug', label: 'Woven Living Area Rug', x: round1(-widthFt * 0.04), y: 0.63, z: round1(-lengthFt * 0.04), w: clearW * 0.62, h: 0.08, d: clearD * 0.44, colorHex: '#E5DCCD', step: s10 },
        { type: 'plant', label: 'Indoor Areca Fan Palm', x: round1(-widthFt * 0.36), y: 0.62, z: round1(-lengthFt * 0.32), w: 2.0, h: 4.8, d: 2.0, colorHex: '#2D6A4F', step: s10 }
      );
    }
  }

  return {
    items: applyUserPromptDirectives(
      lockItemsInsideBounds(items, widthFt, lengthFt),
      userPrompt,
      widthFt,
      lengthFt,
      rawSteps.length
    ),
    buildSteps: rawSteps,
    spaceCalculation: clearances,
  };
}

/**
 * Deterministic prompt-obedience engine: enforces explicit user remove / add / color
 * instructions on top of any generated or preset 3D scene so the user's wishes ALWAYS win.
 */
function applyUserPromptDirectives(items, rawPrompt, widthFt, lengthFt, maxStep = 10) {
  const q = String(rawPrompt || '').toLowerCase().trim();
  if (!q || !Array.isArray(items)) return items || [];

  const colorMap = [
    { rx: /\b(navy|dark blue|royal blue|neela|nila)\b|नीला|नेवी/, hex: '#1E3A8A', name: 'Navy Blue' },
    { rx: /\b(blue|sky blue)\b/, hex: '#2563EB', name: 'Blue' },
    { rx: /\b(sage|olive|mint)\b/, hex: '#486A60', name: 'Sage' },
    { rx: /\b(green|emerald|hara)\b|हरा/, hex: '#15803D', name: 'Emerald Green' },
    { rx: /\b(red|maroon|crimson|laal|lal)\b|लाल/, hex: '#991B1B', name: 'Crimson Red' },
    { rx: /\b(yellow|mustard|gold|peela|pila)\b|पीला/, hex: '#D97706', name: 'Mustard Gold' },
    { rx: /\b(orange|terracotta|saffron|narangi)\b|नारंगी/, hex: '#C2410C', name: 'Terracotta' },
    { rx: /\b(teal|aqua|turquoise|firozi)\b/, hex: '#0F766E', name: 'Teal' },
    { rx: /\b(pink|blush|rose|gulabi)\b|गुलाबी/, hex: '#BE185D', name: 'Rose Pink' },
    { rx: /\b(purple|violet|lavender|baingani)\b/, hex: '#6D28D9', name: 'Purple' },
    { rx: /\b(black|charcoal|dark grey|dark gray|kala|kaala)\b|काला/, hex: '#1E293B', name: 'Charcoal' },
    { rx: /\b(grey|gray|slate|ash)\b|ग्रे/, hex: '#64748B', name: 'Slate Grey' },
    { rx: /\b(brown|walnut|wood|teak|oak|bhura|chocolate)\b|भूरा|लकड़ी/, hex: '#92400E', name: 'Walnut Brown' },
    { rx: /\b(beige|cream|oat|ivory|taupe)\b|क्रीम/, hex: '#D6CCB8', name: 'Warm Beige' },
    { rx: /\b(white|safed)\b|सफेद/, hex: '#F1F5F9', name: 'Crisp White' },
  ];

  const extractColorFor = (targetRegex) => {
    const clauses = q.split(/[,.;&]|(?:\band\b|\baur\b)/i);
    for (const cl of clauses) {
      if (targetRegex.test(cl)) {
        for (const cm of colorMap) {
          if (cm.rx.test(cl)) return { hex: cm.hex, name: cm.name };
        }
      }
    }
    return null;
  };

  const applyColorLabel = (label, colorName) => {
    const raw = String(label || '').trim();
    if (!colorName || !raw) return raw;
    const stripped = raw.replace(
      /^(?:Navy Blue|Sky Blue|Blue|Sage|Olive|Mint|Emerald Green|Green|Crimson Red|Maroon|Red|Mustard Gold|Yellow|Terracotta|Orange|Teal|Rose Pink|Pink|Purple|Charcoal|Slate Grey|Black|Grey|Gray|Walnut Brown|Walnut|Brown|Warm Beige|Beige|Cream|Crisp White|White|Carved Teak|Fluted Oak|Low Oak|Teak|Oak|Requested)\s+/i,
      ''
    );
    return `${colorName} ${stripped || raw}`;
  };

  const isRemoved = (rx) => {
    const clauses = q.split(/[,.;&]|(?:\band\b|\baur\b)/i);
    return clauses.some((cl) => {
      if (!rx.test(cl)) return false;
      return /\b(no|without|remove|delete|hide|skip|bina|mat|nahi|hatao|hatana|hata)\b|बिना|हटाओ|हटा|नहीं|मत/.test(cl);
    });
  };

  const removeRules = [
    { types: ['ac_unit'], rx: /\bac\b|air\s*condition|एसी/ },
    { types: ['tv_unit'], rx: /\btv\b|television|टीवी/ },
    { types: ['rug'], rx: /\brug\b|carpet|कालीन|रग/ },
    { types: ['plant', 'planter_box'], rx: /\bplant|palm|tree|gamla|पौध|पेड़/ },
    { types: ['curtain'], rx: /\bcurtain|drape|parda|पर्द/ },
    { types: ['coffee_table'], rx: /\bcoffee\s*table|center\s*table|teapoy/ },
    { types: ['sofa'], rx: /\bsofa|couch|सोफा/ },
    { types: ['pendant_light'], rx: /\bpendant|chandelier|झूमर/ },
    { types: ['wardrobe'], rx: /\bwardrobe|almirah|almari|अलमारी/ },
    { types: ['desk'], rx: /\bdesk|study|computer\s*table/ },
    { types: ['dining_table'], rx: /\bdining/ },
    { types: ['bed'], rx: /\bbed\b|पलंग|बेड/ },
  ];

  let next = items.filter((it) => {
    if (it.locked) return true;
    for (const r of removeRules) {
      if (r.types.includes(it.type) && isRemoved(r.rx)) return false;
    }
    return true;
  });

  // Explicit ADD directives (only when user asks for an item not already in the room)
  const hasType = (t) => next.some((it) => it.type === t);
  const addStep = Math.max(4, Math.min(maxStep, 8));
  const addRules = [
    { type: 'wardrobe', rx: /\b(add|with|include|chahiye|banao|lagao)\b.*\b(wardrobe|almirah|almari)\b|\bwardrobe\b|अलमारी/, item: { type: 'wardrobe', label: 'Requested Modular Wardrobe', x: round1(widthFt * 0.36), y: 0.62, z: round1(-lengthFt * 0.02), w: Math.min(2.2, widthFt * 0.2), h: 7.4, d: Math.min(4.8, lengthFt * 0.36), colorHex: '#C4915C', step: addStep } },
    { type: 'desk', rx: /\b(add|with|include|chahiye|banao|lagao)\b.*\b(desk|study|workstation|office\s*table)\b|\bstudy\s*table\b|\bdesk\b/, item: { type: 'desk', label: 'Requested Study Desk', x: round1(widthFt * 0.32), y: 0.62, z: round1(lengthFt * 0.26), w: Math.min(3.6, widthFt * 0.32), h: 2.4, d: 2.0, colorHex: '#C99A69', step: addStep } },
    { type: 'ac_unit', rx: /\b(add|with|lagao|chahiye)\b.*\bac\b/, item: { type: 'ac_unit', label: 'Requested Split AC', x: 0, y: 8.4, z: round1(-lengthFt / 2 + 0.65), w: 3.0, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: addStep } },
    { type: 'mirror', rx: /\bmirror\b|शीशा/, item: { type: 'mirror', label: 'Requested Wall Mirror', x: round1(-widthFt / 2 + 0.6), y: 4.0, z: round1(-lengthFt * 0.14), w: 0.2, h: 3.2, d: 2.6, colorHex: '#7DD3FC', step: addStep } },
    { type: 'dining_table', rx: /\bdining\s*table\b|डाइनिंग/, item: { type: 'dining_table', label: 'Requested Dining Table', x: round1(widthFt * 0.12), y: 0.62, z: round1(lengthFt * 0.18), w: Math.min(4.6, widthFt * 0.4), h: 2.5, d: Math.min(2.8, lengthFt * 0.28), colorHex: '#C99A69', step: addStep } },
    { type: 'plant', rx: /\b(add|more|extra|with)\b.*\b(plant|palm|greenery)\b|पौधा/, item: { type: 'plant', label: 'Requested Areca Palm', x: round1(widthFt * 0.34), y: 0.62, z: round1(lengthFt * 0.3), w: 1.9, h: 4.4, d: 1.9, colorHex: '#2D6A4F', step: maxStep } },
    { type: 'sofa', rx: /\b(add|with|chahiye)\b.*\bsofa\b|सोफा/, item: { type: 'sofa', label: 'Requested Lounge Sofa', x: 0, y: 0.62, z: round1(-lengthFt * 0.12), w: Math.min(5.6, widthFt * 0.48), h: 2.7, d: 2.6, colorHex: '#486A60', step: addStep } },
    { type: 'tv_unit', rx: /\b(add|with|chahiye)\b.*\btv\b|टीवी/, item: { type: 'tv_unit', label: 'Requested TV Feature Unit', x: round1(-widthFt / 2 + 1.05), y: 0.62, z: round1(lengthFt * 0.14), w: Math.min(5.4, lengthFt * 0.44), h: 4.4, d: 1.1, rotY: Math.PI / 2, colorHex: '#334155', step: addStep } },
  ];

  for (const ar of addRules) {
    if (!hasType(ar.type) && !isRemoved(ar.rx) && ar.rx.test(q)) {
      next.push(ar.item);
    }
  }

  // Explicit COLOR overrides per target section
  const sofaCol = extractColorFor(/\bsofa|couch|सोफा/);
  const wallCol = extractColorFor(/\bwall|deewar|दीवार|paint|पेंट/);
  const rugCol = extractColorFor(/\brug|carpet|कालीन|रग/);
  const curtainCol = extractColorFor(/\bcurtain|drape|parda|पर्द/);
  const cabCol = extractColorFor(/\bcabinet|wardrobe|almirah|kitchen|किचन|अलमारी/);
  const bedCol = extractColorFor(/\bbed|पलंग|बेड/);

  next = next.map((it) => {
    if (sofaCol && it.type === 'sofa') return { ...it, colorHex: sofaCol.hex, label: applyColorLabel(it.label, sofaCol.name) };
    if (wallCol && !it.locked && (it.type === 'wall_back' || it.type === 'wall_left' || it.type === 'wall_right')) return { ...it, colorHex: wallCol.hex, label: applyColorLabel(it.label, wallCol.name) };
    if (rugCol && it.type === 'rug') return { ...it, colorHex: rugCol.hex, label: applyColorLabel(it.label, rugCol.name) };
    if (curtainCol && it.type === 'curtain') return { ...it, colorHex: curtainCol.hex, label: applyColorLabel(it.label, curtainCol.name) };
    if (cabCol && ['cabinet_base', 'cabinet_upper', 'wardrobe'].includes(it.type)) return { ...it, colorHex: cabCol.hex, label: applyColorLabel(it.label, cabCol.name) };
    if (bedCol && it.type === 'bed') return { ...it, colorHex: bedCol.hex, label: applyColorLabel(it.label, bedCol.name) };
    return it;
  });

  return lockItemsInsideBounds(next, widthFt, lengthFt);
}

function buildDeterministicBlueprintShared(params = {}) {
  const detectedSpace = inferDetectedSpaceFromPrompt(params);
  const explicitPromptSpace = inferDetectedSpaceFromPrompt({
    userPrompt: params.userPrompt || params.prompt,
    noFallback: true,
  });
  const isApartment = /^apartment_/.test(detectedSpace);
  const mode =
    detectedSpace === 'plot_to_home'
      ? 'plot_to_home'
      : isApartment || params.mode === 'room_interior' || (explicitPromptSpace && explicitPromptSpace !== 'plot_to_home')
      ? 'room_interior'
      : 'plot_to_home';

  let widthFt = Math.min(80, Math.max(6, Number(params.widthFt) || (mode === 'plot_to_home' ? 25 : isApartment ? 28 : 12)));
  let lengthFt = Math.min(120, Math.max(6, Number(params.lengthFt) || (mode === 'plot_to_home' ? 40 : isApartment ? 34 : 12)));
  const rawPromptDims = String(params.userPrompt || params.prompt || '').match(/(\d{1,2}(?:\.\d+)?)\s*(?:x|×|\*|by)\s*(\d{1,3}(?:\.\d+)?)/i);
  if (rawPromptDims && !params.lockDimensions) {
    const pw = Number(rawPromptDims[1]);
    const pl = Number(rawPromptDims[2]);
    if (Number.isFinite(pw) && pw >= 6 && pw <= 80 && Number.isFinite(pl) && pl >= 6 && pl <= 120) {
      widthFt = Math.round(pw);
      lengthFt = Math.round(pl);
    }
  }
  if (!params.lockDimensions) {
    if (detectedSpace === 'apartment_3bhk' && (!params.widthFt || widthFt <= 18)) {
      widthFt = 34;
      lengthFt = 38;
    } else if (detectedSpace === 'apartment_2bhk' && (!params.widthFt || widthFt <= 18)) {
      widthFt = 28;
      lengthFt = 34;
    } else if (detectedSpace === 'apartment_1bhk' && (!params.widthFt || widthFt <= 18)) {
      widthFt = 22;
      lengthFt = 28;
    } else if (detectedSpace === 'plot_to_home' && (!params.widthFt || widthFt <= 18)) {
      widthFt = 25;
      lengthFt = 40;
    }
  }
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
  const totalBuiltUpSqFt = Math.round(footprintSqFt * floors * (isApartment ? 0.92 : 0.85));
  const budgetRate = mode === 'plot_to_home' ? 1420 : isApartment ? 1050 : 780;
  const standardRate = mode === 'plot_to_home' ? 1680 : isApartment ? 1380 : 1120;
  const luxuryRate = mode === 'plot_to_home' ? 2150 : isApartment ? 1850 : 1650;

  const boqTiers = [
    { id: 'budget', label: lang === 'en' ? 'Economy Spec' : lang === 'hinglish' ? 'Economy Spec' : 'इकॉनमी पैकेज', ratePerSqFt: budgetRate, totalCost: totalBuiltUpSqFt * budgetRate, highlights: ['Standard ISI materials', 'Basic electrical & plumbing'] },
    { id: 'standard', label: lang === 'en' ? 'Standard City Spec' : lang === 'hinglish' ? 'Standard City Spec' : 'स्टैंडर्ड मानक पैकेज', ratePerSqFt: standardRate, totalCost: totalBuiltUpSqFt * standardRate, highlights: ['Marine BWP 710 ply & soft-close', 'Warm LED profile & granite'] },
    { id: 'luxury', label: lang === 'en' ? 'Premium Turnkey' : lang === 'hinglish' ? 'Premium Turnkey' : 'प्रीमियम टर्नकी पैकेज', ratePerSqFt: luxuryRate, totalCost: totalBuiltUpSqFt * luxuryRate, highlights: ['Acrylic/PU luxury finishes', 'Concealed lighting & full turnkey'] },
  ];

  const stdTotal = boqTiers[1].totalCost;
  const { items, buildSteps, spaceCalculation } = buildAdaptiveSceneAndSteps(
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
          ? `Aapki demand "${userPrompt}" ke hisab se ${widthFt}x${lengthFt} ft ka ${totalStepCount}-step 3D model taiyaar hai.`
          : `आपकी मांग "${userPrompt}" के अनुसार ${widthFt}×${lengthFt} फीट का ${totalStepCount}-चरण 3D मॉडल तैयार है।`)
      : (lang === 'en'
          ? `${totalStepCount}-step ${widthFt}x${lengthFt} ft ${style} 3D model ready.`
          : `${widthFt}×${lengthFt} फीट ${style} का ${totalStepCount}-चरण 3D डिज़ाइन तैयार है।`),
    palette: { wallHex: '#F8FAFC', floorHex: '#F1F5F9', accentHex: '#EA580C', cabinetHex: '#C4915C', roofHex: '#CBD5E1' },
    dimensions: { widthFt, lengthFt, ceilingFt: 10, floors, frontShops, rentalRooms, hasGarden, hasParking, roomType, footprintSqFt, totalBuiltUpSqFt },
    boqTiers,
    buildSteps,
    costSteps,
    sceneItems3D: items,
    narrationScript: {
      phase1: buildSteps[0]?.voiceLine || '',
      phase2: buildSteps[Math.floor(totalStepCount / 2)]?.voiceLine || '',
      phase3: buildSteps[totalStepCount - 1]?.voiceLine || '',
      full: buildSteps.map((s) => s.voiceLine).filter(Boolean).join(' '),
    },
    estimatedBudgetSummary: `${(stdTotal / 100000).toFixed(1)} Lakh`,
    rooms: [{ name: detectedSpace.replace(/_/g, ' '), widthFt, lengthFt }],
  };
}

module.exports = {
  VALID_ITEM_TYPES,
  normalizeHexColor,
  clamp,
  inferDetectedSpaceFromPrompt,
  computeSpaceClearances,
  lockItemsInsideBounds,
  buildAdaptiveSceneAndSteps,
  applyUserPromptDirectives,
  buildDeterministicBlueprintShared,
};
