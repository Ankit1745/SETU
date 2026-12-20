/**
 * SETU Shared Strict KYC, Document, Banking & Conditional Tier Matrix (BE-08, BE-09, FE-10, FE-11, FE-20)
 * Single source of truth used by both Backend API routes & Frontend Onboarding/Settings forms.
 */

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const CIN_REGEX = /^([LUu])[0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const LLPIN_REGEX = /^[A-Z]{3}-[0-9]{4}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_REGEX = /^[\w.-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,31}$/;
const BANK_AC_REGEX = /^\d{9,18}$/;

// Standard Verhoeff tables for 12-digit Indian Aadhaar validation
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

function validateAadhaarVerhoeff(raw = '') {
  const digits = String(raw || '').replace(/[\s-]/g, '');
  if (!/^[2-9]\d{11}$/.test(digits)) return false;
  // Reject obvious dummy/repeated blocks (e.g. 222222222222)
  if (/^(\d)\1{11}$/.test(digits)) return false;
  let c = 0;
  const reversed = digits.split('').reverse().map(Number);
  for (let i = 0; i < reversed.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][reversed[i]]];
  }
  return c === 0;
}

function validatePan(raw = '') {
  return PAN_REGEX.test(String(raw || '').trim().toUpperCase());
}

function validateGstin(raw = '') {
  return GSTIN_REGEX.test(String(raw || '').trim().toUpperCase());
}

function validateCinOrLlpin(raw = '') {
  const clean = String(raw || '').trim().toUpperCase();
  return CIN_REGEX.test(clean) || LLPIN_REGEX.test(clean);
}

function validateIfsc(raw = '') {
  return IFSC_REGEX.test(String(raw || '').trim().toUpperCase());
}

function validateUpi(raw = '') {
  return UPI_REGEX.test(String(raw || '').trim());
}

function validateBankAccount(raw = '') {
  return BANK_AC_REGEX.test(String(raw || '').replace(/\s+/g, ''));
}

// TABLE B: Contractor / Company Role Modes
const CONTRACTOR_ROLE_MODES = [
  {
    id: 'TAKER',
    labelHi: '1. काम लेना है (Vendor / Contractor)',
    labelEn: 'Take Work (Vendor / Contractor)',
    labelHinglish: 'Kaam Lena Hai (Contractor)',
    descHi: 'आप ग्राहकों व कंपनियों से ठेका / प्रोजेक्ट काम लेना चाहते हैं',
    descEn: 'Bid & execute projects for clients and homeowners',
  },
  {
    id: 'GIVER',
    labelHi: '2. काम देना है (Client / Hirer)',
    labelEn: 'Post / Give Work (Client / Hirer)',
    labelHinglish: 'Kaam Dena Hai (Client / Hirer)',
    descHi: 'आपकी कंपनी / संस्था को कारीगर, सर्वेयर या ठेकेदार हायर करने हैं',
    descEn: 'Hire verified trades, auditors, or turnkey contractors',
  },
  {
    id: 'BOTH',
    labelHi: '3. दोनों (Main Contractor / EPC)',
    labelEn: 'Both (Main Contractor / EPC)',
    labelHinglish: 'Dono (Main Contractor)',
    descHi: 'आप बड़े कॉन्ट्रैक्ट लेते भी हैं और सब-कॉन्ट्रैक्टर को काम देते भी हैं',
    descEn: 'Execute turnkey projects & subcontract specialized trades',
  },
];

// TABLE B: 9 Clean Legal Entity Types (TPI / Research placed inside Industry, NOT here!)
const LEGAL_ENTITY_TYPES = [
  { id: 'INDIVIDUAL', labelHi: 'व्यक्तिगत / स्वतंत्र (Individual)', labelEn: 'Individual / Freelancer', labelHinglish: 'Individual' },
  { id: 'SOLE_PROPRIETORSHIP', labelHi: 'प्रोप्राइटरशिप फर्म (Sole Proprietorship)', labelEn: 'Sole Proprietorship', labelHinglish: 'Sole Proprietorship' },
  { id: 'PARTNERSHIP', labelHi: 'पार्टनरशिप फर्म (Partnership)', labelEn: 'Partnership Firm', labelHinglish: 'Partnership Firm' },
  { id: 'LLP', labelHi: 'एल.एल.पी. (LLP)', labelEn: 'Limited Liability Partnership (LLP)', labelHinglish: 'LLP' },
  { id: 'PVT_LTD', labelHi: 'प्राइवेट लिमिटेड कंपनी (Pvt. Ltd.)', labelEn: 'Private Limited (Pvt. Ltd.)', labelHinglish: 'Pvt. Ltd.' },
  { id: 'PUBLIC_LTD', labelHi: 'पब्लिक लिमिटेड कंपनी (Public Ltd.)', labelEn: 'Public Limited Company', labelHinglish: 'Public Ltd.' },
  { id: 'OPC', labelHi: 'वन पर्सन कंपनी (OPC)', labelEn: 'One Person Company (OPC)', labelHinglish: 'One Person Company (OPC)' },
  { id: 'NGO_TRUST_SOCIETY_SEC8', labelHi: 'NGO / ट्रस्ट / सोसाइटी / Sec-8', labelEn: 'NGO / Trust / Society / Sec-8', labelHinglish: 'NGO / Trust / Sec-8' },
  { id: 'GOVT_PSU', labelHi: 'सरकारी विभाग / पीएसयू (Govt / PSU)', labelEn: 'Govt Department / PSU', labelHinglish: 'Govt / PSU' },
];

// TABLE B: 2-Level Industry -> Sub-category Taxonomy
const COMPANY_INDUSTRIES = [
  {
    id: 'construction_infra',
    labelHi: 'निर्माण व इंफ्रा (Construction & Infra)',
    labelEn: 'Construction & Infrastructure',
    canonicalTradeId: 'mason',
    subs: [
      { id: 'ind_civil_building', labelHi: 'भवन निर्माण व A-to-Z सिविल', labelEn: 'Building & Civil Turnkey', canonicalTradeId: 'mason' },
      { id: 'ind_interior_fitout', labelHi: 'इंटीरियर, मॉड्यूलर व फर्नीचर प्रोजेक्ट', labelEn: 'Interior Fit-Out & Modular', canonicalTradeId: 'carpenter' },
      { id: 'ind_road_bridge', labelHi: 'सड़क, बाउंड्री व इंडस्ट्रियल PEB शेड', labelEn: 'Roads, PEB Sheds & Infra', canonicalTradeId: 'welder' },
    ],
  },
  {
    id: 'research_audit',
    labelHi: 'रिसर्च व ऑडिट (TPI / फील्ड सर्वे / मिस्ट्री ऑडिट)',
    labelEn: 'Research & Audit (TPI / Field Survey / Mystery Audit)',
    canonicalTradeId: 'tpi_auditor',
    subs: [
      { id: 'ind_tpi_quality', labelHi: 'थर्ड-पार्टी क्वालिटी ऑडिट व साइट निरीक्षण (TPI)', labelEn: 'Third-Party Quality Audit & TPI', canonicalTradeId: 'tpi_auditor' },
      { id: 'ind_field_survey', labelHi: 'फील्ड सर्वे, सोशल इम्पैक्ट व डेटा कलेक्शन', labelEn: 'Field Survey & Ground Data', canonicalTradeId: 'tpi_auditor' },
      { id: 'ind_mystery_audit', labelHi: 'मिस्ट्री ऑडिट व रिटेल/ब्रांच मूल्यांकन', labelEn: 'Mystery Audit & Store Inspection', canonicalTradeId: 'tpi_auditor' },
    ],
  },
  {
    id: 'event_production',
    labelHi: 'इवेंट व प्रोडक्शन (शादी / कॉर्पोरेट)',
    labelEn: 'Events & Production',
    canonicalTradeId: 'wedding_tent',
    subs: [
      { id: 'ind_wedding_turnkey', labelHi: 'शादी टेंट, पंडाल व संपूर्ण इवेंट मैनेजमेंट', labelEn: 'Wedding & Pandal Turnkey', canonicalTradeId: 'wedding_tent' },
      { id: 'ind_catering_corp', labelHi: 'कैटरिंग व कॉर्पोरेट कॉन्फ्रेंस प्रोडक्शन', labelEn: 'Catering & Corporate Events', canonicalTradeId: 'caterer' },
      { id: 'ind_av_photo', labelHi: 'ड्रोन, स्टेज साउंड, LED वॉल व फोटोग्राफी', labelEn: 'AV Stage, Photo & Drone Coverage', canonicalTradeId: 'wedding_photo' },
    ],
  },
  {
    id: 'industrial_mep',
    labelHi: 'इंडस्ट्रियल व MEP इंजीनियरिंग',
    labelEn: 'Industrial & MEP Services',
    canonicalTradeId: 'electrician',
    subs: [
      { id: 'ind_hvac_chiller', labelHi: 'HVAC, चिलर व कमर्शियल AC प्रोजेक्ट', labelEn: 'HVAC & Commercial Cooling', canonicalTradeId: 'ac_repair' },
      { id: 'ind_ht_electrical', labelHi: 'HT/LT पैनल, ट्रांसफॉर्मर व अर्थिंग', labelEn: 'HT/LT Electrical & Panels', canonicalTradeId: 'electrician' },
      { id: 'ind_fire_plumbing', labelHi: 'फायर हाइड्रेंट व इंडस्ट्रियल पाइपिंग', labelEn: 'Fire Hydrant & Industrial Piping', canonicalTradeId: 'plumber' },
    ],
  },
  {
    id: 'it_digital',
    labelHi: 'IT, CCTV व स्मार्ट ऑटोमेशन',
    labelEn: 'IT, CCTV & Smart Systems',
    canonicalTradeId: 'it_digital',
    subs: [
      { id: 'ind_cctv_access', labelHi: 'CCTV नेटवर्क, बायोमेट्रिक व स्मार्ट लॉक', labelEn: 'CCTV, Biometric & Access Control', canonicalTradeId: 'it_digital' },
      { id: 'ind_smart_home', labelHi: 'होम ऑटोमेशन व ऑफिस नेटवर्किंग', labelEn: 'Smart Automation & LAN Cabling', canonicalTradeId: 'it_digital' },
    ],
  },
  {
    id: 'logistics_fleet',
    labelHi: 'लॉजिस्टिक्स व भारी मशीनरी',
    labelEn: 'Logistics & Heavy Fleet',
    canonicalTradeId: 'labor',
    subs: [
      { id: 'ind_earthmoving', labelHi: 'JCB, पोकलेन, क्रेन व ट्रैक्टर रेंटल', labelEn: 'JCB, Crane & Earthmoving Fleet', canonicalTradeId: 'labor' },
      { id: 'ind_material_freight', labelHi: 'निर्माण सामग्री ट्रांसपोर्ट व लोडिंग', labelEn: 'Building Material Freight & Fleet', canonicalTradeId: 'labor' },
    ],
  },
  {
    id: 'energy_solar',
    labelHi: 'ऊर्जा व सोलर (Solar & EV)',
    labelEn: 'Solar & Clean Energy',
    canonicalTradeId: 'solar',
    subs: [
      { id: 'ind_rooftop_solar', labelHi: 'ऑन-ग्रिड / हाइब्रिड रूफटॉप सोलर EPC', labelEn: 'Rooftop Solar Plant EPC', canonicalTradeId: 'solar' },
      { id: 'ind_ev_charging', labelHi: 'EV चार्जिंग स्टेशन व बैटरी बैकअप', labelEn: 'EV Charging & Inverter Microgrid', canonicalTradeId: 'solar' },
    ],
  },
  {
    id: 'agriculture_infra',
    labelHi: 'कृषि व ग्रामीण इंफ्रा',
    labelEn: 'Agriculture & Rural Infra',
    canonicalTradeId: 'agriculture',
    subs: [
      { id: 'ind_drip_polyhouse', labelHi: 'ड्रिप सिंचाई, पॉलीहाउस व सोलर पंप', labelEn: 'Drip Irrigation & Polyhouse', canonicalTradeId: 'agriculture' },
      { id: 'ind_borewell_land', labelHi: 'बोरवेल, ट्यूबवेल व लैंडस्केप डेवलपमेंट', labelEn: 'Borewell, Fencing & Landscaping', canonicalTradeId: 'gardening' },
    ],
  },
];

// TABLE A: Conditional Mandatory Seller Legal Scale Rules
const SELLER_SCALES = [
  {
    id: 'UNREGISTERED',
    labelHi: 'छोटा लोकल दुकानदार (Unregistered)',
    labelEn: 'Small Local Shop (Unregistered)',
    labelHinglish: 'Chhota Local Dukaandar',
    rules: { aadhaar: 'MANDATORY', pan: 'OPTIONAL', gstin: 'OPTIONAL', regNo: 'NA', regLabelHi: 'लागू नहीं', bank: 'OPTIONAL' },
  },
  {
    id: 'PROPRIETORSHIP_PARTNERSHIP',
    labelHi: 'प्रोप्राइटरशिप / पार्टनरशिप फर्म',
    labelEn: 'Proprietorship / Partnership Firm',
    labelHinglish: 'Proprietorship / Partnership',
    rules: { aadhaar: 'MANDATORY', pan: 'MANDATORY', gstin: 'OPTIONAL', regNo: 'OPTIONAL', regLabelHi: 'Udyam / Gumasta नं. (वैकल्पिक)', bank: 'OPTIONAL' },
  },
  {
    id: 'PVT_LTD_LLP_MANUFACTURER',
    labelHi: 'Pvt. Ltd. / LLP / मैन्युफैक्चरर',
    labelEn: 'Pvt. Ltd. / LLP / Manufacturer',
    labelHinglish: 'Pvt. Ltd. / LLP / Manufacturer',
    rules: { aadhaar: 'OPTIONAL', pan: 'MANDATORY', gstin: 'MANDATORY', regNo: 'MANDATORY', regLabelHi: 'CIN / LLPIN नंबर *', bank: 'MANDATORY' },
  },
  {
    id: 'NGO_TRUST_SOCIETY',
    labelHi: 'NGO / ट्रस्ट / सोसाइटी',
    labelEn: 'NGO / Trust / Society',
    labelHinglish: 'NGO / Trust / Society',
    rules: { aadhaar: 'OPTIONAL', pan: 'MANDATORY', gstin: 'OPTIONAL', regNo: 'MANDATORY', regLabelHi: 'ट्रस्ट डीड / 12A-80G / पंजीयन नं. *', bank: 'MANDATORY' },
  },
];

function getEntityKycRuleForContractor(legalEntityType = 'INDIVIDUAL', roleMode = 'TAKER') {
  // Pure Hirer (GIVER) posts work & hires pros without payout withdrawals — skip forced GSTIN/CIN/Bank friction
  if (roleMode === 'GIVER') {
    switch (legalEntityType) {
      case 'PVT_LTD':
      case 'PUBLIC_LTD':
      case 'OPC':
      case 'LLP':
      case 'NGO_TRUST_SOCIETY_SEC8':
      case 'GOVT_PSU':
        return { aadhaar: 'OPTIONAL', pan: 'MANDATORY', gstin: 'OPTIONAL', regNo: 'OPTIONAL', bank: 'OPTIONAL' };
      case 'SOLE_PROPRIETORSHIP':
      case 'PARTNERSHIP':
      case 'INDIVIDUAL':
      default:
        return { aadhaar: 'MANDATORY', pan: 'OPTIONAL', gstin: 'OPTIONAL', regNo: 'OPTIONAL', bank: 'OPTIONAL' };
    }
  }
  switch (legalEntityType) {
    case 'PVT_LTD':
    case 'PUBLIC_LTD':
    case 'OPC':
    case 'LLP':
      return { aadhaar: 'OPTIONAL', pan: 'MANDATORY', gstin: 'MANDATORY', regNo: 'MANDATORY', bank: 'MANDATORY' };
    case 'NGO_TRUST_SOCIETY_SEC8':
    case 'GOVT_PSU':
      return { aadhaar: 'OPTIONAL', pan: 'MANDATORY', gstin: 'OPTIONAL', regNo: 'MANDATORY', bank: 'MANDATORY' };
    case 'SOLE_PROPRIETORSHIP':
    case 'PARTNERSHIP':
      return { aadhaar: 'MANDATORY', pan: 'MANDATORY', gstin: 'OPTIONAL', regNo: 'OPTIONAL', bank: 'OPTIONAL' };
    case 'INDIVIDUAL':
    default:
      return { aadhaar: 'MANDATORY', pan: 'OPTIONAL', gstin: 'OPTIONAL', regNo: 'NA', bank: 'OPTIONAL' };
  }
}

function getSellerScaleMeta(scaleId = 'UNREGISTERED') {
  return SELLER_SCALES.find((s) => s.id === scaleId) || SELLER_SCALES[0];
}

function validatePartnerKycFields(payload = {}) {
  const errors = {};
  const tier = String(payload.partnerTier || (payload.role === 'VENDOR' ? 'SUPPLIER' : 'SKILLED_WORKER'));
  const cleanAadhaar = String(payload.aadhaarNumber || '').replace(/[\s-]/g, '');
  const cleanPan = String(payload.panNumber || '').trim().toUpperCase();
  const cleanGstin = String(payload.gstin || '').trim().toUpperCase();
  const cleanRegNo = String(payload.registrationNumber || payload.cinNumber || '').trim().toUpperCase();
  const cleanIfsc = String(payload.ifscCode || '').trim().toUpperCase();
  const cleanBank = String(payload.bankAccount || '').replace(/\s+/g, '');
  const cleanConfirmBank = String(payload.confirmBankAccount || '').replace(/\s+/g, '');
  const cleanHolder = String(payload.accountHolderName || '').trim();
  const cleanUpi = String(payload.upiId || '').trim();

  const rules =
    tier === 'SUPPLIER'
      ? getSellerScaleMeta(payload.sellerScale || 'UNREGISTERED').rules
      : tier === 'TURNKEY_CONTRACTOR'
      ? getEntityKycRuleForContractor(payload.legalEntityType || 'INDIVIDUAL', payload.roleMode || 'TAKER')
      : { aadhaar: 'MANDATORY', pan: 'OPTIONAL', gstin: 'OPTIONAL', regNo: 'NA', bank: 'OPTIONAL' };

  if (rules.aadhaar === 'MANDATORY') {
    if (!cleanAadhaar) {
      errors.aadhaarNumber = '12 अंकों का वैध आधार नंबर दर्ज करना अनिवार्य है।';
    } else if (!validateAadhaarVerhoeff(cleanAadhaar)) {
      errors.aadhaarNumber = 'अमान्य आधार नंबर (Verhoeff चेकसम व [2-9] नियम सत्यापन असफल)। कृपया सही आधार डालें।';
    }
  } else if (cleanAadhaar && !validateAadhaarVerhoeff(cleanAadhaar)) {
    errors.aadhaarNumber = 'दिया गया आधार नंबर अमान्य है (Verhoeff चेकसम त्रुटि)।';
  }

  if (rules.pan === 'MANDATORY') {
    if (!cleanPan) {
      errors.panNumber = 'PAN नंबर अनिवार्य है (उदा. ABCDE1234F)।';
    } else if (!validatePan(cleanPan)) {
      errors.panNumber = 'अमान्य PAN प्रारूप। सही प्रारूप: 5 अक्षर + 4 अंक + 1 अक्षर (जैसे ABCDE1234F)।';
    }
  } else if (cleanPan && !validatePan(cleanPan)) {
    errors.panNumber = 'दिया गया वैकल्पिक PAN अमान्य है (उदा. ABCDE1234F)।';
  }

  if (rules.gstin === 'MANDATORY') {
    if (!cleanGstin) {
      errors.gstin = '15-अंकीय वैध GSTIN दर्ज करना अनिवार्य है।';
    } else if (!validateGstin(cleanGstin)) {
      errors.gstin = 'अमान्य GSTIN प्रारूप (15 अक्षर/अंक, उदा. 27AABCU9603R1ZM)।';
    }
  } else if (cleanGstin && !validateGstin(cleanGstin)) {
    errors.gstin = 'दिया गया GSTIN अमान्य है (उदा. 27AABCU9603R1ZM)।';
  }

  if (rules.regNo === 'MANDATORY' && !cleanRegNo) {
    errors.registrationNumber = 'कंपनी / संस्था पंजीयन संख्या (CIN/LLPIN/Trust Deed) अनिवार्य है।';
  } else if (cleanRegNo && (payload.legalEntityType === 'PVT_LTD' || payload.legalEntityType === 'PUBLIC_LTD' || payload.legalEntityType === 'OPC' || payload.legalEntityType === 'LLP' || payload.sellerScale === 'PVT_LTD_LLP_MANUFACTURER') && !validateCinOrLlpin(cleanRegNo)) {
    errors.registrationNumber = 'अमान्य CIN (21 अक्षर, उदा. U12345MH2020PTC123456) या LLPIN (जैसे AAB-1234)।';
  }

  if (rules.bank === 'MANDATORY' && !cleanBank && !cleanUpi) {
    errors.bankAccount = 'कॉर्पोरेट / संस्था का बैंक खाता + IFSC (या UPI) अनिवार्य है।';
  }
  if (rules.bank === 'MANDATORY' && cleanBank && cleanHolder.length < 2) {
    errors.accountHolderName = 'खाताधारक या कंपनी का पूरा नाम दर्ज करें।';
  }
  if (cleanBank && !validateBankAccount(cleanBank)) {
    errors.bankAccount = 'बैंक खाता नंबर 9 से 18 अंकों का होना चाहिए।';
  }
  if (cleanBank && payload.confirmBankAccount !== undefined && cleanBank !== cleanConfirmBank) {
    errors.confirmBankAccount = 'दोनों बैंक खाता नंबर मेल नहीं खा रहे हैं।';
  }
  if ((cleanBank || cleanIfsc) && cleanIfsc && !validateIfsc(cleanIfsc)) {
    errors.ifscCode = 'अमान्य IFSC कोड (उदा. SBIN0001234 — 4 अक्षर, फिर 0, फिर 6 अक्षर/अंक)।';
  } else if (cleanBank && rules.bank === 'MANDATORY' && !cleanIfsc) {
    errors.ifscCode = 'बैंक खाते के साथ 11-अंकीय IFSC कोड अनिवार्य है।';
  }
  if (cleanUpi && !validateUpi(cleanUpi)) {
    errors.upiId = 'अमान्य UPI ID (उदा. name@okaxis या shop@ybl)।';
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    firstError: Object.values(errors)[0] || '',
    rules,
  };
}

module.exports = {
  INDIAN_MOBILE_REGEX,
  PAN_REGEX,
  GSTIN_REGEX,
  CIN_REGEX,
  LLPIN_REGEX,
  IFSC_REGEX,
  UPI_REGEX,
  BANK_AC_REGEX,
  CONTRACTOR_ROLE_MODES,
  LEGAL_ENTITY_TYPES,
  COMPANY_INDUSTRIES,
  SELLER_SCALES,
  validateAadhaarVerhoeff,
  validatePan,
  validateGstin,
  validateCinOrLlpin,
  validateIfsc,
  validateUpi,
  validateBankAccount,
  getEntityKycRuleForContractor,
  getSellerScaleMeta,
  validatePartnerKycFields,
};
