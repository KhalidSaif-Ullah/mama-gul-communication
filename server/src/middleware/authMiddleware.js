const { auth, db } = require('../config/firebaseAdmin');

async function authenticateToken(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ')
      ? header.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({
        message: 'Authentication required.',
      });
    }

    req.user = await auth.verifyIdToken(token);
    next();
  } catch (error) {
    return res.status(401).json({
      message: 'Invalid or expired session.',
    });
  }
}

async function requireAdmin(req, res, next) {
  try {
    const adminDoc = await db.collection('admins')
      .doc(req.user.uid)
      .get();

    if (!adminDoc.exists || req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Admin access required.',
      });
    }

    next();
  } catch (error) {
    return res.status(500).json({
      message: 'Could not verify admin access.',
    });
  }
}

async function requireCustomer(req, res, next) {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({
        message: 'Customer access required.',
      });
    }

    const customerDoc = await db.collection('users')
      .doc(req.user.uid)
      .get();

    if (!customerDoc.exists ||
        customerDoc.data().status !== 'approved' ||
        customerDoc.data().role !== 'customer') {
      return res.status(403).json({
        message: 'An approved customer account is required.',
      });
    }

    req.customer = customerDoc.data();
    next();
  } catch (error) {
    console.error('Customer verification error:', error.message);
    return res.status(500).json({
      message: 'Could not verify customer account.',
    });
  }
}

module.exports = {
  authenticateToken,
  requireAdmin,
  requireCustomer,
};
