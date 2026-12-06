const { z } = require('zod');
const { db } = require('../config/firebaseAdmin');
const { notifyAdminsOfNewOrder } = require('../services/pushService');

const orderSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().int().min(1).max(10000),
  })).min(1).max(100),
});

const allowedStatuses = [
  'pending',
  'confirmed',
  'dispatched',
  'completed',
  'cancelled',
];

function priceForQuantity(breaks, quantity) {
  const sorted = [...breaks].sort((a, b) => a.minQty - b.minQty);
  let selected = sorted[0];

  for (const item of sorted) {
    if (quantity >= item.minQty) selected = item;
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

  if (blockedTiers.includes(tier)) return false;
  if (blockedCustomerIds.includes(customerId)) return false;

  if (allowedTiers.length || allowedCustomerIds.length) {
    return allowedTiers.includes(tier) ||
      allowedCustomerIds.includes(customerId);
  }

  return true;
}

async function createOrder(req, res) {
  const parsed = orderSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: 'Provide valid products and quantities.' });
  }

  const seen = new Set();
  for (const item of parsed.data.items) {
    if (seen.has(item.productId)) {
      return res.status(400).json({ message: 'Each product should appear only once in an order.' });
    }
    seen.add(item.productId);
  }

  const tier = req.customer?.tier;
  if (!['retailer', 'small_dealer', 'wholesaler'].includes(tier)) {
    return res.status(403).json({ message: 'Your account pricing is not configured.' });
  }

  try {
    const orderRef = db.collection('orders').doc();
    const now = new Date().toISOString();

    const result = await db.runTransaction(async (transaction) => {
      const productRefs = parsed.data.items.map((item) =>
        db.collection('products').doc(item.productId)
      );

      const productDocs = await Promise.all(
        productRefs.map((ref) => transaction.get(ref))
      );

      const overrideRefs = parsed.data.items.map((item) =>
        db.collection('customerPrices').doc(`${req.user.uid}_${item.productId}`)
      );

      const overrideDocs = await Promise.all(
        overrideRefs.map((ref) => transaction.get(ref))
      );

      const orderItems = [];
      let totalAmount = 0;

      for (let i = 0; i < parsed.data.items.length; i++) {
        const requested = parsed.data.items[i];
        const productDoc = productDocs[i];

        if (!productDoc.exists) {
          throw new Error(`Product not found: ${requested.productId}`);
        }

        const product = productDoc.data();

        if (product.active !== true) {
          throw new Error(`${product.name} is not currently available.`);
        }

        if (!isProductAvailableToCustomer(product, {
          uid: req.user.uid,
          tier,
        })) {
          throw new Error(`${product.name} is not available to your account.`);
        }

        if (!Number.isInteger(product.stock) || product.stock < requested.quantity) {
          throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock || 0}.`);
        }

        const override = overrideDocs[i].exists
          ? overrideDocs[i].data()
          : null;

        const breaks = override?.priceBreaks || product.pricing?.[tier] || [];

        if (!Array.isArray(breaks) || breaks.length === 0) {
          throw new Error(`Pricing is not configured for ${product.name}.`);
        }

        const unitPrice = priceForQuantity(breaks, requested.quantity);
        const lineTotal = unitPrice * requested.quantity;

        orderItems.push({
          productId: productDoc.id,
          name: product.name,
          category: product.category || '',
          grade: product.grade || 'Standard',
          quantity: requested.quantity,
          unitPrice,
          lineTotal,
        });

        totalAmount += lineTotal;

        transaction.update(productRefs[i], {
          stock: product.stock - requested.quantity,
          updatedAt: now,
        });
      }

      const order = {
        customerId: req.user.uid,
        customer: {
          shopName: req.customer.shopName || '',
          username: req.customer.username || '',
          phoneNumber: req.customer.phoneNumber || '',
          city: req.customer.city || '',
        },
        items: orderItems,
        totalAmount,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      };

      transaction.set(orderRef, order);

      return {
        orderId: orderRef.id,
        ...order,
      };
    });

    // Send notification only after the order transaction commits.
    // The notification service handles its own errors.
    void notifyAdminsOfNewOrder(result);

    return res.status(201).json({
      message: 'Your order has been placed.',
      order: result,
    });
  } catch (error) {
    console.error('Create order error:', error.message);
    const status = /not found|not currently available|Insufficient stock|not configured/i.test(error.message)
      ? 400
      : 500;

    return res.status(status).json({
      message: status === 400 ? error.message : 'Could not place your order.',
    });
  }
}

async function getCustomerOrders(req, res) {
  try {
    const snapshot = await db.collection('orders')
      .where('customerId', '==', req.user.uid)
      .get();

    const orders = snapshot.docs.map((doc) => ({
      orderId: doc.id,
      ...doc.data(),
    }));

    orders.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    return res.json({ orders });
  } catch (error) {
    console.error('Customer orders error:', error.message);
    return res.status(500).json({ message: 'Could not retrieve your orders.' });
  }
}

async function getAllOrders(req, res) {
  try {
    const snapshot = await db.collection('orders').get();

    const orders = snapshot.docs.map((doc) => ({
      orderId: doc.id,
      ...doc.data(),
    }));

    orders.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    return res.json({ orders });
  } catch (error) {
    console.error('Admin orders error:', error.message);
    return res.status(500).json({ message: 'Could not retrieve orders.' });
  }
}

async function updateOrderStatus(req, res) {
  const status = req.body?.status;

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid order status.' });
  }

  const transitions = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['dispatched', 'cancelled'],
    dispatched: ['completed'],
    completed: [],
    cancelled: [],
  };

  try {
    const ref = db.collection('orders').doc(req.params.orderId);
    const result = await db.runTransaction(async (transaction) => {
      const orderDoc = await transaction.get(ref);

      if (!orderDoc.exists) {
        return { notFound: true };
      }

      const order = orderDoc.data();
      const currentStatus = order.status;

      if (!transitions[currentStatus] ||
          !transitions[currentStatus].includes(status)) {
        throw new Error(
          `Invalid order transition: ${currentStatus} to ${status}.`
        );
      }

      // Read every product before writing anything to the transaction.
      if (status === 'cancelled') {
        if (!Array.isArray(order.items) || order.items.length === 0) {
          throw new Error('Order items are missing; stock cannot be restored safely.');
        }

        const quantitiesByProduct = new Map();

        for (const item of order.items) {
          if (
            !item.productId ||
            !Number.isInteger(item.quantity) ||
            item.quantity < 1
          ) {
            throw new Error('Order contains invalid items; stock cannot be restored safely.');
          }

          quantitiesByProduct.set(
            item.productId,
            (quantitiesByProduct.get(item.productId) || 0) + item.quantity
          );
        }

        const productRefs = Array.from(quantitiesByProduct.keys()).map(
          productId => db.collection('products').doc(productId)
        );

        const productDocs = await Promise.all(
          productRefs.map(productRef => transaction.get(productRef))
        );

        for (let i = 0; i < productRefs.length; i++) {
          if (!productDocs[i].exists) {
            throw new Error(
              `Product ${productRefs[i].id} no longer exists; stock restoration was not completed.`
            );
          }

          const product = productDocs[i].data();
          if (!Number.isInteger(product.stock) || product.stock < 0) {
            throw new Error(
              `Product ${productRefs[i].id} has invalid stock; restoration was not completed.`
            );
          }
        }

        const now = new Date().toISOString();

        for (let i = 0; i < productRefs.length; i++) {
          const product = productDocs[i].data();
          const quantity = quantitiesByProduct.get(productRefs[i].id);

          transaction.update(productRefs[i], {
            stock: product.stock + quantity,
            updatedAt: now,
          });
        }

        transaction.update(ref, {
          status,
          cancelledAt: now,
          updatedAt: now,
        });

        return {
          orderId: ref.id,
          status,
          stockRestored: true,
        };
      }

      const now = new Date().toISOString();
      transaction.update(ref, {
        status,
        updatedAt: now,
      });

      return {
        orderId: ref.id,
        status,
        stockRestored: false,
      };
    });

    if (result.notFound) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    return res.json({
      message: status === 'cancelled'
        ? 'Order cancelled and stock restored.'
        : 'Order status updated.',
      ...result,
    });
  } catch (error) {
    console.error('Update order status error:', error.message);

    if (
      error.message.startsWith('Invalid order transition:') ||
      error.message.includes('stock cannot be restored safely') ||
      error.message.includes('stock was not completed') ||
      error.message.includes('restoration was not completed')
    ) {
      return res.status(400).json({ message: error.message });
    }

    return res.status(500).json({ message: 'Could not update order status.' });
  }
}

module.exports = {
  createOrder,
  getCustomerOrders,
  getAllOrders,
  updateOrderStatus,
};
