const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  email: { type: String, default: '' },
  firebaseUid: { type: String, default: '' },
  name: { type: String, default: 'नया उपयोगकर्ता' },
  role: { type: String, enum: ['CUSTOMER', 'CONTRACTOR', 'VENDOR', 'ADMIN'], default: 'CUSTOMER' },
  partnerTier: { type: String, enum: ['', 'SKILLED_WORKER', 'TURNKEY_CONTRACTOR', 'SUPPLIER'], default: '' },
  setuId: { type: String, required: true, unique: true },
  tradeOrShop: { type: String, default: '' },
  category: { type: String, default: '' },
  kycVerified: { type: Boolean, default: false },
  rewardPoints: { type: Number, default: 250 },
  location: { type: String, default: 'भोपाल, मध्य प्रदेश' },
  contractorId: { type: String, default: '' },
  vendorId: { type: String, default: '' },
  supplierId: { type: String, default: '' },
  avatarUrl: { type: String, default: '' },
  idProofUrl: { type: String, default: '' },
  passwordHash: { type: String, default: '' },
  demo: { type: Boolean, default: false },
  isDemo: { type: Boolean, default: false },
  status: { type: String, enum: ['ACTIVE', 'SUSPENDED', 'DELETED'], default: 'ACTIVE' },
  gstin: { type: String, default: '' },
  savedAddresses: [
    {
      id: String,
      label: String,
      address: String,
      locality: String,
      city: String,
      pincode: String,
      lat: Number,
      lng: Number,
      isDefault: { type: Boolean, default: false },
    },
  ],
  favourites: {
    contractorIds: [{ type: String }],
    supplierIds: [{ type: String }],
    materialIds: [{ type: String }],
  },
  preferences: {
    language: { type: String, default: 'hi' },
    voiceAuto: { type: Boolean, default: true },
    notifyBookings: { type: Boolean, default: true },
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.User || mongoose.model('User', UserSchema);
