
const { z } = require('zod');
const { db, auth } = require('../config/firebaseAdmin');

const TIERS = ['retailer', 'small_dealer', 'wholesaler'];

const approvalSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  tier: z.enum(TIERS).optional(),
}).refine(
  data => data.status !== 'approved' || !!data.tier,
  { message: 'A pricing tier is required when approving a customer.' }
);

const tierSchema = z.object({
  tier: z.enum(TIERS),
});

function publicAdminCustomer(data) {
  return {
    uid: data.uid,
    username: data.username,
    shopName: data.shopName,
    phoneNumber: data.phoneNumber || '',
    city: data.city || '',
    status: data.status,
    tier: data.tier || null,
    createdAt: data.createdAt || null,
    reviewedAt: data.reviewedAt || null,
  };
}

async function deleteDocumentsInBatches(documents) {
  const batchSize = 450;

  for (let index = 0; index < documents.length; index += batchSize) {
    const batch = db.batch();
    const group = documents.slice(index, index + batchSize);

    group.forEach(doc => batch.delete(doc.ref));

    await batch.commit();
  }
}

async function deleteCustomerRelatedData(uid, username) {
  const batch = db.batch();

  batch.delete(db.collection('users').doc(uid));
  batch.delete(db.collection('credentials').doc(uid));

  if (username) {
    batch.delete(
      db.collection('usernames').doc(username.toLowerCase())
    );
  }

  await batch.commit();

  const priceSnapshot = await db.collection('customerPrices')
    .where('uid', '==', uid)
    .get();

  if (!priceSnapshot.empty) {
    await deleteDocumentsInBatches(priceSnapshot.docs);
  }

  try {
    await auth.deleteUser(uid);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') {
      throw error;
    }
  }
}

async function cleanupLegacyRejectedCustomers() {
  const snapshot = await db.collection('users')
    .where('role', '==', 'customer')
    .where('status', '==', 'rejected')
    .get();

  let deletedCount = 0;

  for (const doc of snapshot.docs) {
    const data = doc.data();

    await deleteCustomerRelatedData(
      doc.id,
      data.username || ''
    );

    deletedCount += 1;
  }

  return deletedCount;
}

async function getPendingCustomers(req, res) {
  try {
    const snapshot = await db.collection('users')
      .where('role', '==', 'customer')
      .where('status', '==', 'pending')
      .get();

    return res.json({
      count: snapshot.size,
      customers: snapshot.docs.map(doc =>
        publicAdminCustomer(doc.data())
      ),
    });
  } catch (error) {
    console.error('Pending customers error:', error.message);

    return res.status(500).json({
      message: 'Could not retrieve pending customers.',
    });
  }
}

async function getAllCustomers(req, res) {
  try {
    const cleaned = await cleanupLegacyRejectedCustomers();

    const snapshot = await db.collection('users')
      .where('role', '==', 'customer')
      .get();

    const customers = snapshot.docs
      .map(doc => publicAdminCustomer(doc.data()))
      .filter(customer =>
        customer.status === 'pending' ||
        customer.status === 'approved'
      );

    return res.json({
      count: customers.length,
      cleanedLegacyRejected: cleaned,
      customers,
    });
  } catch (error) {
    console.error('All customers error:', error.message);

    return res.status(500).json({
      message: 'Could not retrieve customers.',
    });
  }
}

async function getCustomerById(req, res) {
  try {
    const customerDoc = await db.collection('users')
      .doc(req.params.uid)
      .get();

    if (
      !customerDoc.exists ||
      customerDoc.data().role !== 'customer' ||
      customerDoc.data().status === 'rejected'
    ) {
      return res.status(404).json({
        message: 'Customer not found.',
      });
    }

    return res.json({
      customer: publicAdminCustomer(customerDoc.data()),
    });
  } catch (error) {
    console.error('Customer details error:', error.message);

    return res.status(500).json({
      message: 'Could not retrieve customer details.',
    });
  }
}

async function updateCustomerApproval(req, res) {
  const result = approvalSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: 'Invalid approval details.',
      errors: result.error.issues.map(issue => issue.message),
    });
  }

  try {
    const customerRef = db.collection('users').doc(req.params.uid);
    const customerDoc = await customerRef.get();

    if (
      !customerDoc.exists ||
      customerDoc.data().role !== 'customer'
    ) {
      return res.status(404).json({
        message: 'Customer not found.',
      });
    }

    const customerData = customerDoc.data();

    // Rejection is a deletion command, not a stored status.
    if (result.data.status === 'rejected') {
      await deleteCustomerRelatedData(
        req.params.uid,
        customerData.username || ''
      );

      return res.json({
        message: 'Customer permanently deleted.',
        uid: req.params.uid,
        status: 'deleted',
      });
    }

    if (customerData.status !== 'pending') {
      return res.status(400).json({
        message: 'Only pending customers can be approved.',
      });
    }

    const now = new Date().toISOString();

    await customerRef.update({
      status: 'approved',
      tier: result.data.tier,
      reviewedAt: now,
      reviewedBy: req.user.uid,
    });

    return res.json({
      message: 'Customer approved successfully.',
      uid: req.params.uid,
      status: 'approved',
      tier: result.data.tier,
    });
  } catch (error) {
    console.error('Customer approval/deletion error:', error.message);

    return res.status(500).json({
      message: 'Could not complete the customer approval or deletion.',
    });
  }
}

async function updateCustomerTier(req, res) {
  const result = tierSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: 'Select a valid pricing tier.',
    });
  }

  try {
    const customerRef = db.collection('users').doc(req.params.uid);
    const customerDoc = await customerRef.get();

    if (
      !customerDoc.exists ||
      customerDoc.data().role !== 'customer'
    ) {
      return res.status(404).json({
        message: 'Customer not found.',
      });
    }

    if (customerDoc.data().status !== 'approved') {
      return res.status(400).json({
        message: 'Only approved customers can have their tier changed.',
      });
    }

    await customerRef.update({
      tier: result.data.tier,
      tierUpdatedAt: new Date().toISOString(),
      tierUpdatedBy: req.user.uid,
    });

    return res.json({
      message: 'Customer pricing tier updated.',
      uid: req.params.uid,
      tier: result.data.tier,
    });
  } catch (error) {
    console.error('Customer tier update error:', error.message);

    return res.status(500).json({
      message: 'Could not update customer pricing tier.',
    });
  }
}

module.exports = {
  getPendingCustomers,
  getAllCustomers,
  getCustomerById,
  updateCustomerApproval,
  updateCustomerTier,
};
