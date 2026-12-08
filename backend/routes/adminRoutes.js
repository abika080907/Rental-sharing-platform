const express = require('express');
const controller = require('../controllers/adminController');
const returnController = require('../controllers/returnController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const router = express.Router();

router.use(authenticate, requireAdmin);
router.get('/users', controller.listUsers);
router.patch('/users/:id', controller.updateUser);
router.get('/products', controller.listProducts);
router.patch('/products/:id', controller.moderateProduct);
router.get('/rentals', controller.listRentals);
router.get('/payments', controller.listPayments);
router.patch('/payments/:id/refund', controller.refundTestPayment);
router.get('/returns', returnController.listAll);
router.patch('/returns/:id/status', returnController.updateStatus);
router.get('/activity', controller.getActivity);

module.exports = router;
