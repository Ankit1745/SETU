const mongoose = require('mongoose');
const { VALID_CONTRACTOR_CATEGORIES } = require('../tradeRateRules');

const PortfolioPhotoSchema = new mongoose.Schema({
  id: String,
  title: String,
  imageUrl: String,
  date: String,
  description: String,
});

const ReviewSchema = new mongoose.Schema({
  id: String,
  customerName: String,
  rating: { type: Number, required: true },
  date: String,
  comment: String,
  workDone: String,
  location: String,
  verifiedWork: { type: Boolean, default: true },
});

const WorkVideoSchema = new mongoose.Schema({
  id: String,
  title: String,
  thumbnail: String,
  duration: String,
  date: String,
  type: { type: String, enum: ['WALKTHROUGH', 'CUSTOMER_TESTIMONIAL'], default: 'WALKTHROUGH' },
  author: String,
  videoUrl: String,
});

const RecommendedMaterialSchema = new mongoose.Schema({
  id: String,
  name: String,
  brand: String,
  category: String,
  mrp: Number,
  sellingPrice: Number,
  unit: String,
  bulkOffer: String,
  storeName: String,
  storeDistance: String,
  inStock: { type: Boolean, default: true },
  image: String,
});

const ContractorSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  userId: { type: String }, // Links to User account
  name: { type: String, required: true },
  category: { 
    type: String, 
    required: true,
    enum: VALID_CONTRACTOR_CATEGORIES,
  },
  mainCategory: { type: String, default: '' },
  subCategory: { type: String, default: '' },
  services: [{ type: String }],
  subCategories: [{ type: String }],
  roleMode: { type: String, enum: ['', 'TAKER', 'GIVER', 'BOTH'], default: 'TAKER' },
  legalEntityType: { type: String, default: 'INDIVIDUAL' },
  industry: { type: String, default: '' },
  registrationNumber: { type: String, default: '' },
  tradeLicenseUrl: { type: String, default: '' },
  applicationRefId: { type: String, default: '' },
  pinCode: { type: String, default: '' },
  aadhaarNumber: { type: String, default: '' },
  panNumber: { type: String, default: '' },
  gstin: { type: String, default: '' },
  quickServiceEnabled: { type: Boolean, default: false },
  partnerTier: { type: String, enum: ['SKILLED_WORKER', 'TURNKEY_CONTRACTOR'], default: 'SKILLED_WORKER' },
  includesMaterialSupply: { type: Boolean, default: false },
  minProjectBudget: { type: Number, default: 0 },
  specialtyHindi: { type: String, required: true },
  bio: { type: String, default: '' },
  workScope: [{ type: String }],
  rateRangeHi: { type: String, default: '' },
  billingBasisHi: { type: String, default: '' },
  daNoteHi: { type: String, default: '' },
  techniqueBadge: { type: String, default: '' },
  techniqueDetail: { type: String, default: '' },
  warrantyNote: { type: String, default: '' },
  inclusions: [{ type: String }],
  companyCapacity: {
    teamSize: { type: Number, default: 1 },
    maxProjectsPerMonth: { type: Number, default: 2 },
    turnkeyTurnaround: { type: String, default: '' },
  },
  avatar: { type: String, default: '' },
  // SETU Rule: Do not assign 5-star rating, 5yr experience, or verified badge to new contractors by default!
  rating: { type: Number, default: 0 },
  reviewsCount: { type: Number, default: 0 },
  experienceYears: { type: Number, default: 0 },
  jobsCompleted: { type: Number, default: 0 },
  verified: { type: Boolean, default: false }, // Only true after Admin KYC approval
  moderationStatus: { type: String, enum: ['APPROVED', 'PENDING', 'SUSPENDED'], default: 'PENDING' },
  distance: { type: String, default: '' },
  city: { type: String, default: '' },
  locality: { type: String, default: '' },
  serviceRadiusKm: { type: Number, default: 25 },
  etaMinutes: { type: Number, default: null },
  isQuickAvailable: { type: Boolean, default: false },
  workingHours: { type: String, default: '09:00 AM - 07:00 PM' },
  blockedDates: [{ type: String }],

  // Optional bank / payout fields (editable anytime from partner dashboard)
  accountHolderName: { type: String, default: '' },
  bankAccount: { type: String, default: '' },
  ifscCode: { type: String, default: '' },
  upiId: { type: String, default: '' },
  
  // SETU Rate Rule: Contractor sets own rates. Empty / null means "भाव पूछें".
  primaryRateType: { type: String, default: 'दिहाड़ी' },
  dailyWageRate: { type: Number, default: null }, // Nullable: null means "भाव पूछें"
  helperRate: { type: Number, default: null },    // Nullable: null means "भाव पूछें"
  contractUnitRate: { type: Number, default: null }, // Nullable: null means "भाव पूछें"
  bathroomPackageRate: { type: Number, default: null },
  perPlateRate: { type: Number, default: null },
  unitLabel: { type: String, default: 'प्रति काम' },
  additionalRateCards: [{ title: String, rate: String }],
  rateMatrix: [
    {
      serviceName: String,
      unitId: String,
      rate: Number,
      minCharge: Number,
      overtimeRate: Number,
      travelCharge: Number,
      equipmentCharge: Number,
      helperIncluded: Boolean,
      materialsIncluded: Boolean,
      inclusions: String,
    },
  ],
  tradeRateSpec: { type: mongoose.Schema.Types.Mixed, default: {} },
  
  walletBalance: { type: Number, default: 0 }, // Verified wallet balance
  available: { type: Boolean, default: true },
  demo: { type: Boolean, default: false },
  isDemo: { type: Boolean, default: false },
  seedVersion: { type: String, default: '' },
  phone: { type: String }, // Real contact phone (private)
  phoneMasked: { type: String },
  skills: [{ type: String }],
  portfolioPhotos: [PortfolioPhotoSchema],
  videos: [WorkVideoSchema],
  reviews: [ReviewSchema],
  recommendedMaterials: [RecommendedMaterialSchema],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Contractor || mongoose.model('Contractor', ContractorSchema);
