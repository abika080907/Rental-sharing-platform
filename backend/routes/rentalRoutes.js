const express = require('express');
const controller = require('../controllers/rentalController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

router.use(authenticate);
router.get('/', controller.listMine);
router.post('/', controller.createRental);
router.patch('/:id/status', controller.updateStatus);

module.exports = router;
