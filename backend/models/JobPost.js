const mongoose = require('mongoose');

const JobPostSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  customerId: { type: String, required: true },
  customerPhone: { type: String, default: '' },
  customerName: { type: String, required: true },
  title: { type: String, required: true },
  category: { type: String, default: 'all' },
  subCategory: { type: String, default: '' },
  description: { type: String, default: '' },
  city: { type: String, default: 'भोपाल' },
  locality: { type: String, default: '' },
  budget: { type: Number, default: null },
  postKind: {
    type: String,
    enum: ['CLIENT_WORK', 'TURNKEY_HIRING'],
    default: 'CLIENT_WORK',
  },
  posterRole: { type: String, default: 'CUSTOMER' },
  posterCompany: { type: String, default: '' },
  workVolume: { type: String, default: '' },
  durationDays: { type: Number, default: null },
  workersNeeded: { type: Number, default: 1 },
  rateType: {
    type: String,
    enum: ['FIXED', 'DAILY', 'PER_UNIT'],
    default: 'FIXED',
  },
  rateDisplay: { type: String, default: '' },
  customFormFields: [
    {
      id: { type: String },
      label: { type: String },
      fieldType: { type: String, default: 'TEXT' },
      required: { type: Boolean, default: false },
      options: [{ type: String }],
    },
  ],
  moderationStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING',
  },
  adminReviewerNotes: { type: String, default: '' },
  moderatedAt: { type: Date, default: null },
  schedulePreference: { type: String, default: '' },
  measurements: { type: String, default: '' },
  materialNeeds: { type: String, default: '' },
  photos: [{ type: String }],
  status: {
    type: String,
    enum: ['OPEN', 'SHORTLISTED', 'AWARDED', 'CLOSED', 'CANCELLED'],
    default: 'OPEN',
  },
  awardedBidId: { type: String, default: '' },
  awardedContractorId: { type: String, default: '' },
  linkedBookingId: { type: String, default: '' },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.JobPost || mongoose.model('JobPost', JobPostSchema);
