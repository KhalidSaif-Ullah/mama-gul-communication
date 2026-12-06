
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { apiRequest } from '../../services/api';

type Customer = {
  uid: string;
  status: 'pending' | 'approved' | 'rejected';
};

type Product = {
  productId: string;
  active?: boolean;
};

const COLORS = {
  primary: '#079FA3',
  deep: '#08777A',
  background: '#F3FAFA',
  white: '#FFFFFF',
  text: '#252525',
  muted: '#707070',
  border: '#DCECEC',
};

export default function AdminHome() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setError('');

    try {
      const [customerResult, productResult] = await Promise.all([
        apiRequest<{ customers: Customer[] }>('/admin/customers'),
        apiRequest<{ products: Product[] }>('/admin/products'),
      ]);

      setCustomers(customerResult.customers || []);
      setProducts(productResult.products || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load dashboard.'
      );
    }
  }, []);

  useEffect(() => {
    loadDashboard().finally(() => setLoading(false));
  }, [loadDashboard]);

  async function refreshDashboard() {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  }

  const pending = customers.filter(c => c.status === 'pending').length;
  const approved = customers.filter(c => c.status === 'approved').length;
  const rejected = customers.filter(c => c.status === 'rejected').length;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.muted}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshDashboard}
          colors={[COLORS.primary]}
        />
      }
    >
      <Text style={styles.heading}>Admin Dashboard</Text>
      <Text style={styles.subtitle}>
        Your business overview
      </Text>

      {error ? (
        <View style={styles.card}>
          <Text style={styles.error}>{error}</Text>
          <Text style={styles.retry} onPress={refreshDashboard}>
            Tap to refresh
          </Text>
        </View>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Business Overview</Text>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.number}>{customers.length}</Text>
              <Text style={styles.label}>Customers</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.number}>{products.length}</Text>
              <Text style={styles.label}>Products</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Customer Status</Text>

          <View style={styles.card}>
            <View style={styles.statusRow}>
              <Text style={styles.label}>Pending</Text>
              <Text style={styles.statusNumber}>{pending}</Text>
            </View>

            <View style={styles.separator} />

            <View style={styles.statusRow}>
              <Text style={styles.label}>Approved</Text>
              <Text style={styles.statusNumber}>{approved}</Text>
            </View>

            <View style={styles.separator} />

            <View style={styles.statusRow}>
              <Text style={styles.label}>Rejected</Text>
              <Text style={styles.statusNumber}>{rejected}</Text>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 18,
    paddingBottom: 30,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  heading: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.deep,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.text,
    marginTop: 25,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 13,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  number: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.deep,
  },
  label: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 5,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 13,
    padding: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
  },
  statusNumber: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.deep,
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.border,
  },
  muted: {
    color: COLORS.muted,
    marginTop: 12,
  },
  error: {
    color: '#B42318',
  },
  retry: {
    color: COLORS.deep,
    fontWeight: '800',
    marginTop: 12,
  },
});
