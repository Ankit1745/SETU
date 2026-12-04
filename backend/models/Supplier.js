const mongoose = require('mongoose');

const SupplierSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  userId: { type: String, default: '' },
  ownerName: { type: String, default: '' },
  shopName: { type: String, required: true },
  businessType: {
    type: String,
    enum: ['RETAILER', 'WHOLESALER', 'MANUFACTURER', 'DISTRIBUTOR', 'RENTAL'],
    default: 'RETAILER',
  },
  category: { type: String, default: 'General Building Materials' },
  supplyCategoryId: { type: String, default: '' },
  city: { type: String, default: 'भोपाल' },
  locality: { type: String, default: '' },
  coverageRadiusKm: { type: Number, default: 25 },
  workingHours: { type: String, default: '09:00 AM - 08:30 PM' },
  gstin: { type: String, default: '' },
  deliveryRules: {
    baseFee: { type: Number, default: 0 },
    freeAboveAmount: { type: Number, default: 10000 },
    sameDayCutoffHour: { type: Number, default: 16 },
    notes: { type: String, default: 'लोकल साइट डिलीवरी उपलब्ध' },
  },
  invoicingEnabled: { type: Boolean, default: true },
  verified: { type: Boolean, default: false },
  moderationStatus: { type: String, enum: ['APPROVED', 'PENDING', 'SUSPENDED'], default: 'APPROVED' },
  rating: { type: Number, default: 0 },
  reviewsCount: { type: Number, default: 0 },
  phone: { type: String, default: '' },
  phoneMasked: { type: String, default: '' },
  sampleItemNames: [{ type: String }],
  demo: { type: Boolean, default: false },
  isDemo: { type: Boolean, default: false },
  seedVersion: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Supplier || mongoose.model('Supplier', SupplierSchema);
