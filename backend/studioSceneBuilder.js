/**
 * SETU AI Adaptive 3D Studio Scene & Space-Calculation Engine (10-14 Steps)
 * Computes ergonomic furniture/structural placements strictly locked inside
 * the measured customer room, courtyard, shop, loft, or plot boundary.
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

function inferDetectedSpaceFromPrompt(params = {}) {
  const mode = String(params.mode || '').toLowerCase();
  const prompt = String(params.prompt || params.userPrompt || '').toLowerCase();

  if (
    /aangan|courtyard|veranda|patio|terrace|chhat|garden\s*deck|pergola|gaj|deck|आंगन|छत|बरामदा|गार्डन/.test(
      prompt
    ) &&
    !/2\s*floor|duplex|3\s*floor|house\s*construction|ghar\s*banana/.test(prompt)
  ) {
    return 'courtyard_aangan';
  }
  if (
    /loft|mezzanine|duplet|gaming|study\s*loft|studio\s*room|लॉफ्ट|मेज़ानाइन|गेमिंग|छोटा\s*कमरा/.test(
      prompt
    )
  ) {
    return 'loft_studio';
  }
  if (mode === 'plot_to_home' || /plot|house|home|building|floor|duplex|makan|ghar|मकान|प्लॉट|मंजिल|मकान/.test(prompt)) {
    return 'plot_to_home';
  }
  if (/shop|dukan|store|counter|showroom|reception|salon|दुकान|शोरूम|काउंटर|सैलून/.test(prompt)) {
    return 'shop_counter';
  }
  if (/kitchen|rasoi|modular|किचन|रसोई/.test(prompt)) {
    return 'modular_kitchen';
  }
  if (/bed|bedroom|almirah|almari|wardrobe|बेडरूम|अलमारी|बेड/.test(prompt)) {
    return 'master_bedroom';
  }
  if (/bath|washroom|toilet|बाथरूम/.test(prompt)) {
    return 'bathroom_remodel';
  }
  if (/hall|living|sofa|tv|drawing|लिविंग|हॉल|सोफा/.test(prompt)) {
    return 'living_room';
  }
  if (Number(params.frontShops || 0) > 0 || Number(params.floors || 1) > 1 || Number(params.widthFt || 12) >= 20) {
    return 'plot_to_home';
  }
  return 'living_room';
}

function stepLabelByLang(lang, hiObj, enObj, hingObj) {
  if (lang === 'en') return enObj;
  if (lang === 'hinglish') return hingObj;
  return hiObj;
}

/**
 * Computes safe interior clearances and usable zones inside [widthFt x lengthFt]
 * so furniture never overflows walls and walkways remain unobstructed.
 */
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

/**
 * Constrains any non-structural furniture/fixture strictly inside room walls so
 * nothing bleeds past the user's measured space boundary.
 */
function lockItemsInsideBounds(items, widthFt, lengthFt) {
  const halfW = widthFt / 2;
  const halfD = lengthFt / 2;
  return (items || []).map((item) => {
    const type = VALID_ITEM_TYPES.has(String(item.type)) ? String(item.type) : 'cabinet_base';
    const isShell = Boolean(item.locked) || ['floor', 'roof_slab', 'wall_back', 'wall_left', 'wall_right'].includes(type);
    if (isShell) {
      return { ...item, type, locked: Boolean(item.locked || item.step === 1) };
    }
    const maxW = Math.max(0.5, widthFt - 0.8);
    const maxD = Math.max(0.5, lengthFt - 0.8);
    const w = clamp(round1(item.w || 2), 0.2, maxW);
    const d = clamp(round1(item.d || 2), 0.2, maxD);
    const h = clamp(round1(item.h || 2), 0.12, 36);
    const xBound = Math.max(0.1, halfW - w / 2 - 0.35);
    const zBound = Math.max(0.1, halfD - d / 2 - 0.35);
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
    const s1 = pushStep(
      'मौजूदा आंगन बाउंड्री व दीवारें लॉक करें',
      'Lock existing courtyard walls & ground footprint',
      'Courtyard walls aur ground naap lock karein',
      'Boundary Brick Wall & Site Survey',
      `चरण 1: ${widthFt}×${lengthFt} फीट आंगन की बाउंड्री और दीवारें लॉक की जा रही हैं।`,
      `Step 1: Locking your ${widthFt}x${lengthFt} ft courtyard boundary walls and footprint.`,
      `Step 1: ${widthFt}x${lengthFt} ft aangan ki walls aur exact jagah lock ho rahi hai.`,
      true
    );
    const s2 = pushStep(
      'जमीन समतल व नमी रोक झिल्ली बिछाएं',
      'Soil grading, trenching & anti-damp barrier',
      'Jameen barabar aur damp-proof sheet lagayein',
      'PPC Screed, Anti-Weed Geotextile Membrane',
      'चरण 2: जमीन को समतल करके वाटरप्रूफ बेस तैयार किया जा रहा है।',
      'Step 2: Leveling sub-base soil and laying moisture barrier.',
      'Step 2: Jameen level karke waterproof base bicha rahe hain.'
    );
    const s3 = pushStep(
      'डेक बीम और स्टील/टीक जॉइस्ट फ्रेम लगाएं',
      'Install deck sub-frame steel & timber joists',
      'Deck ka majboot joist frame fit karein',
      'Galvanized RHS Frame & Treated Teak Joists',
      'चरण 3: ऊंचे वुडन डेक के लिए मजबूत स्टील व लकड़ी का फ्रेम फिट हो रहा है।',
      'Step 3: Mounting structural joists for the raised outdoor deck.',
      'Step 3: Wooden deck ke liye majboot joist frame lag raha hai.'
    );
    const s4 = pushStep(
      'कदम-दर-कदम WPC वुडन डेक प्लैंक लगाएं',
      'Fix weatherproof WPC hardwood deck planks',
      'Weatherproof wooden deck planks lagayein',
      'Grooved WPC Outdoor Decking Planks',
      'चरण 4: अब बारी-बारी से मौसम-रोधी वुडन डेक प्लैंक लगाए जा रहे हैं।',
      'Step 4: Fixing weatherproof WPC deck planks plank-by-plank.',
      'Step 4: Ab weatherproof wooden deck planks fit kiye ja rahe hain.'
    );
    const s5 = pushStep(
      'आउटडोर मॉड्यूलर सिंक व बारबेक्यू काउंटर बनाएं',
      'Build outdoor modular counter & sink station',
      'Bahar ka modular kitchen aur sink counter banayein',
      'Granite Top, SS-304 Sink, Exterior Ply',
      'चरण 5: साइड में ग्रेनाइट टॉप वाला आउटडोर किचन और सिंक काउंटर बन रहा है।',
      'Step 5: Installing outdoor kitchen base counter, granite top and sink.',
      'Step 5: Side me granite top aur outdoor sink counter set ho raha hai.'
    );
    const s6 = pushStep(
      'पर्गोला पिलर व लूवर शेड छत खड़ी करें',
      'Erect pergola columns & louvered shade slats',
      'Pergola pillars aur louvered roof slats lagayein',
      'Powder-Coated Aluminium Pillars & WPC Louvers',
      'चरण 6: धूप से बचाव के लिए पर्गोला पिलर और स्लेटेड छत लग रही है।',
      'Step 6: Erecting pergola pillars and louvered shade roof slats.',
      'Step 6: Dhoop se bachav ke liye pergola pillars aur roof slats lag rahe hain.'
    );
    const s7 = pushStep(
      'संकेंन वाटर फाउंटेन व पेबल बॉर्डर बनाएं',
      'Build sunken courtyard water pond & stone border',
      'Chhota water fountain aur stone border banayein',
      'Black Granite Coping, Pond Liner & Nozzle',
      'चरण 7: बीच में ठंडक के लिए सुंदर वाटर फीचर और पत्थर की किनारी बन रही है।',
      'Step 7: Adding the sunken reflective water feature and stone border.',
      'Step 7: Beech me thandak ke liye sunder water feature aur patthar border ban raha hai.'
    );
    const s8 = pushStep(
      'बाकी आंगन में एंटी-स्किड टाइल्स बिछाएं',
      'Lay anti-skid matte vitrified courtyard tiles',
      'Baki aangan me anti-skid matte tiles lagayein',
      '600x600mm Outdoor Anti-Skid Vitrified Tiles',
      'चरण 8: आंगन के बचे हिस्से में न फिसलने वाली मैट टाइल्स बिछ रही हैं।',
      'Step 8: Laying anti-skid vitrified floor tiles across the open courtyard.',
      'Step 8: Aangan me non-slip matte floor tiles bicha rahe hain.'
    );
    const s9 = pushStep(
      'आउटडोर डाइनिंग सेट व लाउंज सोफा सजाएं',
      'Place weatherproof sofa lounge & dining set',
      'Outdoor dining table aur lounge sofa rakhein',
      'Rattan Lounge Sofa, Acacia Dining Table & Chairs',
      'चरण 9: आरामदायक आउटडोर सोफा, डाइनिंग टेबल और कुर्सियां रखी जा रही हैं।',
      'Step 9: Placing outdoor dining set, chairs and cozy lounge sofa.',
      'Step 9: Aramdayak outdoor sofa, dining table aur chairs set ho rahi hain.'
    );
    const s10 = pushStep(
      'गर्म LED स्ट्रिप, बॉलार्ड व फैंसी लाइटिंग',
      'Wire warm pergola LED strips & landscape lights',
      'Pergola warm LED lights aur garden lighting lagayein',
      'IP65 Waterproof Warm 3000K LED Strips',
      'चरण 10: शाम के सुंदर माहौल के लिए वाटरप्रूफ गर्म एलईडी लाइटें लग रही हैं।',
      'Step 10: Switching on waterproof 3000K pergola and deck lighting.',
      'Step 10: Evening look ke liye waterproof warm LED lights lag rahi hain.'
    );
    const s11 = pushStep(
      'ताड़ के पौधे, प्लान्टर बॉक्स व फाइनल टूर',
      'Add corner planters, greens & 360° reveal',
      'Corner planters, hare paudhe aur final tour',
      'Clay/FRP Planters, Areca Palm & Warm Polish',
      'चरण 11: हरे-भरे पौधों के साथ आपका नया आंगन 360° देखने के लिए बिल्कुल तैयार है!',
      'Step 11: Finishing with green planters and your complete courtyard reveal!',
      'Step 11: Hare paudhon ke saath aapka naya aangan bilkul taiyaar hai!'
    );

    const deckW = clamp(round1(clearW * 0.44), 5, 11);
    const deckD = clamp(round1(clearD * 0.52), 6, 13);
    const deckX = round1(-widthFt / 2 + deckW / 2 + 0.8);
    const deckZ = round1(-lengthFt / 2 + deckD / 2 + 0.8);

    items.push(
      { type: 'floor', label: 'Aangan Base Slab (Locked)', x: 0, y: 0, z: 0, w: widthFt, h: 0.4, d: lengthFt, colorHex: '#A8A29E', step: s1, locked: true },
      { type: 'wall_back', label: 'Existing House Back Wall', x: 0, y: 0.4, z: -lengthFt / 2, w: widthFt, h: wallH, d: 0.7, colorHex: '#F1F5F9', step: s1, locked: true },
      { type: 'wall_left', label: 'Left Boundary Wall', x: -widthFt / 2, y: 0.4, z: 0, w: 0.7, h: wallH * 0.8, d: lengthFt, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'wall_right', label: 'Right Boundary Wall', x: widthFt / 2, y: 0.4, z: 0, w: 0.7, h: wallH * 0.8, d: lengthFt, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'door', label: 'Existing House Entry Door', x: widthFt * 0.18, y: 0.4, z: -lengthFt / 2 + 0.4, w: Math.min(4, clearW * 0.25), h: 7.2, d: 0.35, colorHex: '#78350F', step: s1, locked: true },
      { type: 'ceiling_frame', label: 'Damp Membrane & Level Bed', x: 0, y: 0.35, z: 0, w: clearW, h: 0.16, d: clearD, colorHex: '#94A3B8', step: s2 },
      { type: 'joist_beam', label: 'Deck Sub-Frame Joists', x: deckX, y: 0.5, z: deckZ, w: deckW, h: 0.35, d: deckD, colorHex: '#475569', step: s3 },
      { type: 'floor', label: 'Raised Hardwood WPC Deck', x: deckX, y: 0.85, z: deckZ, w: deckW, h: 0.28, d: deckD, colorHex: '#B45309', step: s4 },
      { type: 'sink_counter', label: 'Outdoor Modular Kitchen & Sink', x: deckX, y: 1.13, z: -lengthFt / 2 + 1.9, w: Math.min(deckW * 0.85, 7.5), h: 2.9, d: 2.1, colorHex: '#1E293B', step: s5 },
      { type: 'pergola', label: 'Louvered Pergola Canopy', x: deckX, y: 1.1, z: deckZ, w: deckW, h: 7.8, d: deckD, colorHex: '#334155', step: s6 },
      { type: 'water_feature', label: 'Sunken Stone Water Pool', x: round1(widthFt * 0.2), y: 0.42, z: round1(-lengthFt * 0.08), w: Math.min(5.2, clearW * 0.32), h: 0.45, d: Math.min(5.2, clearD * 0.3), colorHex: '#0EA5E9', step: s7 },
      { type: 'floor', label: 'Anti-Skid Courtyard Tiles', x: round1(widthFt * 0.18), y: 0.42, z: round1(lengthFt * 0.14), w: clearW * 0.52, h: 0.18, d: clearD * 0.65, colorHex: '#E2E8F0', step: s8 },
      { type: 'dining_table', label: 'Teak Outdoor Dining Set', x: deckX, y: 1.13, z: round1(deckZ + 1.0), w: Math.min(4.8, deckW * 0.72), h: 2.5, d: 3.1, colorHex: '#92400E', step: s9 },
      { type: 'sofa', label: 'Outdoor Rattan Lounge', x: round1(widthFt * 0.22), y: 0.6, z: round1(lengthFt * 0.26), w: Math.min(6.0, clearW * 0.38), h: 2.6, d: 2.8, colorHex: '#D97706', step: s9 },
      { type: 'cove_light', label: 'Pergola Warm LED Strips', x: deckX, y: 8.5, z: deckZ, w: deckW * 0.85, h: 0.25, d: 0.3, colorHex: '#FDE047', step: s10 },
      { type: 'cove_light', label: 'Counter Task Warm LED', x: deckX, y: 4.3, z: -lengthFt / 2 + 1.6, w: Math.min(deckW * 0.75, 6), h: 0.22, d: 0.25, colorHex: '#FEF08A', step: s10 },
      { type: 'planter_box', label: 'Corner Palm Planters', x: round1(widthFt / 2 - 1.5), y: 0.6, z: round1(-lengthFt / 2 + 1.6), w: 2.1, h: 1.4, d: 2.1, colorHex: '#15803D', step: s11 },
      { type: 'plant', label: 'Courtyard Ornamental Tree', x: round1(-widthFt / 2 + 1.8), y: 0.6, z: round1(lengthFt / 2 - 1.8), w: 2.5, h: 5.2, d: 2.5, colorHex: '#16A34A', step: s11 }
    );
  } else if (detectedSpace === 'loft_studio') {
    const s1 = pushStep(
      'मौजूदा कमरा, दीवारें व खिड़की लॉक करें',
      'Lock existing bare room shell, window & beams',
      'Room ki walls aur window position lock karein',
      'Existing RCC Walls & Window Frame',
      `चरण 1: आपके ${widthFt}×${lengthFt} फीट कमरे की मूल दीवारें और खिड़की बिना बदले लॉक की जा रही हैं।`,
      `Step 1: Locking your ${widthFt}x${lengthFt} ft existing room walls and window opening.`,
      `Step 1: Aapke ${widthFt}x${lengthFt} ft room ki walls aur khidki bilkul fixed rakhi ja rahi hai.`,
      true
    );
    const s2 = pushStep(
      'सीमेंट दीवार पुट्टी व दो-टोन पेंट फिनिश',
      'Apply wall putty, primer & smooth two-tone paint',
      'Walls par putty aur fresh two-tone paint karein',
      'Waterproof Putty, Primer & Matte Royal Paint',
      'चरण 2: खुरदरी दीवारों पर पुट्टी और फ्रेश पेंट किया जा रहा है।',
      'Step 2: Smoothing raw walls with primer and two-tone interior paint.',
      'Step 2: Diwaron par putty aur sundar paint finish lag rahi hai.'
    );
    const s3 = pushStep(
      'गर्म ओक वुडन प्लैंक फ्लोरिंग बिछाएं',
      'Lay interlocking oak laminate wood flooring',
      'Floor par wooden plank flooring bicha dein',
      '8mm AC4 Oak Wood Floor Planks + Foam',
      'चरण 3: फर्श पर ओक वुड फ्लोरिंग के प्लैंक जमाए जा रहे हैं।',
      'Step 3: Snapping acoustic oak wood flooring planks across the room.',
      'Step 3: Floor par oak wooden planks fit kiye ja rahe hain.'
    );
    const s4 = pushStep(
      'जगह बचाने को ऊपर मेज़ानाइन लॉफ्ट डेक बनाएं',
      'Install structural steel mezzanine loft sleeping deck',
      'Space bachane ke liye upar mezzanine loft banayein',
      'MS Box Steel Beams & 25mm HDHMR Deck',
      `चरण 4: छोटे ${clearances.areaSqFt} वर्ग फीट में दुगनी जगह बनाने के लिए मजबूत लॉफ्ट डेक बन रहा है।`,
      `Step 4: Building a sturdy mezzanine deck to double usable floor space.`,
      `Step 4: Kam jagah me double space ke liye majboot loft deck ban raha hai.`
    );
    const s5 = pushStep(
      'स्टोरेज स्टेप्स वाली सीढ़ी व कांच रेलिंग फिट करें',
      'Mount storage-box staircase & glass safety railing',
      'Storage sidi aur toughened glass railing lagayein',
      'Wooden Step Treads + 12mm Toughened Glass',
      'चरण 5: ड्रॉअर वाली सीढ़ियां और सुरक्षित रेलिंग फिट की जा रही हैं।',
      'Step 5: Installing floating wood treads and toughened glass loft railing.',
      'Step 5: Drawer wali sidi aur safety glass railing lag rahi hai.'
    );
    const s6 = pushStep(
      'नीचे आरामदायक सोफा, रग व कॉफी टेबल सेट करें',
      'Place compact lounge sofa, textured rug & coffee table',
      'Niche cozy sofa, rug aur center table rakhein',
      'Fabric 2-Seater Sofa & Tufted Area Rug',
      'चरण 6: लॉफ्ट के नीचे बैठने के लिए आरामदायक सोफा और कारपेट रखा जा रहा है।',
      'Step 6: Setting the lower lounge zone with plush sofa and area rug.',
      'Step 6: Loft ke niche aramdayak sofa aur rug lag raha hai.'
    );
    const s7 = pushStep(
      'ड्यूल वर्कस्टेशन डेस्क या कॉम्पैक्ट किचन काउंटर',
      'Install dual study/gaming desk & compact pantry counter',
      'Study/gaming desk aur compact pantry counter lagayein',
      '25mm Oak Tabletop, Drawer Pedestal & Sink Top',
      'चरण 7: काम और पढ़ाई के लिए चौड़ा डेस्क व स्टोरेज ड्रॉअर फिट हो रहे हैं।',
      'Step 7: Installing full-span desk/pantry counter neatly along the wall.',
      'Step 7: Kaam aur storage ke liye compact desk counter set ho raha hai.'
    );
    const s8 = pushStep(
      'दीवार-से-छत स्लाइडिंग कांच अलमारी (वार्डरोब)',
      'Fit illuminated glass-door floor-to-ceiling wardrobe',
      'LED light wali glass-door wardrobe fit karein',
      'BWR Plywood, Fluted Glass Doors & Sensor Strips',
      'चरण 8: कपड़ों और सामान के लिए कांच दरवाजे वाली बड़ी अलमारी सेट की जा रही है।',
      'Step 8: Mounting full-height glass-door wardrobe with interior LEDs.',
      'Step 8: Kapdo ke liye full-height wardrobe fit ho rahi hai.'
    );
    const s9 = pushStep(
      'ऊपरी लॉफ्ट पर गद्दा, हेडबोर्ड व स्प्लिट AC लगाएं',
      'Arrange loft mattress, cushioned headboard & split AC',
      'Loft bed mattress aur split AC unit fit karein',
      '8" Orthopedic Mattress & Inverter Split AC',
      'चरण 9: ऊपरी लॉफ्ट पर बेड मैट्रेस और कूलिंग के लिए स्प्लिट एसी लगाया जा रहा है।',
      'Step 9: Finishing the upstairs sleep loft with bed mattress and split AC.',
      'Step 9: Upar loft bed aur thandak ke liye split AC lag raha hai.'
    );
    const s10 = pushStep(
      'वॉल शेल्व्स, TV कंसोल व एम्बिएंट LED पट्टी',
      'Mount floating wall cubes, TV console & cove LED lights',
      'Wall shelves, TV unit aur warm LED lights lagayein',
      '3000K Ceiling Cove + Under-Loft LED Strips',
      'चरण 10: वॉल क्यूब शेल्व्स, टीवी यूनिट और सॉफ्ट गोल्डन एलईडी लाइटिंग लग रही है।',
      'Step 10: Illuminating wall cubes, TV unit and ceiling cove LEDs.',
      'Step 10: Wall shelves, TV unit aur golden LED strips chamak rahi hain.'
    );
    const s11 = pushStep(
      'पॉट प्लांट, वॉल आर्ट व फाइनल 360° टूर',
      'Style with indoor greens, wall art & 360° walkthrough',
      'Indoor plants, wall art aur final 360° preview',
      'Ceramic Planters, Framed Art & Warm Polish',
      'चरण 11: पौधों और फिनिशिंग के साथ आपका पूरा लॉफ्ट स्टूडियो तैयार है!',
      'Step 11: Your space-smart loft studio makeover is ready to tour!',
      'Step 11: Naye decoration ke saath aapka loft studio bilkul taiyaar hai!'
    );

    const loftD = clamp(round1(clearD * 0.44), 4.5, 7.2);
    const loftH = clamp(round1(wallH * 0.52), 5.0, 6.2);
    const loftZ = round1(-lengthFt / 2 + loftD / 2 + 0.5);

    items.push(
      { type: 'floor', label: 'Existing Bare Floor (Locked)', x: 0, y: 0, z: 0, w: widthFt, h: 0.45, d: lengthFt, colorHex: '#94A3B8', step: s1, locked: true },
      { type: 'wall_back', label: 'Existing Back Wall', x: 0, y: 0.45, z: -lengthFt / 2, w: widthFt, h: wallH, d: 0.65, colorHex: '#CBD5E1', step: s1, locked: true },
      { type: 'wall_left', label: 'Existing Left Wall', x: -widthFt / 2, y: 0.45, z: 0, w: 0.65, h: wallH, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true },
      { type: 'window', label: 'Existing Room Window (Locked)', x: round1(widthFt * 0.16), y: 3.4, z: -lengthFt / 2 + 0.35, w: Math.min(4.2, clearW * 0.34), h: 4.4, d: 0.35, colorHex: '#38BDF8', step: s1, locked: true },
      { type: 'wall_back', label: 'Painted Accent Finish', x: 0, y: 0.48, z: -lengthFt / 2 + 0.35, w: clearW, h: wallH - 0.2, d: 0.12, colorHex: '#F8FAFC', step: s2 },
      { type: 'floor', label: 'Warm Oak Plank Flooring', x: 0, y: 0.46, z: 0, w: clearW, h: 0.14, d: clearD, colorHex: '#D97706', step: s3 },
      { type: 'ceiling_frame', label: 'Structural Mezzanine Loft Deck', x: round1(-widthFt * 0.08), y: loftH, z: loftZ, w: clamp(round1(clearW * 0.72), 5, 11), h: 0.42, d: loftD, colorHex: '#475569', step: s4 },
      { type: 'staircase', label: 'Box-Drawer Loft Staircase', x: round1(widthFt / 2 - 1.7), y: 0.6, z: loftZ + 0.8, w: 2.2, h: loftH - 0.4, d: clamp(round1(loftD * 0.9), 3.2, 6), colorHex: '#92400E', step: s5 },
      { type: 'railing', label: 'Tempered Glass Loft Railing', x: round1(-widthFt * 0.08), y: loftH + 0.42, z: loftZ + loftD / 2 - 0.15, w: clamp(round1(clearW * 0.7), 4.5, 10.5), h: 2.2, d: 0.16, colorHex: '#7DD3FC', step: s5 },
      { type: 'rug', label: 'Textured Lounge Rug', x: round1(-widthFt * 0.12), y: 0.61, z: round1(lengthFt * 0.16), w: Math.min(5.5, clearW * 0.55), h: 0.08, d: Math.min(4.2, clearD * 0.36), colorHex: '#E2E8F0', step: s6 },
      { type: 'sofa', label: 'Under-Loft Compact Sofa', x: round1(-widthFt * 0.14), y: 0.65, z: loftZ + 0.3, w: Math.min(5.6, clearW * 0.56), h: 2.5, d: 2.4, colorHex: '#0F766E', step: s6 },
      { type: 'desk', label: 'Dual Monitor & Study Desk', x: round1(-widthFt / 2 + 1.6), y: 0.6, z: round1(lengthFt * 0.16), w: 2.1, h: 2.6, d: Math.min(5.0, clearD * 0.42), colorHex: '#78350F', step: s7 },
      { type: 'wardrobe', label: 'Illuminated Glass Wardrobe', x: round1(widthFt / 2 - 1.6), y: 0.6, z: round1(lengthFt * 0.14), w: 2.1, h: Math.min(8.2, wallH - 1.2), d: Math.min(4.5, clearD * 0.36), colorHex: '#1E293B', step: s8 },
      { type: 'bed', label: 'Upstairs Loft Bed & Mattress', x: round1(-widthFt * 0.12), y: loftH + 0.42, z: loftZ, w: Math.min(5.4, clearW * 0.56), h: 1.5, d: Math.min(4.4, loftD - 0.5), colorHex: '#F1F5F9', step: s9 },
      { type: 'ac_unit', label: 'Inverter Split AC Unit', x: round1(-widthFt * 0.12), y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.1, h: 0.95, d: 0.75, colorHex: '#FFFFFF', step: s9 },
      { type: 'tv_unit', label: 'Wall Cube Shelf & TV Unit', x: 0, y: 2.4, z: round1(lengthFt / 2 - 0.9), w: Math.min(5.2, clearW * 0.55), h: 3.8, d: 0.9, colorHex: '#334155', step: s10 },
      { type: 'cove_light', label: 'Warm Ceiling & Desk LEDs', x: round1(-widthFt * 0.08), y: wallH - 0.3, z: 0, w: clearW * 0.78, h: 0.2, d: 0.25, colorHex: '#FDE047', step: s10 },
      { type: 'wall_art', label: 'Minimal Framed Canvas', x: round1(-widthFt / 2 + 0.5), y: 4.8, z: round1(lengthFt * 0.14), w: 0.15, h: 2.4, d: 2.0, colorHex: '#EA580C', step: s11 },
      { type: 'plant', label: 'Indoor Corner Planter', x: round1(widthFt / 2 - 1.4), y: 0.6, z: round1(lengthFt / 2 - 1.4), w: 1.5, h: 3.4, d: 1.5, colorHex: '#16A34A', step: s11 }
    );
  } else if (detectedSpace === 'plot_to_home') {
    const numSteps = floors > 1 || frontShops > 0 || hasRental ? 12 : 10;
    const s1 = pushStep(
      `प्लॉट (${widthFt}×${lengthFt} ft) नाप व फाउंडेशन लेआउट`,
      `Plot boundary layout & RCC plinth foundation (${widthFt}x${lengthFt} ft)`,
      `Plot (${widthFt}x${lengthFt} ft) boundary aur plinth slab banayein`,
      'PCC Bed, TMT Fe-550D Plinth Beam & OPC Cement',
      `चरण 1: ${widthFt} गुना ${lengthFt} फीट प्लॉट का लेआउट और मजबूत प्लिंथ स्लैब तैयार हो रहा है।`,
      `Step 1: Marking your exact ${widthFt}x${lengthFt} ft plot boundary and casting the RCC plinth slab.`,
      `Step 1: ${widthFt}x${lengthFt} ft plot ki boundary aur plinth slab taiyaar ho rahi hai.`,
      true
    );
    const s2 = pushStep(
      'कोने के सभी RCC कॉलम (खंभे) खड़े करें',
      'Raise reinforced RCC structural columns on grid',
      'Majboot RCC columns khade karein',
      'TMT Fe-550D Stirrups & M25 Grade Concrete',
      'चरण 2: भूकंप-रोधी मजबूत आरसीसी कॉलम खड़े किए जा रहे हैं।',
      'Step 2: Casting reinforced concrete pillars at structural corners.',
      'Step 2: Building ke corner columns khade kiye ja rahe hain.'
    );
    const s3 = pushStep(
      'ग्राउंड फ्लोर ईंट/AAC ब्लॉक की बाहरी दीवारें बनाएं',
      'Build ground-floor AAC/brick perimeter walls',
      'Ground floor ki brick/AAC walls chunaai karein',
      'AAC Thermal Blocks & Polymer Adhesive',
      'चरण 3: चारों तरफ ईंट और ब्लॉक की बाहरी दीवारें चुनी जा रही हैं।',
      'Step 3: Constructing exterior perimeter masonry walls.',
      'Step 3: Charo taraf eent aur block ki diwarein ban rahi hain.'
    );
    const s4 = pushStep(
      'खिड़कियां, मेन दरवाजा व वेंटिलेशन चौखट लगाएं',
      'Install UPVC sliding windows & main teak entrance frame',
      'Windows aur main entry chaukhat lagayein',
      'UPVC Toughened Glass Windows & Teak Door Frame',
      'चरण 4: रोशनी व हवा के लिए खिड़कियां और मुख्य दरवाजे लगाए जा रहे हैं।',
      'Step 4: Fitting UPVC glass windows and main entrance frames.',
      'Step 4: Roshni aur hawa ke liye khidki aur main gate lag rahe hain.'
    );
    const s5 = pushStep(
      'RCC लेंटर छत स्लैब व सीढ़ी (जीना) ढलाई करें',
      'Cast RCC ceiling slab, parapet & external stairs',
      'RCC chhat slab aur sidi dhalai karein',
      'M25 Slab Concrete, Waterproof Admixture & Steel',
      'चरण 5: मजबूत छत का लेंटर और ऊपर जाने की सीढ़ियां तैयार हो रही हैं।',
      'Step 5: Casting the RCC roof slab and flight of stairs.',
      'Step 5: Chhat ka lenter aur upar ki sidi taiyaar ho rahi hai.'
    );
    const s6 = pushStep(
      frontShops > 0 ? `सामने ${frontShops} किराया दुकान व शटर लगाएं` : floors > 1 ? 'पहली मंजिल का ढांचा व बालकनी बनाएं' : 'दीवार प्लास्टर और वेदर-प्रूफ प्राइमर करें',
      frontShops > 0 ? `Build ${frontShops} commercial shop bays & shutters` : floors > 1 ? 'Build upper floor structure & glass balcony' : 'Apply external cement plaster & damp primer',
      frontShops > 0 ? `Aage ${frontShops} dukan aur shutter lagayein` : floors > 1 ? 'Upar wali manzil aur balcony banayein' : 'Diwar plaster aur waterproof primer karein',
      frontShops > 0 ? 'GI Rolling Shutters & Commercial Frame' : 'Sand-Cement Plaster & Exterior DampGuard',
      frontShops > 0
        ? `चरण 6: आगे की तरफ किराए/व्यवसाय के लिए ${frontShops} दुकानें और शटर फिट हो रहे हैं।`
        : 'चरण 6: ऊपरी ढांचा व दीवार प्लास्टर/बालकनी तैयार की जा रही है।',
      frontShops > 0 ? `Step 6: Installing ${frontShops} front shop bays and rolling shutters.` : 'Step 6: Completing upper floor masonry and exterior plaster.',
      frontShops > 0 ? `Step 6: Aage ${frontShops} dukanein aur shutter fit kiye ja rahe hain.` : 'Step 6: Upar ka structure aur plaster taiyaar ho raha hai.'
    );
    const s7 = pushStep(
      'इंटीरियर विट्रीफाइड टाइल्स व ग्रेनाइट फ्लोरिंग',
      'Lay vitrified porcelain tiles & staircase granite',
      'Andar vitrified floor tiles aur granite lagayein',
      '2x4 ft Double-Charge Vitrified Tiles & Granite',
      'चरण 7: पूरे घर के अंदर चमकदार टाइल्स और ग्रेनाइट बिछाया जा रहा है।',
      'Step 7: Laying polished vitrified tiles and staircase stone.',
      'Step 7: Poore ghar me floor tiles aur granite lag raha hai.'
    );
    const s8 = pushStep(
      'अंदर मॉड्यूलर किचन, अलमारी व इंटीरियर सेट करें',
      'Fit interior modular kitchen, wardrobes & ceiling wood',
      'Andar kitchen, wardrobe aur furniture set karein',
      'BWP 710 Marine Ply, Acrylic Sheets & Hardware',
      'चरण 8: अंदर मॉड्यूलर किचन और मुख्य कमरे का फर्नीचर सेट किया जा रहा है।',
      'Step 8: Fitting internal modular kitchen and bedroom cabinetry.',
      'Step 8: Andar modular kitchen aur wardrobe set ho rahe hain.'
    );
    const s9 = pushStep(
      'बाहरी पुट्टी, आधुनिक दो-टोन एलीवेशन पेंट व रेलिंग',
      'Apply modern weathercoat elevation paint & glass railings',
      'Bahar elevation paint aur glass/steel railing lagayein',
      'WeatherCoat Apex Paint & 12mm Toughened Glass',
      'चरण 9: शानदार एलीवेशन रंग और ग्लास बालकनी रेलिंग लगाई जा रही है।',
      'Step 9: Painting modern exterior facade and fixing balcony railings.',
      'Step 9: Shandaar exterior paint aur balcony railing lag rahi hai.'
    );
    const s10 = pushStep(
      'एलीवेशन LED लाइटिंग, फव्वारा/गार्डन व फाइनल हैंडओवर',
      'Switch on warm facade LEDs, garden greens & 360° tour',
      'Elevation LED lights, garden aur final 360° tour',
      'Warm 3000K Profile Lights, Gate & Planters',
      'चरण 10: शाम की गर्म एलईडी लाइटों के साथ आपका ड्रीम प्रोजेक्ट तैयार है!',
      'Step 10: Facade lighting and green landscaping complete your dream build!',
      'Step 10: Warm LED lights aur garden ke saath aapka ghar bilkul taiyaar hai!'
    );

    const bW = widthFt * (hasGarden ? 0.66 : 0.88);
    const bD = lengthFt * (hasGarden || hasParking ? 0.68 : 0.86);
    const zMid = lengthFt * (hasGarden || hasParking ? -0.1 : 0);

    items.push({ type: 'floor', label: 'Plot Plinth Slab (Locked)', x: 0, y: 0, z: 0, w: widthFt, h: 0.9, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true });
    for (let f = 0; f < floors; f += 1) {
      const fy = 0.9 + f * wallH;
      const colStep = f === 0 ? s2 : Math.min(numSteps, s6);
      const wallStep = f === 0 ? s3 : Math.min(numSteps, s6);
      items.push(
        { type: 'column', label: `Floor ${f + 1} Left Column`, x: -bW / 2 + 0.6, y: fy, z: zMid - bD / 2 + 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `Floor ${f + 1} Right Column`, x: bW / 2 - 0.6, y: fy, z: zMid - bD / 2 + 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `Floor ${f + 1} Front Left Column`, x: -bW / 2 + 0.6, y: fy, z: zMid + bD / 2 - 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `Floor ${f + 1} Front Right Column`, x: bW / 2 - 0.6, y: fy, z: zMid + bD / 2 - 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'wall_back', label: `F${f + 1} Back Wall`, x: 0, y: fy, z: zMid - bD / 2, w: bW, h: wallH, d: 0.75, colorHex: '#F8FAFC', step: wallStep },
        { type: 'wall_left', label: `F${f + 1} Left Wall`, x: -bW / 2, y: fy, z: zMid, w: 0.75, h: wallH, d: bD, colorHex: '#F1F5F9', step: wallStep },
        { type: 'wall_right', label: `F${f + 1} Right Wall`, x: bW / 2, y: fy, z: zMid, w: 0.75, h: wallH, d: bD, colorHex: '#F1F5F9', step: wallStep },
        { type: 'window', label: `F${f + 1} Front Glass Window`, x: bW * 0.22, y: fy + 3, z: zMid + bD / 2, w: bW * 0.32, h: 4.8, d: 0.4, colorHex: '#38BDF8', step: f === 0 ? s4 : s9 },
        { type: 'roof_slab', label: `F${f + 1} RCC Roof Slab`, x: 0, y: fy + wallH, z: zMid, w: bW + 1.4, h: 0.75, d: bD + 1.4, colorHex: '#94A3B8', step: f === 0 ? s5 : s6 },
        { type: 'railing', label: `F${f + 1} Balcony Glass Railing`, x: 0, y: fy + wallH + 0.75, z: zMid + bD / 2 + 0.35, w: bW * 0.8, h: 2.8, d: 0.2, colorHex: '#7DD3FC', step: s9 },
        { type: 'cove_light', label: `F${f + 1} Facade Warm LED`, x: 0, y: fy + wallH - 0.4, z: zMid + bD / 2 + 0.65, w: bW * 0.72, h: 0.32, d: 0.32, colorHex: '#FDE047', step: s10 }
      );
    }
    if (frontShops > 0) {
      const shopSpan = Math.min(bW * 0.85, frontShops * 9.2);
      for (let i = 0; i < frontShops; i += 1) {
        const sx = -shopSpan / 2 + (i + 0.5) * (shopSpan / frontShops);
        items.push({
          type: 'shop_shutter',
          label: `Rental Shop #${i + 1}`,
          x: sx,
          y: 0.9,
          z: zMid + bD / 2 + 0.15,
          w: shopSpan / frontShops - 0.8,
          h: Math.min(8.5, wallH - 1),
          d: 0.45,
          colorHex: '#0F172A',
          step: s6,
        });
      }
    } else {
      items.push({
        type: 'door',
        label: 'Main Teakwood Door',
        x: -bW * 0.2,
        y: 0.9,
        z: zMid + bD / 2,
        w: 4.0,
        h: 7.4,
        d: 0.45,
        colorHex: '#78350F',
        step: s4,
      });
    }
    items.push(
      { type: 'floor', label: 'Interior Vitrified Floor', x: 0, y: 0.92, z: zMid, w: bW - 1.2, h: 0.18, d: bD - 1.2, colorHex: '#E2E8F0', step: s7 },
      { type: 'cabinet_base', label: 'Ground Interior Kitchen/Sofa', x: -bW * 0.18, y: 1.1, z: zMid - bD * 0.18, w: Math.min(8, bW * 0.4), h: 2.8, d: 2.3, colorHex: '#0F766E', step: s8 },
      { type: 'staircase', label: 'Main Staircase & Porch', x: widthFt * 0.36, y: 0.9, z: lengthFt * 0.18, w: 3.4, h: wallH, d: 5.8, colorHex: '#92400E', step: s5 }
    );
    if (hasGarden || hasParking) {
      items.push({
        type: 'plant',
        label: 'Front Lawn & Ashoka Tree',
        x: -widthFt * 0.3,
        y: 0.9,
        z: lengthFt * 0.36,
        w: 3.6,
        h: 6.0,
        d: 3.6,
        colorHex: '#16A34A',
        step: s10,
      });
    }
    if (floors > 1 || frontShops > 0 || hasRental) {
      const s11 = pushStep(
        'सीढ़ी रेलिंग, मुख्य गेट व पार्किंग शेड',
        'Install main designer gate & covered parking canopy',
        'Main slider gate aur parking pergola lagayein',
        'Laser-Cut MS Gate + WPC Shade Canopy',
        'चरण 11: मुख्य स्लाइडर गेट और पार्किंग शेड तैयार हो रहा है।',
        'Step 11: Mounting main driveway gate and parking shade canopy.',
        'Step 11: Main gate aur parking pergola canopy lag rahi hai.'
      );
      items.push({ type: 'pergola', label: 'Driveway Shade Canopy', x: -widthFt * 0.18, y: 0.9, z: lengthFt * 0.35, w: Math.min(9, widthFt * 0.42), h: 8.2, d: 5.2, colorHex: '#1E293B', step: s11 });
      if (hasRental) {
        const s12 = pushStep(
          'अलग रेंटल एंट्री व इंटरकॉम लाइटिंग सेटअप',
          'Complete independent rental staircase lighting & handover',
          'Alag rental entry lights aur final walkthrough',
          'Smart Sub-Meter & Motion Stair LEDs',
          'चरण 12: अलग किराएदार एंट्री और सेंसर लाइटों के साथ पूरा नक्शा तैयार है!',
          'Step 12: Finalizing separate rental wing access and full walkthrough!',
          'Step 12: Alag rental access aur motion lights ke saath project ready hai!'
        );
        items.push({ type: 'cove_light', label: 'Rental Staircase Motion LEDs', x: widthFt * 0.36, y: wallH, z: lengthFt * 0.18, w: 2.8, h: 0.25, d: 3.2, colorHex: '#FEF08A', step: s12 });
      }
    }
  } else {
    // Rich 10-step architectural interior assembly for shop_counter / modular_kitchen / master_bedroom / living_room / bathroom_remodel
    const spaceNameHi =
      detectedSpace === 'shop_counter'
        ? 'दुकान/काउंटर'
        : detectedSpace === 'modular_kitchen'
        ? 'मॉड्यूलर किचन'
        : detectedSpace === 'master_bedroom'
        ? 'बेडरूम व अलमारी'
        : detectedSpace === 'bathroom_remodel'
        ? 'आधुनिक बाथरूम'
        : 'लिविंग हॉल';
    const spaceNameEn =
      detectedSpace === 'shop_counter'
        ? 'Shop Interior'
        : detectedSpace === 'modular_kitchen'
        ? 'Modular Kitchen'
        : detectedSpace === 'master_bedroom'
        ? 'Master Bedroom'
        : detectedSpace === 'bathroom_remodel'
        ? 'Modern Bathroom'
        : 'Living Room';

    const s1 = pushStep(
      `मौजूदा ${spaceNameHi} की दीवारें व नाप लॉक करें`,
      `Lock existing ${spaceNameEn} walls & room dimensions`,
      `Existing ${spaceNameEn} ki walls aur size lock karein`,
      'Room Survey & Structural Layout',
      `चरण 1: आपकी ${widthFt}×${lengthFt} फीट जगह की दीवारें, दरवाजा और नाप लॉक किए जा रहे हैं।`,
      `Step 1: Locking your exact ${widthFt}x${lengthFt} ft room shell and openings.`,
      `Step 1: ${widthFt}x${lengthFt} ft room ki walls aur exact size lock ho raha hai.`,
      true
    );
    const s2 = pushStep(
      'दीवारों की स्क्रैपिंग, वाटरप्रूफ पुट्टी व प्राइमर',
      'Wall leveling, waterproof putty & primer base',
      'Diwaron par putty aur waterproof primer lagayein',
      '2-Coat Waterproof Wall Putty & Primer',
      'चरण 2: दीवारों को समतल करके दो कोट पुट्टी और प्राइमर किया जा रहा है।',
      'Step 2: Smoothing and priming interior walls.',
      'Step 2: Walls par putty aur waterproof primer lag raha hai.'
    );
    const s3 = pushStep(
      'फर्श पर नई टाइल्स या वुडन फ्लोरिंग बिछाएं',
      'Lay vitrified matte tiles / engineered wood floor',
      'Floor par vitrified tiles ya wood flooring lagayein',
      '600x1200mm Vitrified Tiles + Tile Adhesive',
      'चरण 3: पूरे फर्श पर नई चमकदार टाइल्स और स्कर्टिंग लग रही है।',
      'Step 3: Laying continuous matte floor tiles with spacer joints.',
      'Step 3: Floor par fresh tiles aur skirting fit ki ja rahi hai.'
    );
    const s4 = pushStep(
      'मुख्य पेंट व पीछे फ्लूटेड/लैमिनेट एक्सेंट पैनल',
      'Apply luxury wall paint & fluted charcoal feature panel',
      'Accent wall paint aur fluted louver panel lagayein',
      'WPC Charcoal Louvers + Velvet Touch Paint',
      'चरण 4: पीछे की मुख्य दीवार पर आधुनिक फ्लूटेड पैनल और पेंट लग रहा है।',
      'Step 4: Mounting fluted accent paneling on the primary focal wall.',
      'Step 4: Peeche ki main wall par fluted panel aur paint lag raha hai.'
    );
    const s5 = pushStep(
      'मजबूत BWP 710 बेस फ्रेम व मुख्य कारकस बनाएं',
      'Build BWP 710 marine-plywood base structure & plinth',
      'Majboot BWP ply base frame aur plinth banayein',
      '19mm BWP IS-710 Waterproof Plywood',
      'चरण 5: मजबूत वाटरप्रूफ प्लाईवुड से मुख्य निचला ढांचा बनाया जा रहा है।',
      'Step 5: Assembling heavy-duty BWP 710 lower structural carcass.',
      'Step 5: Waterproof ply se majboot base structure ban raha hai.'
    );
    const s6 = pushStep(
      detectedSpace === 'modular_kitchen'
        ? 'ब्लैक ग्रेनाइट/क्वार्ट्ज़ स्लैब और सिंक फिट करें'
        : detectedSpace === 'shop_counter'
        ? 'ग्लॉसी शॉप काउंटर व टेम्पर्ड ग्लास शोकेस'
        : 'मुख्य बेड/सोफा फ्रेम व काउंटर टॉप लगाएं',
      detectedSpace === 'modular_kitchen'
        ? 'Fix honed granite countertop & deep steel sink'
        : detectedSpace === 'shop_counter'
        ? 'Fix high-gloss billing counter & glass showcase'
        : 'Assemble primary bed/sofa structure & worktop',
      detectedSpace === 'modular_kitchen'
        ? 'Granite slab aur deep steel sink fit karein'
        : detectedSpace === 'shop_counter'
        ? 'Glossy shop counter aur glass showcase lagayein'
        : 'Main bed/sofa aur center structure lagayein',
      'Honed Granite / 1mm HD Laminate + SS-304 Hardware',
      'चरण 6: मुख्य काउंटर टॉप / बड़ा फर्नीचर सही नाप के साथ फिट हो रहा है।',
      'Step 6: Installing primary countertop, bed, or display showcase unit.',
      'Step 6: Main counter top, bed ya display unit exact jagah set ho raha hai.'
    );
    const s7 = pushStep(
      'ऊपरी अलमारी (वार्डरोब), कैबिनेट्स व ग्लास शेल्व्स',
      'Mount overhead storage cabinets, wardrobe & shelves',
      'Upar ki almirah, wall cabinets aur racks lagayein',
      'Soft-Close Hinges, Telescopic Channels & Fluted Glass',
      'चरण 7: स्टोरेज के लिए ऊपरी कैबिनेट्स, अलमारी और कांच रैक लग रहे हैं।',
      'Step 7: Installing full-height storage wardrobe and overhead racks.',
      'Step 7: Storage ke liye wardrobe aur glass cabinets fit ho rahe hain.'
    );
    const s8 = pushStep(
      detectedSpace === 'modular_kitchen'
        ? 'चिमनी, फ्रिज टावर व ब्रेकफास्ट आइलैंड'
        : 'TV पैनल, मिरर, स्टडी/ड्रेसिंग डेस्क व एसी यूनिट',
      detectedSpace === 'modular_kitchen'
        ? 'Install island counter, refrigerator unit & chimney duct'
        : 'Fit TV console, wall mirror, study desk & split AC',
      detectedSpace === 'modular_kitchen'
        ? 'Breakfast island, fridge aur chimney unit set karein'
        : 'TV console, mirror, desk aur AC unit fit karein',
      'Tempered Glass, Sleek Handles & Concealed Copper Wiring',
      'चरण 8: सहायक आइलैंड/टीवी पैनल, शीशा और एप्लायंसेज फिट किए जा रहे हैं।',
      'Step 8: Placing secondary appliances, TV console, mirror or island.',
      'Step 8: TV panel, mirror, fridge ya island neatly set ho raha hai.'
    );
    const s9 = pushStep(
      'फॉल्स सीलिंग कोव LED लाइट व प्रोफाइल स्पॉट्स',
      'Wire concealed ceiling cove LEDs & task profile strips',
      'False ceiling cove lights aur warm LED strips jalayein',
      '3000K Warm COB Spotlights + Aluminium Profile LEDs',
      'चरण 9: छत और कैबिनेट्स के नीचे गर्म एलईडी प्रोफाइल लाइटें लगाई जा रही हैं।',
      'Step 9: Illuminating concealed cove lights and cabinet task LED strips.',
      'Step 9: Ceiling cove aur cabinet ke niche warm LED lights lag rahi hain.'
    );
    const s10 = pushStep(
      'रग कारपेट, इनडोर पौधे व फाइनल 360° वॉकथ्रू',
      'Place area rug, potted greens & full 360° reveal',
      'Carpet rug, indoor plants aur final 360° reveal',
      'Textured Area Rug, Ceramic Planters & Final Polish',
      `चरण 10: पौधों और फाइनल पॉलिश के साथ आपका ${spaceNameHi} डिज़ाइन बिल्कुल तैयार है!`,
      `Step 10: Final styling with rug and plants — your ${spaceNameEn} is ready to view!`,
      `Step 10: Plants aur polish ke saath aapka ${spaceNameEn} bilkul taiyaar hai!`
    );

    const isShop = detectedSpace === 'shop_counter';
    const isKitchen = detectedSpace === 'modular_kitchen';
    const isBedroom = detectedSpace === 'master_bedroom';

    items.push(
      { type: 'floor', label: `${spaceNameEn} Base Floor (Locked)`, x: 0, y: 0, z: 0, w: widthFt, h: 0.45, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true },
      { type: 'wall_back', label: 'Back Wall (Locked)', x: 0, y: 0.45, z: -lengthFt / 2, w: widthFt, h: wallH, d: 0.65, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'wall_left', label: 'Left Wall (Locked)', x: -widthFt / 2, y: 0.45, z: 0, w: 0.65, h: wallH, d: lengthFt, colorHex: '#E2E8F0', step: s1, locked: true },
      { type: 'window', label: 'Room Window (Locked)', x: round1(widthFt * 0.24), y: 3.5, z: -lengthFt / 2 + 0.35, w: Math.min(3.8, clearW * 0.3), h: 4.2, d: 0.3, colorHex: '#38BDF8', step: s1, locked: true },
      { type: 'wall_back', label: 'Smoothed Primer Wall', x: 0, y: 0.48, z: -lengthFt / 2 + 0.32, w: clearW, h: wallH - 0.1, d: 0.14, colorHex: '#F8FAFC', step: s2 },
      { type: 'floor', label: isBedroom ? 'Warm Wood Tile Floor' : 'Vitrified Matte Floor', x: 0, y: 0.46, z: 0, w: clearW, h: 0.16, d: clearD, colorHex: isBedroom ? '#D97706' : '#F1F5F9', step: s3 },
      { type: 'wall_art', label: 'Fluted Feature Panelling', x: 0, y: 1.0, z: -lengthFt / 2 + 0.45, w: clearW * 0.68, h: wallH - 1.4, d: 0.22, colorHex: isKitchen ? '#0F766E' : '#334155', step: s4 }
    );

    if (isShop) {
      items.push(
        { type: 'cabinet_base', label: 'Lower Display Counter Carcass', x: -widthFt * 0.14, y: 0.62, z: lengthFt * 0.16, w: clearW * 0.5, h: 2.8, d: 2.1, colorHex: '#1E293B', step: s5 },
        { type: 'counter', label: 'Front Glossy Shop Counter', x: -widthFt * 0.14, y: 3.42, z: lengthFt * 0.16, w: clearW * 0.52, h: 0.28, d: 2.3, colorHex: '#F8FAFC', step: s6 },
        { type: 'glass_shelf', label: 'Glass Showcase Counter', x: widthFt * 0.24, y: 0.62, z: lengthFt * 0.16, w: clearW * 0.34, h: 3.1, d: 2.2, colorHex: '#38BDF8', step: s6 },
        { type: 'cabinet_upper', label: 'Back Wall Storage Racks', x: 0, y: 0.9, z: -lengthFt / 2 + 1.1, w: clearW * 0.86, h: 7.4, d: 1.4, colorHex: '#92400E', step: s7 },
        { type: 'mirror', label: 'Wall Brand & Mirror Display', x: 0, y: 4.5, z: -lengthFt / 2 + 0.6, w: clearW * 0.35, h: 2.8, d: 0.2, colorHex: '#7DD3FC', step: s8 },
        { type: 'cove_light', label: 'LED Profile Display Lights', x: 0, y: wallH - 0.5, z: -lengthFt / 2 + 1.5, w: clearW * 0.84, h: 0.28, d: 0.35, colorHex: '#FEF08A', step: s9 },
        { type: 'plant', label: 'Showroom Entrance Planter', x: -widthFt * 0.34, y: 0.62, z: lengthFt * 0.34, w: 1.8, h: 3.6, d: 1.8, colorHex: '#16A34A', step: s10 }
      );
    } else if (isKitchen) {
      items.push(
        { type: 'cabinet_base', label: 'BWP 710 Base Cabinets', x: 0, y: 0.62, z: -lengthFt / 2 + 1.5, w: clearW * 0.8, h: 2.9, d: 2.1, colorHex: '#0F766E', step: s5 },
        { type: 'sink_counter', label: 'Granite Top & Steel Sink', x: 0, y: 3.52, z: -lengthFt / 2 + 1.5, w: clearW * 0.82, h: 0.32, d: 2.3, colorHex: '#0F172A', step: s6 },
        { type: 'cabinet_upper', label: 'Upper Acrylic Wall Cabinets', x: -widthFt * 0.08, y: 5.5, z: -lengthFt / 2 + 1.1, w: clearW * 0.64, h: 2.6, d: 1.3, colorHex: '#EA580C', step: s7 },
        { type: 'fridge', label: 'Double-Door Refrigerator Tower', x: widthFt * 0.34, y: 0.62, z: -lengthFt / 2 + 1.5, w: Math.min(2.8, clearW * 0.2), h: 6.2, d: 2.2, colorHex: '#475569', step: s8 },
        { type: 'island', label: 'Breakfast Island Counter', x: 0, y: 0.62, z: lengthFt * 0.16, w: Math.min(6.4, clearW * 0.48), h: 3.0, d: 2.4, colorHex: '#E2E8F0', step: s8 },
        { type: 'cove_light', label: 'Under-Cabinet Warm LEDs', x: 0, y: 5.2, z: -lengthFt / 2 + 1.4, w: clearW * 0.72, h: 0.24, d: 0.28, colorHex: '#FDE047', step: s9 },
        { type: 'plant', label: 'Counter Herb Planter', x: -widthFt * 0.3, y: 0.62, z: lengthFt * 0.28, w: 1.6, h: 3.2, d: 1.6, colorHex: '#16A34A', step: s10 }
      );
    } else if (isBedroom) {
      const bedW = clamp(round1(clearW * 0.5), 4.5, 6.6);
      const bedD = clamp(round1(clearD * 0.46), 5.2, 6.8);
      items.push(
        { type: 'cabinet_base', label: 'Hydraulic Storage Bed Frame', x: -widthFt * 0.08, y: 0.62, z: -lengthFt * 0.14, w: bedW, h: 1.2, d: bedD, colorHex: '#78350F', step: s5 },
        { type: 'bed', label: 'Cushioned Headboard & Mattress', x: -widthFt * 0.08, y: 1.82, z: -lengthFt * 0.14, w: bedW - 0.2, h: 1.1, d: bedD - 0.2, colorHex: '#F8FAFC', step: s6 },
        { type: 'wardrobe', label: 'Floor-to-Ceiling Wardrobe', x: widthFt * 0.34, y: 0.62, z: -lengthFt * 0.05, w: Math.min(2.4, clearW * 0.22), h: Math.min(8.5, wallH - 1.1), d: Math.min(6.2, clearD * 0.5), colorHex: '#78350F', step: s7 },
        { type: 'tv_unit', label: 'Floating TV Console & Panel', x: -widthFt * 0.08, y: 1.6, z: lengthFt / 2 - 1.0, w: Math.min(5.6, clearW * 0.5), h: 3.6, d: 0.9, colorHex: '#334155', step: s8 },
        { type: 'ac_unit', label: 'Inverter Split AC', x: -widthFt * 0.08, y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.0, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Warm Ceiling Cove & Lamps', x: 0, y: wallH - 0.35, z: 0, w: clearW * 0.78, h: 0.25, d: 0.25, colorHex: '#FEF08A', step: s9 },
        { type: 'rug', label: 'Plush Bedroom Area Rug', x: -widthFt * 0.08, y: 0.63, z: lengthFt * 0.08, w: bedW + 1.2, h: 0.08, d: isCompact ? 3.2 : 4.2, colorHex: '#E2E8F0', step: s10 },
        { type: 'plant', label: 'Corner Indoor Fiddle Plant', x: -widthFt * 0.34, y: 0.62, z: lengthFt * 0.28, w: 1.8, h: 3.8, d: 1.8, colorHex: '#16A34A', step: s10 }
      );
    } else {
      items.push(
        { type: 'cabinet_base', label: 'Wall Panel & Base Console', x: 0, y: 0.62, z: lengthFt / 2 - 1.0, w: Math.min(6.8, clearW * 0.62), h: 1.6, d: 1.3, colorHex: '#78350F', step: s5 },
        { type: 'sofa', label: 'L-Shape Velvet Lounge Sofa', x: -widthFt * 0.08, y: 0.62, z: -lengthFt * 0.14, w: Math.min(7.5, clearW * 0.66), h: 2.8, d: 3.1, colorHex: '#0F766E', step: s6 },
        { type: 'tv_unit', label: 'Floating Entertainment TV Unit', x: 0, y: 2.3, z: lengthFt / 2 - 0.9, w: Math.min(6.4, clearW * 0.56), h: 3.8, d: 0.85, colorHex: '#1E293B', step: s7 },
        { type: 'dining_table', label: 'Coffee / Side Table & Stools', x: 0, y: 0.62, z: lengthFt * 0.08, w: Math.min(3.8, clearW * 0.34), h: 1.5, d: 2.2, colorHex: '#92400E', step: s8 },
        { type: 'ac_unit', label: 'Split AC & Ambient Mirror', x: widthFt * 0.22, y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.0, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Concealed Ceiling Cove Lights', x: 0, y: wallH - 0.35, z: 0, w: clearW * 0.82, h: 0.25, d: 0.25, colorHex: '#FDE047', step: s9 },
        { type: 'rug', label: 'Woven Living Area Rug', x: -widthFt * 0.04, y: 0.63, z: lengthFt * 0.04, w: clearW * 0.6, h: 0.08, d: clearD * 0.42, colorHex: '#E2E8F0', step: s10 },
        { type: 'plant', label: 'Indoor Palm Planter', x: widthFt * 0.34, y: 0.62, z: -lengthFt * 0.28, w: 2.0, h: 4.5, d: 2.0, colorHex: '#16A34A', step: s10 }
      );
    }
  }

  return {
    items: lockItemsInsideBounds(items, widthFt, lengthFt),
    buildSteps: rawSteps,
    spaceCalculation: clearances,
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
};
