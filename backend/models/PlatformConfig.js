const mongoose = require('mongoose');

const PlatformConfigSchema = new mongoose.Schema({
  key: { type: String, unique: true, required: true, index: true },
  value: { type: mongoose.Schema.Types.Mixed, default: {} },
  updatedBy: { type: String, default: 'ADMIN' },
  updatedAt: { type: Date, default: Date.now },
});

module.exports =
  mongoose.models.PlatformConfig || mongoose.model('PlatformConfig', PlatformConfigSchema);
