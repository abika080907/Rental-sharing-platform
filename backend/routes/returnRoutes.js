const express = require('express');
const controller = require('../controllers/returnController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

router.use(authenticate);
router.get('/', controller.listMine);
router.post('/:rentalId', controller.requestReturn);

module.exports = router;
