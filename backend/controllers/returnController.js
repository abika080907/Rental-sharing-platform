const Product = require('../models/Product');
const RentalRequest = require('../models/RentalRequest');
const ReturnRequest = require('../models/ReturnRequest');

const returnPopulation = [
  { path: 'requester', select: 'fullName email' },
  { path: 'rental', populate: [
    { path: 'product', select: 'name imageUrl pricePerDay isSample' },
    { path: 'renter owner', select: 'fullName email role' }
  ] }
];

async function listMine(req, res, next) {
  try {
    const requests = await ReturnRequest.find({ requester: req.user.id }).populate(returnPopulation).sort({ createdAt: -1 });
    res.json({ returns: requests });
  } catch (error) {
    next(error);
  }
}

async function requestReturn(req, res, next) {
  try {
    const rental = await RentalRequest.findById(req.params.rentalId);
    if (!rental) return res.status(404).json({ message: 'Booking not found.' });
    if (String(rental.renter) !== req.user.id) {
      return res.status(403).json({ message: 'Only the renter can request a return for this booking.' });
    }
    if (rental.status !== 'active') {
      return res.status(409).json({ message: 'Only an active rental can be returned.' });
    }

    let request = await ReturnRequest.findOne({ rental: rental.id });
    if (request && ['pending', 'approved', 'returned'].includes(request.status)) {
      return res.status(409).json({ message: 'A return request is already in progress or completed.' });
    }
    if (request) {
      request.status = 'pending';
      request.requestedAt = new Date();
      request.reviewedAt = null;
      request.adminNote = '';
    } else {
      request = new ReturnRequest({ rental: rental.id, requester: req.user.id });
    }
    rental.status = 'return_requested';
    await request.save();
    await rental.save();
    await request.populate(returnPopulation);
    res.status(201).json({ returnRequest: request });
  } catch (error) {
    next(error);
  }
}

async function listAll(req, res, next) {
  try {
    const requests = await ReturnRequest.find().populate(returnPopulation).sort({ createdAt: -1 });
    res.json({ returns: requests });
  } catch (error) {
    next(error);
  }
}

async function updateStatus(req, res, next) {
  try {
    const { status, adminNote } = req.body;
    if (!['approved', 'rejected', 'returned'].includes(status)) {
      return res.status(400).json({ message: 'Choose approve, reject, or mark returned.' });
    }
    const request = await ReturnRequest.findById(req.params.id).populate('rental');
    if (!request) return res.status(404).json({ message: 'Return request not found.' });
    const rental = request.rental;

    if (status === 'approved' || status === 'rejected') {
      if (request.status !== 'pending' || rental.status !== 'return_requested') {
        return res.status(409).json({ message: 'Only a pending return request can be reviewed.' });
      }
      request.status = status;
      request.reviewedAt = new Date();
      rental.status = status === 'approved' ? 'return_approved' : 'active';
    } else {
      if (request.status !== 'approved' || rental.status !== 'return_approved') {
        return res.status(409).json({ message: 'Approve the return request before marking the item returned.' });
      }
      request.status = 'returned';
      request.reviewedAt = new Date();
      rental.status = 'returned';
      if (rental.product) {
        const product = await Product.findById(rental.product);
        if (product) {
          product.isAvailable = true;
          await product.save();
        }
      }
    }

    if (adminNote !== undefined) request.adminNote = String(adminNote).trim();
    await rental.save();
    await request.save();
    await request.populate(returnPopulation);
    res.json({ returnRequest: request });
  } catch (error) {
    next(error);
  }
}

module.exports = { listMine, requestReturn, listAll, updateStatus };
