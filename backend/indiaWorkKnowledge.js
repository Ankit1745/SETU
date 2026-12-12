const { groups, rateModes } = require('../shared/indiaProjectCatalog.json');
const rateReferences = require('../shared/indiaRateReferences.json');
const skillCatalog = require('../shared/indiaSkillCatalog.json');
const supplyCatalog = require('../shared/indiaSupplyCatalog.json');
const suppliesById = new Map(supplyCatalog.groups.flatMap((group) => group.items).map((entry) => [entry.id, entry]));

function normalized(value) {
  return String(value || '').normalize('NFKC').toLowerCase().replace(/[‐‑–—-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function containsPhrase(text, term) {
  const needle = normalized(term);
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?:^|[^\\p{L}\\p{M}\\p{N}])' + escaped + '(?:$|[^\\p{L}\\p{M}\\p{N}])', 'u').test(text);
}

const fullScope = /turnkey|end to end|a[ -]?to[ -]?z|full contract|complete contract|design.build|\bepc\b|zero se|shuru se|नींव से|शुरू से|टर्नकी|(?:poora|pura|पूरे|पूरा|पूरी|संपूर्ण)[^.!?]{0,32}(?:contract|project|kaam|ठेका|प्रोजेक्ट|काम)/;
const pricing = /(?:\brate\b|rates|price|charge|quote|estimate|cost|budget|per day|दिहाड़ी|दर|रेट|भाव|कीमत|बजट|कोटेशन|कितना|किस हिसाब|ta\/da|भत्ता)/;
const labourTrades = [
  ['Carpenter', /carpenter|carpentry|बढ़ई|कारपेंटर/],
  ['Mason', /mason|bricklayer|राजमिस्त्री|मिस्त्री/],
  ['Plumbers', /plumber|plumbing|प्लंबर/],
  ['Electrician', /electrician|बिजली का कारीगर|इलेक्ट्रीशियन/],
  ['Weavers', /weaver|weaving|बुनकर/],
];

const supplyIntent = /\b(?:materials?|supplies|supplier|equipment|consumables|tools|samaan|saman|kachcha maal|kiraye)\b|सामग्री|उपकरण|औजार|औज़ार|सप्लायर|सामान|कच्चा माल|किराये/;
const commonServiceAliases = {
  const_carpenter_new: ['carpenter', 'carpentry', 'badhai', 'बढ़ई'],
  const_civil_contractor: ['mason', 'mistri', 'rajmistri', 'राजमिस्त्री', 'मिस्त्री'],
  const_tile_marble: ['tile fitting', 'tiling', 'tile installation', 'टाइल फिटिंग', 'टाइल लगाने'],
  const_electrical_new: ['electrician', 'wiring', 'बिजली फिटिंग', 'वायरिंग'],
  const_plumbing_new: ['plumber', 'plumbing', 'pipe fitting', 'प्लंबर', 'प्लंबिंग'],
  const_painter: ['painter', 'wall painting', 'putty', 'पेंटर', 'रंगाई', 'पुट्टी'],
  rep_ac_cooling: ['ac repair', 'ac service', 'एसी रिपेयर', 'एसी गैस'],
  ev_caterer: ['catering', 'halwai', 'कैटरिंग', 'हलवाई'],
  textile_tailor: ['tailor', 'stitching', 'silai', 'दर्जी', 'सिलाई'],
  agri_drone_pilot: ['agri drone', 'drone spray', 'ड्रोन स्प्रे', 'कृषि ड्रोन'],
  util_solar_cleaning: ['solar cleaning', 'solar panel cleaning', 'सोलर सफाई'],
  health_lab_phlebo: ['blood sample', 'phlebotomist', 'ब्लड सैंपल', 'लैब सैंपल'],
  assessor_skill_nsdc: ['freelance assessor', 'freelancer assessor', 'assessor', 'राष्ट्रीय कौशल मूल्यांकन', 'ssc assessor', 'फ्रीलांस असेसर', 'असेसर', 'कौशल मूल्यांकन'],
  audit_qci_inspection: ['थर्ड-पार्टी क्वालिटी ऑडिट', 'संस्थागत गुणवत्ता ऑडिट', 'nabet', 'quality auditor', 'थर्ड पार्टी ऑडिट', 'गुणवत्ता ऑडिटर'],
  audit_infra_tpi: ['इंजीनियरिंग TPI ऑडिट', 'tpi', 'third party inspection', 'pmc engineer', 'टीपीआई'],
  research_market_surveyor: ['फील्ड मार्केट रिसर्च', 'capi', 'enumerator', 'field surveyor', 'मार्केट सर्वे'],
  audit_mystery_retail: ['bb audit', 'mystery shopping', 'mystery audit', 'brand audit', 'मिस्ट्री ऑडिट', 'मिस्ट्री शॉपिंग'],
  audit_kyc_bgv: ['kyc verifier', 'bgv', 'asset verification', 'केवाईसी वेरिफिकेशन'],
  audit_agri_crop_check: ['crop cutting', 'cce', 'warehouse audit', 'फसल कटाई जांच'],
  prop_rental_broker: ['property broker', 'rental broker', 'फ्लैट किराया', 'प्रॉपर्टी डीलर'],
  prop_registry_doc: ['registry', 'mutation', 'नामांतरण', 'रजिस्ट्री'],
  prop_valuation_engineer: ['valuation', 'वैल्यूएशन', 'प्रॉपर्टी वैल्यू'],
  prop_vastu_consultant: ['vastu', 'वास्तु'],
};

function formatSupplies(workId, project, isEn) {
  const ids = (project ? supplyCatalog.projectSupplies : supplyCatalog.serviceSupplies)[workId] || [];
  return ids.map((id) => suppliesById.get(id)).filter(Boolean)
    .map((entry) => (isEn ? entry.nameEn + ' — ' + entry.examplesEn : entry.nameHi + ' — ' + entry.examplesHi)).join('\n');
}

function findMatchingSkillSubcategory(text) {
  return skillCatalog.groups.flatMap((group) =>
    group.subcategories.flatMap((item) =>
      [item.nameEn, item.nameHi, ...item.nameEn.split(/\s+(?:and|&)\s+|\s+\/\s+/), ...(commonServiceAliases[item.id] || [])]
        .filter((term) => containsPhrase(text, term))
        .map((term) => ({ item, group, weight: term.length }))
    )
  ).sort((a, b) => b.weight - a.weight)[0];
}

function buildCatalogReply(query, language) {
  const text = normalized(query);
  const isEn = language === 'en';
  const asksSupplies = supplyIntent.test(text) && (!pricing.test(text) || /which|what|list|क्या|कौन|ज़रूरत|जरूरत|सूची/.test(text));
  const projectMatch = groups.flatMap((group) =>
    group.items.flatMap((item) => item.aliases.filter((alias) => containsPhrase(text, alias)).map((alias) => ({ group, item, weight: alias.length })))
  ).sort((a, b) => b.weight - a.weight)[0];

  const skillMatch = findMatchingSkillSubcategory(text);
  const asksWhichCategoryForInstitutions = /(?:थर्ड-पार्टी|ऑडिट|असेसर|assessor|tpi|surveyor|mystery|मिस्ट्री|मार्केट रिसर्च)/i.test(text) && /(?:कहाँ|कहा|kha|kaha|where|which category|किस श्रेणी)/i.test(text);

  if (asksWhichCategoryForInstitutions) {
    return isEn
      ? [
          'SETU routes Third-Party Audits, Skill Assessment & Market Research cleanly across two dedicated pillars:',
          '1. **Execution Agencies & Audit/Research Companies:** Listed under **Flow 2: End-to-End Turnkey Projects → Third-Party Quality Audit, TPI, PMC & Market Research** (`audit_research`, 6 institutional project contracts with BOQ / Per-Audit / Per-Sample + TA/DA billing).',
          '2. **Independent Freelance Assessors, TPI Engineers, Mystery Auditors & Field Surveyors:** Registered under **Flow 1: Skilled Services → Third-Party Assessment, Quality Audit & Field Research** (`audit_assessment`, 8 specialized roles with per-batch / man-day / sample + TA/DA norms).',
        ].join('\n\n')
      : [
          'SETU पर **थर्ड-पार्टी ऑडिट, TPI, मार्केट रिसर्च कंपनियाँ** और **फ्रीलांस असेसर / फील्ड सर्वेयर** दोनों के लिए अलग, व्यवस्थित श्रेणियाँ हैं:',
          '• **1. कंपनियाँ व निष्पादन एजेंसियाँ:** ये **Flow 2 — संपूर्ण टर्नकी प्रोजेक्ट (A-to-Z कॉन्ट्रैक्ट)** के समूह #9 **"थर्ड-पार्टी क्वालिटी ऑडिट, TPI, PMC और मार्केट रिसर्च प्रोजेक्ट्स"** में आती हैं जहाँ प्रोजेक्ट-स्तर के ऑडिट, मूल्यांकन या सर्वे अनुबंध लिए जाते हैं।',
          '• **2. स्वतंत्र फ्रीलांस असेसर, TPI इंजीनियर, मिस्ट्री ऑडिटर व फील्ड सर्वेयर:** ये **Flow 1 — कारीगर और सेवाएँ** की श्रेणी #21 **"थर्ड-पार्टी असेसमेंट, क्वालिटी ऑडिट और फील्ड रिसर्च"** में अपनी व्यक्तिगत प्रोफाइल बनाते हैं (प्रति बैच ₹1,800–₹3,500, प्रति सैंपल ₹80–₹350 या प्रति ऑडिट दिन + वास्तविक TA/DA नियम अनुसार)।',
        ].join('\n\n');
  }

  const prefersIndividualSkill = Boolean(skillMatch && /(?:freelanc|फ्रीलांस|individual|व्यक्तिगत|असेसर)/i.test(text) && !fullScope.test(text));
  const namedProject = projectMatch && !prefersIndividualSkill && (!/only|sirf|सिर्फ|केवल/.test(text) ||
    fullScope.test(text));
  if (fullScope.test(text) || (namedProject && (!skillMatch || projectMatch.weight >= skillMatch.weight))) {
    if (!projectMatch) {
      return isEn
        ? 'Which end-to-end turnkey project do you need? Tell me the city and whether it is a house, event, interior, infrastructure, engineering, industrial setup, managed service, digital project, farm project, or TPI/Audit/Market Research project.'
        : 'कौन सा संपूर्ण टर्नकी प्रोजेक्ट चाहिए? शहर और काम बताइए: मकान, इवेंट, इंटीरियर, इंफ्रास्ट्रक्चर, इंजीनियरिंग, इंडस्ट्रियल, मैनेज्ड सर्विस, डिजिटल, कृषि या क्वालिटी ऑडिट/मार्केट रिसर्च प्रोजेक्ट।';
    }
    const { group, item } = projectMatch;
    const basis = group.rateModeIds.map((id) => rateModes[id]?.[isEn ? 0 : 1] || id).join(' • ');
    if (asksSupplies) {
      const intro = isEn ? 'Typical supplies and equipment' : 'आवश्यक सामग्री और उपकरण';
      return (isEn ? item.nameEn : item.nameHi) + '\n\n' + intro + '\n' + formatSupplies(item.id, true, isEn) +
        (isEn ? '\nConfirm quantities and inclusions in the quote. Check SETU supplier listings for local stock.' : '\nमात्रा और शामिल सामग्री कोटेशन में तय करें। स्थानीय स्टॉक के लिए SETU की सप्लायर लिस्टिंग देखें।');
    }
    const bmLine = item.benchmarkRangeHi ? (isEn ? `\nIndia Benchmark: ${item.benchmarkRangeHi}` : `\nभारतीय मानक रेंज: ${item.benchmarkRangeHi}`) : '';
    return isEn
      ? `${item.nameEn}\n\nScope to agree: ${item.scopeEn || group.scopeEn}.${bmLine}\nQuote basis: ${basis}.\nShare the project city, scale, timeline, and inclusions to receive a transparent quotation.`
      : `${item.nameHi}\n\nकार्य स्कोप: ${item.scopeSummaryProHi || item.scopeHi || group.scopeHi}${bmLine}\nदर के तरीके: ${basis}।\nसही कोटेशन पाने के लिए शहर, आकार/संख्या और समय-सीमा बताइए।`;
  }

  if (asksSupplies && skillMatch) {
    const { item } = skillMatch;
    return (isEn ? item.nameEn : item.nameHi) + '\n\n' + formatSupplies(item.id, false, isEn) +
      (isEn ? '\nConfirm exact quantities and local stock ("Ask Rate") with SETU suppliers.' : '\nमात्रा और स्थानीय स्टॉक के लिए SETU सप्लायर प्रोफाइल पर सीधा "भाव पूछें"।');
  }

  const trade = labourTrades.find(([, pattern]) => pattern.test(text));
  if (!pricing.test(text) && !/skill catalog|service categories|हुनर श्रेणी|काम की श्रेणी/.test(text) && !skillMatch) return null;

  if (trade && /cpwd|dsr|dar|सरकारी दर|शहरी निर्माण दर/.test(text)) {
    const cityRates = (rateReferences.cityReferences || []).filter((row) =>
      row.occupation.toLowerCase().includes(trade[0].toLowerCase()) &&
      [row.city, ...row.aliases].some((alias) => containsPhrase(text, alias)));
    if (!cityRates.length) {
      return isEn
        ? 'Which city do you need a standard benchmark rate for? Metro & municipal city benchmarks are available inside SETU City Rate Guide.'
        : 'मानक शहरी निर्माण दर किस शहर की चाहिए? शहरवार दर देखने के लिए शहर का नाम बताएं या SETU रेट गाइड देखें।';
    }
    return cityRates.map((row) => isEn ? `${row.city} • ${row.occupation} • Benchmark: ₹${row.amount}/${row.unit}` : `${row.city} • ${row.occupation} • मानक दर: ₹${row.amount}/${row.unit}`).join('\n') +
      (isEn ? '\nStandard urban reference benchmark. Request a local quote for your exact site scope.' : '\nयह मानक शहरी संदर्भ दर है। अपने सटीक कार्य अनुसार स्थानीय कोटेशन लें।');
  }

  if (trade && /rural|state benchmark|ग्रामीण|दिहाड़ी संदर्भ/.test(text)) {
    const stateAliases = { 'मध्य प्रदेश': 'Madhya Pradesh', 'महाराष्ट्र': 'Maharashtra', 'उत्तर प्रदेश': 'Uttar Pradesh', 'राजस्थान': 'Rajasthan', 'बिहार': 'Bihar', 'गुजरात': 'Gujarat', 'केरल': 'Kerala', 'कर्नाटक': 'Karnataka', 'हरियाणा': 'Haryana', 'पंजाब': 'Punjab', 'पश्चिम बंगाल': 'West Bengal' };
    const hintedState = Object.entries(stateAliases).find(([alias]) => containsPhrase(text, alias))?.[1];
    const row = (rateReferences.rows || []).find((entry) => entry.occupation === trade[0] &&
      (entry.state === hintedState || containsPhrase(text, entry.state)));
    if (row) {
      const values = [[isEn ? 'Men' : 'पुरुष', row.men], [isEn ? 'Women' : 'महिला', row.women]]
        .filter(([, value]) => value != null).map(([label, value]) => `${label} ₹${value}${isEn ? '/day' : '/दिन'}`).join(' • ');
      return `${row.state} • ${row.occupation}\n${values}\n` +
        (isEn ? 'Regional rural benchmark range. City quotes depend on scope & locality.' : 'यह राज्यवार मानक ग्रामीण श्रम दर संदर्भ है। शहर का अंतिम भाव कार्य व इलाका देखकर तय होता है।');
    }
    return isEn ? 'Which Indian state should I check for regional benchmark wages?' : 'ग्रामीण मानक दिहाड़ी का संदर्भ किस राज्य के लिए चाहिए?';
  }

  if (skillMatch && (pricing.test(text) || /किस हिसाब|कैसे|policy|ta\/da|bhav|rate|bio|details|कहाँ/.test(text))) {
    const { item, group } = skillMatch;
    if (isEn) {
      const enTitle = item.nameEn || group.nameEn;
      const enRate = String(item.rateRangeHi || 'Contact SETU Pro for exact quote')
        .replace(/₹/g, 'INR ')
        .replace(/[^\x00-\x7F]+/g, ' ')
        .replace(/\(\s*[\/•\-,]?\s*\)/g, ' ')
        .replace(/•\s*$/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      return `**${enTitle}**: Typical India market range is **${enRate || 'quote-based'}**. Share your room size or attach a photo for a 3-way labor + material breakdown.`;
    }
    const lines = [
      `**${item.nameHi || item.nameEn}**`,
      item.rateRangeHi ? `💰 **मानक दर:** ${item.rateRangeHi}` : '',
      item.billingBasisHi ? `📏 **नाप/तरीका:** ${item.billingBasisHi}` : '',
      '💡 सटीक खर्च जानने के लिए बस अपनी जगह का साइज या फोटो भेजें।',
    ].filter(Boolean);
    return lines.join('\n');
  }

  if (/skill catalog|service categories|हुनर श्रेणी|काम की श्रेणी/.test(text)) {
    return skillCatalog.groups.map((group) => `${group.number}. ${group.nameEn} / ${group.nameHi}`).join('\n');
  }

  if (trade && /market rate|city rate|current rate|local rate|बाजार भाव|शहर का भाव|अभी का रेट/.test(text)) {
    return isEn
      ? 'Check SETU City Rates or select any service subcategory to view researched All-India benchmarks and request transparent local quotes.'
      : 'SETU की किसी भी श्रेणी/उप-श्रेणी में भारत मानक दरें देखें या अपना शहर व कार्य विवरण देकर सीधा स्थानीय कोटेशन मांगें।';
  }
  return null;
}

module.exports = { buildCatalogReply };
