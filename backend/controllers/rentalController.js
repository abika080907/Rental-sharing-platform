const Product = require('../models/Product');
const RentalRequest = require('../models/RentalRequest');
const Payment = require('../models/Payment');
const ReturnRequest = require('../models/ReturnRequest');
const { securityDeposit } = require('../config/payments');

function validDate(date) {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

function dateBeforeToday(date, now) {
  const due = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const current = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return due < current;
}

async function createRental(req, res, next) {
  try {
    const product = await Product.findOne({ _id: req.body.productId, isApproved: true, isAvailable: true });
    if (!product) return res.status(404).json({ message: 'This product is not available for rent.' });
    if (String(product.owner) === req.user.id) {
      return res.status(400).json({ message: 'You cannot request to rent your own listing.' });
    }

    const startDate = new Date(req.body.startDate);
    const endDate = new Date(req.body.endDate);
    if (!validDate(startDate) || !validDate(endDate) || endDate < startDate) {
      return res.status(400).json({ message: 'Choose valid rental dates; the end date must be on or after the start date.' });
    }
    const today = new Date();
    if (dateBeforeToday(startDate, today)) return res.status(400).json({ message: 'Rental dates cannot start in the past.' });

    const totalDays = Math.floor((endDate - startDate) / 86400000) + 1;
    const overlapping = await RentalRequest.exists({
      product: product.id,
      status: { $in: ['pending', 'approved', 'active', 'return_requested', 'return_approved'] },
      startDate: { $lte: endDate },
      endDate: { $gte: startDate }
    });
    if (overlapping) return res.status(409).json({ message: 'Those dates overlap an existing request. Please choose another date range.' });

    const rental = await RentalRequest.create({
      product: product.id,
      renter: req.user.id,
      owner: product.owner,
      startDate,
      endDate,
      totalDays,
      totalPrice: Number((totalDays * product.pricePerDay).toFixed(2)),
      securityDeposit
    });
    let payment;
    try {
      payment = await Payment.create({
        rental: rental.id,
        payer: req.user.id,
        rentalAmount: rental.totalPrice,
        securityDeposit: rental.securityDeposit,
        totalAmount: Number((rental.totalPrice + rental.securityDeposit).toFixed(2)),
        status: 'awaiting_approval',
        mode: 'test'
      });
    } catch (error) {
      await rental.deleteOne();
      throw error;
    }
    await rental.populate([
      { path: 'product', select: 'name imageUrl pricePerDay' },
      { path: 'renter', select: 'fullName email phone' },
      { path: 'owner', select: 'fullName email phone' }
    ]);
    res.status(201).json({ rental, payment });
  } catch (error) {
    next(error);
  }
}

async function listMine(req, res, next) {
  try {
    const rentals = await RentalRequest.find({
      $or: [{ renter: req.user.id }, { owner: req.user.id }]
    }).populate('product', 'name imageUrl pricePerDay isSample').populate('renter owner', 'fullName email phone role').sort({ createdAt: -1 });
    const ids = rentals.map((rental) => rental._id);
    const [payments, returns] = await Promise.all([
      Payment.find({ rental: { $in: ids } }).select('rental status rentalAmount securityDeposit totalAmount mode method transactionReference processedAt'),
      ReturnRequest.find({ rental: { $in: ids } }).select('rental status requestedAt reviewedAt')
    ]);
    const paymentByRental = new Map(payments.map((payment) => [String(payment.rental), payment]));
    const returnByRental = new Map(returns.map((request) => [String(request.rental), request]));
    res.json({
      rentals: rentals.map((rental) => {
        const result = rental.toObject();
        result.payment = paymentByRental.get(String(rental._id)) || null;
        result.returnRequest = returnByRental.get(String(rental._id)) || null;
        result.isOverdue = ['active', 'return_requested', 'return_approved'].includes(rental.status) && dateBeforeToday(rental.endDate, new Date());
        return result;
      })
    });
  } catch (error) {
    next(error);
  }
}

async function updateStatus(req, res, next) {
  try {
    const rental = await RentalRequest.findById(req.params.id).populate('product', 'name');
    if (!rental) return res.status(404).json({ message: 'Rental request not found.' });
    const isOwner = String(rental.owner._id || rental.owner) === req.user.id;
    const isRenter = String(rental.renter._id || rental.renter) === req.user.id;
    const isAdmin = req.user.role === 'admin';
    const { status } = req.body;

    if (['approved', 'rejected'].includes(status)) {
      if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Only the listing owner can respond to this request.' });
      if (rental.status !== 'pending') return res.status(409).json({ message: 'Only pending requests can be approved or rejected.' });
      if (status === 'approved') {
        const conflict = await RentalRequest.exists({
          _id: { $ne: rental.id },
          product: rental.product._id,
          status: 'approved',
          startDate: { $lte: rental.endDate },
          endDate: { $gte: rental.startDate }
        });
        if (conflict) return res.status(409).json({ message: 'Another request has already been approved for those dates.' });
      }
    } else if (status === 'cancelled') {
      if (!isRenter && !isOwner && !isAdmin) return res.status(403).json({ message: 'You cannot cancel this request.' });
      if (!['pending', 'approved'].includes(rental.status)) return res.status(409).json({ message: 'This request can no longer be cancelled.' });
    } else {
      return res.status(400).json({ message: 'Unsupported rental status.' });
    }

    rental.status = status;
    await rental.save();
    if (['approved', 'rejected', 'cancelled'].includes(status)) {
      const paymentStatus = status === 'approved' ? 'pending' : 'cancelled';
      await Payment.updateOne(
        { rental: rental.id, status: { $in: ['awaiting_approval', 'pending', 'test_declined'] } },
        { $set: { status: paymentStatus } }
      );
    }
    await rental.populate('product', 'name imageUrl pricePerDay');
    await rental.populate('renter owner', 'fullName email phone');
    res.json({ rental });
  } catch (error) {
    next(error);
  }
}

module.exports = { createRental, listMine, updateStatus };
