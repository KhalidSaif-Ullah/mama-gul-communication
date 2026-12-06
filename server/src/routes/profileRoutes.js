const express = require('express');

const {
  getCustomerProfile,
  updateCustomerProfile,
} = require('../controllers/customerProfileController');

const {
  authenticateToken,
  requireCustomer,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, requireCustomer);

router.get('/', getCustomerProfile);
router.patch('/', updateCustomerProfile);

module.exports = router;
