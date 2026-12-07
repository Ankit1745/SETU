export type Language = 'hi' | 'en' | 'hinglish';

const HINGLISH_PHRASE_MAP: [RegExp, string][] = [
  [/लेबर/g, 'Labour'],
  [/मटेरियल/g, 'Material'],
  [/बिना माल/g, 'Only Labour'],
  [/कच्चा माल/g, 'Raw Material'],
  [/केवल/g, 'Only'],
  [/सहित/g, 'With'],
  [/सामान्य/g, 'Standard'],
  [/कम से कम/g, 'Minimum'],
  [/कम/g, 'Kam'],
  [/काम/g, 'Kaam'],
  [/प्रोफ़ाइल|प्रोफाइल/g, 'Profile'],
  [/बजट/g, 'Budget'],
  [/रुपये|रुपए/g, 'Rupees'],
  [/दिन/g, 'Din'],
  [/घंटे/g, 'Hours'],
  [/दूरी/g, 'Distance'],
  [/फोटो/g, 'Photo'],
  [/वीडियो/g, 'Video'],
  [/रेट/g, 'Rate'],
  [/दुकान/g, 'Shop'],
  [/भोपाल/g, 'Bhopal'],
  [/इंदौर/g, 'Indore'],
  [/जयपुर/g, 'Jaipur'],
  [/लखनऊ/g, 'Lucknow'],
  [/दिल्ली/g, 'Delhi'],
  [/मुंबई/g, 'Mumbai'],
  [/एमपी नगर/g, 'MP Nagar'],
  [/कोलार रोड/g, 'Kolar Road'],
  [/अरेरा कॉलोनी/g, 'Arera Colony'],
  [/गोविंदपुरा/g, 'Govindpura'],
  [/होशंगाबाद रोड/g, 'Hoshangabad Road'],
  [/शाहपुरा/g, 'Shahpura'],
  [/सीमेंट/g, 'Cement'],
  [/गिट्टी/g, 'Gitti'],
  [/चिनाई/g, 'Chinai'],
  [/रेत/g, 'Ret'],
  [/सरिया/g, 'Sariya'],
  [/ईंट/g, 'Eent'],
  [/बढ़ई/g, 'Badhai'],
  [/मिस्त्री/g, 'Mistri'],
  [/राजमिस्त्री/g, 'Rajmistri'],
  [/प्लंबर/g, 'Plumber'],
  [/इलेक्ट्रीशियन/g, 'Electrician'],
  [/बिजली/g, 'Bijli'],
  [/पेंटर/g, 'Painter'],
  [/टाइल/g, 'Tile'],
  [/मार्बल/g, 'Marble'],
  [/कारीगर/g, 'Karigar'],
  [/ठेकेदार/g, 'Thekedar'],
  [/सप्लायर/g, 'Supplier'],
  [/सामग्री/g, 'Samagri'],
  [/दिहाड़ी/g, 'Dihadi'],
  [/ठेका/g, 'Theka'],
  [/सत्यापित/g, 'Verified'],
  [/उपलब्ध/g, 'Available'],
  [/भाव पूछें/g, 'Ask Rate'],
  [/प्रति वर्ग फुट/g, 'per Sq.Ft'],
  [/प्रति/g, 'per'],
  [/और/g, 'aur'],
  [/एवं/g, '&'],
  [/व/g, '&'],
  [/का/g, 'ka'],
  [/की/g, 'ki'],
  [/के/g, 'ke'],
  [/में/g, 'me'],
  [/से/g, 'se'],
  [/तक/g, 'tak'],
];

const DEVANAGARI_CHAR_MAP: Record<string, string> = {
  अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h',
  क़: 'q', ख़: 'kh', ग़: 'g', ज़: 'z', ड़: 'd', ढ़: 'dh', फ़: 'f',
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': '', '़': '', '।': '.',
};

export function hasDevanagari(text = ''): boolean {
  return /[\u0900-\u097F]/.test(String(text));
}

export function transliterateDevanagariToHinglish(input = ''): string {
  let out = String(input || '');
  if (!hasDevanagari(out)) return out;
  for (const [rx, rep] of HINGLISH_PHRASE_MAP) {
    out = out.replace(rx, rep);
  }
  if (!hasDevanagari(out)) return out.replace(/\s+/g, ' ').trim();
  let res = '';
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (DEVANAGARI_CHAR_MAP[ch] !== undefined) {
      res += DEVANAGARI_CHAR_MAP[ch];
    } else if (/[\u0900-\u097F]/.test(ch)) {
      res += '';
    } else {
      res += ch;
    }
  }
  return res.replace(/\s+/g, ' ').trim();
}

export function pickLang(
  language: Language,
  hi: string,
  en: string,
  hinglish?: string
): string {
  if (language === 'hi') return hi;
  if (language === 'en') {
    return hasDevanagari(en) ? transliterateDevanagariToHinglish(en) : en;
  }
  if (hinglish && !hasDevanagari(hinglish)) return hinglish;
  if (hinglish) return transliterateDevanagariToHinglish(hinglish);
  return hasDevanagari(en) ? transliterateDevanagariToHinglish(en) : en;
}

export const TRANSLATIONS = {
  hi: {
    appName: 'SETU',
    tagline: 'कारीगर • सामग्री • ठेका (भोपाल)',
    workWithUs: 'पार्टनर बनें',
    quickSos: 'SETU Quick',
    searchPlaceholder: 'प्लंबर, बढ़ई, पेंटर, AC सर्विस, शादी टेंट खोजें...',
    pointsLabel: 'रिवॉर्ड सिक्के',
    loginRegister: 'लॉगिन / रजिस्टर',

    needTitle: 'आज आपको क्या सेवा चाहिए?',
    needSub: 'अपनी जरूरत चुनें, हम सही कारीगर और दुकान दिखाएंगे',
    needAll: 'सभी सेवाएं',
    needQuick: 'क्विक रिपेयर',
    needQuickSub: '15-30 मिनट में',
    needConstruction: 'घर निर्माण',
    needConstructionSub: 'मिस्त्री, बढ़ई, पेंटर',
    needWedding: 'शादी & इवेंट्स',
    needWeddingSub: 'टेंट, हलवाई, DJ',
    needMaterials: 'सामग्री कॉम्बो',
    needMaterialsSub: 'सीमेंट, प्लाई, सेनेटरी',

    allRates: 'सभी दरें',
    dailyRate: 'दिहाड़ी (Shift)',
    contractRate: 'ठेका (Sq.ft/Unit)',
    quickAvailable: 'अभी उपलब्ध',

    aiHeroLive: 'LIVE AI उस्ताद वीडियो कॉल',
    aiHeroFree: '100% फ्री परामर्श',
    aiHeroTitle: 'कैमरे पर समस्या दिखाएं, AI उस्ताद लाइव रेट व सामान बताएगा!',
    aiHeroSub: 'नल टपकना, सीलन, या AI 3D स्टूडियो • तुरंत समाधान व भोपाल मानक रेट',
    aiScanBtn: '3D वीडियो स्टूडियो खोलें',
    ai3dStudioBtn: 'AI 3D वीडियो स्टूडियो',
    aiDoctorTitle: 'AI उस्ताद',
    aiDoctorSub: 'लाइव वीडियो समाधान',

    nearbyTitle: 'आपके पास सत्यापित कुशल कारीगर',
    nearbySub: 'सत्यापित आधार KYC • असली काम की फोटो • 100% एस्क्रो सुरक्षा',
    verifiedBadge: 'सत्यापित',
    reviewsText: 'समीक्षाएं',
    awayText: 'दूर',
    etaText: 'पहुंच समय',
    dailyWage: 'दिहाड़ी दर',
    contractWage: 'ठेका दर',
    photosCount: 'काम की फोटो',
    viewDetails: 'विस्तार से देखें',
    hireNow: 'बुक करें',
    safeCall: 'कॉल करें',
    comboMaterialBadge: 'सामग्री कॉम्बो उपलब्ध',

    megaTitle: 'ऑल-इन-वन मेगा कॉन्ट्रैक्ट्स',
    megaSub: 'शून्य से अंत तक संपूर्ण ठेका • सुरक्षित 6 माइलस्टोन्स',
    viewMilestones: 'प्लान व माइलस्टोन्स',

    aiTitle: 'SETU AI बजट कैलकुलेटर',
    aiSub: 'कमरे का साइज डालें, कारीगर व सामग्री का सटीक बजट जानें',
    aiAction: 'बजट निकालें',

    navExplore: 'होम',
    navQuick: 'क्विक 15m',
    navEstimator: 'SETU AI',
    navBookings: 'मेरी बुकिंग्स',
    navPartner: 'पार्टनर हब',
    navProfile: 'खाता',

    backToCustomer: 'वापस ग्राहक शॉपिंग ऐप पर जाएँ',
    contractorPortal: 'कारीगर पोर्टल (Pro Dashboard)',
    vendorPortal: 'दुकानदार पोर्टल (Store Hub)',
    adminPortal: 'एडमिन कंट्रोल हब (Admin Desk)',

    partnerRegTitle: 'SETU पार्टनर नेटवर्क',
    partnerRegSub: 'अपने कौशल या सामग्री स्टोर को ऑनलाइन SETU से जोड़ें',
    partnerContractor: 'कुशल कारीगर / ठेकेदार बनें',
    partnerVendor: 'मटेरियल सप्लायर बनें',

    onlineStatus: 'ऑनलाइन • तुरंत उपलब्ध',
    offlineStatus: 'व्यस्त • नए ऑर्डर बंद',

    welcomeTitle: 'SETU में आपका स्वागत है',
    welcomeSub: 'कारीगर • सामग्री • ठेका (भोपाल)',
    welcomeDesc: '15 मिनट में सत्यापित कारीगर, उचित दरें और लाइव AI समस्या समाधान।',
    customerLogin: 'ग्राहक लॉगिन (Customer)',
    contractorLogin: 'कारीगर लॉगिन (Karigar)',
    vendorLogin: 'दुकानदार लॉगिन (Store Owner)',
    adminLogin: 'एडमिन लॉगिन (Admin)',
    enterMobile: 'अपना 10-अंकीय मोबाइल नंबर दर्ज करें',
    getOtp: 'OTP प्राप्त करें',
    verifyOtp: 'सत्यापित करें व आगे बढ़ें',
    browseAsGuest: 'अतिथि के रूप में देखें (Guest)',
  },

  en: {
    appName: 'SETU',
    tagline: 'Pros • Materials • Turnkey (Bhopal)',
    workWithUs: 'Become a Partner',
    quickSos: 'SETU Quick',
    searchPlaceholder: 'Search plumber, carpenter, painter, electrician, tent...',
    pointsLabel: 'Reward Coins',
    loginRegister: 'Login / Register',

    needTitle: 'What service do you need today?',
    needSub: 'Select your requirement to discover verified pros and hardware stores',
    needAll: 'All Services',
    needQuick: 'Quick Repair',
    needQuickSub: 'Within 15-30 mins',
    needConstruction: 'Home & Build',
    needConstructionSub: 'Mason, Carpenter, Painter',
    needWedding: 'Wedding & Events',
    needWeddingSub: 'Tent, Caterer, DJ, Lights',
    needMaterials: 'Materials Combo',
    needMaterialsSub: 'Cement, Plywood, Sanitary',

    allRates: 'All Rates',
    dailyRate: 'Daily Shift',
    contractRate: 'Turnkey (Sq.ft)',
    quickAvailable: 'Available Now',

    aiHeroLive: 'SETU AI 3D VIDEO STUDIO',
    aiHeroFree: '100% Free Forever',
    aiHeroTitle: 'Generate 3D Home & Interior Timelapse Videos + Smart BOQ at ₹0!',
    aiHeroSub: 'Live 3D assembly, Hindi/English voiceover, Day/Night lighting & 9:16 Reels export',
    aiScanBtn: 'Open 3D Video Studio',
    ai3dStudioBtn: 'AI 3D Video Studio',
    aiDoctorTitle: 'SETU AI',
    aiDoctorSub: '3D Video & Estimator',

    nearbyTitle: 'Top Verified Pros Near You',
    nearbySub: 'Aadhaar Verified • Portfolio Photos • 100% Escrow Protection',
    verifiedBadge: 'Verified',
    reviewsText: 'Reviews',
    awayText: 'away',
    etaText: 'Arrival ETA',
    dailyWage: 'Daily Wage',
    contractWage: 'Contract Rate',
    photosCount: 'Work Photos',
    viewDetails: 'View Profile',
    hireNow: 'Book Now',
    safeCall: 'Call Pro',
    comboMaterialBadge: 'Material Combo Included',

    megaTitle: 'Turnkey Mega Contracts',
    megaSub: 'End-to-End complete project delivery with 6 Escrow milestones',
    viewMilestones: 'View Plan & Milestones',

    aiTitle: 'SETU AI Cost Estimator',
    aiSub: 'Enter room dimensions for instant labor & material estimates',
    aiAction: 'Calculate Budget',

    navExplore: 'Home',
    navQuick: 'Quick 15m',
    navEstimator: 'SETU AI',
    navBookings: 'Bookings',
    navPartner: 'Partner Hub',
    navProfile: 'Account',

    backToCustomer: 'Back to Customer Marketplace',
    contractorPortal: 'Contractor Portal (Pro Dashboard)',
    vendorPortal: 'Vendor Portal (Store Hub)',
    adminPortal: 'Super Admin Hub (Admin Desk)',

    partnerRegTitle: 'SETU Partner Network',
    partnerRegSub: 'Take your skilled trade or material store online with SETU',
    partnerContractor: 'Join as Skilled Contractor / Pro',
    partnerVendor: 'Join as Material Supplier / Store',

    onlineStatus: 'Online • Available for dispatch',
    offlineStatus: 'Busy • Orders paused',

    welcomeTitle: 'Welcome to SETU',
    welcomeSub: 'Pros • Materials • Turnkey (Bhopal)',
    welcomeDesc: 'Verified artisans, transparent city rates, and free AI 3D planning.',
    customerLogin: 'Customer',
    contractorLogin: 'Karigar',
    vendorLogin: 'Store',
    adminLogin: 'Admin Login',
    enterMobile: 'Enter your 10-digit mobile number',
    getOtp: 'Get OTP',
    verifyOtp: 'Verify & Continue',
    browseAsGuest: 'Explore as Guest',
  },

  hinglish: {
    appName: 'SETU',
    tagline: 'Karigar • Material • Theka (Bhopal)',
    workWithUs: 'Partner Banein',
    quickSos: 'SETU Quick',
    searchPlaceholder: 'Plumber, Carpenter, Painter, AC Service, Tent dhoondho...',
    pointsLabel: 'Reward Coins',
    loginRegister: 'Login / Register',

    needTitle: 'Aaj aapko kaunsi service chahiye?',
    needSub: 'Apni requirement chuno, hum best karigar aur shop dikhayenge',
    needAll: 'Sabhi Services',
    needQuick: 'Quick Repair',
    needQuickSub: '15-30 min me',
    needConstruction: 'Ghar Nirman',
    needConstructionSub: 'Mistri, Badhai, Painter',
    needWedding: 'Shaadi & Events',
    needWeddingSub: 'Tent, Halwai, DJ, Lights',
    needMaterials: 'Material Combo',
    needMaterialsSub: 'Cement, Ply, Sanitary',

    allRates: 'Sabhi Rates',
    dailyRate: 'Dihadi (Daily Shift)',
    contractRate: 'Theka (Sq.ft/Unit)',
    quickAvailable: 'Abhi Available',

    aiHeroLive: 'SETU AI 3D VIDEO STUDIO',
    aiHeroFree: '100% Free Forever',
    aiHeroTitle: 'Apne ghar ya room ka 3D timelapse video aur budget banayein bilkul free!',
    aiHeroSub: 'Live 3D assembly, Hindi/English voiceover, Day/Night light & 9:16 Reels export',
    aiScanBtn: '3D Video Studio Kholein',
    ai3dStudioBtn: 'AI 3D Video Studio',
    aiDoctorTitle: 'SETU AI',
    aiDoctorSub: '3D Video & Estimator',

    nearbyTitle: 'Aapke Paas Verified Skilled Karigar',
    nearbySub: 'Aadhaar Verified KYC • Asli Kaam Photos • 100% Escrow Guarantee',
    verifiedBadge: 'Verified',
    reviewsText: 'Reviews',
    awayText: 'door',
    etaText: 'Aane ka time',
    dailyWage: 'Dihadi Rate',
    contractWage: 'Theka Rate',
    photosCount: 'Kaam Photos',
    viewDetails: 'Profile Dekhein',
    hireNow: 'Book Karein',
    safeCall: 'Call Karein',
    comboMaterialBadge: 'Material Combo Included',

    megaTitle: 'All-in-One Mega Theka',
    megaSub: 'Zero se end tak complete theka • Safe 6 Escrow milestones',
    viewMilestones: 'Plan & Milestones Dekhein',

    aiTitle: 'SETU AI Budget Calculator',
    aiSub: 'Kamre ka size daalo, karigar aur material ka exact budget jaano',
    aiAction: 'Budget Nikalein',

    navExplore: 'Home',
    navQuick: 'Quick 15m',
    navEstimator: 'SETU AI',
    navBookings: 'Bookings',
    navPartner: 'Partner Hub',
    navProfile: 'Account',

    backToCustomer: 'Wapas Customer App par jayein',
    contractorPortal: 'Karigar Portal (Pro Dashboard)',
    vendorPortal: 'Dukandar Portal (Store Hub)',
    adminPortal: 'Super Admin Hub (Admin Desk)',

    partnerRegTitle: 'SETU Partner Network',
    partnerRegSub: 'SETU ke saath apna kaam aur dukaan online badhayein',
    partnerContractor: 'Skilled Karigar / Contractor banein',
    partnerVendor: 'Material Supplier / Shop banein',

    onlineStatus: 'Online • Turant Available',
    offlineStatus: 'Busy • Naye Orders Paused',

    welcomeTitle: 'SETU me Aapka Swagat Hai',
    welcomeSub: 'Karigar • Material • Theka (Bhopal)',
    welcomeDesc: 'Verified karigar, standard rates aur free AI 3D planning.',
    customerLogin: 'Customer',
    contractorLogin: 'Karigar',
    vendorLogin: 'Store',
    adminLogin: 'Admin Login',
    enterMobile: 'Apna 10-digit mobile number enter karein',
    getOtp: 'OTP Paayein',
    verifyOtp: 'Verify karke Aage Badhein',
    browseAsGuest: 'Guest banke dekhein',
  },
};
