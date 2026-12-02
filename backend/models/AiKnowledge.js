const mongoose = require('mongoose');

/**
 * Persistent RAG Knowledge & Rate Rules taught by Admin or learned by SETU AI.
 * Survives across deployments in MongoDB Atlas (with local database.json fallback).
 */
const AiKnowledgeSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  topic: { type: String, required: true },
  category: { type: String, default: 'general' },
  city: { type: String, default: 'ALL_INDIA' },
  keywords: [{ type: String }],
  contentHi: { type: String, required: true },
  contentEn: { type: String, default: '' },
  rateBenchmark: { type: String, default: '' },
  source: { type: String, enum: ['ADMIN_TAUGHT', 'AUTO_LEARNED', 'SYSTEM'], default: 'ADMIN_TAUGHT' },
  addedBy: { type: String, default: 'ADMIN' },
  active: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.AiKnowledge || mongoose.model('AiKnowledge', AiKnowledgeSchema);
