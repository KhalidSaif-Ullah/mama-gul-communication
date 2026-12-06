
const express = require('express');

const {
  getCustomerProducts,
} = require('../controllers/productController');

const {
  authenticateToken,
  requireCustomer,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireCustomer);

router.get('/', getCustomerProducts);

module.exports = router;
