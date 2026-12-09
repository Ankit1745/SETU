const mongoose = require('mongoose');

const BidSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  jobPostId: { type: String, required: true },
  contractorId: { type: String, required: true },
  contractorUserId: { type: String, default: '' },
  contractorName: { type: String, required: true },
  contractorPhone: { type: String, default: '' },
  amount: { type: Number, required: true },
  unitType: { type: String, default: 'package' },
  estimatedDays: { type: Number, default: 2 },
  scopeSummary: { type: String, default: '' },
  inclusions: { type: String, default: '' },
  warrantyText: { type: String, default: '' },
  materialIncluded: { type: Boolean, default: false },
  applicantRole: { type: String, default: 'CONTRACTOR' },
  applicantAnswers: { type: mongoose.Schema.Types.Mixed, default: {} },
  shortlisted: { type: Boolean, default: false },
  questions: [
    {
      senderRole: String,
      senderName: String,
      text: String,
      createdAt: { type: Date, default: Date.now },
    },
  ],
  status: {
    type: String,
    enum: ['SUBMITTED', 'SHORTLISTED', 'ACCEPTED', 'REJECTED'],
    default: 'SUBMITTED',
  },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Bid || mongoose.model('Bid', BidSchema);
