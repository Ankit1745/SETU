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
  if (/\b(?:office|study|cabin|workspace|workstation|computer\s*table|desk|clinic)\b|दफ्तर|ऑफिस|स्टडी|पढ़ाई/.test(text)) {
    return 'office_study';
  }
  if (/\b(?:dining)\b|खान|डाइनिंग/.test(text) && !/\b(?:living|sofa|hall)\b/.test(text)) {
    return 'dining_room';
  }
  if (/\b(?:mandir|pooja|puja|temple)\b|मंदिर|पूजा/.test(text)) {
    return 'pooja_mandir';
  }
  if (/\b(?:house|home|floor)\b/.test(text) && !/\b(?:kitchen|bedroom|wardrobe|bathroom|shop|office|dining|mandir)\b/.test(text)) {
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
  } else if (detectedSpace === 'plot_to_home') {
    const s1 = pushStep(`प्लॉट (${widthFt}×${lengthFt} ft) नाप व फाउंडेशन`, `Plot layout & plinth foundation (${widthFt}x${lengthFt} ft)`, `Plot (${widthFt}x${lengthFt} ft) plinth slab banayein`, 'PCC Bed & Fe-550D Steel', 'चरण 1: प्लॉट नाप और प्लिंथ स्लैब तैयार हो रहा है।', 'Step 1: Casting RCC plinth slab.', 'Step 1: Plinth slab taiyaar ho rahi hai.', true);
    const s2 = pushStep('RCC कॉलम (खंभे) खड़े करें', 'Raise structural RCC columns', 'RCC columns khade karein', 'M25 Concrete & TMT Steel', 'चरण 2: मजबूत आरसीसी कॉलम खड़े हो रहे हैं।', 'Step 2: Raising corner columns.', 'Step 2: Corner columns khade ho rahe hain.');
    const s3 = pushStep('ईंट/AAC ब्लॉक की दीवारें बनाएं', 'Build perimeter AAC masonry walls', 'Brick/AAC walls chunaai karein', 'AAC Blocks & Adhesive', 'चरण 3: बाहरी दीवारें बन रही हैं।', 'Step 3: Constructing masonry walls.', 'Step 3: Eent aur block ki walls ban rahi hain.');
    const s4 = pushStep('खिड़कियां और मुख्य दरवाजा लगाएं', 'Install UPVC windows & main door', 'Windows aur main gate lagayein', 'UPVC Windows & Teak Door', 'चरण 4: खिड़की और मुख्य दरवाजे लग रहे हैं।', 'Step 4: Fitting windows and entrance door.', 'Step 4: Khidki aur main gate lag rahe hain.');
    const s5 = pushStep('छत स्लैब व सीढ़ी ढलाई करें', 'Cast RCC roof slab & stairs', 'RCC chhat slab aur sidi dhalai karein', 'M25 Concrete & Waterproofing', 'चरण 5: छत और सीढ़ी की ढलाई हो रही है।', 'Step 5: Casting roof slab and stairs.', 'Step 5: Chhat aur sidi dhalai ho rahi hai.');
    const s6 = pushStep(frontShops > 0 ? `सामने ${frontShops} दुकान व शटर लगाएं` : floors > 1 ? 'पहली मंजिल का ढांचा बनाएं' : 'प्लास्टर व वेदर प्राइमर करें', frontShops > 0 ? `Build ${frontShops} shop bays & shutters` : floors > 1 ? 'Build upper floor & balcony' : 'Apply plaster & damp primer', frontShops > 0 ? `Aage ${frontShops} dukan lagayein` : 'Upar wali manzil banayein', 'Shutters / Upper Floor Masonry', 'चरण 6: ऊपरी मंजिल / फ्रंट शॉप्स बन रही हैं।', 'Step 6: Completing upper wing / shop bays.', 'Step 6: Upar ka structure / dukanein ban rahi hain.');
    const s7 = pushStep('इंटीरियर विट्रीफाइड टाइल्स बिछाएं', 'Lay polished vitrified floor tiles', 'Floor tiles aur granite lagayein', 'Vitrified Tiles & Granite', 'चरण 7: पूरे घर में टाइल्स बिछ रही हैं।', 'Step 7: Laying interior tiles.', 'Step 7: Floor tiles lag rahi hain.');
    const s8 = pushStep('मॉड्यूलर किचन व इंटीरियर सेट करें', 'Fit modular kitchen & woodwork', 'Kitchen aur interior set karein', 'BWP 710 Marine Ply', 'चरण 8: अंदर मॉड्यूलर किचन व फर्नीचर लग रहा है।', 'Step 8: Fitting internal cabinetry.', 'Step 8: Modular kitchen aur furniture set ho raha hai.');
    const s9 = pushStep('एलीवेशन पेंट व कांच की बालकनी रेलिंग', 'Paint facade & mount glass railings', 'Exterior paint aur glass railing lagayein', 'WeatherCoat & Toughened Glass', 'चरण 9: एलीवेशन पेंट व रेलिंग लग रही है।', 'Step 9: Exterior paint and balcony glass railing.', 'Step 9: Exterior paint aur glass railing lag rahi hai.');
    const s10 = pushStep('एलीवेशन LED व गार्डन हैंडओवर', 'Facade LEDs, garden & 360° reveal', 'Elevation LEDs aur garden reveal', '3000K Profile Lights & Trees', 'चरण 10: आपका ड्रीम प्रोजेक्ट तैयार है!', 'Step 10: Dream home ready!', 'Step 10: Aapka ghar bilkul taiyaar hai!');

    const bW = widthFt * (hasGarden ? 0.66 : 0.88);
    const bD = lengthFt * (hasGarden || hasParking ? 0.68 : 0.86);
    const zMid = lengthFt * (hasGarden || hasParking ? -0.1 : 0);

    items.push({ type: 'floor', label: 'Plot Plinth Slab (Locked)', x: 0, y: 0, z: 0, w: widthFt, h: 0.9, d: lengthFt, colorHex: '#CBD5E1', step: s1, locked: true });
    for (let f = 0; f < floors; f += 1) {
      const fy = 0.9 + f * wallH;
      const colStep = f === 0 ? s2 : s6;
      const wallStep = f === 0 ? s3 : s6;
      items.push(
        { type: 'column', label: `Floor ${f + 1} Columns`, x: -bW / 2 + 0.6, y: fy, z: zMid - bD / 2 + 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `Floor ${f + 1} Columns`, x: bW / 2 - 0.6, y: fy, z: zMid - bD / 2 + 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `Floor ${f + 1} Front Column`, x: -bW / 2 + 0.6, y: fy, z: zMid + bD / 2 - 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'column', label: `Floor ${f + 1} Front Right Column`, x: bW / 2 - 0.6, y: fy, z: zMid + bD / 2 - 0.6, w: 1.1, h: wallH, d: 1.1, colorHex: '#94A3B8', step: colStep },
        { type: 'wall_back', label: `F${f + 1} Back Wall`, x: 0, y: fy, z: zMid - bD / 2, w: bW, h: wallH, d: 0.75, colorHex: '#F8FAFC', step: wallStep },
        { type: 'wall_left', label: `F${f + 1} Left Wall`, x: -bW / 2, y: fy, z: zMid, w: 0.75, h: wallH, d: bD, colorHex: '#F1F5F9', step: wallStep },
        { type: 'wall_right', label: `F${f + 1} Right Wall`, x: bW / 2, y: fy, z: zMid, w: 0.75, h: wallH, d: bD, colorHex: '#F1F5F9', step: wallStep },
        { type: 'window', label: `F${f + 1} Glass Window`, x: bW * 0.22, y: fy + 3, z: zMid + bD / 2, w: bW * 0.32, h: 4.8, d: 0.4, colorHex: '#38BDF8', step: f === 0 ? s4 : s9 },
        { type: 'roof_slab', label: `F${f + 1} RCC Roof Slab`, x: 0, y: fy + wallH, z: zMid, w: bW + 1.4, h: 0.75, d: bD + 1.4, colorHex: '#CBD5E1', step: f === 0 ? s5 : s6 },
        { type: 'railing', label: `F${f + 1} Balcony Glass Railing`, x: 0, y: fy + wallH + 0.75, z: zMid + bD / 2 + 0.35, w: bW * 0.8, h: 2.8, d: 0.2, colorHex: '#7DD3FC', step: s9 },
        { type: 'cove_light', label: `F${f + 1} Facade LED`, x: 0, y: fy + wallH - 0.4, z: zMid + bD / 2 + 0.65, w: bW * 0.72, h: 0.32, d: 0.32, colorHex: '#FDE047', step: s10 }
      );
    }
    if (frontShops > 0) {
      const shopSpan = Math.min(bW * 0.85, frontShops * 9.2);
      for (let i = 0; i < frontShops; i += 1) {
        items.push({ type: 'shop_shutter', label: `Shop Bay #${i + 1}`, x: -shopSpan / 2 + (i + 0.5) * (shopSpan / frontShops), y: 0.9, z: zMid + bD / 2 + 0.15, w: shopSpan / frontShops - 0.8, h: Math.min(8.5, wallH - 1), d: 0.45, colorHex: '#1E293B', step: s6 });
      }
    } else {
      items.push({ type: 'door', label: 'Teakwood Entrance Door', x: -bW * 0.2, y: 0.9, z: zMid + bD / 2, w: 4.0, h: 7.4, d: 0.45, colorHex: '#B8844F', step: s4 });
    }
    items.push(
      { type: 'floor', label: 'Vitrified Tiles Floor', x: 0, y: 0.92, z: zMid, w: bW - 1.2, h: 0.18, d: bD - 1.2, colorHex: '#F1F5F9', step: s7 },
      { type: 'sink_counter', label: 'Ground Kitchen Setup', x: -bW * 0.18, y: 1.1, z: zMid - bD * 0.18, w: Math.min(8, bW * 0.4), h: 2.8, d: 2.3, colorHex: '#0F766E', step: s8 },
      { type: 'staircase', label: 'Main Staircase', x: widthFt * 0.36, y: 0.9, z: lengthFt * 0.18, w: 3.4, h: wallH, d: 5.8, colorHex: '#D2A373', step: s5 }
    );
    if (hasGarden || hasParking) {
      items.push({ type: 'plant', label: 'Front Garden & Tree', x: -widthFt * 0.3, y: 0.9, z: lengthFt * 0.36, w: 3.6, h: 6.0, d: 3.6, colorHex: '#16A34A', step: s10 });
    }
    if (floors > 1 || frontShops > 0 || hasRental) {
      const s11 = pushStep('मुख्य गेट व पार्किंग शेड', 'Install gate & parking pergola canopy', 'Main gate aur parking shade lagayein', 'MS Slider Gate & WPC Canopy', 'चरण 11: मुख्य गेट और पार्किंग शेड तैयार है।', 'Step 11: Main gate and parking canopy installed.', 'Step 11: Main gate aur parking canopy ready.');
      items.push({ type: 'pergola', label: 'Parking Shade Canopy', x: -widthFt * 0.18, y: 0.9, z: lengthFt * 0.35, w: Math.min(9, widthFt * 0.42), h: 8.2, d: 5.2, colorHex: '#334155', step: s11 });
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
        { type: 'cabinet_base', label: 'BWP 710 Kitchen Base Cabinets', x: 0, y: 0.62, z: -lengthFt / 2 + 1.5, w: clearW * 0.8, h: 2.9, d: 2.1, colorHex: '#0F766E', step: s5 },
        { type: 'sink_counter', label: 'Black Granite & Steel Sink', x: 0, y: 3.52, z: -lengthFt / 2 + 1.5, w: clearW * 0.82, h: 0.32, d: 2.3, colorHex: '#1E293B', step: s6 },
        { type: 'cabinet_upper', label: 'Upper Acrylic Wall Cabinets', x: -widthFt * 0.08, y: 5.5, z: -lengthFt / 2 + 1.1, w: clearW * 0.64, h: 2.6, d: 1.3, colorHex: '#EA580C', step: s7 },
        { type: 'fridge', label: 'Double-Door Refrigerator', x: widthFt * 0.34, y: 0.62, z: -lengthFt / 2 + 1.5, w: Math.min(2.8, clearW * 0.2), h: 6.2, d: 2.2, colorHex: '#475569', step: s8 },
        { type: 'island', label: 'Breakfast Island Counter', x: 0, y: 0.62, z: lengthFt * 0.16, w: Math.min(6.4, clearW * 0.48), h: 3.0, d: 2.4, colorHex: '#E2E8F0', step: s8 },
        { type: 'cove_light', label: 'Under-Cabinet Warm LEDs', x: 0, y: 5.2, z: -lengthFt / 2 + 1.4, w: clearW * 0.72, h: 0.24, d: 0.28, colorHex: '#FDE047', step: s9 },
        { type: 'plant', label: 'Kitchen Herb Planter', x: -widthFt * 0.3, y: 0.62, z: lengthFt * 0.28, w: 1.6, h: 3.2, d: 1.6, colorHex: '#16A34A', step: s10 }
      );
    } else if (detectedSpace === 'master_bedroom') {
      const bedW = clamp(round1(clearW * 0.5), 4.5, 6.6);
      const bedD = clamp(round1(clearD * 0.46), 5.2, 6.8);
      items.push(
        { type: 'cabinet_base', label: 'Hydraulic Storage Bed Frame', x: -widthFt * 0.08, y: 0.62, z: -lengthFt * 0.14, w: bedW, h: 1.2, d: bedD, colorHex: '#D2A373', step: s5 },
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
        { type: 'cabinet_base', label: 'Floating Vanity Cabinet', x: -widthFt * 0.2, y: 1.3, z: -lengthFt / 2 + 1.2, w: Math.min(4.2, clearW * 0.42), h: 1.8, d: 1.7, colorHex: '#C4915C', step: s5 },
        { type: 'sink_counter', label: 'Quartz Basin Counter & Tap', x: -widthFt * 0.2, y: 3.1, z: -lengthFt / 2 + 1.2, w: Math.min(4.4, clearW * 0.44), h: 0.35, d: 1.8, colorHex: '#1E293B', step: s6 },
        { type: 'railing', label: 'Toughened Glass Shower Cubicle', x: widthFt * 0.24, y: 0.62, z: -lengthFt * 0.08, w: 0.2, h: 7.2, d: Math.min(5.0, clearD * 0.45), colorHex: '#7DD3FC', step: s7 },
        { type: 'mirror', label: 'Backlit Vanity LED Mirror', x: -widthFt * 0.2, y: 4.1, z: -lengthFt / 2 + 0.55, w: Math.min(3.4, clearW * 0.34), h: 3.0, d: 0.16, colorHex: '#7DD3FC', step: s8 },
        { type: 'cabinet_base', label: 'Wall-Hung WC & Cistern', x: -widthFt * 0.22, y: 0.85, z: lengthFt * 0.18, w: 1.7, h: 1.4, d: 2.2, colorHex: '#FFFFFF', step: s8 },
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
      // Modern Living Room (warm oat/stone lounge, coffee table, fluted TV unit, rug, AC & greens)
      items.push(
        { type: 'cabinet_base', label: 'Floating TV Base Console', x: 0, y: 0.62, z: lengthFt / 2 - 1.0, w: Math.min(6.8, clearW * 0.62), h: 1.6, d: 1.3, colorHex: '#C4915C', step: s5 },
        { type: 'sofa', label: 'Oat Linen Lounge Sofa', x: -widthFt * 0.08, y: 0.62, z: -lengthFt * 0.14, w: Math.min(7.5, clearW * 0.66), h: 2.8, d: 3.1, colorHex: '#D6D3D1', step: s6 },
        { type: 'tv_unit', label: 'Floating Entertainment TV Unit', x: 0, y: 2.3, z: lengthFt / 2 - 0.9, w: Math.min(6.4, clearW * 0.56), h: 3.8, d: 0.85, colorHex: '#334155', step: s7 },
        { type: 'dining_table', label: 'Oak Center Coffee Table', x: 0, y: 0.62, z: lengthFt * 0.08, w: Math.min(3.8, clearW * 0.34), h: 1.5, d: 2.2, colorHex: '#D2A373', step: s8 },
        { type: 'ac_unit', label: 'Split AC Unit', x: widthFt * 0.22, y: wallH - 1.3, z: -lengthFt / 2 + 0.65, w: 3.0, h: 0.9, d: 0.75, colorHex: '#FFFFFF', step: s8 },
        { type: 'cove_light', label: 'Concealed Ceiling Cove LEDs', x: 0, y: wallH - 0.35, z: 0, w: clearW * 0.82, h: 0.25, d: 0.25, colorHex: '#FDE047', step: s9 },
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

function buildDeterministicBlueprintShared(params = {}) {
  const detectedSpace = inferDetectedSpaceFromPrompt(params);
  const explicitPromptSpace = inferDetectedSpaceFromPrompt({
    userPrompt: params.userPrompt || params.prompt,
    noFallback: true,
  });
  const mode =
    detectedSpace === 'plot_to_home'
      ? 'plot_to_home'
      : params.mode === 'room_interior' || (explicitPromptSpace && explicitPromptSpace !== 'plot_to_home')
      ? 'room_interior'
      : 'plot_to_home';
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
  buildDeterministicBlueprintShared,
};
