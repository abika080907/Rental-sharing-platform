const User = require('../models/User');
const Product = require('../models/Product');
const RentalRequest = require('../models/RentalRequest');
const Payment = require('../models/Payment');
const ReturnRequest = require('../models/ReturnRequest');

async function listUsers(req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users: users.map((user) => user.toSafeObject()) });
  } catch (error) {
    next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    if (user.id === req.user.id && req.body.isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own account.' });
    }
    if (req.body.role !== undefined) {
      if (!['user', 'admin'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid account role.' });
      user.role = req.body.role;
    }
    if (req.body.isActive !== undefined) user.isActive = Boolean(req.body.isActive);
    await user.save();
    res.json({ user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
}

async function listProducts(req, res, next) {
  try {
    const products = await Product.find().populate('owner', 'fullName email role').sort({ createdAt: -1 });
    res.json({ products });
  } catch (error) {
    next(error);
  }
}

async function moderateProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Listing not found.' });
    if (typeof req.body.isApproved !== 'boolean') return res.status(400).json({ message: 'isApproved must be true or false.' });
    product.isApproved = req.body.isApproved;
    await product.save();
    res.json({ product });
  } catch (error) {
    next(error);
  }
}

async function listRentals(req, res, next) {
  try {
    const rentals = await RentalRequest.find().populate('product', 'name imageUrl isSample').populate('renter owner', 'fullName email role').sort({ createdAt: -1 });
    res.json({ rentals });
  } catch (error) {
    next(error);
  }
}

async function getActivity(req, res, next) {
  try {
    const [users, products, rentals, payments, returns, recentRentals] = await Promise.all([
      User.countDocuments(),
      Product.countDocuments(),
      RentalRequest.countDocuments(),
      Payment.countDocuments(),
      ReturnRequest.countDocuments(),
      RentalRequest.find().populate('product', 'name').populate('renter', 'fullName').sort({ createdAt: -1 }).limit(8)
    ]);
    res.json({
      summary: { users, products, rentals, payments, returns },
      recent: recentRentals.map((rental) => ({
        id: rental.id,
        status: rental.status,
        createdAt: rental.createdAt,
        product: rental.product && rental.product.name,
        renter: rental.renter && rental.renter.fullName
      }))
    });
  } catch (error) {
    next(error);
  }
}

async function listPayments(req, res, next) {
  try {
    const payments = await Payment.find().populate([
      { path: 'payer', select: 'fullName email' },
      { path: 'rental', populate: [
        { path: 'product', select: 'name imageUrl' },
        { path: 'owner', select: 'fullName email' }
      ] }
    ]).sort({ createdAt: -1 });
    res.json({ payments });
  } catch (error) {
    next(error);
  }
}

async function refundTestPayment(req, res, next) {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: 'Payment record not found.' });
    if (payment.mode !== 'test' || payment.status !== 'test_succeeded') {
      return res.status(409).json({ message: 'Only a successful test-mode payment can be marked as a test refund.' });
    }
    payment.status = 'test_refunded';
    payment.adminNote = String(req.body.adminNote || 'Admin marked a test-mode refund. No funds were moved.').trim().slice(0, 500);
    await payment.save();
    res.json({ payment, message: 'Test refund recorded. No money was moved.' });
  } catch (error) {
    next(error);
  }
}

module.exports = { listUsers, updateUser, listProducts, moderateProduct, listRentals, getActivity, listPayments, refundTestPayment };
