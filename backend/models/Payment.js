const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  rental: { type: mongoose.Schema.Types.ObjectId, ref: 'RentalRequest', required: true, unique: true, index: true },
  payer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rentalAmount: { type: Number, required: true, min: 0.01 },
  securityDeposit: { type: Number, required: true, min: 0 },
  totalAmount: { type: Number, required: true, min: 0.01 },
  currency: { type: String, default: 'USD', enum: ['USD'] },
  mode: { type: String, required: true, enum: ['test'], default: 'test' },
  method: { type: String, enum: ['test_card', 'test_wallet'], default: null },
  status: {
    type: String,
    enum: ['awaiting_approval', 'pending', 'test_succeeded', 'test_declined', 'test_refunded', 'cancelled'],
    default: 'awaiting_approval',
    index: true
  },
  transactionReference: { type: String, default: undefined, unique: true, sparse: true },
  adminNote: { type: String, trim: true, maxlength: 500, default: '' },
  processedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);
