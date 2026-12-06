const { z } = require('zod');
const { db, admin } = require('../config/firebaseAdmin');

const tokenSchema = z.object({
  pushToken: z.string().regex(
    /^Expo(nent)?PushToken\[[^\]]+\]$/,
    'Invalid Expo push token.'
  ),
}).strict();

async function registerAdminPushToken(req, res) {
  const parsed = tokenSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'A valid Expo push token is required.',
    });
  }

  try {
    await db.collection('admins').doc(req.user.uid).set({
      expoPushToken: parsed.data.pushToken,
      pushTokenUpdatedAt: new Date().toISOString(),
    }, { merge: true });

    return res.json({ message: 'Notification device registered.' });
  } catch (error) {
    console.error('Register admin push token error:', error.message);
    return res.status(500).json({
      message: 'Could not register this notification device.',
    });
  }
}

async function removeAdminPushToken(req, res) {
  try {
    await db.collection('admins').doc(req.user.uid).set({
      expoPushToken: admin.firestore.FieldValue.delete(),
      pushTokenUpdatedAt: new Date().toISOString(),
    }, { merge: true });

    return res.json({ message: 'Notification device unregistered.' });
  } catch (error) {
    console.error('Remove admin push token error:', error.message);
    return res.status(500).json({
      message: 'Could not unregister this notification device.',
    });
  }
}

module.exports = {
  registerAdminPushToken,
  removeAdminPushToken,
};
