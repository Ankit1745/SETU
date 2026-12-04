const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  threadId: { type: String, required: true },
  scopeType: { type: String, enum: ['BOOKING', 'JOB', 'ORDER', 'SUPPORT'], required: true },
  scopeId: { type: String, required: true },
  senderId: { type: String, required: true },
  senderRole: { type: String, required: true },
  senderName: { type: String, required: true },
  participantIds: [{ type: String }],
  text: { type: String, required: true },
  attachments: [{ type: String }],
  quoteRef: { type: mongoose.Schema.Types.Mixed, default: null },
  readByIds: [{ type: String }],
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Message || mongoose.model('Message', MessageSchema);
