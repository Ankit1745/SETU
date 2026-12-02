/**
 * SETU Sovereign Hybrid RAG (Retrieval-Augmented Generation) Engine
 * ==============================================================================
 * Why RAG here?
 * Instead of relying blindly on external APIs (Gemini/ChatGPT), SETU indexes ALL
 * Indian service domains, A-to-Z turnkey contracts, material suppliers, CPWD/Mandi
 * rates, live MongoDB workers/shops, AND Admin-taught rules locally in fast memory.
 * Whenever a Customer OR the Admin asks anything, SETU retrieves exact grounded facts
 * first in <5ms, answers strictly what was asked ("jo manga jaye wahi do"), works
 * 100% offline/self-dependent, and grounds Gemini prompts when Gemini is enabled.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');

// -----------------------------------------------------------------------------
// 1. Bilingual Hindi / Hinglish / English Synonym Expander for Accurate Retrieval
// -----------------------------------------------------------------------------
const SYNONYM_CLUSTERS = [
  ['बेड', 'पलंग', 'bed', 'palang', 'takat', 'तखत', 'double', 'hydraulic', 'carpenter', 'बढ़ई', 'plywood', 'प्लाई'],
  ['किचन', 'रसोई', 'kitchen', 'modular', 'rasoi', 'granite', 'ग्रेनाइट', 'chimney', 'carpenter', 'बढ़ई'],
  ['अलमारी', 'वॉर्डरोब', 'wardrobe', 'almirah', 'almari', 'closet', 'cupboard', 'carpenter', 'बढ़ई'],
  ['मकान', 'घर', 'house', 'home', 'makan', 'ghar', 'plot', 'प्लॉट', 'construction', 'निर्माण', 'rajmistri', 'राजमिस्त्री', 'cement', 'सीमेंट', 'सरिया', 'sariya'],
  ['टर्नकी', 'turnkey', 'a-to-z', 'atoz', 'संपूर्ण', 'महा-ठेकेदार', 'चाबी', 'complete', 'with material', 'फुल ठेका'],
  ['बिजली', 'इलेक्ट्र', 'electric', 'electrician', 'bijli', 'wiring', 'तार', 'wire', 'mcb', 'switch', 'fan', 'पंखा', 'cctv', 'इन्वर्टर'],
  ['नल', 'प्लंबर', 'plumber', 'pipe', 'पाइप', 'टंकी', 'tank', 'leak', 'लीकेज', 'bathroom', 'बाथरूम', 'sanitary', 'cpvc'],
  ['पेंट', 'पुट्टी', 'paint', 'painter', 'putty', 'रंगाई', 'पपड़ी', 'सीलन', 'waterproof', 'वाटरप्रूफ', 'seepage'],
  ['टाइल', 'मार्बल', 'ग्रेनाइट', 'tile', 'tiles', 'tiling', 'marble', 'granite', 'flooring', 'फर्श'],
  ['सीलिंग', 'pop', 'पीओपी', 'ceiling', 'gypsum', 'pvc', 'cove'],
  ['गेट', 'ग्रिल', 'लोहा', 'वेल्ड', 'gate', 'grill', 'railing', 'steel', 'iron', 'welder', 'fabrication', 'shed', 'शेड'],
  ['ac', 'एसी', 'fridge', 'फ्रिज', 'ro', 'आरओ', 'geyser', 'गीजर', 'कूलर', 'cooler', 'washing machine'],
  ['शादी', 'टेंट', 'ब्याह', 'wedding', 'tent', 'pandal', 'halwai', 'हलवाई', 'catering', 'कैटरर', 'dj', 'makeup', 'मेकअप', 'फोटो', 'photo', 'mehndi', 'मेहंदी'],
  ['कृषि', 'खेती', 'ट्रैक्टर', 'सिंचाई', 'बोरवेल', 'tractor', 'agriculture', 'farm', 'drip', 'borewell', 'pump', 'polyhouse', 'dairy', 'डेयरी'],
  ['गाड़ी', 'कार', 'बाइक', 'स्कूटी', 'ड्राइवर', 'टेम्पो', 'car', 'bike', 'mechanic', 'driver', 'tempo', 'packers', 'movers', 'puncture'],
  ['सफाई', 'clean', 'cleaning', 'pest', 'दीमक', 'termite', 'cook', 'कुक', 'maid', 'कामवाली', 'माली', 'mali'],
  ['सॉफ्टवेयर', 'वेबसाइट', 'ऐप', 'website', 'app', 'software', 'erp', 'billing', 'video', 'graphic', 'it', 'digital', 'लैपटॉप', 'mobile'],
  ['सैलून', 'पार्लर', 'ब्यूटी', 'salon', 'parlour', 'massage', 'yoga', 'योगा', 'physio', 'nurse', 'नर्स'],
  ['सिलाई', 'दर्जी', 'बुटीक', 'पर्दे', 'रजाई', 'tailor', 'boutique', 'curtain', 'laundry', 'ड्राई क्लीन'],
  ['वकील', 'टैक्स', 'gst', 'ca', 'lawyer', 'rto', 'loan', 'security', 'गार्ड', 'सिक्योरिटी', 'bouncer'],
  ['ट्यूटर', 'कोचिंग', 'ड्राइविंग', 'पढ़ाई', 'tutor', 'driving', 'coaching', 'english', 'music', 'dance'],
  ['सोलर', 'solar', 'cnc', 'lathe', 'factory', 'फैक्ट्री', 'generator', 'hvac', 'industrial'],
  ['वास्तु', 'vastu', 'survey', 'नाप', 'जमीन', 'property', 'soil'],
  ['दुकानदार', 'सप्लायर', 'मटेरियल', 'माल', 'supplier', 'vendor', 'material', 'store', 'dukan', 'रेट', 'rate', 'price', 'भाव'],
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
    } else {
      for (const [k, list] of TOKEN_SYNONYM_MAP.entries()) {
        if (k.length >= 3 && (tok.includes(k) || k.includes(tok))) {
          for (const s of list) expanded.add(s);
        }
      }
    }
  }
  return Array.from(expanded);
}

// -----------------------------------------------------------------------------
// 2. Comprehensive All-India Knowledge Corpus (16 Domains + A-to-Z Turnkey + 16 Suppliers + Tech Guides)
// -----------------------------------------------------------------------------
const BASE_KNOWLEDGE_DOCS = [
  // Category 1: Construction & Building
  {
    id: 'cat_construction',
    kind: 'DOMAIN_RATES',
    category: 'mason',
    title: 'घर और भवन निर्माण (Home & Building Construction)',
    keywords: 'rajmistri mason civil architect interior electrical plumbing carpenter painter tile marble pop steel grill upvc waterproofing jcb',
    rateBenchmark: 'राजमिस्त्री ₹800-₹1000/दिन (ठेका ₹190-₹250/sq.ft लेबर), कारपेंटर ₹850-₹1100/दिन (₹300-₹500/sq.ft), पेंटर ₹8-₹18/sq.ft, टाइल ₹20-₹35/sq.ft, POP ₹75-₹120/sq.ft, वाटरप्रूफिंग ₹35-₹65/sq.ft, लेबर ₹450-₹600/दिन',
    contentHi: 'निर्माण काम: यदि छोटा बदलाव है तो दिहाड़ी चुनें, और नया पक्का काम है तो वर्ग फुट (Sq.Ft) या प्रति पॉइंट ठेका चुनें। 1,000 sq.ft आरसीसी मकान निर्माण में ~410-430 बोरी सीमेंट, ~3,850 kg सरिया, ~1,350 cft रेत व ~1,150 cft गिट्टी लगती है।',
    contentEn: 'Construction rates: Civil Rajmistri ₹800-₹1000/day or ₹190-₹250/sq.ft labor, Carpentry ₹300-₹500/sq.ft, Painting ₹8-₹18/sq.ft, Tiling ₹20-₹35/sq.ft, POP ₹75-₹120/sq.ft.',
  },
  // Category 2: A-to-Z Turnkey Complete Project Contractors
  {
    id: 'cat_turnkey_atoz',
    kind: 'TURNKEY_ATOZ',
    category: 'turnkey_builder',
    title: 'पूर्ण प्रोजेक्ट (A-to-Z) महा-ठेकेदार — नक्शे से चाबी तक संपूर्ण कार्य',
    keywords: 'turnkey a to z full project complete house interior wedding solar factory contractor with material package chabi',
    rateBenchmark: 'मकान विथ मटेरियल (A-to-Z): इकोनॉमी ₹1,350-₹1,550/sq.ft | स्टैंडर्ड ₹1,650-₹1,900/sq.ft | लक्ज़री ₹2,100-₹2,600/sq.ft। फुल होम इंटीरियर A-to-Z: ₹1,150-₹2,200/sq.ft। शादी A-to-Z पैकेज: ₹1.5 लाख - ₹15 लाख+। सोलर A-to-Z: ₹45k-₹65k/kW',
    contentHi: 'A-to-Z पूर्ण प्रोजेक्ट ठेकेदार वे बड़े ठेकेदार हैं जो डिज़ाइन/नक्शा, सभी कारीगर टीम (मिस्त्री, प्लंबर, बिजली, पेंटर, बढ़ई) और पूरा कच्चा माल सब कुछ खुद संभालकर तय तारीख में काम तैयार ("चाबी हैंडओवर") देते हैं। Work With Us में यह अलग दूसरी श्रेणी है।',
    contentEn: 'A-to-Z Turnkey Contractors manage design, all materials, skilled multi-trade labor teams, and final handover under one milestone escrow contract.',
  },
  // Category 3: Quick Repair
  {
    id: 'cat_repair',
    kind: 'DOMAIN_RATES',
    category: 'electrician',
    title: 'रिपेयरिंग और मेंटेनेंस (15-मिनट एक्सप्रेस सेवा)',
    keywords: 'repair maintenance plumber electrician ac fridge washing machine geyser ro microwave laptop mobile cctv locksmith fan mcb tap leak',
    rateBenchmark: 'बिजली/प्लंबर विजिट ₹199-₹350, AC जेट सर्विस ₹449-₹599, AC गैस ₹1,800-₹2,500, फ्रिज/RO/गीज़र ₹299-₹600, लैपटॉप/मोबाइल ₹300-₹1,500, ताला-चाबी ₹249-₹450',
    contentHi: 'छोटे घरेलू रिपेयर के लिए SETU Quick 15m से 15-20 मिनट में नजदीकी कारीगर बुक होता है। पहले समस्या की फोटो या लक्षण बताएं; बिजली चिंगारी होने पर तुरंत मेन MCB बंद करें।',
    contentEn: '15-minute urgent repair dispatch: Electrician/Plumber visit ₹199-₹350, AC Service ₹499, Gas Refill ₹1800-₹2400.',
  },
  // Category 4: Events & Weddings
  {
    id: 'cat_events',
    kind: 'DOMAIN_RATES',
    category: 'wedding_tent',
    title: 'इवेंट, टेंट, हलवाई और शादी-समारोह',
    keywords: 'wedding event tent pandal decoration halwai caterer photographer drone makeup mehndi dj sound band ghodi anchor',
    rateBenchmark: 'टेंट/पंडाल ₹18-₹45/sq.ft (जर्मन हैंगर ₹35-₹75/sq.ft), हलवाई/कैटरिंग ₹250-₹850/प्लेट (न्यूनतम 50-100 प्लेट), फोटोग्राफी+ड्रोन ₹15,000-₹55,000/दिन, ब्राइडल मेकअप ₹5,000-₹22,000, DJ साउंड ₹8,000-₹25,000',
    contentHi: 'शादी और इवेंट में सिंगल कारीगर (जैसे केवल मेहंदी, मेकअप, हलवाई या फोटोग्राफर) के अलावा आप A-to-Z वेडिंग महा-ठेकेदार भी चुन सकते हैं जो टेंट, खाना, सजावट, DJ सब एक साथ संभालें।',
    contentEn: 'Wedding services: Tent ₹18-₹75/sqft, Catering ₹250-₹850/plate, Photography ₹15k-₹55k/day, Bridal Makeup ₹5k-₹22k.',
  },
  // Category 5: Home Care & Domestic
  {
    id: 'cat_home_care',
    kind: 'DOMAIN_RATES',
    category: 'home_care',
    title: 'घरेलू देखभाल, डीप क्लीनिंग, पेस्ट कंट्रोल और कुक',
    keywords: 'cleaning pest control termite sofa water tank maid cook tiffin nanny elderly patient mali gardener',
    rateBenchmark: 'डीप होम क्लीनिंग ₹1,800-₹4,500 (1-3 BHK), सोफा क्लीनिंग ₹150-₹250/सीट, पानी टंकी सफाई ₹500-₹1,200, दीमक/पेस्ट ट्रीटमेंट ₹900-₹3,000, घरेलू कुक ₹3,500-₹7,500/माह, माली ₹500-₹1,200/विजिट',
    contentHi: 'घर, बाथरूम, किचन, सोफा, पानी की टंकी सफाई व दीमक पेस्ट कंट्रोल के लिए केमिकल व मशीनों सहित टीम आती है। मासिक कुक, बाई व बुजुर्ग देखभाल कर्मचारी आधार सत्यापित होते हैं।',
    contentEn: 'Home care: Deep clean ₹1800-₹4500, Tank clean ₹500-₹1200, Termite/Pest ₹900-₹3000.',
  },
  // Category 6: Automobile & Transport
  {
    id: 'cat_auto_transport',
    kind: 'DOMAIN_RATES',
    category: 'auto_transport',
    title: 'गाड़ी रिपेयरिंग, ड्राइवर, लोडिंग और पैकर्स-मूवर्स',
    keywords: 'car bike scooty ev mechanic puncture towing wash detailing driver tempo mini truck packers movers',
    rateBenchmark: 'कार फुल सर्विस लेबर ₹900-₹2,500, बाइक सर्विस ₹299-₹600, पंचर/बैटरी जंप विजिट ₹249-₹499, ड्राइवर ₹600-₹900/दिन (मासिक ₹14,000-₹22,000), लोडिंग टेम्पो ₹500-₹2,500/ट्रिप, पैकर्स-मूवर्स ₹4,000-₹28,000',
    contentHi: 'सड़क पर गाड़ी खराब होने पर ऑन-स्पॉट पंचर/बैटरी/मेकेनिक सहायता व घर शिफ्टिंग के लिए पैकिंग-लोडिंग A-to-Z सेवा उपलब्ध है।',
    contentEn: 'Auto & transport: Car/bike repair, roadside breakdown, drivers ₹600-₹900/day, Packers & Movers.',
  },
  // Category 7: Agriculture & Rural India
  {
    id: 'cat_agriculture',
    kind: 'DOMAIN_RATES',
    category: 'agriculture',
    title: 'कृषि, ट्रैक्टर, सिंचाई, बोरवेल और ग्रामीण सेवाएँ',
    keywords: 'agriculture tractor harvester rotavator drip irrigation borewell submersible polyhouse drone spray dairy cattle',
    rateBenchmark: 'ट्रैक्टर जुताई/रोटावेटर ₹750-₹1,250/घंटा, बोरवेल ड्रिलिंग ₹90-₹145/फुट, सबमर्सिबल पंप फिटिंग ₹1,200-₹3,500, ड्रिप सिंचाई फिटिंग ₹12,000-₹26,000/एकड़, कृषि ड्रोन स्प्रे ₹450-₹650/एकड़',
    contentHi: 'किसानों व ग्रामीण क्षेत्रों के लिए ट्रैक्टर, हार्वेस्टर, बोरवेल/सोलर पंप रिपेयर, ड्रिप सिंचाई पाइपलाइन और पॉलीहाउस A-to-Z निर्माण सेवाएं पूरे भारत में उपलब्ध हैं।',
    contentEn: 'Rural & Agri rates: Tractor ₹750-₹1250/hr, Borewell ₹90-₹145/ft, Drip irrigation ₹12k-₹26k/acre, Agri drone spray ₹450-₹650/acre.',
  },
  // Category 8: IT, Software & Digital
  {
    id: 'cat_it_digital',
    kind: 'DOMAIN_RATES',
    category: 'it_digital',
    title: 'आईटी, वेबसाइट, ऐप, बिलिंग और डिजिटल मार्केटिंग',
    keywords: 'website app software billing erp pos video editor reel graphic logo ui ux marketing seo cctv',
    rateBenchmark: 'बिज़नेस वेबसाइट ₹5,000-₹25,000, मोबाइल ऐप ₹15,000-₹75,000, दुकान बिलिंग/GST सॉफ्टवेयर ₹6,000-₹30,000, लोगो/पोस्टर ₹499-₹2,500, रील्स/वीडियो एडिटिंग ₹500-₹2,500/रील, सोशल मीडिया मैनेजमेंट ₹6,000-₹20,000/माह',
    contentHi: 'दुकानों व व्यापारियों के लिए वेबसाइट, Android/iOS ऐप, GST बिलिंग सॉफ्टवेयर, Google मैप लिस्टिंग और सोशल मीडिया प्रमोशन सब एक जगह उपलब्ध हैं।',
    contentEn: 'IT/Digital rates: Website ₹5k-₹25k, Mobile app ₹15k-₹75k, Billing ERP ₹6k-₹30k, Video edit ₹500-₹2500.',
  },
  // Category 9: Beauty, Wellness & Healthcare
  {
    id: 'cat_beauty_wellness',
    kind: 'DOMAIN_RATES',
    category: 'beauty_wellness',
    title: 'ब्यूटी पार्लर, सैलून, योगा और होम हेल्थकेयर',
    keywords: 'salon parlour women men grooming massage spa yoga fitness gym physiotherapist nurse patient care',
    rateBenchmark: 'घर पर मेन्स हेयरकट/ग्रूमिंग ₹249-₹699, विमेंस फेशियल/वैक्स/सैलून ₹499-₹2,500, फिजियोथेरेपी ₹500-₹900/सेशन, होम नर्स/मरीज देखभाल ₹800-₹1,500/दिन, पर्सनल योगा ₹2,500-₹5,000/माह',
    contentHi: 'सत्यापित ब्यूटीशियन, फिजियोथेरेपिस्ट, होम नर्स और योगा प्रशिक्षक घर बैठे सेवा देते हैं।',
    contentEn: 'Beauty & healthcare: Home salon ₹249-₹2500, Physiotherapy ₹500-₹900/session, Nursing ₹800-₹1500/day.',
  },
  // Category 10: Tailoring, Boutique & Craft
  {
    id: 'cat_tailoring',
    kind: 'DOMAIN_RATES',
    category: 'tailoring_craft',
    title: 'सिलाई, बुटीक, पर्दे, सोफा कवर और ड्राई-क्लीनिंग',
    keywords: 'tailor boutique suit blouse stitching curtain sofa cover mattress razaai laundry dry clean cobbler shoe bag',
    rateBenchmark: 'सूट/ब्लाउज़ सिलाई ₹450-₹1,500, पैंट-शर्ट सिलाई ₹800-₹1,800, पर्दे व सोफा कवर सिलाई ₹150-₹450/पीस, रजाई/गद्दा भराई ₹350-₹1,200, ड्राई-क्लीन ₹100-₹350/पीस',
    contentHi: 'घर बैठे नाप लेने वाले दर्जी, बुटीक डिज़ाइनर, सोफा/पर्दा मेकर व रजाई/गद्दा कारीगर उपलब्ध हैं।',
    contentEn: 'Tailoring & furnishings: Suit/shirt stitching ₹450-₹1800, Sofa/curtain making ₹150-₹450.',
  },
  // Category 11: Business, Legal, Security
  {
    id: 'cat_business_legal_security',
    kind: 'DOMAIN_RATES',
    category: 'business_legal',
    title: 'बिज़नेस, CA/GST, वकील, RTO और सिक्योरिटी गार्ड',
    keywords: 'ca tax gst itr lawyer registry affidavit rto license loan insurance data entry tally security guard bouncer',
    rateBenchmark: 'GST/ITR फाइलिंग ₹499-₹2,500, प्रॉपर्टी रजिस्ट्री/कानूनी सलाह ₹1,000-₹5,000, कंपनी/उद्यम रजिस्ट्रेशन ₹1,500-₹8,000, सिक्योरिटी गार्ड ₹11,000-₹16,000/माह (इवेंट बाउंसर ₹1,500/शिफ्ट)',
    contentHi: 'व्यापार लाइसेंस, GST रिटर्न, प्रॉपर्टी दस्तावेज़, लोन सहायता व 24×7 सिक्योरिटी गार्ड एजेंसी सेवाएं।',
    contentEn: 'Business, Legal & Security: Tax/GST ₹499-₹2500, Legal consult ₹1k-₹5k, Guards ₹11k-₹16k/month.',
  },
  // Category 12, 13, 14, 15: Hospitality, Education, Industrial/Solar, Real Estate/Vastu
  {
    id: 'cat_hospitality_edu_ind_re',
    kind: 'DOMAIN_RATES',
    category: 'industrial',
    title: 'होटल स्टाफ, शिक्षा/ड्राइविंग, इंडस्ट्रियल/सोलर & प्रॉपर्टी सर्वे/वास्तु',
    keywords: 'hotel chef waiter driving school tutor coaching solar panel cnc lathe generator vastu surveyor soil test',
    rateBenchmark: 'होटल शेफ ₹18k-₹40k/माह (शिफ्ट ₹900-₹2k), ड्राइविंग कोर्स ₹3.5k-₹6.5k, होम ट्यूटर ₹2.5k-₹7k/माह, सोलर प्लांट ₹45k-₹65k/kW (फिटिंग ₹2k-₹4k/kW), प्लॉट सर्वे/वास्तु ₹2,100-₹8,000',
    contentHi: 'सभी कमर्शियल व इंडस्ट्रियल कौशल — सोलर इंस्टॉलेशन, CNC/वेल्डिंग फैब्रिकेशन, ड्राइविंग ट्रेनिंग, ट्यूशन व वास्तु/सर्वे विशेषज्ञ SETU पर उपलब्ध हैं।',
    contentEn: 'Commercial & specialized rates: Solar ₹45k-₹65k/kW, Driving ₹3.5k-₹6.5k, Vastu/Survey ₹2.1k-₹8k.',
  },
  // All Suppliers 16 Categories + Wholesale Raw Materials Guide
  {
    id: 'guide_suppliers_materials',
    kind: 'SUPPLIER_CATALOG',
    category: 'supplier',
    title: 'सभी 16 श्रेणियों के थोक मटेरियल & सप्लायर दरें (Raw Materials Mandi)',
    keywords: 'cement ultraTech acc saria tata jindal sand ret brick plywood century greenply bwp hdhmr sunmica acrylic glue fevicol paint birla putty pipe astral wire havells tiles kajaria solar drip auto',
    rateBenchmark: 'सीमेंट ₹355-₹395/बोरी | सरिया TMT 550D ₹54-₹63/kg | रेत ₹38-₹48/cft | BWP प्लाई 19mm ₹95-₹135/sq.ft (₹2,200-₹3,400/शीट) | MR प्लाई ₹55-₹75/sq.ft | 1mm माइका ₹1,100-₹2,100/शीट | बिरला पुट्टी 40kg ₹720-₹880 | कजारिया टाइल्स ₹55-₹110/sq.ft | पेंट ₹320-₹680/लीटर',
    contentHi: 'SETU सप्लायर्स के पास केवल सिविल ही नहीं, बल्कि इलेक्ट्रिकल-सोलर, प्लंबिंग, पेंट-वाटरप्रूफिंग, टेंट-कैटरिंग, कृषि ड्रिप-बीज, ऑटो स्पेयर, IT-CCTV, सफाई केमिकल व सिलाई मटेरियल सहित सभी 16 श्रेणियों का कच्चा माल थोक मंडी दरों पर मिलता है।',
    contentEn: 'Wholesale Indian mandi benchmarks across all 16 supplier categories.',
  },
  // Technical Material & Engineering Comparisons
  {
    id: 'tech_ply_cement_wiring_paint',
    kind: 'TECH_GUIDE',
    category: 'carpenter',
    title: 'मटेरियल तुलना व तकनीकी मानक (BWP vs MR, PPC vs OPC, वायर गेज, वाटरप्रूफिंग)',
    keywords: 'bwp mr hdhmr sagwan teak sheesham ppc opc fe500d fe550d mica acrylic veneer wire gauge mcb rccb seepage crack',
    rateBenchmark: 'किचन सिंक/बाथरूम में BWP IS:710 मरीन प्लाई ही लगाएं; अलमारी/बेड में MR या HDHMR चलेगा। दीवार प्लास्टर के लिए PPC और भारी कॉलम के लिए OPC-53 सीमेंट बेहतर है। घर की मेन लाइन व AC के लिए 4.0 sq.mm FR-LSH कॉपर वायर + 30mA RCCB ज़रूरी है।',
    contentHi: 'सही सामग्री चुनाव: नमी वाली जगह में IS:710 मरीन प्लाई या WPC ही चुनें; सीलन उखड़ने पर सीधा पेंट न करें बल्कि लोहे के ब्रश से स्क्रैपिंग -> डैम्पगार्ड प्राइमर -> 2 कोट वाटरप्रूफ पुट्टी -> इमल्शन पेंट लगाएं।',
    contentEn: 'Engineering best practices: IS:710 BWP ply for wet zones, PPC cement for plaster/brickwork, 4.0sqmm copper + 30mA RCCB for heavy AC loads.',
  },
  // 30k Bed & Budget Guide
  {
    id: 'guide_30k_bed_furniture',
    kind: 'BUDGET_GUIDE',
    category: 'carpenter',
    title: '₹15,000 से ₹40,000 बजट में बेड / अलमारी / किचन पैकेज गाइड',
    keywords: '30k 30000 25k 20k 15k 40k bed palang wardrobe kitchen budget quotation cost कितना',
    rateBenchmark: '₹20,000-₹25,000 में मजबूत 6x6 डबल बॉक्स बेड (MR प्लाई + 0.8mm माइका + कारीगर); ₹28,000-₹35,000 में प्रीमियम 6x6.5 किंग बॉक्स बेड (Century BWP/BWR प्लाई + 1mm माइका + हाइड्रॉलिक स्टोरेज पंप + कारीगर); ₹40,000+ में असली सागवान/शीशम बेड तैयार होता है।',
    contentHi: 'ग्राहक अगर 30k (₹30,000) में डबल बेड या फर्नीचर पूछे तो ₹28k-₹32k में BWR/MR प्लाई + 1mm टीक/वॉलनट सनमाइका + हैवी स्क्रू/हार्डवेयर + बढ़ई कारीगर समेत बढ़िया स्टोरेज बॉक्स बेड आराम से बन जाता है।',
    contentEn: 'Budget guide: ₹28k-₹32k comfortably delivers a 6x6.5 storage double bed with quality plywood, 1mm laminate, and skilled carpenter labor.',
  },
  // SETU Platform Escrow & Business Policy
  {
    id: 'guide_setu_platform',
    kind: 'PLATFORM_RULES',
    category: 'general',
    title: 'SETU प्लेटफॉर्म, एस्क्रो पेमेंट और 3 पार्टनर नेटवर्क नियम',
    keywords: 'setu escrow otp payment commission booking guarantee partner work with us',
    rateBenchmark: 'कैश बुकिंग पर न्यूनतम ₹35 प्लेटफॉर्म शुल्क; ऑनलाइन एस्क्रो बुकिंग पर 5% सुरक्षा टोकन। काम पूरा होने व ग्राहक OTP सत्यापन के बाद ही कारीगर को पेमेंट रिलीज़ होता है।',
    contentHi: 'SETU पर 3 प्रकार के पार्टनर हैं: (1) सिंगल-स्किल कारीगर, (2) A-to-Z पूर्ण प्रोजेक्ट महा-ठेकेदार, (3) मटेरियल सप्लाई स्टोर। सभी का आधार/GST KYC एडमिन सत्यापित करता है।',
    contentEn: 'SETU 3-pillar marketplace rules: Skilled Workers, A-to-Z Turnkey Contractors, Suppliers; 5% escrow or ₹35 cash fee; OTP-verified payout release.',
  },
];

// -----------------------------------------------------------------------------
// 3. Dynamic Live Knowledge Index (Workers + Turnkey + Vendors + Admin Taught Rules)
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
      tokens,
      termCounts,
      docLen: tokens.length || 1,
    });
    for (const term of termCounts.keys()) {
      this.docFreq.set(term, (this.docFreq.get(term) || 0) + 1);
      if (!this.invertedIndex.has(term)) this.invertedIndex.set(term, []);
      this.invertedIndex.get(term).push(idx);
    }
  }

  rebuild({ contractors = [], materials = [], taughtRules = [] } = {}) {
    this.docs = [];
    this.invertedIndex.clear();
    this.docFreq.clear();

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
        id: `taught_${rule.customId || rule.id || taughtCount}`,
        kind: 'ADMIN_TAUGHT',
        category: rule.category || 'general',
        city: rule.city || 'ALL_INDIA',
        title: rule.topic || 'SETU एडमिन निर्देश',
        keywords: `${rule.topic || ''} ${Array.isArray(rule.keywords) ? rule.keywords.join(' ') : (rule.keywords || '')} ${rule.category || ''} ${rule.city || ''}`,
        rateBenchmark: rule.rateBenchmark || '',
        contentHi: rule.contentHi || '',
        contentEn: rule.contentEn || rule.contentHi || '',
        priorityBoost: 2.2,
      });
      taughtCount += 1;
    }

    for (const c of Array.isArray(contractors) ? contractors : []) {
      if (!c) continue;
      const isTurnkey = c.partnerTier === 'TURNKEY_CONTRACTOR' || c.category === 'turnkey_builder';
      const rateInfo = [
        c.dailyWageRate ? `दिहाड़ी ₹${c.dailyWageRate}/दिन` : '',
        c.contractUnitRate ? `ठेका ₹${c.contractUnitRate} ${c.unitLabel || ''}` : '',
        c.helperRate ? `हेल्पर ₹${c.helperRate}` : '',
      ].filter(Boolean).join(' • ') || 'भाव पूछें';
      this.addDocToIndex({
        id: `pro_${c.customId || c.id || c._id}`,
        kind: isTurnkey ? 'LIVE_TURNKEY' : 'LIVE_SKILLED_WORKER',
        category: c.category || 'general',
        partnerTier: isTurnkey ? 'TURNKEY_CONTRACTOR' : 'SKILLED_WORKER',
        city: c.city || '',
        locality: c.locality || '',
        title: c.name,
        keywords: `${c.name} ${c.specialtyHindi || ''} ${c.mainCategory || ''} ${c.subCategory || ''} ${(c.skills || []).join(' ')} ${c.city || ''} ${c.locality || ''} ${isTurnkey ? 'turnkey a to z full project संपूर्ण ठेका' : ''}`,
        rateBenchmark: rateInfo,
        contentHi: `${c.name} (${c.specialtyHindi || c.category}) — क्षेत्र: ${c.locality || ''} ${c.city || 'भारत'} • अनुभव: ${c.experienceYears || 0} वर्ष • ${c.verified ? 'आधार सत्यापित ✓' : 'पंजीकृत'}`,
        contentEn: `${c.name} (${c.category}) at ${c.locality || ''}, ${c.city || ''}. Rate: ${rateInfo}`,
        entityRef: c,
        priorityBoost: c.verified ? 1.35 : 1.0,
      });
      if (isTurnkey) turnkeyCount += 1;
      else skilledCount += 1;
    }

    for (const m of Array.isArray(materials) ? materials : []) {
      if (!m) continue;
      this.addDocToIndex({
        id: `mat_${m.customId || m.id || m._id}`,
        kind: 'LIVE_SUPPLIER',
        category: m.category || 'general',
        city: m.storeName || '',
        title: `${m.name} (${m.brand || 'मानक'})`,
        keywords: `${m.name} ${m.brand || ''} ${m.category || ''} ${m.storeName || ''} ${m.unit || ''} ${m.bulkOffer || ''}`,
        rateBenchmark: `₹${m.sellingPrice} / ${m.unit || 'यूनिट'} (MRP ₹${m.mrp}) ${m.bulkOffer ? `• ${m.bulkOffer}` : ''}`,
        contentHi: `${m.name} (${m.brand || 'Standard'}) — दुकान: ${m.storeName} • दाम: ₹${m.sellingPrice}/${m.unit} • ${m.inStock === false ? 'स्टॉक आउट' : 'उपलब्ध'}`,
        contentEn: `${m.name} by ${m.brand || 'Standard'} at ${m.storeName}: ₹${m.sellingPrice}/${m.unit}`,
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
   * BM25 + Synonym + Locality + Kind Boost Hybrid Retriever
   */
  retrieve({ query = '', locality = '', categoryHint = '', topK = 6 } = {}) {
    const qTokens = tokenizeText(`${query} ${categoryHint}`);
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

    // Fallback scan if query has rare words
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

      // Boost matching city/locality
      for (const lt of locTokens) {
        if (lt.length >= 3 && (doc.city || '').toLowerCase().includes(lt) || (doc.locality || '').toLowerCase().includes(lt)) {
          score *= 1.35;
        }
      }

      // Apply doc priority weight (Admin-taught rules & verified workers get priority)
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
        `• [LIVE_TURNKEY] उपलब्ध A-to-Z महा-ठेकेदार: ${matchedTurnkey.map((t) => `${t.name} (${t.city || 'भोपाल'})`).join(', ')}`
      );
    }
    if (matchedSkilled.length > 0) {
      ragSummaryLines.push(
        `• [LIVE_WORKERS] उपलब्ध कारीगर: ${matchedSkilled.map((w) => `${w.name} (${w.dailyWageRate ? `₹${w.dailyWageRate}/दिन` : w.contractUnitRate ? `₹${w.contractUnitRate}` : 'भाव पूछें'})`).join(', ')}`
      );
    }
    if (matchedSuppliers.length > 0) {
      ragSummaryLines.push(
        `• [LIVE_SUPPLIERS] उपलब्ध सप्लायर सामान: ${matchedSuppliers.map((m) => `${m.name} ₹${m.sellingPrice}/${m.unit} (${m.storeName})`).join(', ')}`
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

  const hasBudgetNumber = /\b\d+\s*k\b|\b\d{4,7}\b|हजार|हज़ार|लाख|बजट|budget|rupaye|रुपए|रुपये|rs\.?|₹/i.test(q) || Number(budget) > 0;
  const asksQuote = Boolean(quoteRequested) || /कोटेशन|कोटिशन|कौटेशन|cotion|quotation|\bquote\b|बिल|bill|total cost|kitna lagega|kitne me|कितने में|कितना खर्च|3-टाइप|3 type/i.test(q);
  const asksRateCheckOnly = !asksQuote && !hasBudgetNumber && !hasPhoto && /रेट क्या|kya rate|bhav|भाव क्या|दिहाड़ी क्या|daily rate|charge kya|कितना चार्ज|फीस कितनी|vs|या कौन|better|अंतर|कैसे करें|how to/i.test(q);
  const asksTurnkey = /a to z|a-to-z|turnkey|संपूर्ण|पूरा मकान|पूरा घर|पूरा प्रोजेक्ट|नींव से छत|चाबी तक|with material contractor|बड़ा ठेकेदार|महा-ठेकेदार/i.test(q);
  const asksFindPartner = !asksQuote && !hasBudgetNumber && !hasPhoto && /(?:चाहिए|chahiye|batao|बताओ|भेजो|bhejo|दिखाओ|dikhao|नजदीकी|nearby|available|किसान|ट्रैक्टर|ड्राइवर|गार्ड|वकील|कुक|मैकेनिक|मेड|ब्यूटी|सैलून|दर्जी|दुकानदार|सप्लायर|ठेकेदार)/.test(q) && !/डिज़ाइन|design|मॉडल|model|फोटो|photo|render|दिखने/.test(q);
  const asksVisual = hasPhoto || /डिज़ाइन|design|मॉडल|model|कैसा दिखे|कैसा लगेगा|फोटो|photo|बदल|रंग|कलर|सनमाइका|sunmica|look|3d|नक्शा/i.test(q);
  const asksRepair = /टपक|leak|सीलन|seepage|शॉर्ट|चिंगारी|spark|खराब|नहीं चल|जाम|broken|tut gaya|टूट|रिपेयर|repair|ठंडा नहीं/i.test(q);

  let demandMode = 'VISUAL_DESIGN';
  if (asksTurnkey && !asksVisual) demandMode = 'TURNKEY_ATOZ';
  else if (hasBudgetNumber || asksQuote) demandMode = 'BUDGET_QUOTATION';
  else if (asksRepair && !asksVisual) demandMode = 'REPAIR_SOS';
  else if (asksRateCheckOnly) demandMode = 'ONLY_RATE_INFO';
  else if (asksFindPartner) demandMode = 'FIND_PRO_OR_SUPPLIER';
  else if (asksVisual) demandMode = 'VISUAL_DESIGN';

  // Detect conversational register so AI adapts voice/style to each customer individually
  const isPureEnglish = /^[a-zA-Z0-9\s.,?!₹/\-()]+$/.test(raw) && !/\b(?:bhai|bhaiya|yaar|kya|hai|me|ka|ki|ke|bana|chahiye|kitna|paisa|dikhao|bolo|karo|suno)\b/i.test(q);
  const isCasualHinglish = /[a-zA-Z]/.test(raw) && /\b(?:bhai|bhaiya|yaar|boss|sir|kya|hai|h|me|mein|ka|ki|ke|ko|bana|bna|chahiye|kitna|paisa|rate|kotion|cotion|bro|dost|plz|please)\b/i.test(q);
  const toneStyle = isPureEnglish ? 'ENGLISH_CLEAR' : isCasualHinglish ? 'FRIENDLY_HINGLISH' : 'WARM_DESI_HINDI';

  return {
    demandMode,
    toneStyle,
    hasBudgetNumber,
    asksQuote,
    asksRateCheckOnly,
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
  const report = {
    scannedAt: new Date().toISOString(),
    frontendFiles: 0,
    backendFiles: 0,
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

    // Parity check: verify tradeRateRules VALID_CONTRACTOR_CATEGORIES covers serviceCatalog canonical ids
    const catalogPath = path.join(ROOT_DIR, 'src', 'data', 'serviceCatalog.ts');
    const rulesPath = path.join(ROOT_DIR, 'backend', 'tradeRateRules.js');
    if (fs.existsSync(catalogPath) && fs.existsSync(rulesPath)) {
      const catText = fs.readFileSync(catalogPath, 'utf8');
      const rulesText = fs.readFileSync(rulesPath, 'utf8');
      const canonicalMatches = Array.from(catText.matchAll(/canonicalTradeId:\s*'([a-z_]+)'/g)).map((m) => m[1]);
      const uniqueCanonicals = Array.from(new Set(canonicalMatches));
      for (const cid of uniqueCanonicals) {
        if (!rulesText.includes(`'${cid}'`)) {
          report.categoryParityOk = false;
          report.parityWarnings.push(`Missing canonical trade '${cid}' in backend/tradeRateRules.js`);
        }
      }
      report.highlights.push(`Service Catalog Categories Synced: ${uniqueCanonicals.length} canonical trades verified.`);
    }

    // Check webBackHandler usage
    const backHandlerPath = path.join(ROOT_DIR, 'src', 'utils', 'webBackHandler.ts');
    if (fs.existsSync(backHandlerPath)) {
      report.highlights.push('Mobile Web Back Button & Refresh Restoration module active (src/utils/webBackHandler.ts).');
    } else {
      report.parityWarnings.push('src/utils/webBackHandler.ts missing!');
    }

    // Topic-targeted safe read-only file preview when Admin asks about specific areas
    const keywordMap = [
      { test: /back|route|refresh|navigation|मॉडल|रूटिंग/, file: 'src/utils/webBackHandler.ts' },
      { test: /auth|login|otp|firebase|पासवर्ड|सुरक्षा/, file: 'src/components/AuthLandingScreen.tsx' },
      { test: /rag|ai|chat|setu ai|वॉइस|voice/, file: 'backend/setuRagEngine.js' },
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
