const mongoose = require('mongoose');

const categories = [
  'Furniture',
  'Electronics',
  'Fashion',
  'Books',
  'Sports Equipment',
  'Musical Instruments',
  'Rooms and Properties',
  'Event Supplies'
];

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  category: { type: String, required: true, enum: categories, index: true },
  imageUrl: { type: String, trim: true, default: '' },
  pricePerDay: { type: Number, required: true, min: 0.01 },
  location: { type: String, required: true, trim: true, maxlength: 120 },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  isAvailable: { type: Boolean, default: true },
  isApproved: { type: Boolean, default: true },
  isSample: { type: Boolean, default: false },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  seedKey: { type: String, unique: true, sparse: true, select: false }
}, { timestamps: true });

productSchema.index({ name: 'text', description: 'text', location: 'text' });

module.exports = mongoose.model('Product', productSchema);
module.exports.categories = categories;
