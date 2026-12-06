const express = require('express');
const {
  createOrder,
  getCustomerOrders,
} = require('../controllers/orderController');
const {
  authenticateToken,
  requireCustomer,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireCustomer);
router.get('/', getCustomerOrders);
router.post('/', createOrder);

module.exports = router;
