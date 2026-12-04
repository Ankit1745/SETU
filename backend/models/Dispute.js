const mongoose = require('mongoose');

const DisputeSchema = new mongoose.Schema({
  customId: { type: String, unique: true },
  bookingId: { type: String, default: '' },
  orderId: { type: String, default: '' },
  customerId: { type: String, default: '' },
  customerPhone: { type: String, default: '' },
  contractorId: { type: String, default: '' },
  supplierId: { type: String, default: '' },
  raisedByRole: { type: String, default: 'CUSTOMER' },
  customerName: { type: String, required: true },
  contractorName: { type: String, required: true },
  jobTitle: { type: String, required: true },
  escrowAmount: { type: Number, required: true },
  issueDescription: { type: String, required: true },
  evidenceUrls: [{ type: String }],
  resolutionNotes: { type: String, default: '' },
  resolvedBy: { type: String, default: '' },
  resolvedAt: { type: Date, default: null },
  status: { type: String, enum: ['OPEN', 'RESOLVED', 'REFUNDED'], default: 'OPEN' },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Dispute || mongoose.model('Dispute', DisputeSchema);
