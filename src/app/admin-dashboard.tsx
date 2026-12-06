
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../components/AppHeader';
import { apiRequest, logoutUser } from '../services/api';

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

export default function AdminDashboard() {
  const router = useRouter();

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
    } catch (err: any) {
      setError(err.message || 'Could not load dashboard.');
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

  async function handleLogout() {
    try {
      await logoutUser();
      router.replace('/');
    } catch (err: any) {
      Alert.alert('Logout Failed', err.message || 'Could not log out.');
    }
  }

  const pending = customers.filter(c => c.status === 'pending').length;
  const approved = customers.filter(c => c.status === 'approved').length;
  const rejected = customers.filter(c => c.status === 'rejected').length;

  const sections = [
    {
      title: 'Customer Management',
      description: 'Approve registrations, reject requests and assign customer tiers.',
      route: '/admin-customers',
      count: `${customers.length} customers`,
    },
    {
      title: 'Product Management',
      description: 'Add products, edit details, update stock and remove products.',
      route: '/admin-products',
      count: `${products.length} products`,
    },
    {
      title: 'Price Management',
      description: 'Set tier prices and individual customer price overrides.',
      route: '/admin-pricing',
      count: 'Manage pricing',
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <AppHeader onLogout={handleLogout} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading dashboard...</Text>
        </View>
      ) : (
        <ScrollView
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
          <Text style={styles.intro}>
            Manage your customers, products and pricing.
          </Text>

          {error ? (
            <View style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable onPress={refreshDashboard}>
                <Text style={styles.retry}>Try Again</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={styles.sectionTitle}>Business Overview</Text>

              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statNumber}>{customers.length}</Text>
                  <Text style={styles.statLabel}>Customers</Text>
                </View>

                <View style={styles.statCard}>
                  <Text style={styles.statNumber}>{pending}</Text>
                  <Text style={styles.statLabel}>Pending</Text>
                </View>

                <View style={styles.statCard}>
                  <Text style={styles.statNumber}>{products.length}</Text>
                  <Text style={styles.statLabel}>Products</Text>
                </View>
              </View>

              <View style={styles.statusRow}>
                <Text style={styles.statusText}>
                  Approved: {approved}
                </Text>
                <Text style={styles.statusText}>
                  Rejected: {rejected}
                </Text>
              </View>

              <Text style={styles.sectionTitle}>Management</Text>

              {sections.map(section => (
                <Pressable
                  key={section.route}
                  style={({ pressed }) => [
                    styles.menuCard,
                    pressed && styles.menuPressed,
                  ]}
                  onPress={() => router.push(section.route as any)}
                >
                  <View style={styles.menuContent}>
                    <Text style={styles.menuTitle}>{section.title}</Text>
                    <Text style={styles.menuDescription}>
                      {section.description}
                    </Text>
                    <Text style={styles.menuCount}>{section.count}</Text>
                  </View>
                  <Text style={styles.arrow}>›</Text>
                </Pressable>
              ))}

              <Pressable
                style={styles.refreshButton}
                onPress={refreshDashboard}
                disabled={refreshing}
              >
                <Text style={styles.refreshText}>
                  {refreshing ? 'Refreshing...' : 'Refresh Dashboard'}
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.muted,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  heading: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.deep,
  },
  intro: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 6,
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.text,
    marginTop: 18,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 9,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    paddingVertical: 17,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statNumber: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.deep,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 5,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.muted,
  },
  menuCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuPressed: {
    backgroundColor: '#E8F6F6',
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.deep,
  },
  menuDescription: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.muted,
    marginTop: 6,
  },
  menuCount: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
    marginTop: 9,
  },
  arrow: {
    fontSize: 30,
    color: COLORS.primary,
    marginLeft: 10,
  },
  refreshButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    padding: 15,
    alignItems: 'center',
    marginTop: 12,
  },
  refreshText: {
    color: COLORS.white,
    fontWeight: '800',
  },
  errorCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E8B8B8',
  },
  errorText: {
    color: '#A52A2A',
  },
  retry: {
    color: COLORS.deep,
    fontWeight: '800',
    marginTop: 12,
  },
});
