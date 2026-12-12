/**
 * Unified SETU Taxonomy, Spelling Normalization, Intent Separation & Diagnosis Helper
 * Shared verbatim across Backend (CommonJS) and Frontend (TypeScript / Metro).
 */

const PROJECT_TYPES = [
  'bed',
  'kitchen',
  'wardrobe',
  'tv_unit_living',
  'door_window',
  'house',
  'tiles_flooring',
  'false_ceiling',
  'bathroom',
  'painting',
  'electrical',
  'ac_repair',
  'cleaning',
  'it_digital',
  'events',
  'iron_gate',
  'custom',
];

function cleanStr(val) {
  return String(val == null ? '' : val).trim();
}

function normalizeSpellingVariants(text = '') {
  return cleanStr(text)
    .replace(/\bpl[au]m+b*[aeo]?r\b/gi, 'plumber')
    .replace(/\bele+c+t+r+i+[cs]i+a+n+\b/gi, 'electrician')
    .replace(/\bcarp[ae]nt[aeo]?r+\b/gi, 'carpenter')
    .replace(/\b(?:kic+h+[ae]*n|cit+ch+[ae]*n|rasoie?)\b/gi, 'kitchen')
    .replace(/\b(?:almar+i+|alme+r+a+h?|war+d+r+o+b+e?)\b/gi, 'wardrobe')
    .replace(/\b(?:ce+i?l+i+n+g+|siling)\b/gi, 'ceiling')
    .replace(/\b(?:tyles?|tials?)\b/gi, 'tiles')
    .replace(/\b(?:cotion|cottion|qutation|quotetion|kotishan)\b/gi, 'quotation');
}

function stripNegatedAndSceneClauses(text = '') {
  return normalizeSpellingVariants(text)
    .replace(/(?:नहीं चाहिए|नही चाहिए|मत दिखाओ|नहीं बनवाना|नहीं लेना|not for|no need for|not a)\s+[^,।.\n]+/gi, ' ')
    .replace(/\b(?:bed|kitchen|wardrobe|almirah|almari|door|window|sofa|tv|mandir|table|tiles|paint)\s+(?:nahi|nahin|नहीं|नही|not)\b/gi, ' ')
    .replace(/\b(?:there is|with|having|showing|has)\s+(?:a|an|the)?\s*(?:[a-z]+\s+){0,2}(?:window|door|doors|sink|kettle|counter|wall|floor|tile)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isObservationOnlyRequest(text = '') {
  const q = normalizeSpellingVariants(text).toLowerCase();
  if (!q) return false;
  const asksToDescribe = /(?:describe|description|what is in|what do you see|observe|observation|summary only|just describe|first describe|explain what|बताओ क्या है|क्या दिख रहा|कहाँ क्या है|फोटो समझ|सिर्फ विवरण|सिर्फ बताओ क्या दिख)/i.test(q);
  const asksToBuildOrEdit = /(?:build|make|create|design|edit|add\s+(?:a|an|the)?|put\s+(?:a|an|the)?|install|paint|remodel|makeover|update\s+(?:this|the)?\s*photo|change\s+(?:color|colour|door|doors|finish|design|tiles|paint|floor)|make\s+(?:it|the|doors)|banwana|banwao|banao|bana\s*do|bna\s*do|lagao|laga\s*do|lgado|lagwa\s*do|rakh\s*do|saja\s*do|badlo|badal\s*do|paint\s*kar|डिज़ाइन बना|डिजाइन बना|मॉडल दिखा|लगाना है|बनाना है|बना दो|लगा दो|रख दो|सजा दो|बदल दो|पेंट कर|रंग बदल|कलर बदल|एडिट)/i.test(q);
  return asksToDescribe && !asksToBuildOrEdit;
}

function isColorOrFinishOnlyEdit(text = '') {
  const q = normalizeSpellingVariants(text).toLowerCase();
  if (!q) return false;
  return /(?:color\s*only|colour\s*only|doors?\s*only|finish\s*only|sage[- ]?green|mint[- ]?green|olive[- ]?green|pastel|matte\s+(?:green|blue|white|grey|beige)|sirf\s*(?:rang|color|colour|mica|finish)|केवल\s*(?:रंग|कलर|माइका)|सिर्फ\s*(?:रंग|कलर|माइका|पल्ला|दरवाजे)|रंग\s*बदल|कलर\s*बदल)/i.test(q);
}

function wantsExplicitVisualPreview(text = '', options = {}) {
  const q = normalizeSpellingVariants(text).toLowerCase();
  const hasNewPhoto = Boolean(options.hasNewPhoto);
  const hasActivePhoto = Boolean(options.hasActivePhoto);

  if (isObservationOnlyRequest(q)) return false;

  // Never trigger image gen for rate/cost/quote/listing/repair/diagnostic questions unless image generation is explicitly requested
  const forcePhotoGen = /(?:photo बना|फोटो बना|इमेज बना|preview बना|फोटो अपडेट|फोटो एडिट|photo\s*(?:update|edit|makeover)|generate image|image makeover|makeover photo|edit photo|in photo.*change|बनाकर दिखाओ|लगाकर दिखाओ|जैसा बना|aisa bana|bna do|bana do|laga do|saja do|badal do|बना दो|लगा दो|रख दो|सजा दो|बदल दो)/i.test(q);
  const pureRateOrInfo = /(?:how much|kitna\s+(?:kharcha|paisa|rate|charge|cost)|rate\s+(?:batao|list|kya)|cost\s+of|कितना\s+खर्च|रेट\s+क्या|भाव\s+बताओ|quotation\s+do|कोटेशन\s+दो|3-टाइप\s+कोटेशन|बजट\s+में|only\s+karigar|keval\s+karigar|find\s+(?:pro|contractor|plumber|carpenter|electrician)|मिस्त्री\s+दिखाओ|ठेकेदार\s+दिखाओ|सप्लायर\s+दिखाओ|undo|redo|पिछला\s+दिखाओ|क्या\s+दिक्कत|check\s+karo|diagnos|repair|रिपेयर|ठीक कराना)/i.test(q);
  if (pureRateOrInfo && !forcePhotoGen) return false;

  const explicitVisualCue = /(?:डिज़ाइन बना|डिजाइन बना|मॉडल बना|मॉडल दिखा|प्रीव्यू दिखा|तस्वीर बना|फोटो बना|फोटो अपडेट|फोटो एडिट|नक्शा बना|3d\s*मॉडल|3d\s*video|generate\s+design|show\s+model|design\s+model|render|preview|makeover|remodel|sketch|new\s+look|नया\s+लुक|look\s+dikhao|kaisa\s+dikhega|कैसा\s+दिखेगा|फोटो\s+में|इस\s*फोटो|इसमें|in\s+photo|edit\s+(?:this\s+)?photo|update\s+(?:this\s+)?photo|put\s+(?:a|an|the)|add\s+(?:a|an|the)?\s*(?:cabinet|wardrobe|bed|kitchen|shelf|tv|unit|mandir|island|tiles|sofa|curtain|lighting|ceiling|paint|mirror|ac)|install\s+(?:a|an|the)|paint\s+(?:the|this)|rebuild\s+my\s+design|बनाकर\s+दिखाओ|लगाकर\s+दिखाओ|करके\s+दिखाओ|जैसा\s+बना|बना\s*दो|लगा\s*दो|लगवा\s*दो|रख\s*दो|सजा\s*दो|बदल\s*दो|पेंट\s*कर|टाइल\s*लगा|रंग\s*(?:बदल|कर)|कलर\s*(?:बदल|कर)|bana\s*do|bna\s*do|banao|laga\s*do|lagwa\s*do|rakh\s*do|saja\s*do|badal\s*do|karke\s*dikhao|aisa\s*bana|paint\s*kar|tiles\s*laga)/i.test(q);

  if (explicitVisualCue) return true;
  if ((hasNewPhoto || hasActivePhoto) && isColorOrFinishOnlyEdit(q)) return true;
  if ((hasNewPhoto || hasActivePhoto) && /(?:build|make|design|install|add|change|transform|renovate|remodel|decorate|update|custom)/i.test(q) && !pureRateOrInfo) {
    return true;
  }
  return false;
}

function detectProjectTypeUnified(text = '', aiProjectType = '', activeProjectType = '') {
  const cleaned = stripNegatedAndSceneClauses(text);
  const q = cleaned.toLowerCase();
  const rawLower = cleanStr(aiProjectType).toLowerCase();
  const activeLower = cleanStr(activeProjectType).toLowerCase();

  // Preserve active kitchen / wardrobe / bed project during color/shutter/cabinet follow-ups
  if (
    activeLower &&
    PROJECT_TYPES.includes(activeLower) &&
    ['kitchen', 'wardrobe', 'bed', 'tv_unit_living'].includes(activeLower)
  ) {
    const colorOrShutterFollowup =
      isColorOrFinishOnlyEdit(q) ||
      (/\b(?:doors?|shutters?|handles?|knobs?|mica|laminate|finish|shelves|drawers?|left|right)\b|पल्ला|पल्ले|दरवाजे|हैंडल|रंग|कलर/.test(q) &&
        !/\b(?:main door|room door|bedroom door|entrance door|entry door|chaukhat|new window)\b|मेन दरवाजा|चौखट|नई खिड़की/i.test(q));
    if (colorOrShutterFollowup) {
      return activeLower;
    }
  }

  // 0. Painting/polishing over existing woodwork without new carpentry
  if (
    /(पेंट|पुट्टी|पॉलिश|वाटरप्रूफ|रंगना|paint|putty|polish|repaint)/i.test(q) &&
    !/(नया बेड|नया दरवाजा|नया किचन|नई अलमारी|build|banwana|बनवाना|cabinet|cabinets|modular)/i.test(q)
  ) {
    return 'painting';
  }

  // 1. Custom standalone units checked early
  if (/पूजा घर|पूजा रूम|पूजा कक्ष|pooja ghar|puja ghar|pooja room|mandir|मंदिर|temple|mandap/.test(q)) {
    return 'custom';
  }
  if (/ड्रेसिंग टेबल|dressing table|ड्रेसिंग यूनिट|dressing unit|ऑफिस केबिन|ऑफिस डेस्क|स्टडी टेबल|study table|office cabin|reception counter|शॉप काउंटर|दुकान काउंटर/.test(q)) {
    return 'custom';
  }

  // 2. Kitchen & kitchen cabinets checked BEFORE wardrobe & door_window!
  if (/किचन|रसोई|kitchen|modular kitchen|kitchen cabinet|\bcabinet\b|\bcabinets\b|base unit|upper unit|wall cabinet|pantry|crockery unit|chimney|sink\b|countertop/.test(q)) {
    // Unless user explicitly asked for bathroom vanity cabinet
    if (/बाथरूम|वॉशरूम|bathroom|washroom|vanity/.test(q)) return 'bathroom';
    return 'kitchen';
  }

  if (/बेड(?=$|[\s,।.!?])|डबल बेड|सिंगल बेड|पलंग|पलँग|तखत|दीवान|खटिया|\bbed\b|double bed|king bed|queen bed|hydraulic bed|\bcot\b|palangh?|takhat/.test(q)) {
    return 'bed';
  }
  if (/अलमारी|वॉर्डरोब|wardrobe|cupboard|closet/.test(q)) {
    return 'wardrobe';
  }

  // Only classify as door_window when explicitly asking for room door / main door / chaukhat / window work
  if (/(?:दरवाजा|दरवाज़ा|चौखट|खिड़की|main door|room door|entry door|wooden door|flush door|chaukhat|chowkhat|darwa?za|khidaki|khidki|\bwindows?\b)/i.test(q)) {
    return 'door_window';
  }

  if (/एसी|\bac\b|air\s*conditioner|split\s*ac|window\s*ac|gas\s*refill|गैस\s*रिफिल|cooling|कंप्रेसर|compressor|fridge|refrigerator|washing\s*machine|geyser\s*repair|ro\s*filter|appliance/.test(q)) {
    return 'ac_repair';
  }
  if (/deep\s*clean|home\s*clean|sofa\s*clean|bathroom\s*clean|kitchen\s*clean|tank\s*clean|pest\s*control|डीप\s*क्लीनिंग|सफाई|पेस्ट\s*कंट्रोल|सैनिटाइज/.test(q)) {
    return 'cleaning';
  }
  if (/website|web\s*dev|app\s*dev|android\s*app|digital\s*marketing|seo\b|meta\s*ads|google\s*ads|social\s*media|software|ecommerce|वेबसाइट|डिजिटल\s*मार्केटिंग|ऐप\s*डेवलपमेंट|सॉफ्टवेयर/.test(q)) {
    return 'it_digital';
  }
  if (/wedding|marriage|caterer|catering|tent|pandal|mandap|halwai|decorator|mehendi|sangeet|\bdj\b|शादी|इवेंट|टेंट|कैटरर|हलवाई|सजावट|मेहंदी/.test(q)) {
    return 'events';
  }
  if (/गेट|ग्रिल|रेलिंग|टीन शेड|शेड|शटर|लोहा|वेल्ड|\bgate\b|grill|railing|shed|steel|iron|fabrication/.test(q)) {
    return 'iron_gate';
  }
  if (/फॉल सीलिंग|सीलिंग|पीओपी|जिप्सम|ceiling|\bpop\b|gypsum|pvc panel/.test(q)) {
    return 'false_ceiling';
  }
  if (/टाइल्स|टाइल|मार्बल|ग्रेनाइट|फ्लोरिंग|फर्श|सीढ़ी|tiles?|marble|granite|flooring|farsh|stair/.test(q)) {
    return 'tiles_flooring';
  }
  if (/पेंट|पुट्टी|रंग|सफेदी|वाटरप्रूफ|पॉलिश|paint|putty|waterproof/.test(q)) {
    return 'painting';
  }
  if (/बिजली|वायरिंग|स्विच|पंखा|झूमर|लाइट|wiring|electric|mcb|inverter/.test(q)) {
    return 'electrical';
  }
  if (/बाथरूम|टॉयलेट|वॉशरूम|नहाने|नल|प्लंब|गीजर|bathroom|washroom|toilet|plumb|geyser/.test(q)) {
    return 'bathroom';
  }
  if (/टीवी|सोफा|डाइनिंग|टेबल|मेज|कुर्सी|tv unit|sofa|dining|crockery|living room|लिविंग रूम/.test(q)) {
    return 'tv_unit_living';
  }
  if (/घर|मकान|कमरा बनाना|दीवार बनाना|छत बनाना|छत टपक|प्लॉट|लेंटर|नींव|चिनाई|डुप्लेक्स|house|home|makan|plot|duplex|masonry/.test(q)) {
    return 'house';
  }
  if (/काउंटर|\bcounter\b|दुकान|dukaan?|\bshop\b|केबिन|\bcabin\b|ऑफिस|\boffice\b|पार्टीशन|\bpartition\b|झूला|झुला|jhoola|jhula|jula|\bswing\b|पर्गोला|\bpergola\b|गज़ीबो|\bgazebo\b|बुकशेल्फ|\bbookshelf\b|\bshoe rack\b|\bshoe stand\b|ड्रेसिंग|\bdressing\b/.test(q)) {
    return 'custom';
  }

  if (PROJECT_TYPES.includes(rawLower) && rawLower !== 'custom') {
    return rawLower;
  }
  if (activeLower && PROJECT_TYPES.includes(activeLower)) {
    return activeLower;
  }
  return PROJECT_TYPES.includes(rawLower) ? rawLower : 'custom';
}

function buildRepairDiagnosis({
  text = '',
  locality = 'भोपाल',
  tradeCategory = 'plumber',
  hasPhoto = false,
  hasVisionAi = false,
  language = 'hi',
  aiVisibleIssue = '',
}) {
  const q = normalizeSpellingVariants(text).toLowerCase();
  const isEn = language === 'en';
  const isElectric = tradeCategory === 'electrician' || /spark|चिंगारी|switch|board|mcb|शॉर्ट|करंट|wire/.test(q);
  const isSeepage = tradeCategory === 'mason' || /सीलन|seelan|seepage|टपक|damp|crack|दरार|छत|terrace/.test(q);
  const isAc = tradeCategory === 'ac_repair' || /\bac\b|एसी|cooling/.test(q);
  const isCarpentry = tradeCategory === 'carpenter' || /hinge|कब्जा|दरवाजा|अलमारी|cabinet|channel/.test(q);

  const defaultVisible = aiVisibleIssue
    ? aiVisibleIssue
    : hasPhoto && !hasVisionAi
    ? isEn
      ? 'Photo attached, but detailed visual inspection requires a live vision analyzer or technician check.'
      : 'फोटो संलग्न है, पर बारीक स्रोत की पुष्टि के लिए लाइव विज़न जांच या दूसरा नजदीकी एंगल जरूरी है।'
    : isElectric
    ? isEn ? 'Possible loose terminal, overloaded MCB, or switchboard arcing hazard.' : 'स्विच बोर्ड / MCB टर्मिनल लूज होने या लोड अधिक होने के संकेत।'
    : isSeepage
    ? isEn ? 'Visible surface moisture/cracking — source may be concealed pipe or terrace waterproofing.' : 'दीवार/छत पर नमी या दरार — अंदरूनी पाइप या स्लैब ग्राउट लीक संभव।'
    : isAc
    ? isEn ? 'Drain line clog, dirty coil, or refrigerant pressure drop indicated.' : 'ड्रेन पाइप जाम, गंदी कॉइल या गैस प्रेशर कम होने की संभावना।'
    : isCarpentry
    ? isEn ? 'Alignment drift, worn hinge, or swollen board near moisture edge.' : 'कब्जा/चैनल ढीला होना या नमी से पल्ला झुकने की समस्या।'
    : isEn ? 'Worn spindle/washer seal or loose joint causing active dripping.' : 'घिसा वॉशर/स्पिंडल या लूज जोड़ से पानी टपकने की समस्या।';

  return {
    visibleIssue: defaultVisible,
    uncertainty: isEn
      ? 'Internal pipe pressure, concealed wiring gauge, or hidden moisture depth cannot be verified from a single photo.'
      : 'केवल टेक्स्ट या एक एंगल फोटो से छिपी हुई पाइपलाइन, तार की मोटाई या अंदरूनी नमी की गहराई पक्की नहीं हो सकती।',
    neededInfo: isEn
      ? [
          'Close-up photo from 2nd angle + wide shot showing surrounding wall/source',
          'One reference measurement (e.g., tile size, pipe diameter, or affected length in ft)',
        ]
      : [
          'पास से और थोड़ा दूर से दूसरा एंगल फोटो भेजें',
          'एक रेफरेंस माप बताएं (जैसे टाइल साइज, पाइप साइज या प्रभावित हिस्सा कितने फीट का है)',
        ],
    tradeCategory,
    tradeLabel: isElectric ? 'Electrician' : isSeepage ? 'Mason / Waterproofing' : isAc ? 'AC Technician' : isCarpentry ? 'Carpenter' : 'Plumber',
    likelyScope: isElectric
      ? (isEn ? 'Thermal check + terminal tightening + faulty MCB/switch swap' : 'MCB/वायर लोड जांच + ढीले जोड़ टाइट करना + खराब स्विच बदलना')
      : isSeepage
      ? (isEn ? 'Moisture source isolation + crack scraping + waterproof chemical coating' : 'स्रोत जांच + खुरचाई व क्रैक सीलिंग + वॉटरप्रूफ केमिकल कोट')
      : isAc
      ? (isEn ? 'Indoor/outdoor coil jet-wash + drain flush + gas pressure check' : 'जेट-पंप क्लीनिंग + ड्रेन पाइप सफाई + कूलिंग/गैस प्रेशर जांच')
      : (isEn ? 'Valve/fitting check + seal replacement + pressure leak test' : 'जॉइंट/स्पिंडल जांच + वॉशर/पार्ट बदलाव + प्रेशर लीक टेस्ट'),
    timeRange: isSeepage ? '2 से 6 घंटे (जांच अनुसार)' : isAc ? '45 से 75 मिनट' : '30 से 90 मिनट',
    needsQualifiedInspection: Boolean(isElectric || isSeepage),
    askAnotherAngle: Boolean(hasPhoto || isSeepage || isElectric),
    referenceBasis: `SETU Regional Rate Benchmarks (Dec 2026) & Live ${cleanStr(locality).split('•')[0].trim() || 'Local'} Records`,
  };
}

module.exports = {
  PROJECT_TYPES,
  normalizeSpellingVariants,
  stripNegatedAndSceneClauses,
  isObservationOnlyRequest,
  isColorOrFinishOnlyEdit,
  wantsExplicitVisualPreview,
  detectProjectTypeUnified,
  buildRepairDiagnosis,
};
