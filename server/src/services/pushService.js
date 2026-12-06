const { db } = require('../config/firebaseAdmin');

const TOKEN_PATTERN = /^Expo(nent)?PushToken\[[^\]]+\]$/;

async function notifyAdminsOfNewOrder(order) {
  try {
    const snapshot = await db.collection('admins').get();

    const tokens = [...new Set(
      snapshot.docs
        .map((doc) => doc.data().expoPushToken)
        .filter((token) =>
          typeof token === 'string' && TOKEN_PATTERN.test(token)
        )
    )];

    if (tokens.length === 0) {
      console.log('New order notification skipped: no registered admin devices.');
      return;
    }

    const shopName = order.customer?.shopName || 'A customer';
    const messages = tokens.map((token) => ({
      to: token,
      sound: 'default',
      title: 'New Order Received',
      body: `${shopName} placed a new order. Order total: Rs. ${Number(order.totalAmount).toLocaleString('en-PK')}`,
      data: {
        orderId: order.orderId,
        screen: 'orders',
      },
      channelId: 'default',
      priority: 'high',
    }));

    // Expo recommends sending messages in batches of up to 100.
    for (let i = 0; i < messages.length; i += 100) {
      const batch = messages.slice(i, i + 100);

      const response = await fetch(
        'https://exp.host/--/api/v2/push/send',
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-Encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(batch),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        console.error('Expo push service error:', result);
        continue;
      }

      const errors = (result.data || []).filter(
        (ticket) => ticket.status === 'error'
      );

      if (errors.length) {
        console.error('Some admin notifications failed:', errors);
      }
    }
  } catch (error) {
    // Notification failure must never affect a successfully placed order.
    console.error('Admin push notification error:', error.message);
  }
}

module.exports = { notifyAdminsOfNewOrder };
