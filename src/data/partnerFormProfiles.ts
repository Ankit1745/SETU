import { PartnerTierType } from './serviceCatalog';

export type PartnerWorkArchetype =
  | 'SITE_CONSTRUCTION_TRADES'
  | 'QUICK_TECH_REPAIR'
  | 'EVENT_WEDDING_MEDIA'
  | 'ASSESSOR_AUDITOR_SURVEY'
  | 'DIGITAL_LEGAL_PROPERTY'
  | 'AGRI_LOGISTICS_CARE'
  | 'TURNKEY_COMPANY_AGENCY'
  | 'SUPPLIER_VENDOR_STORE';

export interface ArchetypeExtraField {
  key: string;
  labelHi: string;
  placeholderHi: string;
  type: 'select' | 'text' | 'number';
  options?: string[];
}

export interface ArchetypeSamplePreview {
  samplePersonOrFirm: string;
  entityType: string;
  cityLocality: string;
  quotationMethod: string;
  rateBreakdown: string;
  termsAndTaDa: string;
  sampleBio: string;
}

export interface ArchetypeFormSchema {
  id: PartnerWorkArchetype;
  badgeHi: string;
  titleHi: string;
  hintHi: string;
  nameFieldLabelHi: string;
  namePlaceholderHi: string;
  entityLabelHi: string;
  entityOptions: string[];
  quotationModes: string[];
  extraFields: ArchetypeExtraField[];
  sampleProfile: ArchetypeSamplePreview;
}

export function resolvePartnerArchetype(
  partnerTier: PartnerTierType,
  mainCategoryId: string = '',
  subCategoryId: string = ''
): PartnerWorkArchetype {
  if (partnerTier === 'SUPPLIER') return 'SUPPLIER_VENDOR_STORE';
  const main = String(mainCategoryId || '').toLowerCase();
  const sub = String(subCategoryId || '').toLowerCase();

  if (partnerTier === 'TURNKEY_CONTRACTOR') {
    if (main.includes('audit') || sub.includes('audit') || sub.includes('assess') || sub.includes('survey') || sub.includes('mystery') || sub.includes('tpi')) {
      return 'ASSESSOR_AUDITOR_SURVEY';
    }
    if (main.includes('digital') || sub.includes('software') || sub.includes('web') || sub.includes('marketing') || sub.includes('ecommerce')) {
      return 'DIGITAL_LEGAL_PROPERTY';
    }
    if (main.includes('event') || sub.includes('wedding') || sub.includes('cater') || sub.includes('corporate_event')) {
      return 'EVENT_WEDDING_MEDIA';
    }
    if (main.includes('farm') || sub.includes('agri') || sub.includes('drip') || sub.includes('poly')) {
      return 'AGRI_LOGISTICS_CARE';
    }
    return 'TURNKEY_COMPANY_AGENCY';
  }

  if (main === 'audit_assessment' || sub.includes('assessor') || sub.includes('audit') || sub.includes('mystery') || sub.includes('research')) {
    return 'ASSESSOR_AUDITOR_SURVEY';
  }
  if (main === 'repair' || sub.startsWith('rep_') || sub.startsWith('auto_') && !sub.includes('driver') && !sub.includes('packers')) {
    return 'QUICK_TECH_REPAIR';
  }
  if (main === 'events' || sub.startsWith('ev_') || sub.includes('chef') || sub.includes('barista') || sub.includes('waiter')) {
    return 'EVENT_WEDDING_MEDIA';
  }
  if (
    main === 'it_digital' ||
    main === 'business_legal' ||
    main === 'property_real_estate' ||
    main === 'education' ||
    sub === 'const_architect' ||
    sub === 'const_interior_modular'
  ) {
    return 'DIGITAL_LEGAL_PROPERTY';
  }
  if (
    main === 'farming' ||
    main === 'warehouse' ||
    main === 'care_support' ||
    main === 'home_care' ||
    main === 'beauty_wellness' ||
    main === 'hospitality_retail' ||
    main === 'food_processing' ||
    main === 'auto_transport'
  ) {
    return 'AGRI_LOGISTICS_CARE';
  }
  return 'SITE_CONSTRUCTION_TRADES';
}

export const ARCHETYPE_FORM_SCHEMAS: Record<PartnerWorkArchetype, ArchetypeFormSchema> = {
  SITE_CONSTRUCTION_TRADES: {
    id: 'SITE_CONSTRUCTION_TRADES',
    badgeHi: 'साइट निर्माण व तकनीकी कारीगर',
    titleHi: 'निर्माण, कारपेंटरी, वायरिंग, प्लंबिंग व फिनिशिंग प्रोफाइल',
    hintHi: 'बताएं आप अकेले कारीगर हैं या पूरी टीम के साथ लेबर/मटेरियल ठेका लेते हैं।',
    nameFieldLabelHi: 'आपका नाम या कारीगर दल / ठेकेदार फर्म नाम',
    namePlaceholderHi: 'उदा. महेंद्र विश्वकर्मा (कस्टम कारपेंटरी एवं मॉड्यूलर कार्य)',
    entityLabelHi: 'आप किस रूप में काम करते हैं?',
    entityOptions: [
      'स्वतंत्र मुख्य कारीगर (व्यक्तिगत)',
      'कारीगर + हेल्पर टीम (2–6 सदस्य)',
      'रजिस्टर्ड लेबर/ठेकेदार टीम (बड़ी साइट)',
    ],
    quotationModes: [
      'दिहाड़ी (8 घंटे मानक शिफ्ट)',
      'प्रति वर्ग फुट (Sq.Ft) लेबर ठेका',
      'प्रति रनिंग फुट (RFT) माप',
      'प्रति पॉइंट / फिटिंग इकाई',
      'मटेरियल बिल का % या मटेरियल सहित',
    ],
    extraFields: [
      { key: 'minWorkScope', labelHi: 'न्यूनतम काम / विजिट शर्त', placeholderHi: 'उदा. कम से कम 1 दिन दिहाड़ी या 100 Sq.Ft ठेका', type: 'text' },
      { key: 'toolOwnership', labelHi: 'मशीन व औजार उपलब्धता', placeholderHi: 'अपनी पूरी मशीनरी/लेज़र लेवलर सहित', type: 'select', options: ['सभी आधुनिक टूल्स मेरे पास हैं', 'बड़े मचान/लैडर साइट पर ग्राहक देंगे', 'हल्के घरेलू औजार उपलब्ध'] },
      { key: 'gstBilling', labelHi: 'बिलिंग / रसीद प्रकार', placeholderHi: 'पक्का GST बिल या सादा वर्क बिल', type: 'select', options: ['सादा वर्क वाउचर / रसीद', 'पक्का GST इनवॉइस उपलब्ध'] },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'महेंद्र विश्वकर्मा — कस्टम फर्नीचर एवं मॉड्यूलर विशेषज्ञ',
      entityType: 'कारीगर + हेल्पर टीम (4 सदस्य)',
      cityLocality: 'अरेरा कॉलोनी / एमपी नगर, भोपाल',
      quotationMethod: 'प्रति Sq.Ft (लेबर) • दिहाड़ी ₹900 • मटेरियल बिल का 22%',
      rateBreakdown: 'वार्डरोब लेबर ₹240/sq.ft • मॉड्यूलर किचन बॉक्स ₹280/sq.ft • हेल्पर +₹550/दिन',
      termsAndTaDa: 'सिटी के भीतर कोई अलग DA नहीं; 15 km से बाहर ट्रांसपोर्ट व भारी शीट अनलोडिंग साइट अनुसार।',
      sampleBio: '11 वर्षों के अनुभव के साथ मॉड्यूलर किचन, IS:710 मरीन प्लाई वार्डरोब, सागवान चौखट व हाइड्रॉलिक बेड निर्माण में दक्ष।',
    },
  },
  QUICK_TECH_REPAIR: {
    id: 'QUICK_TECH_REPAIR',
    badgeHi: 'क्विक रिपेयर व होम सर्विस तकनीशियन',
    titleHi: 'तत्काल रिपेयर, AC/उपकरण, IT हार्डवेयर व वाहन सर्विस',
    hintHi: 'ग्राहक सबसे पहले विजिट चार्ज, स्पेयर पार्ट्स पारदर्शिता और काम की वारंटी देखते हैं।',
    nameFieldLabelHi: 'तकनीशियन या सर्विस सेंटर का पूरा नाम',
    namePlaceholderHi: 'उदा. दीपक मालवीय (AC, रेफ्रिजरेटर व अप्लायंस सेवा)',
    entityLabelHi: 'कार्य श्रेणी / सेटअप',
    entityOptions: [
      'डोरस्टेप फ्रीलांस तकनीशियन',
      'अधिकृत / स्थानीय रिपेयर वर्कशॉप',
      '24×7 इमरजेंसी मोबाइल टीम',
    ],
    quotationModes: [
      'विजिट / डायग्नोस्टिक जांच शुल्क (+ काम होने पर समायोजित)',
      'स्टैंडर्ड सर्विस पैकेज (फिक्स दर)',
      'जांच उपरांत पार्ट्स + लेबर लिखित एस्टीमेट',
      'प्रति यूनिट (गैस रिफिल / कैमरा / फिल्टर सेट)',
    ],
    extraFields: [
      { key: 'visitWaiver', labelHi: 'विजिट/जांच चार्ज नीति', placeholderHi: 'काम करवाने पर माफ', type: 'select', options: ['काम करवाने पर विजिट शुल्क फाइनल बिल में समायोजित', 'विजिट शुल्क हमेशा अलग देय रहेगा', 'निःशुल्क फोन/प्रारंभिक सलाह'] },
      { key: 'warrantyDays', labelHi: 'रिपेयर कार्य पर वारंटी', placeholderHi: '30 दिन कार्य वारंटी', type: 'select', options: ['30 दिन सेवा वारंटी', '90 दिन सेवा वारंटी', '7 दिन जांच वारंटी', 'पार्ट्स अनुसार वारंटी'] },
      { key: 'responseSla', labelHi: 'औसत पहुँचने का समय', placeholderHi: '30 से 45 मिनट / उसी दिन', type: 'select', options: ['15–30 मिनट (एक्सप्रेस)', '1–2 घंटे (उसी दिन)', 'निर्धारित अपॉइंटमेंट समय'] },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'दीपक मालवीय — कूलिंग एवं होम अप्लायंस केयर',
      entityType: 'डोरस्टेप फ्रीलांस तकनीशियन',
      cityLocality: 'कोलार रोड / न्यू मार्केट, भोपाल',
      quotationMethod: 'विजिट ₹199 (काम पर माफ) • जेट सर्विस ₹549 • गैस चार्ज ₹2,100',
      rateBreakdown: 'विंडो/स्प्लिट AC जेट वॉश ₹549 • PCB जांच ₹350 • अतिरिक्त कॉपर पाइप ₹260/फुट',
      termsAndTaDa: '30 दिन कार्य वारंटी शामिल। रात 9 के बाद इमरजेंसी विजिट पर ₹150 अतिरिक्त शुल्क पहले बताया जाता है।',
      sampleBio: '8 वर्ष अनुभवी इन्वर्टर AC, डबल डोर फ्रिज, वॉशिंग मशीन व RO जल शोधक तकनीशियन।',
    },
  },
  ASSESSOR_AUDITOR_SURVEY: {
    id: 'ASSESSOR_AUDITOR_SURVEY',
    badgeHi: 'असेसर, क्वालिटी ऑडिटर व फील्ड रिसर्च',
    titleHi: 'थर्ड-पार्टी असेसमेंट, TPI इंस्पेक्शन, मिस्ट्री ऑडिट व CAPI सर्वे प्रोफाइल',
    hintHi: 'भारत में ऑडिट एवं असेसमेंट कार्य बैच, सैंपल, मैन-डे और पारदर्शी TA/DA नियमों पर चलते हैं — अपनी सटीक शर्तें भरें।',
    nameFieldLabelHi: 'आपका पूरा नाम / प्रोफेशनल टाइटल',
    namePlaceholderHi: 'उदा. इंजी. विवेक पाठक (थर्ड-पार्टी क्वालिटी इंस्पेक्टर एवं असेसर)',
    entityLabelHi: 'आपकी भूमिका / एम्पैनलमेंट श्रेणी',
    entityOptions: [
      'प्रमाणित स्वतंत्र कौशल असेसर (Freelance Assessor)',
      'स्वतंत्र क्वालिटी एवं मान्यता ऑडिटर (Center / Compliance Audit)',
      'सिविल, हाईवे व पेयजल TPI गुणवत्ता इंजीनियर',
      'मार्केट रिसर्च एवं उपभोक्ता फील्ड सर्वेयर (CAPI / CATI)',
      'मिस्ट्री ऑडिटर, ब्रांड व रिटेल/KYC सत्यापन अधिकारी',
    ],
    quotationModes: [
      'प्रति असेसमेंट बैच / प्रति कैंडिडेट (+ TA/DA)',
      'प्रति ऑडिट दिन / मैन-डे (+ वास्तविक TA/DA)',
      'प्रति साइट विजिट / इंस्पेक्शन रिपोर्ट',
      'प्रति सत्यापित CAPI इंटरव्यू / सर्वे फॉर्म',
      'प्रति आउटलेट / केस सत्यापन (+ खरीद रीइंबर्समेंट)',
    ],
    extraFields: [
      { key: 'qualificationCert', labelHi: 'योग्यता / प्रमाणन (Qualification / ToA)', placeholderHi: 'उदा. बी.टेक सिविल / प्रमाणित ToA असेसर / ISO लीड ऑडिटर', type: 'text' },
      { key: 'reportingCapability', labelHi: 'फील्ड रिपोर्टिंग व साक्ष्य माध्यम', placeholderHi: 'GPS जियो-टैग ऐप, टैबलेट CAPI व लाइव फोटो', type: 'select', options: ['GPS जियो-टैग ऐप + लाइव फोटो/वीडियो + डिजिटल रिपोर्ट', 'टैबलेट आधारित CAPI प्रश्नावली + ऑडियो QC', 'लैब सैंपलिंग + हस्ताक्षरित भौतिक व PDF चेकलिस्ट'] },
      { key: 'tadaPolicy', labelHi: 'लोकल व आउटस्टेशन TA / DA शर्तें', placeholderHi: 'उदा. लोकल ₹8/km बाइक TA; आउटस्टेशन टिकट + ₹800/दिन DA', type: 'text' },
      { key: 'travelReadiness', labelHi: 'यात्रा एवं क्षेत्र कवरेज क्षमता', placeholderHi: 'अपने जिले व पड़ोसी जिलों में यात्रा हेतु तैयार', type: 'select', options: ['पूरे राज्य एवं आउटस्टेशन दौरे के लिए उपलब्ध', 'अपने व आस-पास के 3–4 जिलों में उपलब्ध', 'केवल स्थानीय शहर सीमा के भीतर'] },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'आरव चतुर्वेदी — प्रमाणित कौशल एवं गुणवत्ता असेसर',
      entityType: 'प्रमाणित स्वतंत्र कौशल असेसर (ToA योग्य)',
      cityLocality: 'एमपी नगर (भोपाल) • पैन-इंडिया आउटस्टेशन उपलब्ध',
      quotationMethod: 'प्रति बैच ₹2,400 • प्रति कैंडिडेट ₹100 • ऑडिट मैन-डे ₹3,200 (+ TA/DA)',
      rateBreakdown: 'प्रैक्टिकल/वाइवा बैच (20–30 छात्र) ₹2,400 • केंद्र भौतिक ऑडिट ₹2,500/दिन • रिपोर्ट उसी दिन अपलोड',
      termsAndTaDa: 'शहर से बाहर ड्यूटी पर स्लीपर/3AC ट्रेन या बस टिकट TA एवं ₹750/दिन भोजन-ठहरने का DA वास्तविक रसीद पर।',
      sampleBio: '6+ वर्ष अनुभवी स्वतंत्र असेसर व केंद्र ऑडिटर; जियो-टैग बायोमेट्रिक परीक्षा, उपकरण सत्यापन व समयबद्ध स्कोर रिपोर्टिंग में दक्ष।',
    },
  },
  EVENT_WEDDING_MEDIA: {
    id: 'EVENT_WEDDING_MEDIA',
    badgeHi: 'इवेंट, कैटरिंग, सजावट व मीडिया कलाकार',
    titleHi: 'वेडिंग प्लानर, हलवाई/कैटरिंग, टेंट, फोटोग्राफी, मेकअप व संगीत टीम',
    hintHi: 'बुकिंग एडवांस %, न्यूनतम प्लेट गारंटी, फंक्शन के घंटे और आउटस्टेशन नियम स्पष्ट लिखें।',
    nameFieldLabelHi: 'कलाकार / कैटरिंग या इवेंट ब्रांड नाम',
    namePlaceholderHi: 'उदा. राजहंस शाही कैटरिंग एवं इवेंट प्रोडक्शन',
    entityLabelHi: 'टीम संरचना',
    entityOptions: [
      'व्यक्तिगत कलाकार (मेकअप / मेहंदी / एंकर)',
      'पूर्ण इवेंट क्रू एवं उपकरण टीम',
      'फुल-सर्विस कैटरिंग / हलवाई दल',
    ],
    quotationModes: [
      'प्रति प्लेट (न्यूनतम गारंटी + अतिरिक्त प्लेट दर)',
      'प्रति फंक्शन / इवेंट दिन पैकेज',
      'प्रति वर्ग फुट (पंडाल / जर्मन हैंगर)',
      'कुल इवेंट बजट का % (प्लानिंग शुल्क)',
    ],
    extraFields: [
      { key: 'advancePercent', labelHi: 'बुकिंग कन्फर्मेशन एडवांस (%)', placeholderHi: 'उदा. 25% बुकिंग पर, 50% कार्यक्रम से पहले, 25% समाप्ति पर', type: 'text' },
      { key: 'outstationPolicy', labelHi: 'आउटस्टेशन / वेन्यू यात्रा व्यवस्था', placeholderHi: 'शहर के भीतर शामिल, बाहर वाहन/होटल अलग', type: 'select', options: ['लोकल शहर शामिल; आउटस्टेशन स्टे व ट्रैवल आयोजक द्वारा', 'ऑल-इंक्लूसिव कस्टम पैकेज', 'केवल स्थानीय शहर इवेंट्स'] },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'राजहंस हॉस्पिटैलिटी एवं शाही कैटरिंग',
      entityType: 'फुल-सर्विस कैटरिंग एवं हलवाई दल (18 स्टाफ)',
      cityLocality: 'अरेरा हिल्स / कोहेफिजा, भोपाल',
      quotationMethod: 'प्रति प्लेट ₹650 (मिनिमम 100 प्लेट) • अतिरिक्त प्लेट ₹550',
      rateBreakdown: 'वेज शाही थाली + 3 लाइव काउंटर ₹650/प्लेट • केवल हलवाई लेबर टीम ₹18,000/फंक्शन',
      termsAndTaDa: '25% बुकिंग एडवांस; 50% इवेंट से 2 दिन पूर्व; शेष कार्यक्रम उपरांत। शहर से बाहर ट्रांसपोर्ट व स्टाफ ठहरना अलग।',
      sampleBio: 'शुद्ध देसी घी व्यंजन, लाइव चाट स्टॉल व कॉर्पोरेट बफे प्रबंधन में 14 वर्षों का अनुभव।',
    },
  },
  DIGITAL_LEGAL_PROPERTY: {
    id: 'DIGITAL_LEGAL_PROPERTY',
    badgeHi: 'IT, डिजिटल, लीगल, प्रॉपर्टी व शिक्षा सलाहकार',
    titleHi: 'वेब/ऐप डेवलपर, CA/वकील, प्रॉपर्टी ब्रोकर/वैल्यूअर, वास्तु एवं ट्यूटर',
    hintHi: 'ऑनलाइन/ऑफलाइन मोड, रिविज़न नीति, सरकारी चालान या ब्रोकरेज % स्पष्ट बताएं।',
    nameFieldLabelHi: 'आपका नाम / कंसल्टेंसी या स्टूडियो नाम',
    namePlaceholderHi: 'उदा. अनुराग जैन — चार्टर्ड प्रॉपर्टी वैल्यूअर एवं वास्तु सलाहकार',
    entityLabelHi: 'प्रैक्टिस / व्यवसाय प्रकार',
    entityOptions: [
      'स्वतंत्र सलाहकार / फ्रीलांस विशेषज्ञ',
      'पंजीकृत कंसल्टेंसी / लीगल / CA प्रैक्टिस',
      'सॉफ्टवेयर / क्रिएटिव डिजिटल स्टूडियो',
    ],
    quotationModes: [
      'माइलस्टोन आधारित प्रोजेक्ट पैकेज',
      'प्रति विजिट / परामर्श / केस फाइलिंग शुल्क',
      'मासिक रिटेनर (AMC / अकाउंटिंग / मार्केटिंग)',
      'बिक्री / किराया ब्रोकरेज प्रतिशत (%)',
      'प्रति घंटा / प्रति सत्र शिक्षण',
    ],
    extraFields: [
      { key: 'deliveryMode', labelHi: 'सेवा देने का माध्यम', placeholderHi: 'ऑनलाइन व ऑन-साइट दोनों', type: 'select', options: ['ऑन-साइट विजिट + ऑनलाइन दोनों', 'मुख्यतः रिमोट / ऑनलाइन डिलीवरी', 'केवल ऑन-साइट कार्यालय / प्लॉट विजिट'] },
      { key: 'statutoryExclusion', labelHi: 'सरकारी स्टाम्प / पोर्टल / होस्टिंग शुल्क नीति', placeholderHi: 'उदा. सरकारी फीस व डोमेन-सर्वर वास्तविक रसीद पर अलग', type: 'text' },
      { key: 'gstBilling', labelHi: 'GST / टैक्स इनवॉइस सुविधा', placeholderHi: 'उपलब्ध / उपलब्ध नहीं', type: 'select', options: ['पक्का GST बिल उपलब्ध है', 'सादा प्रोफेशनल रसीद (बिना GST)'] },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'इंजी. अनुराग जैन — सिविल वैल्यूएशन एवं वास्तु कंसल्टेंसी',
      entityType: 'पंजीकृत तकनीकी सलाहकार प्रैक्टिस',
      cityLocality: 'जोन-1 एमपी नगर, भोपाल',
      quotationMethod: 'प्रॉपर्टी वैल्यूएशन ₹3,500 • वास्तु साइट विजिट ₹4,100 • रजिस्ट्री ड्राफ्ट ₹3,000',
      rateBreakdown: 'आवासीय वैल्यूएशन रिपोर्ट ₹3,500 • कमर्शियल ₹8,500+ • ऑनलाइन नक्शा वास्तु ₹2,100',
      termsAndTaDa: 'सरकारी ई-स्टाम्प व पंजीयन चालान वास्तविक रसीद अनुसार ग्राहक द्वारा देय। पक्का GST बिल उपलब्ध।',
      sampleBio: 'बैंक होम लोन तकनीकी वैल्यूएशन, नामांतरण टाइटल जांच और बिना तोड़-फोड़ वास्तु सुधार में 12 वर्ष का अनुभव।',
    },
  },
  AGRI_LOGISTICS_CARE: {
    id: 'AGRI_LOGISTICS_CARE',
    badgeHi: 'कृषि, ट्रांसपोर्ट, केयर व स्टाफ सेवाएँ',
    titleHi: 'कृषि ड्रोन/ट्रैक्टर, टेम्पो-पैकर्स, वेयरहाउस, सुरक्षा, होम केयर व वेलनेस',
    hintHi: 'ईंधन/डीजल, शिफ्ट के घंटे, उपकरण स्वामित्व और आउटस्टेशन भत्ता पहले स्पष्ट रखें।',
    nameFieldLabelHi: 'आपका नाम या सेवा/फ्लीट इकाई का नाम',
    namePlaceholderHi: 'उदा. राघवेंद्र सिंह (कृषि ड्रोन एवं आधुनिक ट्रैक्टर सेवा)',
    entityLabelHi: 'सेवा संचालन मॉडल',
    entityOptions: [
      'स्वयं का वाहन / कृषि मशीन / ड्रोन सहित ऑपरेटर',
      'प्रशिक्षित व्यक्तिगत सेवा प्रदाता (कुकिंग / केयर / ड्राइवर)',
      'पंजीकृत स्टाफिंग, सुरक्षा या लॉजिस्टिक्स इकाई',
    ],
    quotationModes: [
      'प्रति एकड़ / बीघा क्षेत्रफल',
      'प्रति घंटा मशीन / प्रशिक्षण',
      'प्रति ट्रिप / किलोमीटर दूरी',
      'प्रति 8/12 घंटे शिफ्ट',
      'मासिक वेतन / रिटेनर अनुबंध',
    ],
    extraFields: [
      { key: 'assetDetails', labelHi: 'उपलब्ध वाहन / मशीन / उपकरण विवरण', placeholderHi: 'उदा. 10L एग्री स्प्रे ड्रोन 4 बैटरी सहित या 8-फुट लोडिंग टेम्पो', type: 'text' },
      { key: 'fuelConsumables', labelHi: 'ईंधन / रोड टोल / रोड भत्ता शर्तें', placeholderHi: 'डीज़ल शामिल; टोल व हाईवे नाइट भत्ता अलग', type: 'select', options: ['ईंधन दर में शामिल; टोल/पार्किंग/रात्रि भत्ता अलग', 'ईंधन व दवा/सामग्री ग्राहक द्वारा साइट पर', 'नियमित घरेलू लोकल ड्यूटी (ईंधन लागू नहीं)'] },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'राघवेंद्र पाटीदार — एग्री ड्रोन एवं सटीक कृषि सेवा',
      entityType: 'स्वयं के DGCA मानक एग्री ड्रोन व बैटरी बैंक सहित पायलट',
      cityLocality: 'कोलार / सीहोर-भोपाल कृषि बेल्ट',
      quotationMethod: 'प्रति एकड़ ₹500 (ड्रोन स्प्रे) • न्यूनतम 5 एकड़ लॉट बुकिंग',
      rateBreakdown: 'नैनो यूरिया/कीटनाशक स्प्रे ₹500/एकड़ • खड़ी गन्ना/धान फसल मैपिंग ₹650/एकड़',
      termsAndTaDa: 'दवाई व साफ पानी खेत किनारे किसान द्वारा; 25 km से दूर जाने पर वाहन परिवहन चर्चा अनुसार।',
      sampleBio: 'तेज़ 8-मिनट प्रति एकड़ छिड़काव, 70% पानी बचत और समान बूंद कवरेज के साथ प्रशिक्षित ड्रोन ऑपरेटर।',
    },
  },
  TURNKEY_COMPANY_AGENCY: {
    id: 'TURNKEY_COMPANY_AGENCY',
    badgeHi: 'संपूर्ण टर्नकी कॉन्ट्रैक्टर व संस्थागत एजेंसी',
    titleHi: 'टर्नकी निर्माण, इंटीरियर, वेडिंग, सोलर, पेयजल, PEB व थर्ड-पार्टी ऑडिट/रिसर्च कंपनियाँ',
    hintHi: 'बड़ी कंपनियों व टर्नकी कॉन्ट्रैक्टर्स के लिए — संगठन प्रकार, BOQ/माइलस्टोन कोटेशन, टीम क्षमता व SLA गारंटी दर्ज करें।',
    nameFieldLabelHi: 'पंजीकृत कंपनी / एजेंसी / कॉन्ट्रैक्टिंग फर्म का पूरा नाम',
    namePlaceholderHi: 'उदा. संकल्प सिविल एवं टर्नकी निर्माण प्रा. लि. / अविरल क्वालिटी ऑडिट सर्विसेज',
    entityLabelHi: 'संगठन / कंपनी का कानूनी प्रकार',
    entityOptions: [
      'प्रोप्राइटरशिप कॉन्ट्रैक्टिंग फर्म (Proprietorship)',
      'पार्टनरशिप फर्म / जॉइंट वेंचर',
      'LLP / प्राइवेट लिमिटेड कंपनी (Pvt Ltd)',
      'थर्ड-पार्टी ऑडिट, TPI, मूल्यांकन व रिसर्च एजेंसी',
    ],
    quotationModes: [
      'संपूर्ण BOQ / आइटम-दर टेंडर कोटेशन',
      'प्रति वर्ग फुट (Sq.Ft) टर्नकी ग्रेड पैकेज',
      'स्टेज-वार माइलस्टोन भुगतान अनुबंध (%)',
      'प्रति kW / प्रति सैंपल / प्रति केंद्र ऑडिट पैकेज (+ TA/DA)',
      'वार्षिक / मासिक SLA मैनेज्ड रिटेनर',
    ],
    extraFields: [
      { key: 'defectLiability', labelHi: 'कार्य वारंटी / SLA डिफेक्ट लायबिलिटी अवधि', placeholderHi: 'उदा. 12 माह स्ट्रक्चर/सेवा वारंटी या SLA रिपोर्ट साइन-ऑफ', type: 'text' },
      { key: 'maxTicketSize', labelHi: 'एक बार में संभालने योग्य प्रोजेक्ट बजट क्षमता', placeholderHi: 'उदा. ₹5 लाख से ₹2 करोड़', type: 'select', options: ['₹1 लाख – ₹15 लाख', '₹15 लाख – ₹75 लाख', '₹75 लाख – ₹5 करोड़+', 'पैन-इंडिया मल्टी-सिटी ऑडिट / सर्वे ड्राइव'] },
      { key: 'materialBrandPolicy', labelHi: 'सामग्री / फील्ड गुणवत्ता नीति', placeholderHi: 'लिखित सामग्री स्पेसिफिकेशन (ISI ग्रेड) या 20% ऑडिट बैक-चेक QC', type: 'text' },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'संकल्प इंजीनियरिंग एवं टर्नकी निर्माण समूह',
      entityType: 'LLP / प्राइवेट लिमिटेड टर्नकी निष्पादन एजेंसी (24 इंजीनियर व कारीगर दल)',
      cityLocality: 'अरेरा हिल्स, भोपाल (संपूर्ण मध्य प्रदेश कार्यक्षेत्र)',
      quotationMethod: 'BOQ आइटम-दर टेंडर • ₹1,780/sq.ft स्टैंडर्ड टर्नकी • 5-चरण माइलस्टोन एस्क्रो',
      rateBreakdown: 'मटेरियल सहित संपूर्ण भवन निर्माण ₹1,680–₹2,300/sq.ft • केवल स्ट्रक्चर व सुपरविजन ₹320/sq.ft',
      termsAndTaDa: '12 माह डिफेक्ट लायबिलिटी वारंटी, हर चरण पर Measurement Book जांच, ISI प्रमाणित सामग्री व पक्का GST बिल।',
      sampleBio: 'नक्शे व संरचना डिज़ाइन से लेकर सामग्री आपूर्ति, मल्टी-ट्रेड कारीगर समन्वय और समयबद्ध चाबी हैंडओवर तक एकल-बिंदु जिम्मेदारी।',
    },
  },
  SUPPLIER_VENDOR_STORE: {
    id: 'SUPPLIER_VENDOR_STORE',
    badgeHi: 'सामग्री, उपकरण व मशीनरी सप्लायर',
    titleHi: 'थोक व खुदरा दुकान, मशीन रेंटल, टेस्टिंग किट व लैब सामग्री सप्लायर',
    hintHi: 'बताएं आप खुदरा/थोक बेचते हैं या मशीन किराए पर देते हैं, GST बिल उपलब्ध है या नहीं, और न्यूनतम ऑर्डर नियम।',
    nameFieldLabelHi: 'मालिक / अधिकृत संपर्क व्यक्ति का पूरा नाम',
    namePlaceholderHi: 'उदा. रमेश गुप्ता (प्रोप्राइटर)',
    entityLabelHi: 'व्यापार / सप्लाई मॉडल',
    entityOptions: [
      'रिटेल एवं कॉन्ट्रैक्टर सप्लाई स्टोर',
      'होलसेल मंडी स्टॉकिस्ट / डिस्ट्रीब्यूटर',
      'मशीनरी, स्काफोल्डिंग व उपकरण रेंटल',
      'टेस्टिंग किट / लैब / फैक्ट्री आउटलेट सप्लायर',
    ],
    quotationModes: [
      '"भाव पूछें" — दैनिक मंडी भाव पर तुरंत कोटेशन',
      'तय खुदरा मूल्य + थोक MOQ स्लैब छूट',
      'प्रति दिन / प्रति शिफ्ट मशीनरी किराया',
    ],
    extraFields: [
      { key: 'gstBilling', labelHi: 'पक्का GST बिल व ई-वे बिल सुविधा', placeholderHi: 'उपलब्ध', type: 'select', options: ['हाँ — पक्का GST इनवॉइस (B2B/B2C) उपलब्ध', 'कम्पोजिशन / सादा कैश मेमो बिलिंग'] },
      { key: 'minOrderQty', labelHi: 'न्यूनतम ऑर्डर सीमा (MOQ) व अनलोडिंग नियम', placeholderHi: 'उदा. ₹3,000+ पर स्थानीय डिलीवरी; अनलोडिंग भाड़ा दूरी अनुसार', type: 'text' },
    ],
    sampleProfile: {
      samplePersonOrFirm: 'विंध्य बिल्डमार्ट एवं निर्माण ट्रेडर्स',
      entityType: 'होलसेल मंडी स्टॉकिस्ट एवं कॉन्ट्रैक्टर सप्लायर',
      cityLocality: 'गोविंदपुरा / हमीदिया रोड, भोपाल',
      quotationMethod: '"भाव पूछें" दैनिक मंडी दर • 50+ बोरी पर विशेष थोक छूट',
      rateBreakdown: 'ISI 53 ग्रेड सीमेंट ₹365/बोरी • Fe-550D TMT सरिया ₹59/kg • नदी छनी रेत ₹40/cft',
      termsAndTaDa: 'पक्का GST बिल उपलब्ध। 15 km के भीतर ₹5,000+ ऑर्डर पर निःशुल्क लोडिंग समन्वय; बाहर भाड़ा ट्रिप अनुसार।',
      sampleBio: 'ताज़ा मंडी स्टॉक, सही वज़न व ग्रेड गारंटी के साथ निर्माण, स्टील, प्लाईवुड और साइट उपकरणों की त्वरित आपूर्ति।',
    },
  },
};
