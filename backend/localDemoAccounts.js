const skillCatalog = require('../shared/indiaSkillCatalog.json');
const projectCatalog = require('../shared/indiaProjectCatalog.json');
const supplyCatalog = require('../shared/indiaSupplyCatalog.json');

const SEED_VERSION = 2;

const LOCALITIES_BY_INDEX = [
  { city: 'भोपाल', locality: 'एमपी नगर जोन-2' },
  { city: 'भोपाल', locality: 'अरेरा कॉलोनी E-4' },
  { city: 'भोपाल', locality: 'कोलार रोड' },
  { city: 'भोपाल', locality: 'गोविंदपुरा औद्योगिक क्षेत्र' },
  { city: 'भोपाल', locality: 'होशंगाबाद रोड' },
  { city: 'भोपाल', locality: 'शाहपुरा सेक्टर-बी' },
  { city: 'भोपाल', locality: 'हबीबगंज / रानी कमलापति' },
  { city: 'भोपाल', locality: 'अयोध्या बायपास' },
  { city: 'भोपाल', locality: 'न्यू मार्केट टी.टी. नगर' },
  { city: 'इंदौर', locality: 'विजय नगर स्कीम 54' },
  { city: 'इंदौर', locality: 'पलासिया एबी रोड' },
  { city: 'जयपुर', locality: 'मानसरोवर सेक्टर-7' },
  { city: 'लखनऊ', locality: 'गोमती नगर विस्तार' },
];

const FIRST_NAMES_SKILLED = [
  'राजेश', 'दिलीप', 'सौरभ', 'अभिनव', 'हरिशंकर', 'पंकज', 'दीपक', 'मनीष',
  'विकास', 'अनिल', 'सुनील', 'राकेश', 'नितिन', 'प्रदीप', 'रोहित', 'आशीष',
  'हेमंत', 'कपिल', 'संजय', 'विवेक', 'गौरव', 'अतुल', 'अमित', 'प्रशांत',
  'रमेश', 'मुकेश', 'सुरेश', 'दिनेश', 'महेश', 'नरेश', 'जितेंद्र', 'धर्मेंद्र',
  'प्रीति', 'निधि', 'शालिनी', 'अंजलि', 'कविता', 'नेहा', 'रचना', 'प्रियंका',
];

const LAST_NAMES_SKILLED = [
  'विश्वकर्मा', 'शर्मा', 'पटेल', 'जैन', 'पांडे', 'मिश्रा', 'तिवारी', 'वर्मा',
  'ठाकुर', 'साहू', 'कुशवाहा', 'प्रजापति', 'रघुवंशी', 'चतुर्वेदी', 'दुबे', 'चौहान',
  'सेन', 'यादव', 'सक्सेना', 'श्रीवास्तव', 'गुप्ता', 'अग्रवाल', 'राठौर', 'नायक',
];

const SERVICE_ARCHETYPE_BY_GROUP = {
  construction: {
    archetypeId: 'SITE_CONSTRUCTION_TRADES',
    entityType: 'स्वतंत्र कारीगर / लेबर टीम कॉन्ट्रैक्टर',
    quotationMethod: 'माप आधारित दर (Sq.Ft / Running Ft) व तय दिहाड़ी',
    extra: { workPreference: 'लेबर + मटेरियल दोनों विकल्प', teamAvailability: '4-6 प्रशिक्षित सहयोगी' },
  },
  repair: {
    archetypeId: 'QUICK_TECH_REPAIR',
    entityType: 'प्रशिक्षित फील्ड तकनीशियन / होम-विजिट विशेषज्ञ',
    quotationMethod: 'विजिट निरीक्षण शुल्क + तय पार्ट्स दर अनुमोदन',
    extra: { visitPolicy: 'न्यूनतम इंस्पेक्शन चार्ज (कार्य पर समायोज्य)', warrantyDays: '30 दिन कार्य वारंटी' },
  },
  events: {
    archetypeId: 'EVENT_WEDDING_MEDIA',
    entityType: 'इवेंट प्रोडक्शन व क्रिएटिव स्टूडियो यूनिट',
    quotationMethod: 'इवेंट पैकेज + शिफ्ट आधारित लम्पसम कोटेशन',
    extra: { deliverables: 'इवेंट निष्पादन, सेटअप व तय डिलीवरी', advancePolicy: '25% बुकिंग अग्रिम / स्टेज भुगतान' },
  },
  audit_assessment: {
    archetypeId: 'ASSESSOR_AUDITOR_SURVEY',
    entityType: 'पैनलबद्ध स्वतंत्र असेसर / क्वालिटी ऑडिटर',
    quotationMethod: 'प्रति बैच / प्रति इंस्पेक्शन साइट मानक शुल्क + TA/DA',
    extra: { taDaTerms: 'आउटस्टेशन पर वास्तविक यात्रा व दैनिक भत्ता अलग', geoReporting: 'Geo-Tagged फोटो व डिजिटल रिपोर्ट' },
  },
  it_digital: {
    archetypeId: 'DIGITAL_LEGAL_PROPERTY',
    entityType: 'डिजिटल कंसल्टेंट व तकनीकी सेवा फर्म',
    quotationMethod: 'माइलस्टोन प्रोजेक्ट / रिटेनर शुल्क / प्रति कार्य',
    extra: { invoiceMode: 'डिजिटल इनवॉइस व GST विकल्प उपलब्ध', remoteSupport: 'ऑन-साइट व रिमोट दोनों उपलब्ध' },
  },
  business_legal: {
    archetypeId: 'DIGITAL_LEGAL_PROPERTY',
    entityType: 'पंजीकृत कर, लेखा एवं अनुपालन सलाहकार',
    quotationMethod: 'प्रति फाइलिंग / मासिक रिटेनर + सरकारी चालान अलग',
    extra: { invoiceMode: 'औपचारिक परामर्श इनवॉइस', consultationMode: 'ऑफिस विजिट व ऑनलाइन' },
  },
  property_real_estate: {
    archetypeId: 'DIGITAL_LEGAL_PROPERTY',
    entityType: 'तकनीकी मूल्यांकन एवं प्रॉपर्टी सलाहकार',
    quotationMethod: 'प्रति मूल्यांकन / मानक परामर्श शुल्क',
    extra: { coverageType: 'रेजिडेंशियल, कमर्शियल व प्लॉट', reporting: 'लिखित मूल्यांकन व नक्शा रिपोर्ट' },
  },
  education: {
    archetypeId: 'DIGITAL_LEGAL_PROPERTY',
    entityType: 'व्यक्तिगत प्रशिक्षक / विषय विशेषज्ञ',
    quotationMethod: 'मासिक बैच शुल्क या प्रति सत्र घंटे',
    extra: { sessionMode: 'होम-ट्यूशन व ऑनलाइन बैच', schedule: 'सप्ताह में 5-6 दिन नियमित सत्र' },
  },
};

const DEFAULT_SERVICE_ARCHETYPE = {
  archetypeId: 'AGRI_LOGISTICS_CARE',
  entityType: 'प्रशिक्षित फील्ड ऑपरेटर एवं सेवा प्रदाता',
  quotationMethod: 'मासिक अनुबंध / प्रति विजिट / कार्य मात्रा अनुसार',
  extra: { safetyCompliance: 'पहचान व कार्य-सुरक्षा मानक पूर्ण', coverageRadius: '25 Km क्षेत्रीय कवरेज' },
};

const TURNKEY_FIRM_PREFIXES = [
  'संकल्प', 'नवनिर्माण', 'आधारशिला', 'विश्वकर्मा', 'मंगलम', 'तेजस',
  'प्रगति', 'शिल्पकार', 'सिद्धार्थ', 'समृद्धि', 'अभियान', 'उत्कर्ष',
  'वास्तु', 'नर्मदा', 'मालवा', 'विंध्य', 'सतपुड़ा', 'शिखर',
  'कल्पतरु', 'आर्यन', 'त्रिवेणी', 'सृजन', 'सौम्या', 'गौरव',
  'शुभम', 'कौशल', 'नवयुग', 'विश्वास', 'आदित्य', 'संगम',
];

const TURNKEY_FIRM_SUFFIXES_BY_GROUP = {
  building: 'सिविल एवं टर्नकी निर्माण',
  interior: 'इंटीरियर एवं मॉड्यूलर स्टूडियो',
  renovation: 'रेनोवेशन एवं स्ट्रक्चरल रिपेयर वर्क्स',
  event_wedding: 'वेडिंग एवं इवेंट प्रोडक्शन',
  solar_energy: 'सोलर एवं ग्रीन एनर्जी सॉल्यूशंस',
  agri_projects: 'एग्री-टेक एवं पॉलीहाउस सिस्टम्स',
  industrial: 'इंडस्ट्रियल फैब्रिकेशन एवं प्लांट इंजीनियरिंग',
  audit_turnkey: 'ऑडिट, मूल्यांकन एवं फील्ड सर्वे कंसल्टेंसी',
  corporate_it: 'एंटरप्राइज IT एवं डिजिटल सिस्टम्स',
};

const SUPPLIER_STORE_PREFIXES = [
  'नर्मदा', 'विंध्याचल', 'मालवा', 'मंगलम', 'आर्यन', 'किसान',
  'सम्राट', 'भारत', 'नवदुर्गा', 'श्रीजी', 'गुरुकृपा', 'त्रिशूल',
  'शिवाय', 'अवंतिका', 'पशुपति', 'गणपति', 'माँ वैष्णो', 'सिद्धार्थ',
  'कौटिल्य', 'विश्वकर्मा', 'आदित्य', 'संकल्प', 'शुभम', 'तेजस',
  'उत्कर्ष', 'नवयुग', 'प्रगति', 'सहयोग', 'स्वस्तिक', 'विश्वास',
  'सप्तऋषि', 'राजश्री', 'धनलक्ष्मी', 'हरित', 'सुगम', 'आधुनिक',
  'नवीन', 'सुरक्षा', 'परम', 'महाकाल',
];

const SUPPLIER_ENTITY_HINTS = {
  civil: 'थोक व खुदरा बिल्डिंग मटेरियल डिपो',
  machinery: 'हेवी इक्विपमेंट एवं मशीनरी रेंटल हब',
  electrical: 'इलेक्ट्रिकल, केबल व स्विचगियर मार्ट',
  plumbing: 'सैनिटरी, पाइप व पंप सॉल्यूशंस',
  decor: 'इवेंट, टेंट व डेकोर सप्लाई स्टोर',
  agri: 'कृषि बीज, उर्वरक व ड्रिप सिंचाई केंद्र',
  digital: 'IT हार्डवेयर, नेटवर्किंग व सुरक्षा सिस्टम स्टोर',
  industrial: 'औद्योगिक टूल्स, सुरक्षा एवं वेल्डिंग मार्ट',
  medical_audit: 'सर्वे, टेस्टिंग व ऑडिट उपकरण केंद्र',
};

function makePlace(index) {
  return LOCALITIES_BY_INDEX[index % LOCALITIES_BY_INDEX.length];
}

function makePhone(serialIndex) {
  return String(9000000101 + serialIndex);
}

function extractGenericItems(examplesText, fallbackName) {
  const cleaned = String(examplesText || '')
    .split(/[•,;/]+/)
    .map((x) => x.replace(/इत्यादि|आदि|\.\.\./g, '').trim())
    .filter((x) => x.length >= 2);
  if (cleaned.length >= 2) return cleaned.slice(0, 4);
  if (cleaned.length === 1) return [cleaned[0], `${fallbackName} — मानक पैक`];
  return [`${fallbackName} — मानक ग्रेड`, `${fallbackName} — बल्क लॉट`];
}

function createShowcaseData() {
  const identities = new Map();
  const categories = [];
  const seededUsers = [];
  const seededContractors = [];
  const seededSuppliers = [];
  const seededMaterials = [];

  let phoneSerial = 0;

  const customerAccount = {
    id: 'showcase_customer',
    phone: makePhone(phoneSerial++),
    name: 'राजीव देशमुख',
    role: 'CUSTOMER',
    setuId: 'SETU-CUST-1001',
    tradeOrShop: 'नागरिक / ग्राहक खाता',
    location: 'अरेरा कॉलोनी E-4, भोपाल',
    demo: true,
    seedVersion: SEED_VERSION,
  };

  const adminAccount = {
    id: 'showcase_admin',
    phone: makePhone(phoneSerial++),
    name: 'अनिरुद्ध जोशी (SETU संचालन)',
    role: 'ADMIN',
    setuId: 'SETU-ADM-1001',
    tradeOrShop: 'प्रशासन एवं गुणवत्ता नियंत्रण',
    location: 'एमपी नगर जोन-2, भोपाल',
    demo: true,
    seedVersion: SEED_VERSION,
  };

  identities.set(customerAccount.id, customerAccount);
  identities.set(adminAccount.id, adminAccount);
  seededUsers.push(customerAccount, adminAccount);

  categories.push({
    id: 'core',
    titleHi: 'मुख्य उपयोगकर्ता खाते',
    roles: [
      { id: customerAccount.id, phone: customerAccount.phone, name: customerAccount.name, role: customerAccount.role, setuId: customerAccount.setuId, tradeOrShop: customerAccount.tradeOrShop, category: 'customer', mainCategory: 'customer', subCategory: 'customer', partnerTier: 'CUSTOMER' },
      { id: adminAccount.id, phone: adminAccount.phone, name: adminAccount.name, role: adminAccount.role, setuId: adminAccount.setuId, tradeOrShop: adminAccount.tradeOrShop, category: 'admin', mainCategory: 'admin', subCategory: 'admin', partnerTier: 'ADMIN' },
    ],
  });

  // 1. SKILLED WORKERS & SPECIALISTS — 1 exemplary showcase profile per subcategory (156 total)
  const serviceRoles = [];
  let skillIdx = 0;
  for (const group of skillCatalog.groups || []) {
    const groupMeta = SERVICE_ARCHETYPE_BY_GROUP[group.id] || DEFAULT_SERVICE_ARCHETYPE;
    for (const sub of group.subcategories || group.items || []) {
      const idx = skillIdx++;
      const fName = FIRST_NAMES_SKILLED[idx % FIRST_NAMES_SKILLED.length];
      const lName = LAST_NAMES_SKILLED[(idx * 3 + 1) % LAST_NAMES_SKILLED.length];
      const place = makePlace(idx);
      const id = `showcase_srv_${sub.id}`;
      const contractorId = `c_showcase_srv_${sub.id}`;
      const setuId = `SETU-PRO-${String(idx + 1).padStart(3, '0')}`;
      const phone = makePhone(phoneSerial++);
      const displayName = `${fName} ${lName} — ${sub.nameHi}`;
      const expYears = 4 + (idx % 12);

      const userRec = {
        id,
        phone,
        name: displayName,
        role: 'CONTRACTOR',
        partnerTier: 'SKILLED_WORKER',
        setuId,
        contractorId,
        tradeOrShop: sub.nameHi,
        category: sub.canonicalTradeId || group.id,
        mainCategory: group.id,
        subCategory: sub.id,
        kycVerified: false,
        location: `${place.locality}, ${place.city}`,
        demo: true,
        seedVersion: SEED_VERSION,
      };

      const bioText =
        sub.professionalBioHi ||
        `${sub.nameHi} श्रेणी में ${expYears} वर्ष का अनुभवी कार्य। ${groupMeta.quotationMethod} के आधार पर पारदर्शी कोटेशन।`;

      const contractorRec = {
        id: contractorId,
        customId: contractorId,
        userId: id,
        name: displayName,
        category: sub.canonicalTradeId || group.id,
        mainCategory: group.id,
        subCategory: sub.id,
        partnerTier: 'SKILLED_WORKER',
        specialtyHindi: sub.nameHi,
        bio: bioText,
        workScope: sub.billingBasisHi || group.rateModelSummaryHi || 'तय कार्य स्कोप व गुणवत्ता मानक अनुसार निष्पादन',
        rateRangeHi: sub.rateRangeHi || '',
        billingBasisHi: sub.billingBasisHi || '',
        daNoteHi: sub.daNoteHi || '',
        rating: 0,
        reviewsCount: 0,
        experienceYears: expYears,
        jobsCompleted: 0,
        verified: false,
        distance: `${1 + (idx % 6)}.5 km दूर`,
        city: place.city,
        locality: place.locality,
        etaMinutes: 20 + (idx % 20),
        isQuickAvailable: true,
        primaryRateType: 'काम देखकर तय / मानक श्रेणी दर',
        dailyWageRate: 0,
        helperRate: 0,
        contractUnitRate: 0,
        unitLabel: 'कोटेशन आधारित',
        tradeRateSpec: {
          archetypeId: groupMeta.archetypeId,
          entityType: groupMeta.entityType,
          quotationMethod: groupMeta.quotationMethod,
          rateBenchmark: sub.rateRangeHi || 'बाज़ार मानक अनुसार',
          taDaTerms: sub.daNoteHi || 'लोकल विजिट शामिल; बाहरी विजिट तय भत्ते अनुसार',
          ...groupMeta.extra,
        },
        additionalRateCards: [
          ...(sub.rateRangeHi ? [{ title: 'मानक भारतीय दर सीमा', rate: sub.rateRangeHi }] : []),
          ...(sub.daNoteHi ? [{ title: 'नियम एवं TA/DA नीति', rate: sub.daNoteHi }] : []),
        ],
        skills: [sub.nameHi, group.nameHi, groupMeta.entityType],
        available: true,
        demo: true,
        seedVersion: SEED_VERSION,
      };

      identities.set(id, userRec);
      seededUsers.push(userRec);
      seededContractors.push(contractorRec);
      serviceRoles.push({
        id: userRec.id,
        phone: userRec.phone,
        name: userRec.name,
        role: userRec.role,
        setuId: userRec.setuId,
        tradeOrShop: userRec.tradeOrShop,
        category: userRec.category,
        mainCategory: userRec.mainCategory,
        subCategory: userRec.subCategory,
        partnerTier: userRec.partnerTier,
      });
    }
  }
  categories.push({ id: 'service_profiles', titleHi: 'विशेषज्ञ, कारीगर एवं सलाहकार प्रोफाइल', roles: serviceRoles });

  // 2. TURNKEY PROJECT CONTRACTORS — 1 exemplary showcase agency per project type (52 total)
  const turnkeyRoles = [];
  let tkIdx = 0;
  for (const group of projectCatalog.groups || []) {
    const suffix = TURNKEY_FIRM_SUFFIXES_BY_GROUP[group.id] || 'प्रोजेक्ट एवं टर्नकी एजेंसी';
    for (const item of group.items || []) {
      const idx = tkIdx++;
      const prefix = TURNKEY_FIRM_PREFIXES[idx % TURNKEY_FIRM_PREFIXES.length];
      const place = makePlace(idx + 2);
      const id = `showcase_tk_${item.id}`;
      const contractorId = `c_showcase_tk_${item.id}`;
      const setuId = `SETU-TK-${String(idx + 1).padStart(3, '0')}`;
      const phone = makePhone(phoneSerial++);
      const displayName = `${prefix} ${suffix}`;
      const scopeText = item.scopeSummaryProHi || item.scopeHi || group.scopeHi || 'प्रारंभिक सर्वे से अंतिम हैंडओवर तक पूर्ण टर्नकी निष्पादन';
      const expYears = 6 + (idx % 11);

      const userRec = {
        id,
        phone,
        name: displayName,
        role: 'CONTRACTOR',
        partnerTier: 'TURNKEY_CONTRACTOR',
        setuId,
        contractorId,
        tradeOrShop: item.nameHi,
        category: 'project_contract',
        mainCategory: `project_${group.id}`,
        subCategory: item.id,
        kycVerified: false,
        location: `${place.locality}, ${place.city}`,
        demo: true,
        seedVersion: SEED_VERSION,
      };

      const contractorRec = {
        id: contractorId,
        customId: contractorId,
        userId: id,
        name: displayName,
        category: 'project_contract',
        mainCategory: `project_${group.id}`,
        subCategory: item.id,
        partnerTier: 'TURNKEY_CONTRACTOR',
        includesMaterialSupply: true,
        minProjectBudget: group.id === 'building' || group.id === 'industrial' ? 500000 : 100000,
        specialtyHindi: item.nameHi,
        bio: `${item.nameHi} टर्नकी प्रोजेक्ट एजेंसी (${expYears} वर्ष का अनुभव) • ${scopeText}`,
        workScope: scopeText,
        rateRangeHi: item.benchmarkRangeHi || 'प्रोजेक्ट BOQ व स्कोप अनुसार पारदर्शी कोटेशन',
        billingBasisHi: scopeText,
        daNoteHi: 'माइलस्टोन चरणबद्ध भुगतान • गुणवत्ता निरीक्षण व एकल-बिंदु समन्वय',
        rating: 0,
        reviewsCount: 0,
        experienceYears: expYears,
        jobsCompleted: 0,
        verified: false,
        distance: `${2 + (idx % 5)}.0 km दूर`,
        city: place.city,
        locality: place.locality,
        etaMinutes: 30,
        isQuickAvailable: true,
        primaryRateType: 'संपूर्ण टर्नकी अनुबंध (BOQ / पैकेज)',
        dailyWageRate: 0,
        helperRate: 0,
        contractUnitRate: 0,
        unitLabel: 'प्रोजेक्ट स्कोप अनुसार',
        tradeRateSpec: {
          archetypeId: 'TURNKEY_COMPANY_AGENCY',
          entityType: 'पंजीकृत प्रोप्राइटरशिप / प्राइवेट लिमिटेड / कंसल्टेंसी फर्म',
          quotationMethod: 'विस्तृत BOQ एवं माइलस्टोन भुगतान शेड्यूल (20-30-30-20)',
          benchmarkEstimate: item.benchmarkRangeHi || 'स्कोप अनुसार कोटेशन',
          materialPolicy: 'टर्नकी (सामग्री एवं कारीगर टीम सहित) अथवा केवल निष्पादन अनुबंध उपलब्ध',
          scopeDeliverables: scopeText,
        },
        additionalRateCards: [
          ...(item.benchmarkRangeHi ? [{ title: 'अनुमानित मानक दायरा', rate: item.benchmarkRangeHi }] : []),
          { title: 'भुगतान मॉडल', rate: 'माइलस्टोन आधारित चरणबद्ध भुगतान' },
        ],
        skills: [item.nameHi, group.nameHi, 'टर्नकी अनुबंध व गुणवत्ता नियंत्रण'],
        available: true,
        demo: true,
        seedVersion: SEED_VERSION,
      };

      identities.set(id, userRec);
      seededUsers.push(userRec);
      seededContractors.push(contractorRec);
      turnkeyRoles.push({
        id: userRec.id,
        phone: userRec.phone,
        name: userRec.name,
        role: userRec.role,
        setuId: userRec.setuId,
        tradeOrShop: userRec.tradeOrShop,
        category: userRec.category,
        mainCategory: userRec.mainCategory,
        subCategory: userRec.subCategory,
        partnerTier: userRec.partnerTier,
      });
    }
  }
  categories.push({ id: 'turnkey_profiles', titleHi: 'टर्नकी प्रोजेक्ट कॉन्ट्रैक्टर व एजेंसी', roles: turnkeyRoles });

  // 3. MATERIAL, EQUIPMENT & RENTAL SUPPLIERS — 1 exemplary showcase shop per supply category (40 total + 80+ items at "भाव पूछें")
  const supplierRoles = [];
  let supIdx = 0;
  for (const group of supplyCatalog.groups || []) {
    const entityHint = SUPPLIER_ENTITY_HINTS[group.id] || 'सामग्री एवं रेंटल सप्लाई केंद्र';
    for (const supItem of group.items || []) {
      const idx = supIdx++;
      const prefix = SUPPLIER_STORE_PREFIXES[idx % SUPPLIER_STORE_PREFIXES.length];
      const place = makePlace(idx + 4);
      const id = `showcase_sup_${supItem.id}`;
      const setuId = `SETU-SUP-${String(idx + 1).padStart(3, '0')}`;
      const phone = makePhone(phoneSerial++);
      const shopName = `${prefix} ${supItem.nameHi} केंद्र`;
      const genericItems = extractGenericItems(supItem.examplesHi, supItem.nameHi);

      const userRec = {
        id,
        phone,
        name: shopName,
        role: 'VENDOR',
        partnerTier: 'SUPPLIER',
        setuId,
        vendorId: setuId,
        tradeOrShop: supItem.nameHi,
        category: supItem.legacyCategory || 'general',
        mainCategory: `supply_${group.id}`,
        subCategory: supItem.id,
        kycVerified: false,
        location: `${place.locality}, ${place.city}`,
        demo: true,
        seedVersion: SEED_VERSION,
      };

      const supplierProfileId = `sp_${supItem.id}`;
      const supplierProfileRec = {
        id: supplierProfileId,
        vendorId: setuId,
        userId: id,
        name: shopName,
        locality: place.locality,
        city: place.city,
        supplyCategoryId: supItem.id,
        supplyCategoryNameHi: supItem.nameHi,
        categoryLabel: supItem.nameHi,
        description: `${entityHint} • ${supItem.examplesHi || supItem.nameHi} की थोक व खुदरा आपूर्ति (GST इनवॉइस व साइट डिलीवरी उपलब्ध)।`,
        bio: `${entityHint} • ${supItem.examplesHi || supItem.nameHi} की थोक व खुदरा आपूर्ति (GST इनवॉइस व साइट डिलीवरी उपलब्ध)।`,
        tradeRateSpec: {
          archetypeId: 'SUPPLIER_VENDOR_STORE',
          entityType: entityHint,
          quotationMethod: 'दैनिक मंडी/मात्रा आधारित कोटेशन + GST पक्का बिल',
          gstBilling: 'GST इनवॉइस उपलब्ध',
          deliveryRadiusKm: '25 Km तक साइट डिलीवरी / रेंटल डिस्पैच',
        },
        itemNames: genericItems,
        verified: false,
        rating: 0,
        demo: true,
        seedVersion: SEED_VERSION,
      };

      genericItems.slice(0, 2).forEach((itemName, itemOffset) => {
        seededMaterials.push({
          id: `m_showcase_${supItem.id}_${itemOffset + 1}`,
          customId: `m_showcase_${supItem.id}_${itemOffset + 1}`,
          vendorId: supplierProfileId,
          setuVendorId: setuId,
          name: itemName,
          brand: 'मानक भारतीय ग्रेड',
          category: supItem.legacyCategory || 'general',
          supplyCategoryId: supItem.id,
          mrp: 0,
          sellingPrice: 0,
          quoteOnly: true,
          unit: 'भाव पूछें',
          bulkOffer: 'साइट डिलीवरी व मात्रा छूट उपलब्ध (भाव पूछें)',
          storeName: shopName,
          storeDistance: `${place.locality}, ${place.city}`,
          inStock: true,
          image: '',
          demo: true,
          seedVersion: SEED_VERSION,
        });
      });

      identities.set(id, userRec);
      seededUsers.push(userRec);
      seededSuppliers.push(supplierProfileRec);
      supplierRoles.push({
        id: userRec.id,
        phone: userRec.phone,
        name: userRec.name,
        role: userRec.role,
        setuId: userRec.setuId,
        tradeOrShop: userRec.tradeOrShop,
        category: userRec.category,
        mainCategory: userRec.mainCategory,
        subCategory: userRec.subCategory,
        partnerTier: userRec.partnerTier,
      });
    }
  }
  categories.push({ id: 'supplier_profiles', titleHi: 'सामग्री, मशीनरी रेंटल व सप्लाई स्टोर', roles: supplierRoles });

  return {
    identities,
    categories,
    list: [...identities.values()],
    seededUsers,
    seededContractors,
    seededSuppliers,
    seededMaterials,
  };
}

const showcase = createShowcaseData();

function upsertShowcaseArray(existingList, newItems, idFn = (x) => x.id) {
  const arr = Array.isArray(existingList) ? existingList : [];
  // Preserve EVERY real record (!x.demo) and EVERY user-edited demo record (x.editedByUser)
  const kept = [];
  const keptIds = new Set();
  for (const entry of arr) {
    const isLegacySeed = entry && entry.demo === true && entry.seedVersion !== SEED_VERSION && !entry.editedByUser;
    if (isLegacySeed) continue;
    const eid = idFn(entry);
    if (eid) keptIds.add(eid);
    kept.push(entry);
  }
  let changed = kept.length !== arr.length;
  for (const item of newItems) {
    const iid = idFn(item);
    if (!keptIds.has(iid)) {
      kept.push(item);
      keptIds.add(iid);
      changed = true;
    }
  }
  return { list: kept, changed };
}

function seedLocalDemoAccounts(db) {
  if (!db || typeof db !== 'object') return false;
  let changed = false;

  const uRes = upsertShowcaseArray(db.users, showcase.seededUsers, (u) => u.id);
  db.users = uRes.list;
  if (uRes.changed) changed = true;

  const cRes = upsertShowcaseArray(db.contractors, showcase.seededContractors, (c) => c.id || c.customId);
  db.contractors = cRes.list;
  if (cRes.changed) changed = true;

  const sRes = upsertShowcaseArray(db.suppliers, showcase.seededSuppliers, (s) => s.id);
  db.suppliers = sRes.list;
  if (sRes.changed) changed = true;

  const mRes = upsertShowcaseArray(db.materials, showcase.seededMaterials, (m) => m.id || m.customId);
  db.materials = mRes.list;
  if (mRes.changed) changed = true;

  return changed;
}

module.exports = {
  identities: showcase.identities,
  categories: showcase.categories,
  list: showcase.list,
  seedLocalDemoAccounts,
};
