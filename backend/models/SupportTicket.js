const mongoose = require('mongoose');

const SupportTicketSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  userId: { type: String, required: true },
  userRole: { type: String, default: 'CUSTOMER' },
  userName: { type: String, default: '' },
  subject: { type: String, required: true },
  category: { type: String, default: 'GENERAL' },
  description: { type: String, required: true },
  status: { type: String, enum: ['OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'], default: 'OPEN' },
  adminNotes: { type: String, default: '' },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.SupportTicket || mongoose.model('SupportTicket', SupportTicketSchema);
