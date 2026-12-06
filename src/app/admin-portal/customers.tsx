
import { useCallback, useEffect, useMemo, useState } from 'react';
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

import { apiRequest } from '../../services/api';

type Tier = 'retailer' | 'small_dealer' | 'wholesaler';
type CustomerStatus = 'pending' | 'approved';
type Filter = 'all' | CustomerStatus;

type Customer = {
  uid: string;
  username: string;
  shopName: string;
  phoneNumber: string;
  city: string;
  status: CustomerStatus;
  tier?: Tier | null;
  createdAt?: string | null;
  reviewedAt?: string | null;
};

const COLORS = {
  primary: '#079FA3',
  deep: '#08777A',
  background: '#F3FAFA',
  white: '#FFFFFF',
  text: '#252525',
  muted: '#707070',
  border: '#DCECEC',
  pending: '#D99A24',
  approved: '#238653',
  danger: '#C94B4B',
};

const FILTERS: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
];

const TIERS: { label: string; value: Tier }[] = [
  { label: 'Retailer', value: 'retailer' },
  { label: 'Small Dealer', value: 'small_dealer' },
  { label: 'Wholesaler', value: 'wholesaler' },
];

function formatDate(value?: string | null) {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleDateString();
}

function getStatusColor(status: CustomerStatus) {
  return status === 'approved' ? COLORS.approved : COLORS.pending;
}

function getTierLabel(tier?: Tier | null) {
  return TIERS.find((item) => item.value === tier)?.label || 'Not assigned';
}

export default function CustomersScreen() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedTiers, setSelectedTiers] = useState<Record<string, Tier>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyUid, setBusyUid] = useState('');
  const [error, setError] = useState('');

  const loadCustomers = useCallback(async () => {
    setError('');

    try {
      const result = await apiRequest<{ customers: Customer[] }>(
        '/admin/customers',
      );

      setCustomers(result.customers || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load customers.',
      );
    }
  }, []);

  useEffect(() => {
    loadCustomers().finally(() => setLoading(false));
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    if (filter === 'all') return customers;

    return customers.filter((customer) => customer.status === filter);
  }, [customers, filter]);

  const counts = useMemo(
    () => ({
      all: customers.length,
      pending: customers.filter((customer) => customer.status === 'pending')
        .length,
      approved: customers.filter((customer) => customer.status === 'approved')
        .length,
    }),
    [customers],
  );

  async function handleRefresh() {
    setRefreshing(true);
    await loadCustomers();
    setRefreshing(false);
  }

  function selectTier(uid: string, tier: Tier) {
    setSelectedTiers((previous) => ({
      ...previous,
      [uid]: tier,
    }));
  }

  async function approveCustomer(customer: Customer) {
    const tier = selectedTiers[customer.uid] || 'retailer';

    Alert.alert(
      'Approve Customer',
      `Approve ${customer.shopName} as ${getTierLabel(tier)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            setBusyUid(customer.uid);

            try {
              await apiRequest(
                `/admin/customers/${customer.uid}/approval`,
                {
                  method: 'PATCH',
                  body: JSON.stringify({
                    status: 'approved',
                    tier,
                  }),
                },
              );

              await loadCustomers();
              Alert.alert('Success', 'Customer approved successfully.');
            } catch (err) {
              Alert.alert(
                'Approval Failed',
                err instanceof Error
                  ? err.message
                  : 'Could not approve customer.',
              );
            } finally {
              setBusyUid('');
            }
          },
        },
      ],
    );
  }

  async function deleteCustomer(customer: Customer) {
    const isPending = customer.status === 'pending';

    Alert.alert(
      isPending ? 'Reject Customer' : 'Delete Customer',
      isPending
        ? `Rejecting ${customer.shopName} will permanently delete their account and registration data.`
        : `Are you sure you want to permanently delete ${customer.shopName}? Their account and associated data will be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isPending ? 'Reject and Delete' : 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            setBusyUid(customer.uid);

            try {
              await apiRequest(
                `/admin/customers/${customer.uid}/approval`,
                {
                  method: 'PATCH',
                  body: JSON.stringify({
                    status: 'rejected',
                  }),
                },
              );

              await loadCustomers();

              Alert.alert(
                'Customer Deleted',
                'The customer account and associated data have been permanently deleted.',
              );
            } catch (err) {
              Alert.alert(
                'Deletion Failed',
                err instanceof Error
                  ? err.message
                  : 'Could not delete customer.',
              );
            } finally {
              setBusyUid('');
            }
          },
        },
      ],
    );
  }

  async function updateCustomerTier(customer: Customer) {
    const tier = selectedTiers[customer.uid];

    if (!tier || tier === customer.tier) return;

    setBusyUid(customer.uid);

    try {
      await apiRequest(`/admin/customers/${customer.uid}/tier`, {
        method: 'PATCH',
        body: JSON.stringify({ tier }),
      });

      await loadCustomers();
      Alert.alert('Success', 'Customer tier updated successfully.');
    } catch (err) {
      Alert.alert(
        'Update Failed',
        err instanceof Error
          ? err.message
          : 'Could not update customer tier.',
      );
    } finally {
      setBusyUid('');
    }
  }

  function renderCustomer(customer: Customer) {
    const selectedTier =
      selectedTiers[customer.uid] || customer.tier || 'retailer';

    const isBusy = busyUid === customer.uid;

    return (
      <View key={customer.uid} style={styles.customerCard}>
        <View style={styles.customerTop}>
          <View style={styles.customerHeading}>
            <Text style={styles.shopName}>
              {customer.shopName || 'Unnamed Shop'}
            </Text>
            <Text style={styles.username}>@{customer.username}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: getStatusColor(customer.status) },
            ]}
          >
            <Text style={styles.statusText}>
              {customer.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.detailsContainer}>
          <Text style={styles.detailText}>
            Phone: {customer.phoneNumber || 'Not provided'}
          </Text>
          <Text style={styles.detailText}>
            City: {customer.city || 'Not provided'}
          </Text>
          <Text style={styles.detailText}>
            Registered: {formatDate(customer.createdAt)}
          </Text>
        </View>

        {customer.status === 'approved' && (
          <View style={styles.currentTierRow}>
            <Text style={styles.currentTierLabel}>Current Tier:</Text>
            <Text style={styles.currentTierValue}>
              {getTierLabel(customer.tier)}
            </Text>
          </View>
        )}

        {customer.status === 'pending' && (
          <>
            <Text style={styles.sectionLabel}>Assign Customer Tier</Text>

            <View style={styles.tierContainer}>
              {TIERS.map((tier) => (
                <Pressable
                  key={tier.value}
                  onPress={() => selectTier(customer.uid, tier.value)}
                  style={[
                    styles.tierButton,
                    selectedTier === tier.value && styles.tierButtonActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tierButtonText,
                      selectedTier === tier.value &&
                        styles.tierButtonTextActive,
                    ]}
                  >
                    {tier.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.actionRow}>
              <Pressable
                disabled={isBusy}
                onPress={() => approveCustomer(customer)}
                style={[
                  styles.actionButton,
                  styles.approveButton,
                  isBusy && styles.disabledButton,
                ]}
              >
                {isBusy ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.actionButtonText}>Approve</Text>
                )}
              </Pressable>

              <Pressable
                disabled={isBusy}
                onPress={() => deleteCustomer(customer)}
                style={[
                  styles.actionButton,
                  styles.rejectButton,
                  isBusy && styles.disabledButton,
                ]}
              >
                <Text style={styles.actionButtonText}>Reject</Text>
              </Pressable>
            </View>
          </>
        )}

        {customer.status === 'approved' && (
          <>
            <Text style={styles.sectionLabel}>Change Customer Tier</Text>

            <View style={styles.tierContainer}>
              {TIERS.map((tier) => (
                <Pressable
                  key={tier.value}
                  onPress={() => selectTier(customer.uid, tier.value)}
                  style={[
                    styles.tierButton,
                    selectedTier === tier.value && styles.tierButtonActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tierButtonText,
                      selectedTier === tier.value &&
                        styles.tierButtonTextActive,
                    ]}
                  >
                    {tier.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {selectedTier !== customer.tier && (
              <Pressable
                disabled={isBusy}
                onPress={() => updateCustomerTier(customer)}
                style={[
                  styles.updateButton,
                  isBusy && styles.disabledButton,
                ]}
              >
                {isBusy ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.actionButtonText}>
                    Save Tier Change
                  </Text>
                )}
              </Pressable>
            )}

            <Pressable
              disabled={isBusy}
              onPress={() => deleteCustomer(customer)}
              style={[
                styles.deleteCustomerButton,
                isBusy && styles.disabledButton,
              ]}
            >
              <Text style={styles.actionButtonText}>Delete Customer</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading customers...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headingContainer}>
        <Text style={styles.pageTitle}>Customer Management</Text>
        <Text style={styles.pageSubtitle}>
          Review registrations and manage customer accounts.
        </Text>
      </View>

      <View style={styles.summaryContainer}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNumber}>{counts.all}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={[styles.summaryNumber, { color: COLORS.pending }]}>
            {counts.pending}
          </Text>
          <Text style={styles.summaryLabel}>Pending</Text>
        </View>

        <View style={styles.summaryCard}>
          <Text style={[styles.summaryNumber, { color: COLORS.approved }]}>
            {counts.approved}
          </Text>
          <Text style={styles.summaryLabel}>Approved</Text>
        </View>
      </View>

      <View style={styles.filterContainer}>
        {FILTERS.map((item) => (
          <Pressable
            key={item.value}
            onPress={() => setFilter(item.value)}
            style={[
              styles.filterButton,
              filter === item.value && styles.filterButtonActive,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                filter === item.value && styles.filterTextActive,
              ]}
            >
              {item.label} ({counts[item.value]})
            </Text>
          </Pressable>
        ))}
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            onPress={() => {
              setLoading(true);
              loadCustomers().finally(() => setLoading(false));
            }}
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.customerList}
          contentContainerStyle={styles.customerListContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[COLORS.primary]}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {filteredCustomers.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>No Customers Found</Text>
              <Text style={styles.emptyText}>
                There are no customers in this category.
              </Text>
            </View>
          ) : (
            filteredCustomers.map(renderCustomer)
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: COLORS.muted,
    fontSize: 13,
  },
  headingContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.deep,
  },
  pageSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 3,
  },
  summaryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    gap: 7,
    marginBottom: 9,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.deep,
  },
  summaryLabel: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 2,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingBottom: 6,
    gap: 6,
  },
  filterButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 4,
    paddingVertical: 5,
    borderRadius: 16,
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    color: COLORS.deep,
    fontSize: 11,
    fontWeight: '700',
  },
  filterTextActive: {
    color: COLORS.white,
  },
  customerList: {
    flex: 1,
  },
  customerListContent: {
    paddingHorizontal: 12,
    paddingTop: 3,
    paddingBottom: 20,
  },
  customerCard: {
    backgroundColor: COLORS.white,
    borderRadius: 13,
    padding: 13,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  customerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  customerHeading: {
    flex: 1,
    paddingRight: 8,
  },
  shopName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.text,
  },
  username: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
  detailsContainer: {
    marginTop: 11,
    gap: 5,
  },
  detailText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  currentTierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 5,
  },
  currentTierLabel: {
    fontSize: 12,
    color: COLORS.muted,
  },
  currentTierValue: {
    fontSize: 12,
    color: COLORS.deep,
    fontWeight: '800',
  },
  sectionLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 13,
    marginBottom: 7,
  },
  tierContainer: {
    flexDirection: 'row',
    gap: 5,
  },
  tierButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  tierButtonActive: {
    backgroundColor: COLORS.deep,
    borderColor: COLORS.deep,
  },
  tierButtonText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.deep,
    textAlign: 'center',
  },
  tierButtonTextActive: {
    color: COLORS.white,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  actionButton: {
    flex: 1,
    minHeight: 39,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveButton: {
    backgroundColor: COLORS.approved,
  },
  rejectButton: {
    backgroundColor: COLORS.danger,
  },
  actionButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  updateButton: {
    backgroundColor: COLORS.primary,
    minHeight: 39,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 11,
  },
  deleteCustomerButton: {
    backgroundColor: COLORS.danger,
    minHeight: 39,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  disabledButton: {
    opacity: 0.6,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 45,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.deep,
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 5,
  },
  errorContainer: {
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  retryButtonText: {
    color: COLORS.white,
    fontWeight: '700',
  },
});
