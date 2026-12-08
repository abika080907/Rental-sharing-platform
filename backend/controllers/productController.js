const Product = require('../models/Product');
const RentalRequest = require('../models/RentalRequest');

async function listProducts(req, res, next) {
  try {
    const { q, category, sort } = req.query;
    const filter = { isApproved: true, isAvailable: true };
    if (category) filter.category = category;
    if (q) filter.$text = { $search: String(q).trim() };

    let query = Product.find(filter).populate('owner', 'fullName role');
    if (sort === 'price-asc') query = query.sort({ pricePerDay: 1 });
    else if (sort === 'price-desc') query = query.sort({ pricePerDay: -1 });
    else query = query.sort({ createdAt: -1 });
    res.json({ products: await query.limit(100) });
  } catch (error) {
    next(error);
  }
}

async function getProduct(req, res, next) {
  try {
    const product = await Product.findOne({ _id: req.params.id, isApproved: true }).populate('owner', 'fullName role');
    if (!product) return res.status(404).json({ message: 'This listing could not be found.' });
    res.json({ product });
  } catch (error) {
    next(error);
  }
}

async function listMine(req, res, next) {
  try {
    res.json({ products: await Product.find({ owner: req.user.id }).sort({ createdAt: -1 }) });
  } catch (error) {
    next(error);
  }
}

async function createProduct(req, res, next) {
  try {
    const { name, description, category, imageUrl, pricePerDay, location, isAvailable } = req.body;
    const product = await Product.create({
      name, description, category, imageUrl, pricePerDay, location, isAvailable,
      owner: req.user.id
    });
    res.status(201).json({ product });
  } catch (error) {
    next(error);
  }
}

async function updateProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Listing not found.' });
    if (String(product.owner) !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only edit your own listings.' });
    }
    if (req.body.isAvailable !== undefined && typeof req.body.isAvailable !== 'boolean') {
      return res.status(400).json({ message: 'isAvailable must be true or false.' });
    }
    if (req.body.isAvailable === true) {
      const activeRental = await RentalRequest.exists({
        product: product.id,
        status: { $in: ['active', 'return_requested', 'return_approved'] }
      });
      if (activeRental) return res.status(409).json({ message: 'This listing cannot be made available until the current rental is returned.' });
    }
    const editable = ['name', 'description', 'category', 'imageUrl', 'pricePerDay', 'location', 'isAvailable'];
    editable.forEach((key) => {
      if (req.body[key] !== undefined) product[key] = req.body[key];
    });
    await product.save();
    res.json({ product });
  } catch (error) {
    next(error);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Listing not found.' });
    if (String(product.owner) !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only remove your own listings.' });
    }
    const activeRental = await RentalRequest.exists({
      product: product.id,
      status: { $in: ['pending', 'approved', 'active', 'return_requested', 'return_approved'] }
    });
    if (activeRental) return res.status(409).json({ message: 'This listing has active rental requests and cannot be removed yet.' });
    await product.deleteOne();
    res.json({ message: 'Listing removed.' });
  } catch (error) {
    next(error);
  }
}

module.exports = { listProducts, getProduct, listMine, createProduct, updateProduct, deleteProduct };
