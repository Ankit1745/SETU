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
