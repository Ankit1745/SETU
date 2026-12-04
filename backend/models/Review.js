const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  targetType: { type: String, enum: ['CONTRACTOR', 'SUPPLIER', 'MATERIAL'], required: true },
  targetId: { type: String, required: true },
  bookingId: { type: String, default: '' },
  orderId: { type: String, default: '' },
  customerId: { type: String, required: true },
  customerName: { type: String, required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  qualityScore: { type: Number, min: 1, max: 5, default: 5 },
  punctualityScore: { type: Number, min: 1, max: 5, default: 5 },
  communicationScore: { type: Number, min: 1, max: 5, default: 5 },
  workDone: { type: String, default: '' },
  comment: { type: String, default: '' },
  mediaUrls: [{ type: String }],
  verifiedWork: { type: Boolean, default: true },
  reply: { type: String, default: '' },
  repliedAt: { type: Date, default: null },
  reportedCount: { type: Number, default: 0 },
  reportReasons: [{ type: String }],
  moderationStatus: { type: String, enum: ['VISIBLE', 'HIDDEN', 'FLAGGED'], default: 'VISIBLE' },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Review || mongoose.model('Review', ReviewSchema);
