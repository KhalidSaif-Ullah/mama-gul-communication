
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { db, auth } = require('../config/firebaseAdmin');

const registerSchema = z.object({
  username: z.string().trim().min(3).max(24)
    .regex(/^[a-zA-Z0-9_]+$/),
  password: z.string().min(8).max(72),
  shopName: z.string().trim().min(2).max(100),
  phoneNumber: z.string().trim().min(5).max(25),
  city: z.string().trim().min(2).max(60),
});

const loginSchema = z.object({
  username: z.string().trim().min(3).max(24),
  password: z.string().min(1).max(72),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(8).max(72),
});

async function register(req, res) {
  let firebaseUser;

  try {
    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        message: 'Invalid registration details.',
        errors: result.error.issues.map(issue => issue.message),
      });
    }

    const {
      username,
      password,
      shopName,
      phoneNumber,
      city,
    } = result.data;

    const normalizedUsername = username.toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);

    firebaseUser = await auth.createUser({
      displayName: shopName,
      disabled: false,
    });

    const uid = firebaseUser.uid;
    const createdAt = new Date().toISOString();

    await db.runTransaction(async transaction => {
      const usernameRef = db.collection('usernames')
        .doc(normalizedUsername);

      const usernameDoc = await transaction.get(usernameRef);

      if (usernameDoc.exists) {
        throw new Error('USERNAME_TAKEN');
      }

      transaction.create(usernameRef, { uid });

      transaction.create(
        db.collection('credentials').doc(uid),
        {
          username: normalizedUsername,
          passwordHash,
          role: 'customer',
          createdAt,
        }
      );

      transaction.create(
        db.collection('users').doc(uid),
        {
          uid,
          username: normalizedUsername,
          phoneNumber,
          shopName,
          city,
          role: 'customer',
          status: 'pending',
          createdAt,
        }
      );
    });

    return res.status(201).json({
      message: 'Registration submitted. Wait for admin approval.',
      uid,
      username: normalizedUsername,
      status: 'pending',
    });
  } catch (error) {
    if (firebaseUser) {
      await auth.deleteUser(firebaseUser.uid).catch(() => {});
    }

    if (error.message === 'USERNAME_TAKEN') {
      return res.status(409).json({
        message: 'This username is already taken.',
      });
    }

    console.error('Registration error:', error.message);

    return res.status(500).json({
      message: 'Registration failed. Please try again.',
    });
  }
}

async function login(req, res) {
  try {
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        message: 'Enter a valid username and password.',
      });
    }

    const username = result.data.username.toLowerCase();
    const { password } = result.data;

    const usernameDoc = await db.collection('usernames')
      .doc(username)
      .get();

    if (!usernameDoc.exists) {
      return res.status(401).json({
        message: 'Invalid username or password.',
      });
    }

    const uid = usernameDoc.data().uid;

    const credentialDoc = await db.collection('credentials')
      .doc(uid)
      .get();

    if (!credentialDoc.exists) {
      return res.status(401).json({
        message: 'Invalid username or password.',
      });
    }

    const credentials = credentialDoc.data();

    const passwordMatches = await bcrypt.compare(
      password,
      credentials.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'Invalid username or password.',
      });
    }

    let profile;
    const role = credentials.role;

    if (role === 'customer') {
      const profileDoc = await db.collection('users')
        .doc(uid)
        .get();

      if (!profileDoc.exists) {
        return res.status(403).json({
          message: 'Customer profile not found.',
        });
      }

      profile = profileDoc.data();

      if (profile.status === 'pending') {
        return res.status(403).json({
          status: 'pending',
          message: 'Your account is waiting for admin approval.',
        });
      }

      if (profile.status !== 'approved') {
        return res.status(403).json({
          status: 'rejected',
          message: 'Your account has not been approved.',
        });
      }
    } else if (role === 'admin') {
      const adminDoc = await db.collection('admins')
        .doc(uid)
        .get();

      if (!adminDoc.exists) {
        return res.status(403).json({
          message: 'Admin account is not authorized.',
        });
      }

      profile = adminDoc.data();
    } else {
      return res.status(403).json({
        message: 'Account role is not recognized.',
      });
    }

    const customToken = await auth.createCustomToken(uid, { role });

    const responseProfile = role === 'customer'
      ? Object.fromEntries(
          Object.entries(profile).filter(([key]) => key !== 'tier')
        )
      : profile;

    return res.status(200).json({
      message: 'Login successful.',
      token: customToken,
      uid,
      role,
      profile: responseProfile,
    });
  } catch (error) {
    console.error('Login error:', error.message);

    return res.status(500).json({
      message: 'Login failed. Please try again.',
    });
  }
}

async function changeCustomerPassword(req, res) {
  const result = changePasswordSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: 'Enter your current password and a new password of at least 8 characters.',
    });
  }

  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({
        message: 'Customer access required.',
      });
    }

    const uid = req.user.uid;

    const [customerDoc, credentialDoc] = await Promise.all([
      db.collection('users').doc(uid).get(),
      db.collection('credentials').doc(uid).get(),
    ]);

    if (!customerDoc.exists || customerDoc.data().status !== 'approved') {
      return res.status(403).json({
        message: 'An approved customer account is required.',
      });
    }

    if (!credentialDoc.exists || credentialDoc.data().role !== 'customer') {
      return res.status(404).json({
        message: 'Customer account not found.',
      });
    }

    const credentials = credentialDoc.data();

    const matches = await bcrypt.compare(
      result.data.currentPassword,
      credentials.passwordHash
    );

    if (!matches) {
      return res.status(401).json({
        message: 'Current password is incorrect.',
      });
    }

    const newPasswordHash = await bcrypt.hash(
      result.data.newPassword,
      12
    );

    await db.collection('credentials').doc(uid).update({
      passwordHash: newPasswordHash,
      passwordChangedAt: new Date().toISOString(),
    });

    return res.json({
      message: 'Password changed successfully.',
    });
  } catch (error) {
    console.error('Customer password change error:', error.message);

    return res.status(500).json({
      message: 'Could not change the password.',
    });
  }
}

module.exports = {
  register,
  login,
  changeCustomerPassword,
};