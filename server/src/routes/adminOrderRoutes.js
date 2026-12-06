const express = require('express');
const {
  getAllOrders,
  updateOrderStatus,
} = require('../controllers/orderController');
const {
  authenticateToken,
  requireAdmin,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireAdmin);
router.get('/', getAllOrders);
router.patch('/:orderId/status', updateOrderStatus);

module.exports = router;
