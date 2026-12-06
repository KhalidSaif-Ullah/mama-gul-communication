const { z } = require('zod');
const { db } = require('../config/firebaseAdmin');

const updateProfileSchema = z.object({
  shopName: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(60),
}).strict();

async function getCustomerProfile(req, res) {
  try {
    const customer = req.customer;

    return res.json({
      profile: {
        username: customer.username || '',
        shopName: customer.shopName || '',
        phoneNumber: customer.phoneNumber || '',
        city: customer.city || '',
        createdAt: customer.createdAt || '',
      },
    });
  } catch (error) {
    console.error('Get customer profile error:', error.message);
    return res.status(500).json({
      message: 'Could not load your account details.',
    });
  }
}

async function updateCustomerProfile(req, res) {
  try {
    const result = updateProfileSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        message: 'Enter a valid shop name and city. No other account fields can be changed here.',
      });
    }

    const uid = req.user.uid;
    const updates = {
      shopName: result.data.shopName,
      city: result.data.city,
      updatedAt: new Date().toISOString(),
    };

    await db.collection('users').doc(uid).update(updates);

    return res.json({
      message: 'Account details updated successfully.',
      profile: {
        username: req.customer.username || '',
        shopName: updates.shopName,
        phoneNumber: req.customer.phoneNumber || '',
        city: updates.city,
        createdAt: req.customer.createdAt || '',
      },
    });
  } catch (error) {
    console.error('Update customer profile error:', error.message);
    return res.status(500).json({
      message: 'Could not update your account details.',
    });
  }
}

module.exports = {
  getCustomerProfile,
  updateCustomerProfile,
};
