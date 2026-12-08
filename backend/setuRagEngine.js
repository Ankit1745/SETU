/**
 * SETU Sovereign Hybrid RAG (Retrieval-Augmented Generation) Engine
 * ==============================================================================
 * Indexes ALL 22 All-India Service Domains (156+ skills with real Indian rate benchmarks
 * & TA/DA policies), 9 Turnkey A-to-Z Project Groups (52 project types incl. थर्ड-पार्टी गुणवत्ता व TPI मानक/
 * BB/पैन-इंडिया फील्ड रिसर्च audit & research contracts), 40 Material/Equipment Supply Categories,
 * official मानक ग्रामीण एवं शहरी श्रम दर / मानक निर्माण दर विश्लेषण references, live DB contractors/suppliers, and Admin rules.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const skillCatalog = require('../shared/indiaSkillCatalog.json');
const projectCatalog = require('../shared/indiaProjectCatalog.json');
const supplyCatalog = require('../shared/indiaSupplyCatalog.json');
const rateReferences = require('../shared/indiaRateReferences.json');

// -----------------------------------------------------------------------------
// 1. Bilingual Hindi / Hinglish / English Synonym Expander for Accurate Retrieval
// -----------------------------------------------------------------------------
const SYNONYM_CLUSTERS = [
  ['बेड', 'पलंग', 'bed', 'palang', 'takat', 'तखत', 'double', 'hydraulic', 'carpenter', 'बढ़ई', 'plywood', 'प्लाई'],
  ['किचन', 'रसोई', 'kitchen', 'modular', 'rasoi', 'granite', 'ग्रेनाइट', 'chimney', 'carpenter', 'बढ़ई'],
  ['अलमारी', 'वॉर्डरोब', 'wardrobe', 'almirah', 'almari', 'closet', 'cupboard', 'carpenter', 'बढ़ई'],
  ['मकान', 'घर', 'house', 'home', 'makan', 'ghar', 'plot', 'प्लॉट', 'construction', 'निर्माण', 'rajmistri', 'राजमिस्त्री', 'cement', 'सीमेंट', 'सरिया', 'sariya'],
  ['टर्नकी', 'turnkey', 'a-to-z', 'atoz', 'संपूर्ण', 'महा-ठेकेदार', 'चाबी', 'complete', 'with material', 'फुल ठेका', 'कॉन्ट्रैक्ट'],
  ['बिजली', 'इलेक्ट्र', 'electric', 'electrician', 'bijli', 'wiring', 'तार', 'wire', 'mcb', 'switch', 'fan', 'पंखा', 'cctv', 'इन्वर्टर'],
  ['नल', 'प्लंबर', 'plumber', 'pipe', 'पाइप', 'टंकी', 'tank', 'leak', 'लीकेज', 'bathroom', 'बाथरूम', 'sanitary', 'cpvc'],
  ['पेंट', 'पुट्टी', 'paint', 'painter', 'putty', 'रंगाई', 'पपड़ी', 'सीलन', 'waterproof', 'वाटरप्रूफ', 'seepage'],
  ['टाइल', 'मार्बल', 'ग्रेनाइट', 'tile', 'tiles', 'tiling', 'marble', 'granite', 'flooring', 'फर्श'],
  ['सीलिंग', 'pop', 'पीओपी', 'ceiling', 'gypsum', 'pvc', 'cove'],
  ['गेट', 'ग्रिल', 'लोहा', 'वेल्ड', 'gate', 'grill', 'railing', 'steel', 'iron', 'welder', 'fabrication', 'shed', 'शेड'],
  ['ac', 'एसी', 'fridge', 'फ्रिज', 'ro', 'आरओ', 'geyser', 'गीजर', 'कूलर', 'cooler', 'washing machine'],
  ['शादी', 'टेंट', 'ब्याह', 'wedding', 'tent', 'pandal', 'halwai', 'हलवाई', 'catering', 'कैटरर', 'dj', 'makeup', 'मेकअप', 'फोटो', 'photo', 'mehndi', 'मेहंदी'],
  ['कृषि', 'खेती', 'ट्रैक्टर', 'सिंचाई', 'बोरवेल', 'ड्रोन', 'drone', 'tractor', 'agriculture', 'farm', 'drip', 'borewell', 'pump', 'polyhouse', 'dairy', 'डेयरी'],
  ['गाड़ी', 'कार', 'बाइक', 'स्कूटी', 'ड्राइवर', 'टेम्पो', 'car', 'bike', 'mechanic', 'driver', 'tempo', 'packers', 'movers', 'puncture'],
  ['सफाई', 'clean', 'cleaning', 'pest', 'दीमक', 'termite', 'cook', 'कुक', 'maid', 'कामवाली', 'माली', 'mali'],
  ['सॉफ्टवेयर', 'वेबसाइट', 'ऐप', 'website', 'app', 'software', 'erp', 'billing', 'video', 'graphic', 'it', 'digital', 'लैपटॉप', 'mobile'],
  ['सैलून', 'पार्लर', 'ब्यूटी', 'ब्लड', 'सैंपल', 'salon', 'parlour', 'massage', 'yoga', 'योगा', 'physio', 'nurse', 'नर्स', 'phlebotomist', 'blood'],
  ['सिलाई', 'दर्जी', 'बुटीक', 'पर्दे', 'रजाई', 'tailor', 'boutique', 'curtain', 'laundry', 'ड्राई क्लीन'],
  ['वकील', 'टैक्स', 'gst', 'ca', 'lawyer', 'rto', 'loan', 'security', 'गार्ड', 'सिक्योरिटी', 'bouncer'],
  ['ट्यूटर', 'कोचिंग', 'ड्राइविंग', 'पढ़ाई', 'tutor', 'driving', 'coaching', 'english', 'music', 'dance'],
  ['सोलर', 'solar', 'cnc', 'lathe', 'factory', 'फैक्ट्री', 'generator', 'hvac', 'industrial', 'ev'],
  ['प्रॉपर्टी', 'वास्तु', 'रजिस्ट्री', 'वैल्यूएशन', 'ब्रोकर', 'किराया', 'vastu', 'property', 'registry', 'valuation', 'mutation', 'नामांतरण', 'broker', 'survey', 'नाप', 'जमीन'],
  ['ऑडिट', 'असेसर', 'सर्वेयर', 'इंस्पेक्शन', 'रिसर्च', 'मिस्ट्री', 'वेरिफिकेशन', 'थर्ड-पार्टी क्वालिटी ऑडिट', 'इंजीनियरिंग TPI ऑडिट', 'संस्थागत गुणवत्ता ऑडिट', 'फील्ड मार्केट रिसर्च', 'राष्ट्रीय कौशल मूल्यांकन', 'ssc', 'tpi', 'pmc', 'audit', 'assessor', 'inspector', 'enumerator', 'capi', 'mystery', 'surveyor', 'kyc', 'bgv'],
  ['दुकानदार', 'सप्लायर', 'मटेरियल', 'माल', 'supplier', 'vendor', 'material', 'store', 'dukan', 'रेट', 'rate', 'price', 'भाव', 'दिहाड़ी'],
];

const TOKEN_SYNONYM_MAP = new Map();
for (const group of SYNONYM_CLUSTERS) {
  const normalizedGroup = group.map((w) => w.toLowerCase());
  for (const term of normalizedGroup) {
    TOKEN_SYNONYM_MAP.set(term, normalizedGroup);
  }
}

function tokenizeText(raw = '') {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s._-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(' ').filter((t) => t.length >= 2);
  const expanded = new Set(rawTokens);
  for (const tok of rawTokens) {
    const syns = TOKEN_SYNONYM_MAP.get(tok);
    if (syns) {
      for (const s of syns) expanded.add(s);
    } else if (tok.length >= 4) {
      for (const [k, list] of TOKEN_SYNONYM_MAP.entries()) {
        if (k.length >= 4 && (tok.includes(k) || k.includes(tok))) {
          for (const s of list) expanded.add(s);
        }
      }
    }
  }
  return Array.from(expanded);
}

// -----------------------------------------------------------------------------
// 2. Dynamic + Technical All-India Corpus Built Directly from Shared Catalogs
// -----------------------------------------------------------------------------
function buildCatalogRagDocs() {
  const docs = [];

  // A. 22 Main Service Groups & 156 Subcategories with Indian Rates, DA & Bios
  for (const group of skillCatalog.groups || []) {
    const modeNames = (group.billingModeIds || [])
      .map((id) => skillCatalog.billingModes?.[id]?.[1] || id)
      .join(' • ');

    docs.push({
      id: `skill_group_${group.id}`,
      kind: 'DOMAIN_RATES',
      category: group.subcategories?.[0]?.canonicalTradeId || 'general',
      title: `${group.nameHi} (${group.nameEn})`,
      keywords: `${group.id} ${group.nameEn} ${group.nameHi} ${(group.subcategories || []).map((s) => `${s.nameEn} ${s.nameHi}`).join(' ')}`,
      rateBenchmark: `${group.rateModelSummaryHi || ''} | इकाइयाँ: ${modeNames}`.trim(),
      contentHi: `${group.nameHi}: ${group.rateModelSummaryHi || ''} ${group.daPolicyHi || ''} (${(group.subcategories || []).length} उप-श्रेणियाँ)`,
      contentEn: `${group.nameEn}: ${(group.subcategories || []).map((s) => s.nameEn).slice(0, 6).join(', ')}`,
      priorityBoost: 1.05,
    });

    for (const sub of group.subcategories || []) {
      docs.push({
        id: `skill_sub_${sub.id}`,
        kind: 'DOMAIN_RATES',
        category: sub.canonicalTradeId || 'general',
        title: `${sub.nameHi} (${sub.nameEn})`,
        keywords: `${sub.id} ${group.id} ${sub.nameHi} ${sub.nameEn} ${sub.billingBasisHi || ''} ${sub.professionalBioHi || ''}`,
        rateBenchmark: sub.rateRangeHi || group.rateModelSummaryHi || '',
        contentHi: `${sub.nameHi}: ${sub.professionalBioHi || ''} | दर आधार: ${sub.billingBasisHi || ''} | TA/DA व शर्तें: ${sub.daNoteHi || group.daPolicyHi || ''}`.trim(),
        contentEn: `${sub.nameEn} (${group.nameEn}) — ${sub.rateRangeHi || 'On-quote Indian market rates'}.`,
        priorityBoost: 1.15,
      });
    }
  }

  // B. 9 Turnkey A-to-Z Project Groups & 52 Project Types (incl. थर्ड-पार्टी ऑडिट एवं रिसर्च एजेंसी)
  for (const group of projectCatalog.groups || []) {
    const rateModeLabels = (group.rateModeIds || [])
      .map((id) => projectCatalog.rateModes?.[id]?.[1] || id)
      .join(' • ');

    for (const item of group.items || []) {
      docs.push({
        id: `turnkey_proj_${item.id}`,
        kind: 'TURNKEY_ATOZ',
        category: 'project_contract',
        title: `${item.nameHi} — संपूर्ण टर्नकी प्रोजेक्ट (${item.nameEn})`,
        keywords: `${item.id} ${group.id} ${(item.aliases || []).join(' ')} ${item.nameEn} ${item.nameHi} turnkey a-to-z contract टर्नकी ठेका`,
        rateBenchmark: item.benchmarkRangeHi || rateModeLabels,
        contentHi: `${item.nameHi}: ${item.scopeSummaryProHi || item.scopeHi || group.scopeHi} | कार्य स्कोप: ${item.scopeHi || group.scopeHi} | दर इकाइयाँ: ${rateModeLabels}`,
        contentEn: `${item.nameEn} (Turnkey End-to-End): ${item.scopeEn || group.scopeEn}. Quote modes: ${rateModeLabels}.`,
        priorityBoost: 1.2,
      });
    }
  }

  // C. 40 Material & Equipment Supply Categories across 9 Supply Groups
  for (const group of supplyCatalog.groups || []) {
    for (const item of group.items || []) {
      docs.push({
        id: `supply_cat_${item.id}`,
        kind: 'SUPPLIER_CATALOG',
        category: item.legacyCategory || 'general',
        title: `${item.nameHi} (${item.nameEn})`,
        keywords: `${item.id} ${group.id} ${item.nameHi} ${item.nameEn} ${item.examplesHi || ''} ${item.examplesEn || ''} supplier सामग्री सप्लायर`,
        rateBenchmark: 'स्थानीय मंडी और सप्लायर स्टॉक के अनुसार ("भाव पूछें" / थोक व खुदरा कोटेशन)',
        contentHi: `${item.nameHi} [${group.nameHi}]: उपलब्ध सामान उदाहरण — ${item.examplesHi || item.examplesEn}। SETU सप्लायर टैब में स्थानीय दुकान से सीधा भाव पूछें।`,
        contentEn: `${item.nameEn} supplies: ${item.examplesEn}.`,
        priorityBoost: 1.0,
      });
    }
  }

  return docs;
}

const STATIC_TECHNICAL_DOCS = [
  {
    id: 'tech_ply_cement_wiring_paint',
    kind: 'TECH_GUIDE',
    category: 'carpenter',
    title: 'मटेरियल तुलना व इंजीनियरिंग मानक (BWP vs MR, PPC vs OPC, वायर गेज, वाटरप्रूफिंग)',
    keywords: 'bwp mr hdhmr sagwan teak sheesham ppc opc fe500d fe550d mica acrylic veneer wire gauge mcb rccb seepage crack',
    rateBenchmark: 'किचन सिंक/बाथरूम में BWP IS:710 मरीन प्लाई; अलमारी/बेड में MR या HDHMR। प्लास्टर के लिए PPC व कॉलम के लिए OPC-53 सीमेंट। AC/मेन लाइन के लिए 4.0 sq.mm FR-LSH कॉपर वायर + 30mA RCCB।',
    contentHi: 'नमी वाले हिस्से में BWP 710 प्लाई चुनें; सीलन उखड़ने पर पहले लीकेज ठीक करें, फिर वायर ब्रश -> डैम्पगार्ड प्राइमर -> 2 कोट वाटरप्रूफ पुट्टी -> इमल्शन लगाएं। 1,000 sq.ft आरसीसी मकान में ~410 बोरी सीमेंट, ~3,850 kg सरिया, ~1,350 cft रेत व ~1,150 cft गिट्टी लगती है।',
    contentEn: 'IS:710 BWP marine ply for wet zones, PPC for masonry/plaster, OPC-53 for structural columns, 4.0sqmm FR-LSH + 30mA RCCB for AC loads.',
    priorityBoost: 1.25,
  },
  {
    id: 'tech_qci_assessor_tpi_guide',
    kind: 'TECH_GUIDE',
    category: 'audit_assessment',
    title: 'थर्ड-पार्टी क्वालिटी ऑडिट, रिसर्च एजेंसी एवं फ्रीलांस असेसर मॉडल गाइड',
    keywords: 'third party quality audit assessor tpi pmc mystery shopping capi survey field audit ta da भत्ता',
    rateBenchmark: 'फ्रीलांस कौशल असेसर ₹1,800–₹3,500/बैच (+ TA/DA) • क्वालिटी ऑडिटर ₹2,500–₹6,500/दिन • TPI सिविल इंजीनियर ₹1,800–₹4,500/विजिट • CAPI सर्वेयर ₹80–₹350/सैंपल • मिस्ट्री ऑडिट ₹350–₹1,200/स्टोर',
    contentHi: 'थर्ड-पार्टी ऑडिट, TPI और मार्केट रिसर्च दो रूपों में जुड़ते हैं: (1) निष्पादन एजेंसियाँ Flow 2 ("संपूर्ण टर्नकी प्रोजेक्ट → थर्ड-पार्टी क्वालिटी ऑडिट, TPI, PMC व मार्केट रिसर्च") में प्रोजेक्ट स्तर के कॉन्ट्रैक्ट लेती हैं; (2) स्वतंत्र फ्रीलांस असेसर, TPI इंजीनियर, मिस्ट्री शॉपर और CAPI सर्वेयर Flow 1 ("कारीगर और सेवाएँ → थर्ड-पार्टी असेसमेंट, क्वालिटी ऑडिट और फील्ड रिसर्च") में अपनी व्यक्तिगत प्रोफाइल बनाते हैं।',
    contentEn: 'Third-party audit, TPI, and market research companies engage via Flow 2 (Turnkey Projects → Group #9), while independent freelance assessors, TPI engineers, mystery auditors and CAPI field enumerators register in Flow 1 (Skilled Services → Group #21).',
    priorityBoost: 1.45,
  },
  {
    id: 'guide_30k_bed_furniture',
    kind: 'BUDGET_GUIDE',
    category: 'carpenter',
    title: '₹15,000 से ₹40,000 बजट में डबल बेड / अलमारी / किचन पैकेज गाइड',
    keywords: '30k 30000 25k 20k 15k 40k bed palang wardrobe kitchen budget quotation cost कितना',
    rateBenchmark: '₹20,000–₹25,000 में 6x6 डबल बॉक्स बेड (MR प्लाई + 0.8mm माइका + कारीगर); ₹28,000–₹35,000 में प्रीमियम 6x6.5 किंग बॉक्स बेड (BWR/BWP प्लाई + 1mm माइका + हाइड्रॉलिक स्टोरेज पंप + कारीगर); ₹40,000+ में सागवान/शीशम बेड।',
    contentHi: '₹30,000 (30k) बजट में BWR/MR प्लाई + 1mm सनमाइका + हैवी हार्डवेयर + कारीगर लेबर समेत मजबूत 6x6.5 स्टोरेज बॉक्स बेड आराम से बनता है। ग्राहक 3-टाइप कोटेशन (सिर्फ कारीगर / माल+कारीगर / सिर्फ माल) तुरंत देख सकते हैं।',
    contentEn: '₹28k–₹32k comfortably delivers a 6x6.5 storage bed with BWR/MR ply, 1mm laminate, fittings, and carpenter labor.',
    priorityBoost: 1.25,
  },
  {
    id: 'guide_all_india_wage_benchmarks',
    kind: 'DOMAIN_RATES',
    category: 'mason',
    title: 'अखिल भारतीय शहरी एवं ग्रामीण मानक दिहाड़ी तथा निर्माण दर गाइड',
    keywords: 'city rate rural state benchmark wage rate दिल्ली भोपाल मुंबई मानक दिहाड़ी ग्रामीण',
    rateBenchmark: 'शहरी मानक दिहाड़ी: मास्टर कारपेंटर/राजमिस्त्री ₹850–₹1,200/दिन • सहायक/बेलदार ₹550–₹750/दिन • ग्रामीण कृषि व निर्माण क्षेत्र राज्यवार मानक ₹350–₹750/दिन',
    contentHi: 'SETU गाइड में भारत के प्रमुख शहरों और ग्रामीण क्षेत्रों की 40 से अधिक श्रमिक व कारीगर श्रेणियों की मानक मजदूरी संदर्भ हेतु शामिल हैं। अंतिम कोटेशन शहर, कार्य की मात्रा और कारीगर के अनुभव अनुसार तय होता है।',
    contentEn: 'SETU All-India regional rural and urban standard trade rate benchmarks are available for reference across 40+ occupations.',
    priorityBoost: 1.15,
  },
  {
    id: 'guide_setu_platform',
    kind: 'PLATFORM_RULES',
    category: 'general',
    title: 'SETU 3-पिलर प्लेटफॉर्म, सुरक्षित एस्क्रो और 3-टाइप कोटेशन नियम',
    keywords: 'setu escrow otp payment commission booking guarantee partner work with us 3 flow supplier turnkey',
    rateBenchmark: 'कैश बुकिंग ₹35 शुल्क | ऑनलाइन एस्क्रो 5% सुरक्षा टोकन (OTP सत्यापन के बाद भुगतान रिलीज़) | सप्लायर कोटेशन "भाव पूछें" पारदर्शी मॉडल',
    contentHi: 'SETU मार्केटप्लेस 3 मुख्य स्तंभों पर चलता है: (1) कारीगर और सेवाएँ (22 श्रेणियाँ, 156 कार्य — सिंगल स्किल, असेसर, इंजीनियर, घरेलू व डिजिटल), (2) संपूर्ण टर्नकी प्रोजेक्ट A-to-Z (9 समूह, 52 पूर्ण प्रोजेक्ट कॉन्ट्रैक्ट), (3) सामग्री व उपकरण सप्लायर (9 समूह, 40 सप्लाई श्रेणियाँ + काम से जुड़े सप्लायर लिंक)।',
    contentEn: 'SETU 3 pillars: (1) 22 Skill Domains / 156 Roles, (2) 9 End-to-End Turnkey Project Groups / 52 Contract Types, (3) 40 Material & Equipment Supply Categories with transparent quote requests.',
    priorityBoost: 1.1,
  },
];

const BASE_KNOWLEDGE_DOCS = [
  ...STATIC_TECHNICAL_DOCS,
  ...buildCatalogRagDocs(),
];

// -----------------------------------------------------------------------------
// 3. Dynamic Live Knowledge Index (Catalogs + Workers + Turnkey + Vendors + Admin Taught Rules)
// -----------------------------------------------------------------------------
class SetuRagIndex {
  constructor() {
    this.docs = [];
    this.invertedIndex = new Map();
    this.docFreq = new Map();
    this.avgDocLen = 50;
    this.lastSyncAt = null;
    this.stats = {
      staticDocs: 0,
      skilledWorkerDocs: 0,
      turnkeyDocs: 0,
      supplierDocs: 0,
      taughtRuleDocs: 0,
      totalDocs: 0,
      uniqueTerms: 0,
    };
    this.rebuild({ contractors: [], materials: [], taughtRules: [] });
  }

  addDocToIndex(doc) {
    const rawSearchField = [
      doc.title || '',
      doc.keywords || '',
      doc.category || '',
      doc.city || '',
      doc.locality || '',
      doc.rateBenchmark || '',
      doc.contentHi || '',
      doc.contentEn || '',
    ].join(' ');
    const tokens = tokenizeText(rawSearchField);
    const termCounts = new Map();
    for (const t of tokens) {
      termCounts.set(t, (termCounts.get(t) || 0) + 1);
    }
    const idx = this.docs.length;
    this.docs.push({
      ...doc,
      termCounts,
      docLen: Math.max(1, tokens.length),
    });

    for (const term of termCounts.keys()) {
      this.docFreq.set(term, (this.docFreq.get(term) || 0) + 1);
      if (!this.invertedIndex.has(term)) this.invertedIndex.set(term, []);
      this.invertedIndex.get(term).push(idx);
    }
  }

  rebuild({ contractors = [], materials = [], taughtRules = [] } = {}) {
    this.docs = [];
    this.invertedIndex = new Map();
    this.docFreq = new Map();

    let staticCount = 0;
    let skilledCount = 0;
    let turnkeyCount = 0;
    let supplierCount = 0;
    let taughtCount = 0;

    for (const d of BASE_KNOWLEDGE_DOCS) {
      this.addDocToIndex(d);
      staticCount += 1;
    }

    for (const rule of Array.isArray(taughtRules) ? taughtRules : []) {
      if (!rule || rule.active === false) continue;
      this.addDocToIndex({
        id: `taught_${rule.customId || rule._id || taughtCount}`,
        kind: 'ADMIN_TAUGHT',
        category: rule.category || 'general',
        city: rule.city || 'ALL_INDIA',
        title: rule.topic || 'SETU एडमिन नियम',
        keywords: `${rule.topic || ''} ${(rule.keywords || []).join(' ')} ${rule.city || ''}`,
        rateBenchmark: rule.rateBenchmark || '',
        contentHi: rule.contentHi || rule.contentEn || '',
        contentEn: rule.contentEn || rule.contentHi || '',
        priorityBoost: 1.9,
      });
      taughtCount += 1;
    }

    for (const c of Array.isArray(contractors) ? contractors : []) {
      if (!c) continue;
      const isTurnkey = c.partnerTier === 'TURNKEY_CONTRACTOR' || c.category === 'turnkey_builder' || c.category === 'project_contract';
      const rateInfo = c.dailyWageRate
        ? `दिहाड़ी ₹${c.dailyWageRate}/दिन`
        : c.contractUnitRate
        ? `₹${c.contractUnitRate} ${c.unitLabel || ''}`
        : c.rateRangeHi || 'भाव पूछें';
      this.addDocToIndex({
        id: `pro_${c.customId || c.id || c._id}`,
        kind: isTurnkey ? 'LIVE_TURNKEY' : 'LIVE_SKILLED_WORKER',
        category: c.category || 'general',
        partnerTier: isTurnkey ? 'TURNKEY_CONTRACTOR' : 'SKILLED_WORKER',
        city: c.city || '',
        locality: c.locality || '',
        title: c.name,
        keywords: `${c.name} ${c.specialtyHindi || ''} ${c.mainCategory || ''} ${c.subCategory || ''} ${(c.skills || []).join(' ')} ${c.city || ''} ${c.locality || ''} ${isTurnkey ? 'turnkey a to z full project संपूर्ण टर्नकी ठेका' : ''}`,
        rateBenchmark: rateInfo,
        contentHi: `${c.name} (${c.specialtyHindi || c.category}) — क्षेत्र: ${c.locality || ''} ${c.city || 'भारत'} • ${c.bio || ''}`,
        contentEn: `${c.name} (${c.category}) at ${c.locality || ''}, ${c.city || ''}. Rate: ${rateInfo}`,
        entityRef: c,
        priorityBoost: c.verified ? 1.35 : 1.0,
      });
      if (isTurnkey) turnkeyCount += 1;
      else skilledCount += 1;
    }

    for (const m of Array.isArray(materials) ? materials : []) {
      if (!m) continue;
      const priceLabel = Number(m.sellingPrice) > 0 ? `₹${m.sellingPrice}/${m.unit || 'यूनिट'}` : 'भाव पूछें';
      this.addDocToIndex({
        id: `mat_${m.customId || m.id || m._id}`,
        kind: 'LIVE_SUPPLIER',
        category: m.category || 'general',
        city: m.city || m.storeName || '',
        title: `${m.name}${m.brand ? ` (${m.brand})` : ''}`,
        keywords: `${m.name} ${m.brand || ''} ${m.category || ''} ${m.supplyCategoryId || ''} ${m.storeName || ''} ${m.unit || ''}`,
        rateBenchmark: priceLabel,
        contentHi: `${m.name} — दुकान: ${m.storeName || 'सप्लायर स्टोर'} • दाम: ${priceLabel}`,
        contentEn: `${m.name} at ${m.storeName || 'Supplier Store'}: ${priceLabel}`,
        entityRef: m,
        priorityBoost: m.inStock === false ? 0.4 : 1.15,
      });
      supplierCount += 1;
    }

    const totalLen = this.docs.reduce((acc, d) => acc + d.docLen, 0);
    this.avgDocLen = this.docs.length > 0 ? totalLen / this.docs.length : 50;
    this.lastSyncAt = new Date().toISOString();
    this.stats = {
      staticDocs: staticCount,
      skilledWorkerDocs: skilledCount,
      turnkeyDocs: turnkeyCount,
      supplierDocs: supplierCount,
      taughtRuleDocs: taughtCount,
      totalDocs: this.docs.length,
      uniqueTerms: this.invertedIndex.size,
      lastSyncAt: this.lastSyncAt,
    };
    return this.stats;
  }

  /**
   * BM25 + Synonym + Negation + Context Follow-up + Locality + Kind Boost Hybrid Retriever
   */
  retrieve({ query = '', locality = '', categoryHint = '', recentContextText = '', topK = 6 } = {}) {
    const rawQueryStr = String(query || '').trim();
    const isShortFollowup = rawQueryStr.split(/\s+/).length <= 5 && recentContextText;
    const effectiveQuery = isShortFollowup ? `${rawQueryStr} ${recentContextText}` : rawQueryStr;
    // Detect negated keywords so "without wiring / बिना किचन" does not score excluded docs high
    const negMatches = Array.from(effectiveQuery.toLowerCase().matchAll(/(?:without|no|not|बिना|नहीं|mat)\s+([^\s,।.!?]+)/gi)).map((m) => m[1]);
    const negSet = new Set(negMatches);
    const qTokens = tokenizeText(`${effectiveQuery} ${categoryHint}`).filter((t) => !negSet.has(t));
    const locTokens = tokenizeText(locality);
    const totalDocs = Math.max(1, this.docs.length);
    const k1 = 1.4;
    const b = 0.65;

    const scores = new Float64Array(this.docs.length);
    const candidateIdxSet = new Set();

    for (const qt of qTokens) {
      const postings = this.invertedIndex.get(qt);
      if (postings) {
        for (const docIdx of postings) candidateIdxSet.add(docIdx);
      }
    }

    if (candidateIdxSet.size === 0) {
      for (let i = 0; i < Math.min(20, this.docs.length); i++) candidateIdxSet.add(i);
    }

    for (const docIdx of candidateIdxSet) {
      const doc = this.docs[docIdx];
      let score = 0;
      for (const qt of qTokens) {
        const tf = doc.termCounts.get(qt) || 0;
        if (tf === 0) continue;
        const df = this.docFreq.get(qt) || 1;
        const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5));
        const denom = tf + k1 * (1 - b + b * (doc.docLen / this.avgDocLen));
        score += idf * ((tf * (k1 + 1)) / denom);
      }

      for (const lt of locTokens) {
        if (lt.length >= 3 && ((doc.city || '').toLowerCase().includes(lt) || (doc.locality || '').toLowerCase().includes(lt))) {
          score *= 1.35;
        }
      }

      if (doc.priorityBoost) score *= doc.priorityBoost;
      scores[docIdx] = score;
    }

    const ranked = Array.from(candidateIdxSet)
      .map((idx) => ({ doc: this.docs[idx], score: scores[idx] }))
      .sort((a, b2) => b2.score - a.score);

    const knowledgeDocs = [];
    const matchedSkilled = [];
    const matchedTurnkey = [];
    const matchedSuppliers = [];

    for (const entry of ranked) {
      const d = entry.doc;
      if (['DOMAIN_RATES', 'TURNKEY_ATOZ', 'SUPPLIER_CATALOG', 'TECH_GUIDE', 'BUDGET_GUIDE', 'PLATFORM_RULES', 'ADMIN_TAUGHT'].includes(d.kind)) {
        if (knowledgeDocs.length < topK) knowledgeDocs.push(d);
      } else if (d.kind === 'LIVE_TURNKEY' && d.entityRef) {
        if (matchedTurnkey.length < 4) matchedTurnkey.push(d.entityRef);
      } else if (d.kind === 'LIVE_SKILLED_WORKER' && d.entityRef) {
        if (matchedSkilled.length < 4) matchedSkilled.push(d.entityRef);
      } else if (d.kind === 'LIVE_SUPPLIER' && d.entityRef) {
        if (matchedSuppliers.length < 5) matchedSuppliers.push(d.entityRef);
      }
    }

    const ragSummaryLines = knowledgeDocs.map((d) => {
      const ratePart = d.rateBenchmark ? ` [दर मानक: ${d.rateBenchmark}]` : '';
      return `• [${d.kind}] ${d.title}: ${d.contentHi}${ratePart}`;
    });

    if (matchedTurnkey.length > 0) {
      ragSummaryLines.push(
        `• [LIVE_TURNKEY] उपलब्ध टर्नकी प्रोजेक्ट पार्टनर: ${matchedTurnkey.map((t) => `${t.name} (${t.locality || t.city || 'भारत'})`).join(', ')}`
      );
    }
    if (matchedSkilled.length > 0) {
      ragSummaryLines.push(
        `• [LIVE_WORKERS] उपलब्ध विशेषज्ञ/कारीगर: ${matchedSkilled.map((w) => `${w.name} (${w.dailyWageRate ? `₹${w.dailyWageRate}/दिन` : w.contractUnitRate ? `₹${w.contractUnitRate}` : 'भाव पूछें'})`).join(', ')}`
      );
    }
    if (matchedSuppliers.length > 0) {
      ragSummaryLines.push(
        `• [LIVE_SUPPLIERS] उपलब्ध सप्लायर सामान: ${matchedSuppliers.map((m) => `${m.name} (${Number(m.sellingPrice) > 0 ? `₹${m.sellingPrice}/${m.unit}` : 'भाव पूछें'} - ${m.storeName || ''})`).join(', ')}`
      );
    }

    return {
      knowledgeDocs,
      matchedSkilled,
      matchedTurnkey,
      matchedSuppliers,
      summaryText: ragSummaryLines.join('\n'),
      stats: this.stats,
    };
  }
}

const globalRagIndex = new SetuRagIndex();

// -----------------------------------------------------------------------------
// 4. Customer Demand & Conversational Register Classifier ("जो पूछा वही दो")
// -----------------------------------------------------------------------------
function analyzeCustomerDemand(latestUserMsg = '', { activeProjectType = '', hasPhoto = false, budget = 0, quoteRequested = false } = {}) {
  const raw = String(latestUserMsg || '').trim();
  const q = raw.toLowerCase();

  const hasBudgetNumber = /\b\d+\s*k\b|\b\d{4,7}\b|हजार|हज़ार|लाख|बजट|\bbudget\b|\brupaye\b|रुपए|रुपये|\brs\.?\b|₹/i.test(q) || Number(budget) > 0;
  const asksQuote = Boolean(quoteRequested) || /कोटेशन|कोटिशन|कौटेशन|cotion|quotation|\bquote\b|बिल|total cost|kitna kharcha|कितना खर्च|3-टाइप|3 type/i.test(q);
  const asksRateCheckOnly = !asksQuote && !hasBudgetNumber && !hasPhoto && /रेट|rate\b|bhav|भाव|दिहाड़ी|daily wage|charge kya|कितना चार्ज|फीस कितनी|किस हिसाब से|ta\/da|भत्ता|\bvs\b|या कौन|better|अंतर|कैसे करें|how to/i.test(q);
  const asksAuditOrSurvey = /थर्ड-पार्टी क्वालिटी ऑडिट|इंजीनियरिंग TPI ऑडिट|संस्थागत गुणवत्ता ऑडिट|फील्ड मार्केट रिसर्च|राष्ट्रीय कौशल मूल्यांकन|ssc|assessor|tpi|mystery|enumerator|capi|ऑडिट|असेसर|सर्वेयर|मिस्ट्री/i.test(q);
  const asksTurnkey = /a to z|a-to-z|turnkey|संपूर्ण|पूरा मकान|पूरा घर|पूरा प्रोजेक्ट|नींव से छत|चाबी तक|with material contractor|बड़ा ठेकेदार|महा-ठेकेदार|टर्नकी/i.test(q);
  const asksFindPartner = !asksQuote && !hasBudgetNumber && !hasPhoto && (asksAuditOrSurvey || /(?:चाहिए|chahiye|batao|बताओ|भेजो|bhejo|दिखाओ|dikhao|नजदीकी|nearby|available|कहां आएंगे|kaha aayenge|कहाँ आएंगे|किसान|ट्रैक्टर|ड्राइवर|गार्ड|वकील|कुक|मैकेनिक|मेड|ब्यूटी|सैलून|दर्जी|दुकानदार|सप्लायर|ठेकेदार|प्रॉपर्टी|वास्तु|कारीगर)/.test(q)) && !/डिज़ाइन|design|मॉडल|model|फोटो|photo|render|दिखने|video|वीडियो|3d/.test(q);
  const asksVisual = /डिज़ाइन|design|मॉडल|model|कैसा दिखे|कैसा लगेगा|फोटो बना|photo बना|render|इमेज बना|image|makeover|बदल|रंग|कलर|सनमाइका|sunmica|3d|नक्शा/i.test(q);
  const asksRepair = /टपक|leak|सीलन|seepage|शॉर्ट|चिंगारी|spark|खराब|नहीं चल|जाम|broken|tut gaya|टूट|रिपेयर|repair|ठंडा नहीं|कॉल|gas refill/i.test(q);

  // Strict "Jo Pucha Wahi Do": NEVER default general Q&A into VISUAL_DESIGN
  let demandMode = 'GENERAL_QA';
  if (asksAuditOrSurvey && !hasBudgetNumber) demandMode = asksTurnkey ? 'TURNKEY_ATOZ' : asksFindPartner ? 'FIND_PRO_OR_SUPPLIER' : 'ONLY_RATE_INFO';
  else if (asksTurnkey && !asksVisual) demandMode = 'TURNKEY_ATOZ';
  else if (hasBudgetNumber || asksQuote) demandMode = 'BUDGET_QUOTATION';
  else if (asksRateCheckOnly) demandMode = 'ONLY_RATE_INFO';
  else if (asksRepair && !asksVisual) demandMode = 'REPAIR_SOS';
  else if (asksVisual) demandMode = 'VISUAL_DESIGN';
  else if (asksFindPartner) demandMode = 'FIND_PRO_OR_SUPPLIER';

  const isPureEnglish = /^[a-zA-Z0-9\s.,?!₹/\-()]+$/.test(raw) && !/\b(?:bhai|bhaiya|yaar|kya|hai|me|ka|ki|ke|bana|chahiye|kitna|paisa|dikhao|bolo|karo|suno)\b/i.test(q);
  const isCasualHinglish = /[a-zA-Z]/.test(raw) && /\b(?:bhai|bhaiya|yaar|boss|sir|kya|hai|h|me|mein|ka|ki|ke|ko|bana|bna|chahiye|kitna|paisa|rate|kotion|cotion|bro|dost|plz|please|kha|kaha)\b/i.test(q);
  const toneStyle = isPureEnglish ? 'ENGLISH_CLEAR' : isCasualHinglish ? 'FRIENDLY_HINGLISH' : 'WARM_DESI_HINDI';

  return {
    demandMode,
    toneStyle,
    hasBudgetNumber,
    asksQuote,
    asksRateCheckOnly,
    asksAuditOrSurvey,
    asksTurnkey,
    asksFindPartner,
    asksVisual,
    asksRepair,
    activeProjectType,
  };
}

// -----------------------------------------------------------------------------
// 5. Safe Read-Only Website Codebase Inspector (Used Exclusively by Admin HERO AI)
// -----------------------------------------------------------------------------
function inspectWebsiteCodebaseForAdmin(query = '') {
  const q = String(query || '').toLowerCase();
  const totalSkillGroups = (skillCatalog.groups || []).length;
  const totalSkillSubs = (skillCatalog.groups || []).reduce((a, g) => a + (g.subcategories || []).length, 0);
  const subsWithRates = (skillCatalog.groups || []).reduce(
    (a, g) => a + (g.subcategories || []).filter((s) => Boolean(s.rateRangeHi)).length,
    0
  );
  const totalProjectGroups = (projectCatalog.groups || []).length;
  const totalProjectItems = (projectCatalog.groups || []).reduce((a, g) => a + (g.items || []).length, 0);
  const totalSupplyCategories = (supplyCatalog.groups || []).reduce((a, g) => a + (g.items || []).length, 0);

  const report = {
    scannedAt: new Date().toISOString(),
    frontendFiles: 0,
    backendFiles: 0,
    catalogStats: {
      totalSkillGroups,
      totalSkillSubs,
      subsWithRates,
      rateCoveragePct: totalSkillSubs > 0 ? Math.round((subsWithRates / totalSkillSubs) * 100) : 0,
      totalProjectGroups,
      totalProjectItems,
      totalSupplyCategories,
    },
    categoryParityOk: true,
    parityWarnings: [],
    matchedFiles: [],
    highlights: [],
  };

  try {
    const walkCount = (dir, exts, list) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkCount(full, exts, list);
        else if (exts.some((ex) => entry.name.endsWith(ex))) list.push(full);
      }
    };

    const srcList = [];
    const beList = [];
    walkCount(path.join(ROOT_DIR, 'src'), ['.ts', '.tsx'], srcList);
    walkCount(path.join(ROOT_DIR, 'backend'), ['.js', '.py'], beList);
    report.frontendFiles = srcList.length;
    report.backendFiles = beList.length;

    const rulesPath = path.join(ROOT_DIR, 'backend', 'tradeRateRules.js');
    if (fs.existsSync(rulesPath)) {
      const rulesText = fs.readFileSync(rulesPath, 'utf8');
      const uniqueCanonicals = Array.from(
        new Set((skillCatalog.groups || []).flatMap((g) => (g.subcategories || []).map((s) => s.canonicalTradeId)))
      ).filter(Boolean);
      for (const cid of uniqueCanonicals) {
        if (!rulesText.includes(`'${cid}'`)) {
          report.categoryParityOk = false;
          report.parityWarnings.push(`Missing canonical trade '${cid}' in backend/tradeRateRules.js`);
        }
      }
      report.highlights.push(
        `All-India Catalog Verified: ${totalSkillGroups} Skill Groups (${totalSkillSubs} roles, ${report.catalogStats.rateCoveragePct}% rate coverage) • ${totalProjectGroups} Turnkey Groups (${totalProjectItems} contracts) • ${totalSupplyCategories} Supply Categories.`
      );
    }

    const backHandlerPath = path.join(ROOT_DIR, 'src', 'utils', 'webBackHandler.ts');
    if (fs.existsSync(backHandlerPath)) {
      report.highlights.push('Mobile Web Back Button & Refresh Restoration module active (src/utils/webBackHandler.ts).');
    } else {
      report.parityWarnings.push('src/utils/webBackHandler.ts missing!');
    }

    const keywordMap = [
      { test: /back|route|refresh|navigation|मॉडल|रूटिंग/, file: 'src/utils/webBackHandler.ts' },
      { test: /auth|login|otp|firebase|पासवर्ड|सुरक्षा/, file: 'src/components/AuthLandingScreen.tsx' },
      { test: /rag|ai|chat|setu ai|वॉइस|voice|थर्ड-पार्टी क्वालिटी ऑडिट|assessor/, file: 'backend/setuRagEngine.js' },
      { test: /category|श्रेणी|turnkey|a to z|supplier|सप्लायर/, file: 'src/data/serviceCatalog.ts' },
      { test: /partner|registration|फॉर्म|form/, file: 'src/components/PartnerRegistrationModal.tsx' },
      { test: /admin|hero|audit/, file: 'backend/adminHeroEngine.js' },
      { test: /server|api|backend|route/, file: 'backend/server.js' },
    ];
    for (const km of keywordMap) {
      if (km.test.test(q)) {
        const target = path.join(ROOT_DIR, km.file);
        if (fs.existsSync(target)) {
          const stat = fs.statSync(target);
          const lineCount = fs.readFileSync(target, 'utf8').split(/\r?\n/).length;
          report.matchedFiles.push({
            file: km.file,
            lines: lineCount,
            sizeKb: Math.round(stat.size / 1024),
          });
        }
      }
    }
  } catch (e) {
    report.parityWarnings.push(`Codebase inspect notice: ${e.message}`);
  }

  return report;
}

module.exports = {
  SetuRagIndex,
  globalRagIndex,
  BASE_KNOWLEDGE_DOCS,
  tokenizeText,
  analyzeCustomerDemand,
  inspectWebsiteCodebaseForAdmin,
};
