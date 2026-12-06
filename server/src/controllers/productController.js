
const { z } = require('zod');
const { db } = require('../config/firebaseAdmin');

const priceBreakSchema = z.object({
  minQty: z.number().int().min(1),
  unitPrice: z.number().positive(),
});

const priceBreaksSchema = z.array(priceBreakSchema).min(1).superRefine(
  (breaks, context) => {
    const quantities = breaks.map(item => item.minQty);

    if (!quantities.includes(1)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Every price list must include a starting bracket at quantity 1.',
      });
    }

    if (new Set(quantities).size !== quantities.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Each quantity bracket must have a unique minimum quantity.',
      });
    }
  }
);

const pricingSchema = z.object({
  retailer: priceBreaksSchema,
  small_dealer: priceBreaksSchema,
  wholesaler: priceBreaksSchema,
});

const productSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).default(''),
  category: z.string().trim().min(2).max(60),
  imageUrl: z.string().url().optional().or(z.literal('')),
  grade: z.string().trim().max(40).default('Standard'),
  stock: z.number().int().min(0),
  pricing: pricingSchema,
  active: z.boolean().default(true),
  availability: z.object({
    blockedTiers: z.array(z.enum(['retailer', 'small_dealer', 'wholesaler'])).default([]),
    blockedCustomerIds: z.array(z.string().min(1)).default([]),
    allowedTiers: z.array(z.enum(['retailer', 'small_dealer', 'wholesaler'])).default([]),
    allowedCustomerIds: z.array(z.string().min(1)).default([]),
  }).default({
    blockedTiers: [],
    blockedCustomerIds: [],
    allowedTiers: [],
    allowedCustomerIds: [],
  }),
});

const updateProductSchema = productSchema.partial();

function getPriceForQuantity(priceBreaks, quantity) {
  const sorted = [...priceBreaks].sort(
    (a, b) => a.minQty - b.minQty
  );

  let selected = sorted[0];

  for (const priceBreak of sorted) {
    if (quantity >= priceBreak.minQty) {
      selected = priceBreak;
    }
  }

  return selected.unitPrice;
}

function isProductAvailableToCustomer(product, customer) {
  const rules = product.availability || {};
  const tier = customer.tier;
  const customerId = customer.uid;

  const blockedTiers = rules.blockedTiers || [];
  const blockedCustomerIds = rules.blockedCustomerIds || [];
  const allowedTiers = rules.allowedTiers || [];
  const allowedCustomerIds = rules.allowedCustomerIds || [];

  // Explicit blocks always take priority.
  if (blockedTiers.includes(tier)) return false;
  if (blockedCustomerIds.includes(customerId)) return false;

  // If either allow-list is configured, the customer must match one.
  if (allowedTiers.length || allowedCustomerIds.length) {
    return allowedTiers.includes(tier) ||
      allowedCustomerIds.includes(customerId);
  }

  // Existing products with no availability rules remain visible.
  return true;
}

async function createProduct(req, res) {
  const result = productSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: 'Invalid product details.',
      errors: result.error.issues.map((issue) => issue.message),
    });
  }

  try {
    const now = new Date().toISOString();

    const product = {
      ...result.data,
      createdAt: now,
      updatedAt: now,
      createdBy: req.user.uid,
    };

    const productRef = await db.collection('products').add(product);

    return res.status(201).json({
      message: 'Product created successfully.',
      productId: productRef.id,
      product,
    });
  } catch (error) {
    console.error('Create product error:', error.message);
    return res.status(500).json({
      message: 'Could not create product.',
    });
  }
}

async function getAllProducts(req, res) {
  try {
    const snapshot = await db.collection('products').get();

    return res.json({
      count: snapshot.size,
      products: snapshot.docs.map((doc) => ({
        productId: doc.id,
        ...doc.data(),
      })),
    });
  } catch (error) {
    console.error('Get products error:', error.message);
    return res.status(500).json({
      message: 'Could not retrieve products.',
    });
  }
}

async function updateProduct(req, res) {
  const result = updateProductSchema.safeParse(req.body);

  if (!result.success || Object.keys(result.data || {}).length === 0) {
    return res.status(400).json({
      message: 'Provide valid product details to update.',
      errors: result.success
        ? []
        : result.error.issues.map((issue) => issue.message),
    });
  }

  try {
    const productRef = db.collection('products').doc(req.params.productId);
    const productDoc = await productRef.get();

    if (!productDoc.exists) {
      return res.status(404).json({
        message: 'Product not found.',
      });
    }

    await productRef.update({
      ...result.data,
      updatedAt: new Date().toISOString(),
    });

    return res.json({
      message: 'Product updated successfully.',
      productId: req.params.productId,
    });
  } catch (error) {
    console.error('Update product error:', error.message);
    return res.status(500).json({
      message: 'Could not update product.',
    });
  }
}

async function deleteProduct(req, res) {
  try {
    const productRef = db.collection('products').doc(req.params.productId);
    const productDoc = await productRef.get();

    if (!productDoc.exists) {
      return res.status(404).json({
        message: 'Product not found.',
      });
    }

    await productRef.delete();

    return res.json({
      message: 'Product deleted successfully.',
      productId: req.params.productId,
    });
  } catch (error) {
    console.error('Delete product error:', error.message);
    return res.status(500).json({
      message: 'Could not delete product.',
    });
  }
}

async function getCustomerProducts(req, res) {
  try {
    const quantityValue = Number(req.query.quantity || 1);

    if (!Number.isInteger(quantityValue) ||
        quantityValue < 1 ||
        quantityValue > 10000) {
      return res.status(400).json({
        message: 'Quantity must be a whole number between 1 and 10000.',
      });
    }

    const tier = req.customer.tier;

    if (!['retailer', 'small_dealer', 'wholesaler'].includes(tier)) {
      return res.status(403).json({
        message: 'Customer pricing is not configured.',
      });
    }

    const snapshot = await db.collection('products')
      .where('active', '==', true)
      .get();

    const customerIdentity = {
      uid: req.user.uid,
      tier,
    };

    const visibleDocs = snapshot.docs.filter((doc) =>
      isProductAvailableToCustomer(doc.data(), customerIdentity)
    );

    const products = await Promise.all(
      visibleDocs.map(async (doc) => {
        const product = doc.data();

        const overrideDoc = await db.collection('customerPrices')
          .doc(`${req.user.uid}_${doc.id}`)
          .get();

        const override = overrideDoc.exists
          ? overrideDoc.data()
          : null;

        const priceBreaks = override?.priceBreaks ||
          product.pricing?.[tier] || [];

        if (!priceBreaks.length) {
          return null;
        }

        return {
          productId: doc.id,
          name: product.name,
          description: product.description,
          category: product.category,
          imageUrl: product.imageUrl || '',
          grade: product.grade,
          stock: product.stock,
          unitPrice: getPriceForQuantity(priceBreaks, quantityValue),
          requestedQuantity: quantityValue,
        };
      })
    );

    return res.json({
      count: products.filter(Boolean).length,
      products: products.filter(Boolean),
    });
  } catch (error) {
    console.error('Customer catalogue error:', error.message);
    return res.status(500).json({
      message: 'Could not retrieve product catalogue.',
    });
  }
}

module.exports = {
  createProduct,
  getAllProducts,
  updateProduct,
  deleteProduct,
  getCustomerProducts,
};
