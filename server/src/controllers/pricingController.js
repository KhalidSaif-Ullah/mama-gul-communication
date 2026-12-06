const { z } = require('zod');
const { db } = require('../config/firebaseAdmin');

const priceBreaksSchema = z.array(
  z.object({
    minQty: z.number().int().min(1),
    unitPrice: z.number().positive(),
  })
).min(1).superRefine((breaks, context) => {
  const quantities = breaks.map(item => item.minQty);

  if (!quantities.includes(1)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Customer price overrides must include a starting bracket at quantity 1.',
    });
  }

  if (new Set(quantities).size !== quantities.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Each quantity bracket must have a unique minimum quantity.',
    });
  }
});

async function getCustomerPriceOverrides(req, res) {
  try {
    const customerRef = db.collection('users').doc(req.params.uid);
    const customerDoc = await customerRef.get();

    if (!customerDoc.exists ||
        customerDoc.data().role !== 'customer') {
      return res.status(404).json({
        message: 'Customer not found.',
      });
    }

    const snapshot = await db.collection('customerPrices')
      .where('uid', '==', req.params.uid)
      .get();

    return res.json({
      count: snapshot.size,
      overrides: snapshot.docs.map(doc => ({
        productId: doc.data().productId,
        priceBreaks: doc.data().priceBreaks || [],
        updatedAt: doc.data().updatedAt || null,
      })),
    });
  } catch (error) {
    console.error('Get customer overrides error:', error.message);
    return res.status(500).json({
      message: 'Could not retrieve customer price overrides.',
    });
  }
}

async function saveCustomerPriceOverride(req, res) {
  const result = priceBreaksSchema.safeParse(req.body.priceBreaks);

  if (!result.success) {
    return res.status(400).json({
      message: 'Invalid price brackets.',
      errors: result.error.issues.map(issue => issue.message),
    });
  }

  try {
    const uid = req.params.uid;
    const productId = req.params.productId;

    const [customerDoc, productDoc] = await Promise.all([
      db.collection('users').doc(uid).get(),
      db.collection('products').doc(productId).get(),
    ]);

    if (!customerDoc.exists ||
        customerDoc.data().role !== 'customer') {
      return res.status(404).json({
        message: 'Customer not found.',
      });
    }

    if (customerDoc.data().status !== 'approved') {
      return res.status(400).json({
        message: 'Price overrides can only be set for approved customers.',
      });
    }

    if (!productDoc.exists) {
      return res.status(404).json({
        message: 'Product not found.',
      });
    }

    const documentId = `${uid}_${productId}`;

    await db.collection('customerPrices').doc(documentId).set({
      uid,
      productId,
      priceBreaks: result.data,
      updatedAt: new Date().toISOString(),
      updatedBy: req.user.uid,
    });

    return res.json({
      message: 'Customer-specific prices saved.',
      uid,
      productId,
      priceBreaks: result.data,
    });
  } catch (error) {
    console.error('Save customer override error:', error.message);
    return res.status(500).json({
      message: 'Could not save customer-specific prices.',
    });
  }
}

async function deleteCustomerPriceOverride(req, res) {
  try {
    const documentId = `${req.params.uid}_${req.params.productId}`;
    const overrideRef = db.collection('customerPrices').doc(documentId);
    const overrideDoc = await overrideRef.get();

    if (!overrideDoc.exists) {
      return res.status(404).json({
        message: 'No individual price override exists.',
      });
    }

    await overrideRef.delete();

    return res.json({
      message: 'Individual price override removed. The customer will use tier pricing.',
    });
  } catch (error) {
    console.error('Delete customer override error:', error.message);
    return res.status(500).json({
      message: 'Could not remove customer price override.',
    });
  }
}

module.exports = {
  getCustomerPriceOverrides,
  saveCustomerPriceOverride,
  deleteCustomerPriceOverride,
};
