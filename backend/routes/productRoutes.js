const express = require('express');
const controller = require('../controllers/productController');
const { authenticate } = require('../middleware/auth');
const router = express.Router();

router.get('/', controller.listProducts);
router.get('/mine', authenticate, controller.listMine);
router.post('/', authenticate, controller.createProduct);
router.get('/:id', controller.getProduct);
router.patch('/:id', authenticate, controller.updateProduct);
router.delete('/:id', authenticate, controller.deleteProduct);

module.exports = router;
