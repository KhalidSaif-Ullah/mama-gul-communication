
const express = require('express');
const router = express.Router();

const {
  register,
  login,
  changeCustomerPassword,
} = require('../controllers/authController');

const {
  authenticateToken,
} = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);

router.patch(
  '/change-password',
  authenticateToken,
  changeCustomerPassword
);

module.exports = router;