const mongoose = require('mongoose');

const returnRequestSchema = new mongoose.Schema({
  rental: { type: mongoose.Schema.Types.ObjectId, ref: 'RentalRequest', required: true, unique: true, index: true },
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'returned'], default: 'pending', index: true },
  requestedAt: { type: Date, default: Date.now },
  reviewedAt: { type: Date, default: null },
  adminNote: { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('ReturnRequest', returnRequestSchema);
