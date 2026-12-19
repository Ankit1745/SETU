export interface Category {
  id: string;
  nameHindi: string;
  nameEng: string;
  group: 'CONSTRUCTION' | 'WEDDING_EVENT' | 'QUICK_REPAIR';
  icon: string;
  color: string;
  applicableRateTypes: string[];
}

export interface MaterialItem {
  id: string;
  customId?: string;
  vendorId?: string; // Links product strictly to its vendor store
  supplierId?: string;
  sku?: string;
  hsnCode?: string;
  listingMode?: 'RETAIL' | 'WHOLESALE' | 'RENTAL' | 'QUOTE_ONLY';
  variants?: string[];
  name: string;
  brand: string;
  category: string;
  supplyCategoryId?: string;
  mrp: number;
  sellingPrice: number;
  quoteOnly?: boolean;
  unit: string;
  packSize?: number;
  minOrderQty?: number;
  bulkOffer: string;
  bulkSlabs?: { minQty: number; maxQty: number; unitPrice: number }[];
  rentalUnit?: '' | 'hour' | 'day' | 'week' | 'month';
  rentalDeposit?: number;
  stockQty?: number;
  reservedQty?: number;
  lowStockThreshold?: number;
  gstPercent?: number;
  deliveryFee?: number;
  storeName: string;
  storeDistance: string;
  city?: string;
  locality?: string;
  inStock: boolean;
  image: string;
}

export interface SupplierProfile {
  id: string;
  customId?: string;
  name: string;
  shopName?: string;
  ownerName?: string;
  businessType?: 'RETAILER' | 'WHOLESALER' | 'MANUFACTURER' | 'DISTRIBUTOR' | 'RENTAL';
  city: string;
  locality: string;
  coverageRadiusKm?: number;
  workingHours?: string;
  gstin?: string;
  deliveryRules?: { baseFee?: number; freeAboveAmount?: number; sameDayCutoffHour?: number; notes?: string };
  verified?: boolean;
  rating?: number;
  reviewsCount?: number;
  supplyCategoryId: string;
  supplyCategoryNameHi?: string;
  supplyCategoryNameEn?: string;
  categoryLabel: string;
  description: string;
  itemNames: string[];
}

export interface PortfolioPhoto {
  id: string;
  title: string;
  imageUrl: string;
  date: string;
  description: string;
}

export interface CustomerReview {
  id: string;
  customerName: string;
  rating: number;
  date: string;
  comment: string;
  workDone: string;
  location: string;
  verifiedWork: boolean;
}

export interface WorkVideo {
  id: string;
  title: string;
  thumbnail: string;
  duration: string;
  date: string;
  type: 'WALKTHROUGH' | 'CUSTOMER_TESTIMONIAL';
  author: string;
  videoUrl: string;
}

export interface TechniqueSpec {
  method: string;           // कारीगर की तकनीक (जैसे "सेंचुरी प्लाई + 1mm माइका पेस्टिंग + हाइड्रॉलिक हिंज")
  standardFormula: string;  // सटीक गणना (जैसे "माप × ₹350 प्रति 8x4 शीट")
  tools: string;            // उपयोग होने वाले टूल्स (जैसे "लेजर लेवलर, सर्कुलर कटर")
  warranty: string;         // काम की गारंटी (जैसे "5 वर्ष अलाइनमेंट वारंटी")
}

export interface Contractor {
  id: string;
  name: string;
  category: string;
  mainCategory?: string;
  subCategory?: string;
  services?: string[];
  subCategories?: string[];
  pinCode?: string;
  quickServiceEnabled?: boolean;
  moderationStatus?: 'APPROVED' | 'PENDING' | 'SUSPENDED';
  partnerTier?: 'SKILLED_WORKER' | 'TURNKEY_CONTRACTOR';
  includesMaterialSupply?: boolean;
  minProjectBudget?: number;
  specialtyHindi: string;
  avatar: string;
  rating: number;
  reviewsCount: number;
  experienceYears: number;
  jobsCompleted: number;
  verified: boolean;
  distance: string;
  etaMinutes: number; // जैसे "15 मिनट में पहुंचेगा" (SETU Express)
  isQuickAvailable: boolean; // क्या अर्जेंट/क्विक मोड में उपलब्ध है
  primaryRateType: string;
  dailyWageRate: number | null;      // कारीगर की अपनी दिहाड़ी (8 घंटे) - null means "भाव पूछें"
  helperRate: number | null;         // हेल्पर की दिहाड़ी - null means "भाव पूछें"
  contractUnitRate: number | null;   // ठेका यूनिट रेट - null means "भाव पूछें"
  unitLabel: string;          // ट्रेड-विशिष्ट यूनिट
  tradeRateSpec?: Record<string, any>; // 15-ट्रेड विशेष रेट स्ट्रक्चर व शर्तें
  techniqueBadge?: string;    // मुख्य तकनीक टैग (जैसे "CNC कटिंग & 1mm मरीन माइका")
  techniqueDetail?: TechniqueSpec; // तकनीक और पारदर्शी रेट फॉर्मूला
  additionalRateCards?: { title: string; rate: string }[];
  bio: string;
  workScope?: string;
  rateRangeHi?: string;
  billingBasisHi?: string;
  daNoteHi?: string;
  supplyIds?: string[];
  city?: string;
  locality?: string;
  serviceRadiusKm?: number;
  workingHours?: string;
  blockedDates?: string[];
  warrantyNote?: string;
  inclusions?: string[];
  companyCapacity?: { teamSize?: number; maxProjectsPerMonth?: number; turnkeyTurnaround?: string };
  rateMatrix?: {
    serviceName: string;
    unitId: string;
    rate: number;
    minCharge?: number;
    overtimeRate?: number;
    travelCharge?: number;
    equipmentCharge?: number;
    helperIncluded?: boolean;
    materialsIncluded?: boolean;
    inclusions?: string;
  }[];
  accountHolderName?: string;
  bankAccount?: string;
  ifscCode?: string;
  upiId?: string;
  userId?: string;
  phone?: string;
  phoneMasked: string;
  available: boolean;
  skills: string[];
  portfolioPhotos: PortfolioPhoto[];
  videos?: WorkVideo[];
  reviews: CustomerReview[];
  recommendedMaterials: MaterialItem[]; // सप्लायर का सामान सीधे कारीगर के साथ लिंक्ड
}

export interface MegaContract {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  icon: string;
  color: string;
  estimatedBudgetRange: string;
  durationEstimate: string;
  description: string;
  includedServices: string[];
  includedMaterials: string[];
  milestones: { step: number; title: string; payoutPercent: number; desc: string }[];
}

export interface QuickServiceItem {
  id: string;
  title: string;
  titleEn?: string;
  titleHg?: string;
  category: string;
  icon: string;
  estimatedTime: string;
  estimatedTimeEn?: string;
  startingPrice: number;
  commonProblems: string[];
  commonProblemsEn?: string[];
  commonProblemsHg?: string[];
}

export interface JobRequest {
  id: string;
  customId?: string;
  contractorId?: string; // Links direct booking specifically to chosen contractor
  contractorName?: string;
  contractorPhone?: string;
  customerId?: string;
  customerPhone?: string;
  category?: string;
  customerName: string;
  workType: string;
  location: string;
  date: string;
  hiringType: string;
  serviceFlow?: 'INSTANT' | 'DAILY' | 'REPAIR' | 'QUOTE_ONLY' | 'TURNKEY' | 'SUPPLY_ONLY';
  budgetOffer: number;
  totalLaborAmount?: number;
  finalMaterialAmount?: number;
  grandTotal?: number;
  escrowAdvanceToken?: number;
  paymentMethod?: 'CASH' | 'ONLINE_ESCROW';
  paymentStatus?: 'PENDING' | 'UNPAID' | 'ADVANCE_PAID' | 'FULLY_PAID' | 'REFUNDED';
  refundStatus?: string;
  rateMissing?: boolean;
  isPriceLocked?: boolean;
  completionOtp?: string;
  quotation?: any;
  revisedQuotation?: any;
  scheduledSlot?: { date?: string; window?: string; inspectionDate?: string; etaText?: string };
  cancellationTerms?: string;
  timeline?: { stage: string; status: string; label: string; note?: string; actorRole?: string; timestamp: string }[];
  milestones?: { id: string; title: string; plannedAmount: number; actualAmount?: number; status: string; note?: string }[];
  progressPhotos?: { id: string; url: string; caption?: string; stage?: string; uploadedByRole?: string; createdAt?: string }[];
  workMeasurementSpec?: any;
  description: string;
  status:
    | 'PENDING'
    | 'REQUESTED'
    | 'QUOTED'
    | 'APPROVED'
    | 'AGREED'
    | 'SCHEDULED'
    | 'ACCEPTED'
    | 'ON_THE_WAY'
    | 'IN_PROGRESS'
    | 'COMPLETION_APPROVAL'
    | 'REJECTED'
    | 'COMPLETED'
    | 'SETTLED'
    | 'DISPUTED'
    | 'CANCELLED';
}

export interface SavedAddress {
  id: string;
  label: string;
  address: string;
  locality: string;
  city: string;
  pincode?: string;
  lat?: number;
  lng?: number;
  isDefault?: boolean;
}

export interface BidItem {
  id: string;
  customId?: string;
  jobPostId: string;
  contractorId: string;
  contractorName: string;
  contractorPhone?: string;
  amount: number;
  unitType: string;
  estimatedDays: number;
  scopeSummary: string;
  inclusions?: string;
  warrantyText?: string;
  materialIncluded?: boolean;
  applicantRole?: string;
  applicantAnswers?: Record<string, string>;
  shortlisted?: boolean;
  questions?: { senderRole: string; senderName: string; text: string; createdAt: string }[];
  status: 'SUBMITTED' | 'SHORTLISTED' | 'ACCEPTED' | 'REJECTED';
  createdAt?: string;
}

export interface JobCustomFormField {
  id: string;
  label: string;
  fieldType: 'TEXT' | 'NUMBER' | 'SELECT';
  required?: boolean;
  options?: string[];
}

export interface JobPostItem {
  id: string;
  customId?: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  title: string;
  category: string;
  subCategory?: string;
  description: string;
  city: string;
  locality?: string;
  budget: number | null;
  postKind?: 'CLIENT_WORK' | 'TURNKEY_HIRING';
  posterRole?: string;
  posterCompany?: string;
  workVolume?: string;
  durationDays?: number | null;
  workersNeeded?: number;
  rateType?: 'FIXED' | 'DAILY' | 'PER_UNIT' | 'MONTHLY';
  rateDisplay?: string;
  projectDomainId?: string;
  requiredSkills?: string[];
  customFormFields?: JobCustomFormField[];
  moderationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminReviewerNotes?: string;
  schedulePreference?: string;
  measurements?: string;
  materialNeeds?: string;
  photos?: string[];
  status: 'OPEN' | 'SHORTLISTED' | 'AWARDED' | 'CLOSED' | 'CANCELLED';
  awardedBidId?: string;
  awardedContractorId?: string;
  linkedBookingId?: string;
  bids?: BidItem[];
  bidsCount?: number;
  createdAt?: string;
}

export interface SupplyCartItem {
  material: MaterialItem;
  qty: number;
}

export interface MarketRateItem {
  id: string;
  title: string;
  titleEn?: string;
  category: 'material' | 'labor';
  price: string;
  unit: string;
  unitEn?: string;
  trend: 'up' | 'down' | 'stable';
  changeText: string;
  changeTextEn?: string;
  verifiedWholesaleMarket: string;
  verifiedWholesaleMarketEn?: string;
}

export const BHOPAL_MARKET_INDEX: MarketRateItem[] = [
  {
    id: 'm1',
    title: 'ISI 53 ग्रेड OPC / PPC सीमेंट',
    titleEn: 'ISI 53 Grade OPC / PPC Cement',
    category: 'material',
    price: '₹365',
    unit: 'प्रति 50kg बोरी',
    unitEn: 'per 50kg bag',
    trend: 'stable',
    changeText: 'स्थिर (पिछले हफ्ते समान)',
    changeTextEn: 'Stable (Same as last week)',
    verifiedWholesaleMarket: 'मुख्य निर्माण सामग्री मंडी',
    verifiedWholesaleMarketEn: 'Main Building Material Mandi',
  },
  {
    id: 'm2',
    title: 'नर्मदा छनी निर्माण रेत',
    titleEn: 'Narmada Washed River Sand',
    category: 'material',
    price: '₹40',
    unit: 'प्रति घन फुट (cft)',
    unitEn: 'per cu.ft (cft)',
    trend: 'up',
    changeText: '+₹2 इस सप्ताह',
    changeTextEn: '+₹2 this week',
    verifiedWholesaleMarket: 'क्षेत्रीय रेत एवं गिट्टी डिपो',
    verifiedWholesaleMarketEn: 'Regional Sand & Aggregate Depot',
  },
  {
    id: 'm3',
    title: 'ISI Fe-550D डक्टाइल TMT सरिया',
    titleEn: 'ISI Fe-550D Ductile TMT Bar',
    category: 'material',
    price: '₹59',
    unit: 'प्रति किलोग्राम (Kg)',
    unitEn: 'per Kilogram (Kg)',
    trend: 'down',
    changeText: '-₹1.5 थोक छूट',
    changeTextEn: '-₹1.5 bulk discount',
    verifiedWholesaleMarket: 'इंडस्ट्रियल स्टील मंडी',
    verifiedWholesaleMarketEn: 'Industrial Steel Mandi',
  },
  {
    id: 'm4',
    title: 'मास्टर राजमिस्त्री दिहाड़ी',
    titleEn: 'Master Mason Daily Wage',
    category: 'labor',
    price: '₹850 - ₹950',
    unit: '8 घंटे शिफ्ट',
    unitEn: '8 hr shift',
    trend: 'stable',
    changeText: 'मानक शहरी दर',
    changeTextEn: 'Standard city rate',
    verifiedWholesaleMarket: 'सिविल लेबर हब',
    verifiedWholesaleMarketEn: 'Civil Labor Hub',
  },
  {
    id: 'm5',
    title: 'मास्टर प्लंबर दिहाड़ी',
    titleEn: 'Master Plumber Daily Wage',
    category: 'labor',
    price: '₹850',
    unit: '8 घंटे शिफ्ट',
    unitEn: '8 hr shift',
    trend: 'stable',
    changeText: 'मानक शहरी दर',
    changeTextEn: 'Standard city rate',
    verifiedWholesaleMarket: 'सैनिटरी व प्लंबिंग हब',
    verifiedWholesaleMarketEn: 'Sanitary & Plumbing Hub',
  },
  {
    id: 'm6',
    title: 'मास्टर कारपेंटर (बढ़ई) दिहाड़ी',
    titleEn: 'Master Carpenter Daily Wage',
    category: 'labor',
    price: '₹950',
    unit: '8 घंटे शिफ्ट',
    unitEn: '8 hr shift',
    trend: 'stable',
    changeText: 'मानक शहरी दर',
    changeTextEn: 'Standard city rate',
    verifiedWholesaleMarket: 'टिम्बर एवं प्लाईवुड मार्केट',
    verifiedWholesaleMarketEn: 'Timber & Plywood Market',
  },
  {
    id: 'm7',
    title: 'विट्रीफाइड टाइल फिटिंग ठेका',
    titleEn: 'Vitrified Tile Fitting Contract',
    category: 'labor',
    price: '₹24',
    unit: 'प्रति वर्ग फुट (Sq.Ft)',
    unitEn: 'per Sq.Ft',
    trend: 'stable',
    changeText: 'रासायनिक एडहेसिव फिटिंग',
    changeTextEn: 'Chemical adhesive fitting',
    verifiedWholesaleMarket: 'फ्लोरिंग एवं स्टोन मार्केट',
    verifiedWholesaleMarketEn: 'Flooring & Stone Market',
  },
  {
    id: 'm8',
    title: '2-कोट पुट्टी + इमल्शन पेंटिंग',
    titleEn: '2-Coat Putty + Emulsion Painting',
    category: 'labor',
    price: '₹16',
    unit: 'प्रति वर्ग फुट (Sq.Ft)',
    unitEn: 'per Sq.Ft',
    trend: 'stable',
    changeText: 'मशीन सैंडिंग सहित',
    changeTextEn: 'Includes machine sanding',
    verifiedWholesaleMarket: 'पेंट एवं हार्डवेयर मार्केट',
    verifiedWholesaleMarketEn: 'Paint & Hardware Market',
  },
];

export const RATE_TYPE_FILTERS = [
  { id: 'ALL', label: 'सभी दरें (All Rates)', labelEn: 'All Rates' },
  { id: 'दिहाड़ी', label: 'केवल दिहाड़ी (Daily Shift)', labelEn: 'Daily Shift Only' },
  { id: 'स्क्वायर फुट', label: 'प्रति वर्ग फुट (Sq.Ft)', labelEn: 'Per Sq.Ft' },
  { id: 'प्रति पॉइंट', label: 'प्रति पॉइंट / फिटिंग', labelEn: 'Per Point / Fitting' },
  { id: 'शीट/रनिंग फुट', label: 'रनिंग फुट / शीट', labelEn: 'Running Ft / Sheet' },
  { id: 'पैकेज ठेका', label: 'पूरा ठेका / पैकेज', labelEn: 'Package Contract' },
];

// 1. CORE SPECIALIST & SERVICE CATEGORIES
export const CATEGORIES: Category[] = [
  { id: 'carpenter', nameHindi: 'बढ़ई एवं कस्टम फर्नीचर विशेषज्ञ', nameEng: 'Carpenter', group: 'CONSTRUCTION', icon: 'hammer', color: '#B45309', applicableRateTypes: ['प्रति वर्ग फुट', 'मटेरियल बिल का %', 'दिहाड़ी', 'रनिंग फुट', 'प्रति पीस'] },
  { id: 'mason', nameHindi: 'सिविल ठेकेदार एवं राजमिस्त्री', nameEng: 'Mason', group: 'CONSTRUCTION', icon: 'wall', color: '#4B5563', applicableRateTypes: ['दिहाड़ी', 'स्क्वायर फुट', 'पूरे काम का ठेका', 'घन मीटर (m³)'] },
  { id: 'painter', nameHindi: 'पेंटर, पुट्टी एवं पॉलिश विशेषज्ञ', nameEng: 'Painter', group: 'CONSTRUCTION', icon: 'format-paint', color: '#7C3AED', applicableRateTypes: ['स्क्वायर फुट', 'दिहाड़ी', 'पूरा ठेका'] },
  { id: 'electrician', nameHindi: 'इलेक्ट्रिकल एवं वायरिंग तकनीशियन', nameEng: 'Electrician', group: 'CONSTRUCTION', icon: 'flash', color: '#EA580C', applicableRateTypes: ['प्रति पॉइंट', 'प्रति फिटिंग/पीस', 'दिहाड़ी', 'मेन केबल/मीटर'] },
  { id: 'plumber', nameHindi: 'प्लंबिंग एवं सैनिटरी विशेषज्ञ', nameEng: 'Plumber', group: 'CONSTRUCTION', icon: 'pipe', color: '#0284C7', applicableRateTypes: ['प्रति फिटिंग', 'प्रति पॉइंट/लाइन', 'पूरा बाथरूम', 'प्रति विजिट', 'दिहाड़ी'] },
  { id: 'tiling', nameHindi: 'टाइल एवं मार्बल फ्लोरिंग विशेषज्ञ', nameEng: 'Tiling', group: 'CONSTRUCTION', icon: 'view-grid', color: '#059669', applicableRateTypes: ['स्क्वायर फुट', 'रनिंग फुट', 'दिहाड़ी'] },
  { id: 'false_ceiling', nameHindi: 'POP एवं जिप्सम फॉल्स सीलिंग विशेषज्ञ', nameEng: 'POP & False Ceiling', group: 'CONSTRUCTION', icon: 'ceiling-light', color: '#0D9488', applicableRateTypes: ['स्क्वायर फुट', 'रनिंग फुट'] },
  { id: 'welder', nameHindi: 'TMT सरिया व स्टील फैब्रिकेशन विशेषज्ञ', nameEng: 'Rebar & Grill Fabricator', group: 'CONSTRUCTION', icon: 'torch', color: '#334155', applicableRateTypes: ['प्रति किलो', 'प्रति टन', 'दिहाड़ी'] },
  { id: 'aluminium_upvc', nameHindi: 'एल्युमिनियम, uPVC एवं ग्लास विशेषज्ञ', nameEng: 'Aluminium & Glass', group: 'CONSTRUCTION', icon: 'window-maximize', color: '#0369A1', applicableRateTypes: ['स्क्वायर फुट', 'वर्ग मीटर'] },
  { id: 'waterproofing', nameHindi: 'वॉटरप्रूफिंग एवं सीपेज विशेषज्ञ', nameEng: 'Waterproofing', group: 'CONSTRUCTION', icon: 'water-check', color: '#0E7490', applicableRateTypes: ['स्क्वायर फुट', 'पूरे काम का कोटेशन'] },
  { id: 'labor', nameHindi: 'अर्थमूवर, ट्रॉली व निर्माण सहायक', nameEng: 'Helper / Excavator / Trolley', group: 'CONSTRUCTION', icon: 'account-hard-hat', color: '#D97706', applicableRateTypes: ['प्रति व्यक्ति-दिन', 'प्रति घंटा (मशीन)', 'प्रति चक्कर (ट्रॉली)'] },

  // Quick Repairs (SETU Express)
  { id: 'ac_repair', nameHindi: 'AC मैकेनिक', nameEng: 'AC Mechanic', group: 'QUICK_REPAIR', icon: 'air-conditioner', color: '#0284C7', applicableRateTypes: ['प्रति AC', 'प्रति सर्विस/विजिट', 'कॉपर पाइप (/ft या /m)'] },
  { id: 'appliance', nameHindi: 'फ्रिज, वाशिंग मशीन रिपेयर', nameEng: 'Appliances', group: 'QUICK_REPAIR', icon: 'washing-machine', color: '#6366F1', applicableRateTypes: ['प्रति विजिट'] },
  { id: 'locksmith', nameHindi: 'ताला-चाबी (Locksmith)', nameEng: 'Locksmith', group: 'QUICK_REPAIR', icon: 'key-variant', color: '#CA8A04', applicableRateTypes: ['प्रति विजिट'] },

  // Wedding & Events
  { id: 'wedding_tent', nameHindi: 'टेंट / डेकोरेटर', nameEng: 'Tent & Decor', group: 'WEDDING_EVENT', icon: 'tent', color: '#E11D48', applicableRateTypes: ['स्क्वायर फुट', 'प्रति नग प्रति दिन', 'पूरा फंक्शन'] },
  { id: 'caterer', nameHindi: 'हलवाई / कैटरर', nameEng: 'Halwai & Caterer', group: 'WEDDING_EVENT', icon: 'silverware-fork-knife', color: '#D97706', applicableRateTypes: ['प्रति प्लेट', 'पूरा फंक्शन'] },
  { id: 'wedding_photo', nameHindi: 'वेडिंग फोटोग्राफर / DJ', nameEng: 'Photographer', group: 'WEDDING_EVENT', icon: 'camera', color: '#9333EA', applicableRateTypes: ['प्रति फंक्शन', 'पूरा पैकेज'] },
  { id: 'wedding_makeup', nameHindi: 'ब्राइडल मेकअप आर्टिस्ट', nameEng: 'Makeup Artist', group: 'WEDDING_EVENT', icon: 'face-woman-shimmer', color: '#DB2777', applicableRateTypes: ['प्रति फंक्शन', 'पूरा पैकेज'] },
  { id: 'band', nameHindi: 'शादी बैंड & घोड़ी बग्गी', nameEng: 'Wedding Band', group: 'WEDDING_EVENT', icon: 'trumpet', color: '#C026D3', applicableRateTypes: ['पैकेज ठेका'] },
];

// 2. QUICK REPAIR & INSPECTION SERVICES (Synced with 22 Main Service Categories)
export const QUICK_SERVICES: QuickServiceItem[] = [
  {
    id: 'qs1',
    title: 'नल लीकेज / पाइप ब्लॉक',
    titleEn: 'Tap Leak / Pipe Blockage',
    titleHg: 'Nal Leak / Pipe Block',
    category: 'plumber',
    icon: 'water-pump',
    estimatedTime: '15-20 मिनट',
    estimatedTimeEn: '15-20 mins',
    startingPrice: 199,
    commonProblems: ['नल टपक रहा है', 'पाइप लाइन लीक', 'बेसिन जाम है', 'टैंक ओवरफ्लो'],
    commonProblemsEn: ['Dripping tap', 'Pipe leak', 'Blocked basin', 'Tank overflow'],
    commonProblemsHg: ['Nal tapak raha hai', 'Pipe leak hai', 'Basin jam hai', 'Tank overflow'],
  },
  {
    id: 'qs2',
    title: 'बिजली फॉल्ट / MCB ट्रिप',
    titleEn: 'Power Fault / MCB Trip',
    titleHg: 'Bijli Fault / MCB Trip',
    category: 'electrician',
    icon: 'flash-alert',
    estimatedTime: '15-25 मिनट',
    estimatedTimeEn: '15-25 mins',
    startingPrice: 199,
    commonProblems: ['बिजली चली गई/शॉर्ट सर्किट', 'MCB बार-बार गिर रही है', 'स्विच जल गया', 'इन्वर्टर बीप कर रहा है'],
    commonProblemsEn: ['Power outage / short circuit', 'MCB tripping repeatedly', 'Burnt switch / socket', 'Inverter beeping'],
    commonProblemsHg: ['Bijli chali gayi / short circuit', 'MCB bar-bar gir rahi hai', 'Switch jal gaya', 'Inverter beep kar raha hai'],
  },
  {
    id: 'qs3',
    title: 'AC कूलिंग बंद / गैस लीकेज',
    titleEn: 'AC Not Cooling / Gas Leak',
    titleHg: 'AC Cooling Issue / Gas Refill',
    category: 'ac_repair',
    icon: 'snowflake-alert',
    estimatedTime: '20-30 मिनट',
    estimatedTimeEn: '20-30 mins',
    startingPrice: 349,
    commonProblems: ['ठंडी हवा नहीं आ रही', 'AC से पानी टपक रहा है', 'गैस चार्जिंग', 'पॉवर ऑन नहीं हो रही'],
    commonProblemsEn: ['No cooling', 'AC water dripping', 'Gas refill needed', 'Not powering on'],
    commonProblemsHg: ['Thandi hawa nahi aa rahi', 'AC se paani tapak raha hai', 'Gas refill', 'Power on nahi ho raha'],
  },
  {
    id: 'qs4',
    title: 'दरवाजा लॉक / कारपेंटर रिपेयर',
    titleEn: 'Door Lock / Carpenter Repair',
    titleHg: 'Door Lock / Carpenter Repair',
    category: 'carpenter',
    icon: 'door-closed-lock',
    estimatedTime: '15-25 मिनट',
    estimatedTimeEn: '15-25 mins',
    startingPrice: 249,
    commonProblems: ['ताला / कुंडी जाम है', 'दरवाजा / कब्जा ढीला है', 'अलमारी हैंडल टूट गया'],
    commonProblemsEn: ['Jammed lock / latch', 'Loose door / hinge', 'Broken cupboard handle'],
    commonProblemsHg: ['Lock / kundi jam hai', 'Darwaza / hinge dheela hai', 'Almari handle toot gaya'],
  },
  {
    id: 'qs5',
    title: 'पेंटिंग / पुट्टी टच-अप',
    titleEn: 'Painting / Putty Touch-Up',
    titleHg: 'Painting / Putty Touch-Up',
    category: 'painter',
    icon: 'format-paint',
    estimatedTime: '30 मिनट विज़िट',
    estimatedTimeEn: '30 min visit',
    startingPrice: 199,
    commonProblems: ['दीवार पेंट व पुट्टी जांच', 'कमरे का कोटेशन नाप', 'पॉलिश टच-अप'],
    commonProblemsEn: ['Wall paint & putty check', 'Room quote measurement', 'Wood polish touch-up'],
    commonProblemsHg: ['Deewar paint & putty check', 'Room quote naap', 'Polish touch-up'],
  },
  {
    id: 'qs6',
    title: 'राजमिस्त्री / टाइल रिपेयर',
    titleEn: 'Mason / Tile Repair',
    titleHg: 'Mistri / Tile Repair',
    category: 'mason',
    icon: 'wall',
    estimatedTime: '30 मिनट विज़िट',
    estimatedTimeEn: '30 min visit',
    startingPrice: 199,
    commonProblems: ['टाइल उखड़ गई है', 'प्लास्टर झड़ रहा है', 'दीवार क्रैक / मरम्मत'],
    commonProblemsEn: ['Loose / broken tile', 'Peeling plaster', 'Wall crack repair'],
    commonProblemsHg: ['Tile ukhad gayi hai', 'Plaster jhad raha hai', 'Deewar crack repair'],
  },
  {
    id: 'qs7',
    title: 'सीलन / छत वॉटरप्रूफिंग',
    titleEn: 'Dampness / Roof Waterproofing',
    titleHg: 'Seelan / Roof Waterproofing',
    category: 'waterproofing',
    icon: 'water-check',
    estimatedTime: '30 मिनट विज़िट',
    estimatedTimeEn: '30 min visit',
    startingPrice: 199,
    commonProblems: ['बाथरूम या छत से सीलन', 'पानी टंकी लीकेज', 'डॉ. फिक्सिट कोटिंग जांच'],
    commonProblemsEn: ['Bathroom / roof seepage', 'Water tank leakage', 'Waterproof coating check'],
    commonProblemsHg: ['Bathroom / chhat se seelan', 'Water tank leak', 'Coating inspection'],
  },
  {
    id: 'qs8',
    title: 'वेल्डिंग / गेट व ग्रिल रिपेयर',
    titleEn: 'Welding / Gate & Grill Repair',
    titleHg: 'Welding / Gate & Grill Repair',
    category: 'welder',
    icon: 'tools',
    estimatedTime: '25-30 मिनट',
    estimatedTimeEn: '25-30 mins',
    startingPrice: 249,
    commonProblems: ['लोहे का गेट टूट गया', 'खिड़की ग्रिल वेल्डिंग', 'शटर रिपेयर'],
    commonProblemsEn: ['Broken iron gate', 'Window grill welding', 'Shutter repair'],
    commonProblemsHg: ['Iron gate toot gaya', 'Window grill welding', 'Shutter repair'],
  },
];

// 3. MEGA CONTRACTS (Zero to End House Construction & All-in-One Wedding)
export const MEGA_PROJECTS: MegaContract[] = [
  {
    id: 'mega_house',
    title: '🏠 "नींव से छत तक" संपूर्ण मकान निर्माण',
    subtitle: 'Zero to End Turnkey Construction Contract',
    tag: 'मेगा हाउस कॉन्ट्रैक्ट',
    icon: 'home-city',
    color: '#1E3A8A',
    estimatedBudgetRange: '₹1,450 - ₹1,850 प्रति sq.ft (लेबर + मटीरियल)',
    durationEstimate: '4 से 6 महीने',
    description:
      'आर्किटेक्ट नक्शा, नींव खुदाई, सरिया-सीमेंट चिनाई, आरसीसी छत, प्लंबिंग, कंसील्ड वायरिंग, पुट्टी-पेंट और टाइल्स फिटिंग — संपूर्ण काम एक ही वेरीफाइड सुपरवाइजर टीम द्वारा।',
    includedServices: [
      'राजमिस्त्री & लेबर टीम (नींव से छत तक)',
      'प्लंबर (सैनिटरी & पाइपलाइन फिटिंग)',
      'इलेक्ट्रीशियन (कंसील्ड वायरिंग & MCB)',
      'पेंटर (पुट्टी, प्राइमर & 2 कोट पेंट)',
      'टाइल्स & मार्बल कारीगर',
    ],
    includedMaterials: [
      'ISI मानक 53 ग्रेड OPC / PPC सीमेंट',
      'ISI प्रमाणित Fe-550D डक्टाइल TMT सरिया',
      'अव्वल प्रथम श्रेणी लाल ईंट व छनी नदी रेत',
      'FR-LSH कॉपर केबल एवं मानक CPVC पाइप्स',
    ],
    milestones: [
      { step: 1, title: 'नींव & प्लिंथ बीम', payoutPercent: 15, desc: 'खुदाई, फाउंडेशन कंक्रीट और प्लिंथ बीम पूर्ण' },
      { step: 2, title: 'ग्राउंड फ्लोर चिनाई & लिंटेल', payoutPercent: 20, desc: 'दीवारें और लिंटेल लेवल तक चिनाई' },
      { step: 3, title: 'RCC छत ढलाई (Slab Casting)', payoutPercent: 25, desc: 'सरिया जाल, कंक्रीट ढलाई और 14 दिन तराई' },
      { step: 4, title: 'कंसील्ड प्लंबिंग & वायरिंग', payoutPercent: 15, desc: 'अंडरग्राउंड पाइप और बिजली झिरी कटिंग' },
      { step: 5, title: 'प्लास्टर & टाइल्स/मार्बल', payoutPercent: 15, desc: 'आंतरिक/बाहरी प्लास्टर और फ्लोरिंग' },
      { step: 6, title: 'पुट्टी, पेंटिंग & फाइनल पजेशन', payoutPercent: 10, desc: 'फाइनल टचअप और चाबी हैंडओवर' },
    ],
  },
  {
    id: 'mega_wedding',
    title: '💍 "शुभ विवाह" ऑल-इन-वन मेगा पैकेज',
    subtitle: 'Complete 360° Wedding Turnkey Management',
    tag: 'मेगा वेडिंग कॉन्ट्रैक्ट',
    icon: 'heart-multiple',
    color: '#9D174D',
    estimatedBudgetRange: '₹2,50,000 - ₹8,50,000 (मेहमानों की संख्या अनुसार)',
    durationEstimate: '2 से 3 दिन का भव्य आयोजन',
    description:
      'वाटरप्रूफ जर्मन हैंगर टेंट, जयमाला स्टेज डेकोरेशन, हलवाई & 500+ लोगों की कैटरिंग लेबर, सिनेमैटिक वेडिंग फोटोग्राफी, ब्राइडल मेकअप, साउंड & डीजे — एक ही सुरक्षित कॉन्ट्रैक्ट पर।',
    includedServices: [
      'भव्य टेंट, मंडप & जयमाला स्टेज डेकोरेशन',
      'हलवाई वेटर कैटरिंग स्टाफ (25+ टीम)',
      'सिनेमैटिक फोटोग्राफर + ड्रोन वीडियोग्राफी',
      'प्रोफेशनल ब्राइडल HD मेकअप आर्टिस्ट',
      'डीजे, लेजर लाइटिंग & शादी शहनाई बैंड',
    ],
    includedMaterials: [
      'वाटरप्रूफ जर्मन हैंगर फैब्रिक & कार्पेट',
      'ताजे ऑर्किड & गुलाब फूलों का डेकोर',
      'हाई-पावर 10,000W ऑडियो साउंड सेटअप',
      'गोल्डन थीम डिनर क्रॉकरी & बुफे काउंटर्स',
    ],
    milestones: [
      { step: 1, title: 'बुकिंग टोकन & थीम फाइनल', payoutPercent: 20, desc: 'तारीख लॉक और स्टेज/मेन्यू डिजाइन अप्रूव' },
      { step: 2, title: 'टेंट ढांचा & लाइटिंग सेटअप', payoutPercent: 30, desc: 'कार्यक्रम से 1 दिन पहले स्थल तैयार' },
      { step: 3, title: 'मंडप, स्टेज & फूड प्रिपरेशन', payoutPercent: 30, desc: 'विवाह के दिन मुख्य तैयारी पूर्ण' },
      { step: 4, title: 'सफल विदाई & फाइनल सेटलमेंट', payoutPercent: 20, desc: 'सभी सेवाओं के सत्यापन के बाद रिलीज' },
    ],
  },
];

// 4. REAL VERIFIED CONTRACTORS & VENDORS (Loaded dynamically from server DB; zero hardcoded fake accounts)
export const INITIAL_CONTRACTORS: Contractor[] = [];

export const INITIAL_MATERIALS: MaterialItem[] = [];

export const INITIAL_JOB_REQUESTS: JobRequest[] = [];
