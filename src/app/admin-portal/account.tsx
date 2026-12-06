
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
    TextInput,
    View,
} from 'react-native';
import { apiRequest } from '../../services/api';

const COLORS = {
  primary: '#079FA3',
  deep: '#08777A',
  background: '#F3FAFA',
  white: '#FFFFFF',
  text: '#252525',
  muted: '#707070',
  border: '#DCECEC',
  danger: '#C62828',
};

type Customer = {
  uid: string;
  username?: string;
  shopName?: string;
  phoneNumber?: string;
  city?: string;
  status?: string;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function getCustomers(data: any): Customer[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.customers)) return data.customers;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export default function AdminAccountScreen() {
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [temporaryPasswordCustomer, setTemporaryPasswordCustomer] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [accountData, customerData] = await Promise.all([
        apiRequest<any>('/admin/account'),
        apiRequest<any>('/admin/customers'),
      ]);

      const admin = accountData?.admin ?? accountData?.profile ?? accountData;
      setUsername(admin?.username ?? '');

      setCustomers(getCustomers(customerData));
    } catch (error) {
      Alert.alert('Could not load account', getErrorMessage(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveAccount() {
    if (!currentPassword) {
      Alert.alert('Required', 'Enter your current password to confirm changes.');
      return;
    }

    if (!username.trim()) {
      Alert.alert('Required', 'Username cannot be empty.');
      return;
    }

    if (newPassword && newPassword.length < 8) {
      Alert.alert('Invalid password', 'New password must contain at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Password mismatch', 'The new passwords do not match.');
      return;
    }

    const updates: {
      currentPassword: string;
      username: string;
      newPassword?: string;
    } = {
      currentPassword,
      username: username.trim(),
    };

    if (newPassword) {
      updates.newPassword = newPassword;
    }

    setSaving(true);

    try {
      await apiRequest('/admin/account', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      Alert.alert('Updated', 'Your admin account has been updated.');
      await loadData();
    } catch (error) {
      Alert.alert('Update failed', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordReset() {
    if (!selectedCustomer) {
      Alert.alert('Select customer', 'Choose a customer first.');
      return;
    }

    Alert.alert(
      'Reset customer password?',
      `Generate a temporary password for ${selectedCustomer.shopName || selectedCustomer.username || 'this customer'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Generate',
          onPress: async () => {
            setResetting(true);
            setTemporaryPassword('');
            setTemporaryPasswordCustomer('');

            try {
              const result = await apiRequest<any>(
                `/admin/customers/${encodeURIComponent(selectedCustomer.uid)}/password-reset`,
                { method: 'POST' }
              );

              const generatedPassword =
                result?.temporaryPassword ?? result?.data?.temporaryPassword;

              if (!generatedPassword) {
                throw new Error('The server did not return a temporary password.');
              }

              setTemporaryPassword(generatedPassword);
              setTemporaryPasswordCustomer(
                selectedCustomer.shopName ||
                selectedCustomer.username ||
                'Selected customer'
              );
            } catch (error) {
              Alert.alert('Password reset failed', getErrorMessage(error));
            } finally {
              setResetting(false);
            }
          },
        },
      ]
    );
  }

  const filteredCustomers = customers.filter((customer) => {
    const term = search.trim().toLowerCase();

    if (!term) return true;

    return [
      customer.username,
      customer.shopName,
      customer.phoneNumber,
      customer.city,
    ].some((value) => value?.toLowerCase().includes(term));
  });

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading account...</Text>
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
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
          colors={[COLORS.primary]}
        />
      }
      keyboardShouldPersistTaps="handled"
    >
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backText}>‹ Back to Admin Portal</Text>
      </Pressable>

      <Text style={styles.pageTitle}>Admin Account</Text>
      <Text style={styles.pageSubtitle}>
        Manage your login details and help customers recover account access.
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Admin Profile</Text>
        <Text style={styles.label}>Username</Text>
        <TextInput
          style={styles.input}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          placeholder="Admin username"
          placeholderTextColor={COLORS.muted}
        />

        <Text style={styles.label}>Current Password</Text>
        <TextInput
          style={styles.input}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
          placeholder="Required to confirm changes"
          placeholderTextColor={COLORS.muted}
        />

        <Text style={styles.label}>New Password</Text>
        <TextInput
          style={styles.input}
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          placeholder="Leave blank to keep current password"
          placeholderTextColor={COLORS.muted}
        />

        <Text style={styles.label}>Confirm New Password</Text>
        <TextInput
          style={styles.input}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          placeholder="Repeat new password"
          placeholderTextColor={COLORS.muted}
        />

        <Pressable
          style={[styles.primaryButton, saving && styles.disabledButton]}
          onPress={handleSaveAccount}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryButtonText}>Save Account Changes</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Customer Password Recovery</Text>
        <Text style={styles.description}>
          Generate a temporary password and share it privately with the
          customer so they can log in again.
        </Text>

        <TextInput
          style={styles.input}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by shop, username, phone or city"
          placeholderTextColor={COLORS.muted}
          autoCapitalize="none"
        />

        <Text style={styles.label}>Select Customer</Text>

        {filteredCustomers.length === 0 ? (
          <Text style={styles.emptyText}>No matching customers found.</Text>
        ) : (
          <View style={styles.customerList}>
            {filteredCustomers.map((customer) => {
              const selected = selectedCustomer?.uid === customer.uid;

              return (
                <Pressable
                  key={customer.uid}
                  onPress={() => {
                    setSelectedCustomer(customer);
                    setTemporaryPassword('');
                    setTemporaryPasswordCustomer('');
                  }}
                  style={[
                    styles.customerOption,
                    selected && styles.customerOptionSelected,
                  ]}
                >
                  <View style={styles.customerDetails}>
                    <Text style={styles.customerName}>
                      {customer.shopName || customer.username || 'Customer'}
                    </Text>
                    <Text style={styles.customerInfo}>
                      @{customer.username || 'unknown'}
                      {customer.phoneNumber ? ` · ${customer.phoneNumber}` : ''}
                    </Text>
                    {customer.city ? (
                      <Text style={styles.customerInfo}>{customer.city}</Text>
                    ) : null}
                  </View>

                  <Text style={selected ? styles.selectedMark : styles.selectMark}>
                    {selected ? '✓' : 'Select'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable
          style={[
            styles.primaryButton,
            (!selectedCustomer || resetting) && styles.disabledButton,
          ]}
          onPress={handlePasswordReset}
          disabled={!selectedCustomer || resetting}
        >
          {resetting ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryButtonText}>Generate Temporary Password</Text>
          )}
        </Pressable>

        {temporaryPassword ? (
          <View style={styles.passwordResult}>
            <Text style={styles.passwordResultTitle}>Temporary Password Generated</Text>
            <Text style={styles.passwordCustomer}>
              Customer: {temporaryPasswordCustomer}
            </Text>
            <Text selectable style={styles.temporaryPassword}>
              {temporaryPassword}
            </Text>
            <Text style={styles.warningText}>
              Share this password privately with the customer. It is displayed
              here only for this reset and can be used to log in.
            </Text>
            <Pressable
              style={styles.dismissButton}
              onPress={() => {
                setTemporaryPassword('');
                setTemporaryPasswordCustomer('');
              }}
            >
              <Text style={styles.dismissText}>I have shared it — hide password</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 30,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: 10,
    fontSize: 13,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    marginBottom: 8,
  },
  backText: {
    color: COLORS.deep,
    fontWeight: '800',
    fontSize: 14,
  },
  pageTitle: {
    color: COLORS.deep,
    fontWeight: '900',
    fontSize: 24,
  },
  pageSubtitle: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
    marginBottom: 18,
  },
  card: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    color: COLORS.deep,
    fontWeight: '900',
    fontSize: 18,
    marginBottom: 14,
  },
  description: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  label: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13,
    marginBottom: 7,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
    backgroundColor: COLORS.white,
    marginBottom: 5,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 9,
    minHeight: 47,
    paddingHorizontal: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 14,
    textAlign: 'center',
  },
  disabledButton: {
    opacity: 0.55,
  },
  customerList: {
    marginTop: 5,
  },
  customerOption: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#EAF8F8',
  },
  customerDetails: {
    flex: 1,
    paddingRight: 8,
  },
  customerName: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 14,
  },
  customerInfo: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 3,
  },
  selectedMark: {
    color: COLORS.deep,
    fontWeight: '900',
    fontSize: 13,
  },
  selectMark: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 12,
  },
  emptyText: {
    color: COLORS.muted,
    fontSize: 13,
    paddingVertical: 12,
  },
  passwordResult: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#E5C66D',
    backgroundColor: '#FFF9E8',
    borderRadius: 10,
    padding: 13,
  },
  passwordResultTitle: {
    color: COLORS.deep,
    fontWeight: '900',
    fontSize: 15,
  },
  passwordCustomer: {
    color: COLORS.text,
    fontSize: 12,
    marginTop: 7,
  },
  temporaryPassword: {
    color: COLORS.text,
    fontWeight: '900',
    fontSize: 21,
    letterSpacing: 1,
    marginTop: 12,
    marginBottom: 10,
  },
  warningText: {
    color: '#795B14',
    fontSize: 12,
    lineHeight: 18,
  },
  dismissButton: {
    marginTop: 12,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#F5E9C6',
    borderRadius: 8,
  },
  dismissText: {
    color: '#604A12',
    fontSize: 12,
    fontWeight: '800',
  },
});
