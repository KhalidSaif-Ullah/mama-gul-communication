import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { apiRequest } from '../../services/api';

type PriceBreak = { minQty: number; unitPrice: number };
type Customer = {
  uid: string;
  username: string;
  shopName?: string;
  city?: string;
  status: string;
  tier: 'retailer' | 'small_dealer' | 'wholesaler';
};
type Product = {
  productId: string;
  name: string;
  category: string;
  pricing: {
    retailer: PriceBreak[];
    small_dealer: PriceBreak[];
    wholesaler: PriceBreak[];
  };
};
type Override = { productId: string; priceBreaks: PriceBreak[] };

const tierNames: Record<string, string> = {
  retailer: 'Retailer',
  small_dealer: 'Small Dealer',
  wholesaler: 'Wholesaler',
};

export default function PricingScreen() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [quantities, setQuantities] = useState(['1', '12', '50']);
  const [prices, setPrices] = useState(['', '', '']);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingOverrides, setLoadingOverrides] = useState(false);

  const loadBaseData = useCallback(async () => {
    setLoading(true);
    try {
      const [customerResult, productResult] = await Promise.all([
        apiRequest<{ customers: Customer[] }>('/admin/customers'),
        apiRequest<{ products: Product[] }>('/admin/products'),
      ]);
      setCustomers((customerResult.customers || []).filter(c => c.status === 'approved'));
      setProducts(productResult.products || []);
    } catch (error: any) {
      Alert.alert('Pricing', error.message || 'Could not load pricing data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadBaseData(); }, [loadBaseData]);

  const loadOverrides = async (customer: Customer) => {
    setLoadingOverrides(true);
    setOverrides([]);
    try {
      const result = await apiRequest<{ overrides: Override[] }>(
        `/admin/customers/${customer.uid}/prices`,
      );
      setOverrides(result.overrides || []);
    } catch (error: any) {
      Alert.alert('Pricing', error.message || 'Could not load customer overrides.');
    } finally {
      setLoadingOverrides(false);
    }
  };

  const chooseCustomer = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setSelectedProduct(null);
    setPrices(['', '', '']);
    await loadOverrides(customer);
  };

  const chooseProduct = (product: Product) => {
    if (!selectedCustomer) return;
    setSelectedProduct(product);
    const override = overrides.find(item => item.productId === product.productId);
    const base = override?.priceBreaks || product.pricing?.[selectedCustomer.tier] || [];
    const sorted = [...base].sort((a, b) => a.minQty - b.minQty);
    const defaults = [1, 12, 50].map(minQty => {
      const match = sorted.find(item => item.minQty === minQty);
      return match ? match.unitPrice : 0;
    });
    setQuantities(['1', '12', '50']);
    setPrices(defaults.map(value => value ? String(value) : ''));
  };

  const updatePrice = (index: number, value: string) => {
    setPrices(previous => previous.map((item, i) => i === index ? value : item));
  };

  const saveOverride = async () => {
    if (!selectedCustomer || !selectedProduct) return;
    const priceBreaks = quantities.map((quantity, index) => ({
      minQty: Number(quantity),
      unitPrice: Number(prices[index]),
    }));
    if (priceBreaks.some(item =>
      !Number.isInteger(item.minQty) || item.minQty < 1 ||
      !Number.isFinite(item.unitPrice) || item.unitPrice <= 0
    )) {
      Alert.alert('Invalid prices', 'Enter valid positive prices and whole-number quantity minimums.');
      return;
    }
    if (new Set(priceBreaks.map(item => item.minQty)).size !== priceBreaks.length) {
      Alert.alert('Invalid quantities', 'Each quantity minimum must be unique.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest(
        `/admin/customers/${selectedCustomer.uid}/prices/${selectedProduct.productId}`,
        { method: 'PUT', body: JSON.stringify({ priceBreaks }) },
      );
      Alert.alert('Saved', 'Individual customer prices have been saved.');
      await loadOverrides(selectedCustomer);
    } catch (error: any) {
      Alert.alert('Save failed', error.message || 'Could not save the override.');
    } finally {
      setSaving(false);
    }
  };

  const removeOverride = () => {
    if (!selectedCustomer || !selectedProduct) return;
    Alert.alert(
      'Remove individual prices',
      'This customer will return to the standard prices for their assigned customer type.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
                      await apiRequest(
                `/admin/customers/${selectedCustomer.uid}/prices/${selectedProduct.productId}`,
                { method: 'DELETE' },
              );
              Alert.alert('Removed', 'The customer will now use their standard tier prices.');
              await loadOverrides(selectedCustomer);
              const base = selectedProduct.pricing?.[selectedCustomer.tier] || [];
              const sorted = [...base].sort((a, b) => a.minQty - b.minQty);
              setPrices([1, 12, 50].map(q => {
                const match = sorted.find(item => item.minQty === q);
                return match ? String(match.unitPrice) : '';
              }));
            } catch (error: any) {
              Alert.alert('Remove failed', error.message || 'Could not remove the override.');
            }
          },
        },
      ],
    );
  };

  const selectedHasOverride = !!overrides.find(item => item.productId === selectedProduct?.productId);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Price Management</Text>
      <Text style={styles.subtitle}>Set individual prices for approved customers. Standard tier prices are managed in Products.</Text>

      {loading ? <ActivityIndicator color="#08777A" style={styles.loader} /> : (
        <>
          <Text style={styles.sectionTitle}>1. Select Customer</Text>
          {customers.length === 0 ? <Text style={styles.empty}>No approved customers found.</Text> :
            customers.map(customer => (
              <Pressable
                key={customer.uid}
                onPress={() => chooseCustomer(customer)}
                style={[styles.customerCard, selectedCustomer?.uid === customer.uid && styles.selectedCard]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{customer.shopName || customer.username}</Text>
                  <Text style={styles.meta}>{customer.username}{customer.city ? ` · ${customer.city}` : ''}</Text>
                  <Text style={styles.tier}>{tierNames[customer.tier] || customer.tier}</Text>
                </View>
                {selectedCustomer?.uid === customer.uid && <Text style={styles.selectedMark}>Selected</Text>}
              </Pressable>
            ))
          }

          {selectedCustomer && (
            <>
              <View style={styles.divider} />
              <Text style={styles.sectionTitle}>2. Select Product</Text>
              {loadingOverrides ? <ActivityIndicator color="#08777A" /> :
                products.map(product => {
                  const hasOverride = overrides.some(item => item.productId === product.productId);
                  return (
                    <Pressable
                      key={product.productId}
                      onPress={() => chooseProduct(product)}
                      style={[styles.productCard, selectedProduct?.productId === product.productId && styles.selectedCard]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.customerName}>{product.name}</Text>
                        <Text style={styles.meta}>{product.category}</Text>
                      </View>
                      <Text style={[styles.overrideTag, hasOverride && styles.overrideActive]}>
                        {hasOverride ? 'Custom price' : 'Tier price'}
                      </Text>
                    </Pressable>
                  );
                })
              }
            </>
          )}

          {selectedCustomer && selectedProduct && (
            <View style={styles.editor}>
              <Text style={styles.sectionTitle}>3. Set Individual Prices</Text>
              <Text style={styles.meta}>
                {selectedProduct.name} · {selectedCustomer.shopName || selectedCustomer.username}
              </Text>
              <Text style={styles.note}>
                These prices apply only to this customer and product. They replace the customer's normal {tierNames[selectedCustomer.tier]} prices.
              </Text>
              {[0, 1, 2].map(index => (
                <View key={index} style={styles.priceRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Minimum quantity</Text>
                    <TextInput
                      style={styles.input}
                      value={quantities[index]}
                      onChangeText={value => setQuantities(old => old.map((item, i) => i === index ? value : item))}
                      keyboardType="number-pad"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Unit price (Rs.)</Text>
                    <TextInput
                      style={styles.input}
                      value={prices[index]}
                      onChangeText={value => updatePrice(index, value)}
                      keyboardType="decimal-pad"
                      placeholder="Enter price"
                      placeholderTextColor="#999"
                    />
                  </View>
                </View>
              ))}
              <Pressable style={[styles.saveButton, saving && styles.disabled]} onPress={saveOverride} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save Individual Prices</Text>}
              </Pressable>
              {selectedHasOverride && (
                <Pressable style={styles.removeButton} onPress={removeOverride}>
                  <Text style={styles.removeText}>Remove Individual Prices</Text>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}

      <Pressable style={styles.refreshButton} onPress={loadBaseData}>
        <Text style={styles.refreshText}>Refresh Customers and Products</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3FAFA' },
  content: { padding: 16, paddingBottom: 40 },
  heading: { color: '#252525', fontSize: 21, fontWeight: '800' },
  subtitle: { color: '#707070', fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 18 },
  sectionTitle: { color: '#252525', fontSize: 16, fontWeight: '800', marginBottom: 10 },
  loader: { marginTop: 25 },
  empty: { color: '#707070', marginVertical: 12 },
  customerCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCECEC', borderRadius: 11, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
  selectedCard: { borderColor: '#079FA3', borderWidth: 2 },
  customerName: { color: '#252525', fontWeight: '800', fontSize: 14 },
  meta: { color: '#707070', fontSize: 12, marginTop: 3 },
  tier: { color: '#08777A', fontSize: 11, fontWeight: '700', marginTop: 5 },
  selectedMark: { color: '#08777A', fontWeight: '800', fontSize: 11 },
  divider: { height: 1, backgroundColor: '#DCECEC', marginVertical: 18 },
  productCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCECEC', borderRadius: 10, padding: 12, marginBottom: 7, flexDirection: 'row', alignItems: 'center' },
  overrideTag: { color: '#707070', backgroundColor: '#EEEEEE', borderRadius: 15, paddingHorizontal: 9, paddingVertical: 5, fontSize: 10, fontWeight: '700' },
  overrideActive: { color: '#08777A', backgroundColor: '#DDF4E6' },
  editor: { backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#DCECEC', padding: 14, marginTop: 14 },
  note: { color: '#707070', fontSize: 12, lineHeight: 18, marginVertical: 10 },
  priceRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  label: { color: '#444', fontSize: 12, fontWeight: '700', marginBottom: 5 },
  input: { borderWidth: 1, borderColor: '#DCECEC', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10, color: '#252525', backgroundColor: '#FAFFFF' },
  saveButton: { backgroundColor: '#079FA3', borderRadius: 9, padding: 13, alignItems: 'center', marginTop: 8 },
  saveText: { color: '#FFFFFF', fontWeight: '800' },
  disabled: { opacity: 0.6 },
  removeButton: { borderWidth: 1, borderColor: '#C94B4B', borderRadius: 9, padding: 12, alignItems: 'center', marginTop: 9 },
  removeText: { color: '#C03939', fontWeight: '700' },
  refreshButton: { padding: 13, alignItems: 'center', marginTop: 15 },
  refreshText: { color: '#08777A', fontWeight: '700' },
});
