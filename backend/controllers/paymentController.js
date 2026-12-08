const crypto = require('crypto');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const RentalRequest = require('../models/RentalRequest');
const { mode, securityDeposit } = require('../config/payments');

const paymentPopulation = [
  { path: 'rental', populate: { path: 'product', select: 'name imageUrl pricePerDay' } },
  { path: 'payer', select: 'fullName email' }
];

function getConfig(req, res) {
  res.json({ mode, securityDeposit });
}

async function listMine(req, res, next) {
  try {
    const payments = await Payment.find({ payer: req.user.id }).populate(paymentPopulation).sort({ createdAt: -1 });
    res.json({ payments });
  } catch (error) {
    next(error);
  }
}

async function simulatePayment(req, res, next) {
  try {
    const method = req.body.method;
    const outcome = req.body.outcome || 'approved';
    if (!['test_card', 'test_wallet'].includes(method)) {
      return res.status(400).json({ message: 'Choose a supported test payment method.' });
    }
    if (!['approved', 'declined'].includes(outcome)) {
      return res.status(400).json({ message: 'Choose an approved or declined test outcome.' });
    }

    const rental = await RentalRequest.findById(req.params.rentalId).populate('product', 'name isAvailable');
    if (!rental) return res.status(404).json({ message: 'Booking not found.' });
    if (String(rental.renter) !== req.user.id) {
      return res.status(403).json({ message: 'Only the renter can submit a payment for this booking.' });
    }
    const payment = await Payment.findOne({ rental: rental.id });
    if (!payment) return res.status(404).json({ message: 'Payment record not found.' });
    if (payment.status === 'test_succeeded') {
      return res.json({ payment, message: 'This test payment was already recorded. No money was charged.' });
    }
    if (rental.status !== 'approved') {
      return res.status(409).json({ message: 'The booking must be approved before payment can be simulated.' });
    }

    payment.method = method;
    payment.transactionReference = `TEST-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    payment.processedAt = new Date();
    if (outcome === 'declined') {
      payment.status = 'test_declined';
      await payment.save();
      return res.json({ payment, message: 'Test payment declined. No money was charged.' });
    }

    if (!rental.product) return res.status(409).json({ message: 'The listing no longer exists, so payment was not simulated.' });
    const product = await Product.findById(rental.product._id);
    if (!product) return res.status(409).json({ message: 'The listing no longer exists, so payment was not simulated.' });
    payment.status = 'test_succeeded';
    rental.status = 'active';
    product.isAvailable = false;
    await payment.save();
    await rental.save();
    await product.save();
    res.json({ payment, message: 'Test payment simulation succeeded. No money was charged.' });
  } catch (error) {
    next(error);
  }
}

module.exports = { getConfig, listMine, simulatePayment };
