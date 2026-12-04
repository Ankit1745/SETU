const mongoose = require('mongoose');

const AdminAuditSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  adminId: { type: String, required: true },
  action: { type: String, required: true },
  targetType: { type: String, default: '' },
  targetId: { type: String, default: '' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.AdminAudit || mongoose.model('AdminAudit', AdminAuditSchema);
