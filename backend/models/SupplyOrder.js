const mongoose = require('mongoose');

const SupplyOrderLineSchema = new mongoose.Schema({
  materialId: { type: String, required: true },
  sku: { type: String, default: '' },
  name: { type: String, required: true },
  unit: { type: String, default: 'unit' },
  qty: { type: Number, required: true },
  fulfilledQty: { type: Number, default: 0 },
  returnedQty: { type: Number, default: 0 },
  unitPrice: { type: Number, default: 0 },
  normalizedPerUnitPrice: { type: Number, default: 0 },
  lineTotal: { type: Number, default: 0 },
  reservedStock: { type: Boolean, default: false },
  priceLocked: { type: Boolean, default: false },
  quoteOnly: { type: Boolean, default: false },
  substitutionStatus: { type: String, enum: ['NONE', 'PROPOSED', 'APPROVED', 'REJECTED'], default: 'NONE' },
  substituteNote: { type: String, default: '' },
}, { _id: false });

const SupplyStoreSliceSchema = new mongoose.Schema({
  supplierId: { type: String, required: true },
  storeName: { type: String, default: 'SETU Supplier' },
  items: [SupplyOrderLineSchema],
  subTotal: { type: Number, default: 0 },
  deliveryCharge: { type: Number, default: 0 },
  gstTotal: { type: Number, default: 0 },
  grandTotal: { type: Number, default: 0 },
  offerStatus: { type: String, enum: ['PENDING', 'QUOTED', 'ACCEPTED', 'EXPIRED', 'REJECTED'], default: 'PENDING' },
  offerExpiry: { type: String, default: '' },
  dispatchStatus: { type: String, enum: ['PENDING', 'PARTIAL', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'RETURNED'], default: 'PENDING' },
  challanNo: { type: String, default: '' },
  invoiceNumber: { type: String, default: '' },
  refundStatus: { type: String, default: '' },
  returnRequests: [
    {
      id: String,
      materialId: String,
      qty: Number,
      reason: String,
      status: { type: String, enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'REPLACED'], default: 'REQUESTED' },
      createdAt: { type: Date, default: Date.now },
    },
  ],
}, { _id: false });

const SupplyOrderSchema = new mongoose.Schema({
  customId: { type: String, unique: true, required: true },
  idempotencyKey: { type: String, sparse: true, unique: true },
  customerId: { type: String, required: true },
  customerName: { type: String, required: true },
  customerPhone: { type: String, default: '' },
  deliveryAddress: { type: String, required: true },
  orderType: { type: String, enum: ['QUOTE_CART', 'DIRECT_ORDER', 'SAMPLE_REQUEST'], default: 'QUOTE_CART' },
  stores: [SupplyStoreSliceSchema],
  grandTotal: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['REQUESTED', 'QUOTED', 'CONFIRMED', 'PARTIAL_DISPATCH', 'DISPATCHED', 'COMPLETED', 'CANCELLED', 'RETURNED'],
    default: 'REQUESTED',
  },
  timeline: [
    {
      stage: String,
      note: String,
      actorRole: String,
      timestamp: { type: Date, default: Date.now },
    },
  ],
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.SupplyOrder || mongoose.model('SupplyOrder', SupplyOrderSchema);
