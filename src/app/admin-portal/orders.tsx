
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import AdminSection from '../../components/AdminSection';
import { apiRequest } from '../../services/api';

type OrderItem = {
  productId: string;
  name?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

type Order = {
  id?: string;
  orderId?: string;
  customerId: string;
  customer?: {
    shopName?: string;
    username?: string;
    phoneNumber?: string;
    city?: string;
  };
  items: OrderItem[];
  totalAmount: number;
  status: string;
  createdAt?: string;
};

const STATUSES = ['confirmed', 'dispatched', 'completed', 'cancelled'];

export default function OrdersScreen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const result = await apiRequest<{ orders: Order[] }>('/admin/orders');
      setOrders(result.orders || []);
    } catch (error: any) {
      Alert.alert('Orders', error.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const updateStatus = (order: Order, status: string) => {
    const orderId = order.id || order.orderId;

    if (!orderId) {
      Alert.alert('Error', 'This order has no ID.');
      return;
    }

    Alert.alert(
      'Update order',
      `Change this order to ${status}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setUpdating(orderId);
            try {
              await apiRequest(`/admin/orders/${orderId}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status }),
              });
              await loadOrders();
            } catch (error: any) {
              Alert.alert('Update failed', error.message || 'Could not update order.');
            } finally {
              setUpdating(null);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      <AdminSection
        title="Orders"
        description="View customer orders and manage their progress."
      />

      <View style={styles.toolbar}>
        <Text style={styles.count}>{orders.length} orders</Text>
        <Pressable style={styles.refreshButton} onPress={loadOrders}>
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#08777A" style={styles.loader} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {orders.length === 0 ? (
            <Text style={styles.empty}>No orders received yet.</Text>
          ) : (
            orders.map((order, index) => {
              const orderId = order.id || order.orderId || `order-${index}`;
              const customer = order.customer || {};

              return (
                <View key={orderId} style={styles.card}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.orderTitle}>
                      Order #{String(orderId).slice(-8)}
                    </Text>
                    <Text style={styles.status}>
                      {(order.status || 'pending').toUpperCase()}
                    </Text>
                  </View>

                  <Text style={styles.customerName}>
                    {customer.shopName || customer.username || 'Customer'}
                  </Text>
                  {!!customer.phoneNumber && (
                    <Text style={styles.detail}>{customer.phoneNumber}</Text>
                  )}
                  {!!customer.city && (
                    <Text style={styles.detail}>{customer.city}</Text>
                  )}

                  <View style={styles.separator} />

                  {(order.items || []).map((item, itemIndex) => (
                    <View key={`${item.productId}-${itemIndex}`} style={styles.itemRow}>
                      <Text style={styles.itemName}>
                        {item.name || item.productId} × {item.quantity}
                      </Text>
                      <Text style={styles.itemPrice}>
                        Rs. {Number(item.lineTotal || 0).toLocaleString()}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Order total</Text>
                    <Text style={styles.total}>
                      Rs. {Number(order.totalAmount || 0).toLocaleString()}
                    </Text>
                  </View>

                  {order.status !== 'completed' &&
                    order.status !== 'cancelled' && (
                      <View style={styles.actions}>
                        {STATUSES.map((status) => (
                          <Pressable
                            key={status}
                            disabled={updating === orderId}
                            style={[
                              styles.statusButton,
                              status === 'cancelled' && styles.cancelButton,
                              status === 'completed' && styles.completeButton,
                            ]}
                            onPress={() => updateStatus(order, status)}
                          >
                            <Text style={styles.buttonText}>
                              {status === 'confirmed'
                                ? 'Confirm'
                                : status === 'dispatched'
                                  ? 'Dispatch'
                                  : status === 'completed'
                                    ? 'Complete'
                                    : 'Cancel'}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    )}

                  {updating === orderId && (
                    <ActivityIndicator color="#08777A" style={styles.updating} />
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3FAFA',
  },
  toolbar: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  count: {
    color: '#252525',
    fontWeight: '700',
  },
  refreshButton: {
    backgroundColor: '#08777A',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 8,
  },
  refreshText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  loader: {
    marginTop: 40,
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  empty: {
    textAlign: 'center',
    color: '#707070',
    marginTop: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#DCECEC',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  orderTitle: {
    color: '#08777A',
    fontSize: 16,
    fontWeight: '900',
  },
  status: {
    color: '#08777A',
    fontSize: 11,
    fontWeight: '900',
  },
  customerName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#252525',
  },
  detail: {
    color: '#707070',
    fontSize: 13,
    marginTop: 3,
  },
  separator: {
    height: 1,
    backgroundColor: '#DCECEC',
    marginVertical: 12,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 10,
  },
  itemName: {
    flex: 1,
    color: '#252525',
    fontSize: 13,
  },
  itemPrice: {
    color: '#252525',
    fontSize: 13,
    fontWeight: '700',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#DCECEC',
  },
  totalLabel: {
    color: '#252525',
    fontWeight: '800',
  },
  total: {
    color: '#08777A',
    fontSize: 16,
    fontWeight: '900',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 14,
  },
  statusButton: {
    backgroundColor: '#08777A',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 7,
  },
  cancelButton: {
    backgroundColor: '#A33A3A',
  },
  completeButton: {
    backgroundColor: '#276B45',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  updating: {
    marginTop: 10,
  },
});
