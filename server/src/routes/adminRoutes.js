
const express = require('express');

const {
  getPendingCustomers,
  getAllCustomers,
  getCustomerById,
  updateCustomerApproval,
  updateCustomerTier,
} = require('../controllers/adminController');

const {
  getAdminProfile,
  updateAdminProfile,
  resetCustomerPassword,
} = require('../controllers/accountController');

const {
  createProduct,
  getAllProducts,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');

const {
  getCustomerPriceOverrides,
  saveCustomerPriceOverride,
  deleteCustomerPriceOverride,
} = require('../controllers/pricingController');

const {
  authenticateToken,
  requireAdmin,
} = require('../middleware/authMiddleware');

const {
  registerAdminPushToken,
  removeAdminPushToken,
} = require('../controllers/pushController');

const router = express.Router();

router.use(authenticateToken, requireAdmin);

// Admin account
router.get('/account', getAdminProfile);
router.patch('/account', updateAdminProfile);
router.post('/push-token', registerAdminPushToken);
router.delete('/push-token', removeAdminPushToken);


// Customer management
router.get('/customers/pending', getPendingCustomers);
router.get('/customers', getAllCustomers);
router.get('/customers/:uid', getCustomerById);
router.patch('/customers/:uid/approval', updateCustomerApproval);
router.patch('/customers/:uid/tier', updateCustomerTier);
router.post('/customers/:uid/password-reset', resetCustomerPassword);

// Individual customer price overrides
router.get('/customers/:uid/prices', getCustomerPriceOverrides);
router.put('/customers/:uid/prices/:productId', saveCustomerPriceOverride);
router.delete('/customers/:uid/prices/:productId', deleteCustomerPriceOverride);

// Product management
router.post('/products', createProduct);
router.get('/products', getAllProducts);
router.patch('/products/:productId', updateProduct);
router.delete('/products/:productId', deleteProduct);

module.exports = router;
