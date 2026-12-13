const mongoose = require('mongoose');
const crypto = require('crypto');

const QuotationSchema = new mongoose.Schema({
  dailyWageRate: { type: Number, default: null },
  helperRate: { type: Number, default: null },
  contractUnitRate: { type: Number, default: null },
  daysOrUnits: { type: Number, default: 1 },
  totalLaborAmount: { type: Number, required: true },
  materialAmount: { type: Number, default: 0 },
  platformFee: { type: Number, default: 35 },
  grandTotal: { type: Number, required: true },
  advanceToken: { type: Number, required: true },
  balanceOnCompletion: { type: Number, required: true },
  notes: { type: String, default: '' },
  lockedAt: { type: Date, default: null },
}, { _id: false });

const RevisedQuotationSchema = new mongoose.Schema({
  previousGrandTotal: { type: Number, required: true },
  newGrandTotal: { type: Number, required: true },
  laborChange: { type: Number, default: 0 },
  materialChange: { type: Number, default: 0 },
  reason: { type: String, required: true },
  status: { type: String, enum: ['PROPOSED', 'ACCEPTED', 'REJECTED'], default: 'PROPOSED' },
  proposedAt: { type: Date, default: Date.now },
  decidedAt: { type: Date, default: null },
}, { _id: false });

const BookingSchema = new mongoose.Schema({
  customId: { type: String, unique: true },
  idempotencyKey: { type: String, sparse: true, unique: true },
  customerId: { type: String, default: '' },
  customerPhone: { type: String, default: '' },
  customerName: { type: String, required: true },
  contractorId: { type: String, required: true },
  contractorName: { type: String, required: true },
  contractorPhone: { type: String, default: '' },
  category: { type: String, default: '' },
  bookingMode: { type: String, enum: ['दिहाड़ी', 'ठेका', 'क्विक रिपेयर', 'भाव_पूछें'], default: 'दिहाड़ी' },
  serviceFlow: { type: String, enum: ['INSTANT', 'DAILY', 'REPAIR', 'QUOTE_ONLY', 'TURNKEY', 'SUPPLY_ONLY'], default: 'DAILY' },
  paymentMethod: { type: String, enum: ['CASH', 'ONLINE_ESCROW'], default: 'CASH' },
  paymentStatus: { type: String, enum: ['PENDING', 'UNPAID', 'ADVANCE_PAID', 'FULLY_PAID', 'REFUNDED'], default: 'UNPAID' },
  bookingStatus: { type: String, default: '' },
  refundStatus: { type: String, default: '' },
  rateMissing: { type: Boolean, default: false },
  utrNumber: { type: String, default: '' },
  contractorPlatformFee: { type: Number, default: 35 }, // Cash: flat ₹35, Online: 5%
  workType: String,
  workAddress: { type: String, required: true },
  workMeasurementSpec: { type: mongoose.Schema.Types.Mixed, default: null },
  jobPostId: { type: String, default: '' },
  problemPhotoUrl: { type: String, default: '' },
  quickLeadExpiresAt: { type: Date, default: null },
  reassignedCount: { type: Number, default: 0 },
  
  // Rate & Financials
  totalLaborAmount: { type: Number, required: true },
  finalMaterialAmount: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },
  escrowAdvanceToken: { type: Number, required: true }, // Capped at <= grandTotal
  balanceOnOtpRelease: { type: Number, required: true },
  
  // Quotations & Price Locking Flow
  quotation: { type: QuotationSchema, default: null },
  isPriceLocked: { type: Boolean, default: false },
  quoteRevision: { type: mongoose.Schema.Types.Mixed, default: 1 },
  quoteRevisionHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
  revisedQuotation: { type: mongoose.Schema.Types.Mixed, default: null },

  // Scheduling, Milestones, Progress & Lifecycle Timeline
  scheduledSlot: {
    date: { type: String, default: '' },
    window: { type: String, default: '' },
    inspectionDate: { type: String, default: '' },
    etaText: { type: String, default: '' },
  },
  cancellationTerms: { type: String, default: 'काम शुरू होने से 2 घंटे पहले तक निःशुल्क रद्दीकरण।' },
  rescheduleHistory: [{ fromDate: String, toDate: String, reason: String, byRole: String, timestamp: Date }],
  milestones: [
    {
      id: String,
      title: String,
      plannedAmount: { type: Number, default: 0 },
      actualAmount: { type: Number, default: 0 },
      status: { type: String, enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'APPROVED'], default: 'PENDING' },
      note: String,
      completedAt: Date,
      approvedAt: Date,
    },
  ],
  progressPhotos: [
    {
      id: String,
      url: String,
      caption: String,
      stage: String,
      uploadedByRole: String,
      createdAt: { type: Date, default: Date.now },
    },
  ],
  timeline: [
    {
      stage: String,
      status: String,
      label: String,
      note: String,
      actorRole: String,
      actorId: String,
      timestamp: { type: Date, default: Date.now },
    },
  ],
  
  // Status transitions
  status: {
    type: String,
    enum: [
      'REQUESTED',     // Customer requested initial quote/estimate
      'QUOTED',        // Contractor sent formal quotation
      'APPROVED',      // Customer approved quotation (Price locked)
      'AGREED',        // Terms agreed
      'SCHEDULED',     // Inspection/work slot scheduled
      'PENDING',       // Waiting for contractor start/acceptance
      'ACCEPTED',      // Contractor confirmed site visit
      'ON_THE_WAY',    // Contractor en route
      'IN_PROGRESS',   // Work is currently ongoing
      'COMPLETION_APPROVAL', // Ready for customer OTP approval
      'COMPLETED',     // Finished, OTP verified
      'SETTLED',       // Escrow/payout settled
      'DISPUTED',      // Raised dispute
      'CANCELLED',     // Cancelled before start
      'REJECTED',      // Contractor rejected initial request
    ],
    default: 'PENDING',
  },
  statusReason: { type: String, default: '' },
  statusUpdatedAt: { type: Date, default: null },
  
  // Security & Completion
  completionOtp: {
    type: String,
    default: () => crypto.randomInt(1000, 10000).toString(),
  },
  otpAttempts: { type: Number, default: 0 },
  isFeeDeducted: { type: Boolean, default: false }, // Ensures idempotent wallet deduction
  demo: { type: Boolean, default: false },
  isDemo: { type: Boolean, default: false },
  
  attachedMedia: [{
    type: { type: String, enum: ['photo', 'video'] },
    title: String,
    url: String,
  }],
  includeMaterialsCombo: { type: Boolean, default: false },
  description: String,
  date: { type: String, default: () => new Date().toLocaleDateString('hi-IN') },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Booking || mongoose.model('Booking', BookingSchema);
