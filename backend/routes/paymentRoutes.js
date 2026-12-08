const express = require('express');
const controller = require('../controllers/paymentController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

router.use(authenticate);
router.get('/config', controller.getConfig);
router.get('/', controller.listMine);
router.post('/:rentalId/simulate', controller.simulatePayment);

module.exports = router;
