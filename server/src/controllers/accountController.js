
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { z } = require('zod');
const { db } = require('../config/firebaseAdmin');

const usernameSchema = z.string()
  .trim()
  .min(3)
  .max(24)
  .regex(/^[a-zA-Z0-9_]+$/);

const profileSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  username: usernameSchema.optional(),
  newPassword: z.string().min(8).max(72).optional(),
}).refine(
  data => data.username !== undefined || data.newPassword !== undefined,
  { message: 'Enter a new username or password.' }
);

async function getAdminProfile(req, res) {
  try {
    const [adminDoc, credentialDoc] = await Promise.all([
      db.collection('admins').doc(req.user.uid).get(),
      db.collection('credentials').doc(req.user.uid).get(),
    ]);

    if (!adminDoc.exists || !credentialDoc.exists) {
      return res.status(404).json({ message: 'Admin account not found.' });
    }

    return res.json({
      profile: {
        uid: req.user.uid,
        username: adminDoc.data().username || credentialDoc.data().username,
      },
    });
  } catch (error) {
    console.error('Admin profile error:', error.message);
    return res.status(500).json({ message: 'Could not load admin profile.' });
  }
}

async function updateAdminProfile(req, res) {
  const result = profileSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: 'Invalid account details.',
      errors: result.error.issues.map(issue => issue.message),
    });
  }

  try {
    const uid = req.user.uid;
    const { currentPassword, newPassword } = result.data;
    const newUsername = result.data.username?.toLowerCase();

    const credentialRef = db.collection('credentials').doc(uid);
    const adminRef = db.collection('admins').doc(uid);

    const [credentialDoc, adminDoc] = await Promise.all([
      credentialRef.get(),
      adminRef.get(),
    ]);

    if (!credentialDoc.exists || !adminDoc.exists) {
      return res.status(404).json({ message: 'Admin account not found.' });
    }

    const credentials = credentialDoc.data();

    if (credentials.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required.' });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      credentials.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    const oldUsername = credentials.username.toLowerCase();
    const usernameChanged = !!newUsername && newUsername !== oldUsername;

    if (usernameChanged) {
      const newUsernameRef = db.collection('usernames').doc(newUsername);
      const existingUsername = await newUsernameRef.get();

      if (existingUsername.exists) {
        return res.status(409).json({ message: 'That username is already taken.' });
      }
    }

    const updates = {};
    if (newUsername) updates.username = newUsername;
    if (newPassword) {
      updates.passwordHash = await bcrypt.hash(newPassword, 12);
    }

    await db.runTransaction(async transaction => {
      const freshCredential = await transaction.get(credentialRef);
      const freshAdmin = await transaction.get(adminRef);

      if (!freshCredential.exists || !freshAdmin.exists) {
        throw new Error('ADMIN_NOT_FOUND');
      }

      if (usernameChanged) {
        const oldUsernameRef = db.collection('usernames').doc(oldUsername);
        const newUsernameRef = db.collection('usernames').doc(newUsername);

        const oldUsernameDoc = await transaction.get(oldUsernameRef);
        const newUsernameDoc = await transaction.get(newUsernameRef);

        if (newUsernameDoc.exists) {
          throw new Error('USERNAME_TAKEN');
        }

        if (
          oldUsernameDoc.exists &&
          oldUsernameDoc.data().uid !== uid
        ) {
          throw new Error('USERNAME_MAPPING_INVALID');
        }

        transaction.delete(oldUsernameRef);
        transaction.create(newUsernameRef, { uid });
      }

      transaction.update(credentialRef, updates);

      if (usernameChanged) {
        transaction.update(adminRef, { username: newUsername });
      }
    });

    return res.json({
      message: 'Admin account updated successfully.',
      username: newUsername || oldUsername,
    });
  } catch (error) {
    if (error.message === 'USERNAME_TAKEN') {
      return res.status(409).json({ message: 'That username is already taken.' });
    }

    if (error.message === 'ADMIN_NOT_FOUND') {
      return res.status(404).json({ message: 'Admin account not found.' });
    }

    console.error('Admin profile update error:', error.message);
    return res.status(500).json({ message: 'Could not update admin account.' });
  }
}

async function resetCustomerPassword(req, res) {
  try {
    const uid = req.params.uid;

    const customerRef = db.collection('users').doc(uid);
    const credentialRef = db.collection('credentials').doc(uid);

    const [customerDoc, credentialDoc] = await Promise.all([
      customerRef.get(),
      credentialRef.get(),
    ]);

    if (
      !customerDoc.exists ||
      customerDoc.data().role !== 'customer' ||
      !credentialDoc.exists ||
      credentialDoc.data().role !== 'customer'
    ) {
      return res.status(404).json({ message: 'Customer account not found.' });
    }

    const customer = customerDoc.data();

    if (!['pending', 'approved'].includes(customer.status)) {
      return res.status(400).json({
        message: 'This customer account cannot be recovered.',
      });
    }

    const temporaryPassword = crypto.randomBytes(9).toString('base64url');
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    await credentialRef.update({
      passwordHash,
      passwordResetAt: new Date().toISOString(),
      passwordResetBy: req.user.uid,
    });

    return res.json({
      message: 'Temporary password generated. Share it privately with the customer.',
      customer: {
        uid,
        username: customer.username,
        shopName: customer.shopName,
        phoneNumber: customer.phoneNumber || '',
      },
      temporaryPassword,
    });
  } catch (error) {
    console.error('Customer password reset error:', error.message);
    return res.status(500).json({
      message: 'Could not reset the customer password.',
    });
  }
}

module.exports = {
  getAdminProfile,
  updateAdminProfile,
  resetCustomerPassword,
};
