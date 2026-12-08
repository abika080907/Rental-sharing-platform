const mongoose = require('mongoose');

const rentalRequestSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  renter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  totalDays: { type: Number, required: true, min: 1 },
  totalPrice: { type: Number, required: true, min: 0.01 },
  securityDeposit: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled', 'active', 'return_requested', 'return_approved', 'returned', 'completed'], default: 'pending', index: true }
}, { timestamps: true });

module.exports = mongoose.model('RentalRequest', rentalRequestSchema);
