import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { apiRequest } from '../../services/api';

type PriceBreak = { minQty: number; unitPrice: number };
type Product = {
  productId: string;
  name: string;
  description?: string;
  category: string;
  imageUrl?: string;
  grade?: string;
  stock: number;
  active: boolean;
  availability?: {
    blockedTiers?: string[];
    blockedCustomerIds?: string[];
    allowedTiers?: string[];
    allowedCustomerIds?: string[];
  };
  pricing: {
    retailer: PriceBreak[];
    small_dealer: PriceBreak[];
    wholesaler: PriceBreak[];
  };
};

type Customer = {
  uid: string;
  username?: string;
  shopName?: string;
  phoneNumber?: string;
  city?: string;
  status?: string;
};

const tiers = [
  { key: 'retailer', label: 'Retailer' },
  { key: 'small_dealer', label: 'Small Dealer' },
  { key: 'wholesaler', label: 'Wholesaler' },
] as const;

const emptyPrices = () => ({
  retailer: [{ minQty: 1, unitPrice: 0 }, { minQty: 12, unitPrice: 0 }, { minQty: 50, unitPrice: 0 }],
  small_dealer: [{ minQty: 1, unitPrice: 0 }, { minQty: 12, unitPrice: 0 }, { minQty: 50, unitPrice: 0 }],
  wholesaler: [{ minQty: 1, unitPrice: 0 }, { minQty: 12, unitPrice: 0 }, { minQty: 50, unitPrice: 0 }],
});

const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString('en-PK')}`;

const Field = ({ label, value, onChangeText, multiline = false, keyboardType = 'default' as any }: any) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      multiline={multiline}
      keyboardType={keyboardType}
      placeholder={label}
      placeholderTextColor="#929292"
      style={[styles.input, multiline && styles.multiline]}
    />
  </View>
);

export default function ProductsScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [grade, setGrade] = useState('Standard');
  const [stock, setStock] = useState('0');
  const [active, setActive] = useState(true);
  const [pricing, setPricing] = useState(emptyPrices);
  const [blockedTiers, setBlockedTiers] = useState<string[]>([]);
  const [blockedCustomerIds, setBlockedCustomerIds] = useState<string[]>([]);
  const [allowedTiers, setAllowedTiers] = useState<string[]>([]);
  const [allowedCustomerIds, setAllowedCustomerIds] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiRequest<{ products: Product[] }>('/admin/products');
      setProducts(result.products || []);
    } catch (error: any) {
      Alert.alert('Products', error.message || 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const loadCustomers = useCallback(async () => {
    try {
      const result = await apiRequest<{ customers: Customer[] }>('/admin/customers');
      setCustomers((result.customers || []).filter(customer => customer.status === 'approved'));
    } catch (error: any) {
      Alert.alert('Customers', error.message || 'Could not load the customer list.');
    }
  }, []);

  useEffect(() => { loadCustomers(); }, [loadCustomers]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setCategory('');
    setImageUrl('');
    setGrade('Standard');
    setStock('0');
    setActive(true);
    setPricing(emptyPrices());
    setBlockedTiers([]);
    setBlockedCustomerIds([]);
    setAllowedTiers([]);
    setAllowedCustomerIds([]);
    setCustomerSearch('');
    setShowForm(false);
  };

  const startNew = () => {
    resetForm();
    setShowForm(true);
  };

  const startEdit = (product: Product) => {
    setEditingId(product.productId);
    setName(product.name || '');
    setDescription(product.description || '');
    setCategory(product.category || '');
    setImageUrl(product.imageUrl || '');
    setGrade(product.grade || 'Standard');
    setStock(String(product.stock ?? 0));
    setActive(product.active !== false);
    setPricing({
      retailer: product.pricing?.retailer || emptyPrices().retailer,
      small_dealer: product.pricing?.small_dealer || emptyPrices().small_dealer,
      wholesaler: product.pricing?.wholesaler || emptyPrices().wholesaler,
    });
    setBlockedTiers(product.availability?.blockedTiers || []);
    setBlockedCustomerIds(product.availability?.blockedCustomerIds || []);
    setAllowedTiers(product.availability?.allowedTiers || []);
    setAllowedCustomerIds(product.availability?.allowedCustomerIds || []);
    setCustomerSearch('');
    setShowForm(true);
  };

  const changePrice = (
    tier: keyof ReturnType<typeof emptyPrices>,
    index: number,
    value: string,
  ) => {
    setPricing(previous => ({
      ...previous,
      [tier]: previous[tier].map((item, i) =>
        i === index ? { ...item, unitPrice: Number(value) || 0 } : item
      ),
    }));
  };

  const saveProduct = async () => {
    if (name.trim().length < 2 || category.trim().length < 2) {
      Alert.alert('Required fields', 'Enter a product name and category.');
      return;
    }
    const stockNumber = Number(stock);
    if (!Number.isInteger(stockNumber) || stockNumber < 0) {
      Alert.alert('Invalid stock', 'Stock must be a whole number of zero or more.');
      return;
    }
    for (const tier of tiers) {
      if (pricing[tier.key].some(item => !Number.isFinite(item.unitPrice) || item.unitPrice <= 0)) {
        Alert.alert('Invalid prices', `Enter a valid positive price for every ${tier.label} quantity bracket.`);
        return;
      }
    }
    if (imageUrl.trim() && !/^https?:\/\/\S+$/i.test(imageUrl.trim())) {
      Alert.alert('Invalid image URL', 'Enter a valid image URL beginning with http:// or https://, or leave it empty.');
      return;
    }

    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim(),
        category: category.trim(),
        imageUrl: imageUrl.trim(),
        grade: grade.trim() || 'Standard',
        stock: stockNumber,
        active,
        pricing,
        availability: {
          blockedTiers,
          blockedCustomerIds,
          allowedTiers,
          allowedCustomerIds,
        },
      };
      await apiRequest(
        editingId ? `/admin/products/${editingId}` : '/admin/products',
        { method: editingId ? 'PATCH' : 'POST', body: JSON.stringify(body) },
      );
      Alert.alert('Success', editingId ? 'Product updated.' : 'Product created.');
      resetForm();
      await loadProducts();
    } catch (error: any) {
      Alert.alert('Save failed', error.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = (product: Product) => {
    Alert.alert(
      'Delete product',
      `Permanently delete "${product.name}"? Existing order records will not be changed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
                      await apiRequest(`/admin/products/${product.productId}`, {
                method: 'DELETE',
              });
              await loadProducts();
            } catch (error: any) {
              Alert.alert('Delete failed', error.message || 'Could not delete product.');
            }
          },
        },
      ],
    );
  };

  const categories = ['All', ...Array.from(new Set(products.map(item => item.category).filter(Boolean))).sort()];
  const visibleProducts = selectedCategory === 'All'
    ? products
    : products.filter(item => item.category === selectedCategory);

  const toggleValue = (values: string[], value: string, setter: (next: string[]) => void) => {
    setter(values.includes(value)
      ? values.filter(item => item !== value)
      : [...values, value]);
  };

  const filteredCustomers = customers.filter(customer => {
    const term = customerSearch.trim().toLowerCase();
    if (!term) return true;

    return [
      customer.username,
      customer.shopName,
      customer.phoneNumber,
      customer.city,
    ].some(value => value?.toLowerCase().includes(term));
  });

  const customerLabel = (customer: Customer) =>
    customer.shopName || customer.username || 'Customer';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.headingRow}>
        <View>
          <Text style={styles.heading}>Product Management</Text>
          <Text style={styles.subheading}>{products.length} products in catalogue</Text>
        </View>
        <Pressable style={styles.primaryButton} onPress={startNew}>
          <Text style={styles.primaryButtonText}>+ Add Product</Text>
        </Pressable>
      </View>

      {showForm && (
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>{editingId ? 'Edit Product' : 'New Product'}</Text>
          <Field label="Product name" value={name} onChangeText={setName} />
          <Field label="Category (e.g. Chargers)" value={category} onChangeText={setCategory} />
          <Field label="Description" value={description} onChangeText={setDescription} multiline />
          <Field label="Product image URL" value={imageUrl} onChangeText={setImageUrl} />
          <Field label="Quality grade" value={grade} onChangeText={setGrade} />
          <Field label="Available stock" value={stock} onChangeText={setStock} keyboardType="numeric" />

          <Text style={styles.sectionTitle}>Product availability rules</Text>
          <Text style={styles.hint}>
            By default, every approved customer can see this product. Explicit blocks take priority over allow-lists.
          </Text>

          <Text style={styles.label}>Block these customer types</Text>
          <View style={styles.filterRow}>
            {tiers.map(tier => (
              <Pressable
                key={`block-${tier.key}`}
                style={[styles.filterChip, blockedTiers.includes(tier.key) && styles.filterChipActive]}
                onPress={() => toggleValue(blockedTiers, tier.key, setBlockedTiers)}
              >
                <Text style={[styles.filterText, blockedTiers.includes(tier.key) && styles.filterTextActive]}>
                  {tier.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Hide from selected customers</Text>
          <Text style={styles.hint}>Select the customers who should not see this product.</Text>
          <TextInput
            style={styles.input}
            value={customerSearch}
            onChangeText={setCustomerSearch}
            placeholder="Search by shop name, username, phone or city"
            placeholderTextColor="#929292"
            autoCapitalize="none"
          />
          <View style={styles.customerList}>
            {filteredCustomers.length === 0 ? (
              <Text style={styles.hint}>No approved customers found.</Text>
            ) : filteredCustomers.map(customer => {
              const selected = blockedCustomerIds.includes(customer.uid);
              return (
                <Pressable
                  key={customer.uid}
                  style={styles.customerOption}
                  onPress={() => toggleValue(blockedCustomerIds, customer.uid, setBlockedCustomerIds)}
                >
                  <View style={[styles.customerCheckbox, selected && styles.customerCheckboxSelected]}>
                    {selected ? <Text style={styles.customerCheckmark}>✓</Text> : null}
                  </View>
                  <View style={styles.customerDetails}>
                    <Text style={styles.customerName}>{customerLabel(customer)}</Text>
                    <Text style={styles.customerMeta}>
                      {[customer.username ? `@${customer.username}` : '', customer.phoneNumber, customer.city]
                        .filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.selectionCount}>
            {blockedCustomerIds.length} customer(s) selected to hide this product from
          </Text>

          <Text style={styles.label}>Only allow these customer types (optional)</Text>
          <View style={styles.filterRow}>
            {tiers.map(tier => (
              <Pressable
                key={`allow-${tier.key}`}
                style={[styles.filterChip, allowedTiers.includes(tier.key) && styles.filterChipActive]}
                onPress={() => toggleValue(allowedTiers, tier.key, setAllowedTiers)}
              >
                <Text style={[styles.filterText, allowedTiers.includes(tier.key) && styles.filterTextActive]}>
                  {tier.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Only show to selected customers (optional)</Text>
          <View style={styles.customerList}>
            {filteredCustomers.length === 0 ? (
              <Text style={styles.hint}>No approved customers found.</Text>
            ) : filteredCustomers.map(customer => {
              const selected = allowedCustomerIds.includes(customer.uid);
              return (
                <Pressable
                  key={customer.uid}
                  style={styles.customerOption}
                  onPress={() => toggleValue(allowedCustomerIds, customer.uid, setAllowedCustomerIds)}
                >
                  <View style={[styles.customerCheckbox, selected && styles.customerCheckboxSelected]}>
                    {selected ? <Text style={styles.customerCheckmark}>✓</Text> : null}
                  </View>
                  <View style={styles.customerDetails}>
                    <Text style={styles.customerName}>{customerLabel(customer)}</Text>
                    <Text style={styles.customerMeta}>
                      {[customer.username ? `@${customer.username}` : '', customer.phoneNumber, customer.city]
                        .filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.selectionCount}>
            {allowedCustomerIds.length} customer(s) selected to allow
          </Text>
          <Text style={styles.hint}>
            If either allow-list contains entries, a customer must match at least one allow-list. A matching block always prevents access.
          </Text>

          <Text style={styles.sectionTitle}>Quantity-based prices</Text>
          <Text style={styles.hint}>Set the unit price for quantities 1+, 12+ and 50+.</Text>
          {tiers.map(tier => (
            <View key={tier.key} style={styles.tierBox}>
              <Text style={styles.tierTitle}>{tier.label}</Text>
              {pricing[tier.key].map((item, index) => (
                <View style={styles.priceRow} key={`${tier.key}-${index}`}>
                  <Text style={styles.quantityLabel}>{item.minQty}+ units</Text>
                  <TextInput
                    style={styles.priceInput}
                    value={String(item.unitPrice || '')}
                    onChangeText={value => changePrice(tier.key, index, value)}
                    keyboardType="decimal-pad"
                    placeholder="Unit price (Rs.)"
                    placeholderTextColor="#929292"
                  />
                </View>
              ))}
            </View>
          ))}

          <Pressable style={styles.statusToggle} onPress={() => setActive(value => !value)}>
            <Text style={styles.statusText}>Catalogue visibility: {active ? 'Active' : 'Hidden'}</Text>
            <Text style={styles.statusAction}>Tap to change</Text>
          </Pressable>

          <View style={styles.actionRow}>
            <Pressable style={styles.secondaryButton} onPress={resetForm}>
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.primaryButton, saving && styles.disabled]} onPress={saveProduct} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{editingId ? 'Save Changes' : 'Create Product'}</Text>}
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>All Products</Text>
        <Pressable onPress={loadProducts}><Text style={styles.link}>Refresh</Text></Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryFilters}>
        {categories.map(item => (
          <Pressable
            key={item}
            style={[styles.filterChip, selectedCategory === item && styles.filterChipActive]}
            onPress={() => setSelectedCategory(item)}
          >
            <Text style={[styles.filterText, selectedCategory === item && styles.filterTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? <ActivityIndicator color="#08777A" style={styles.loader} /> :
        products.length === 0 ? <Text style={styles.empty}>No products have been added yet.</Text> :
        visibleProducts.length === 0 ? <Text style={styles.empty}>No products in this category.</Text> :
        visibleProducts.map(product => (
          <View key={product.productId} style={styles.productCard}>
            <View style={styles.productTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{product.name}</Text>
                <Text style={styles.productMeta}>{product.category} · {product.grade || 'Standard'}</Text>
              </View>
              <View style={[styles.badge, product.active ? styles.activeBadge : styles.hiddenBadge]}>
                <Text style={styles.badgeText}>{product.active ? 'Active' : 'Hidden'}</Text>
              </View>
            </View>
            {!!product.description && <Text style={styles.description}>{product.description}</Text>}
            <Text style={styles.stock}>Stock: {product.stock}</Text>
            <Text style={styles.priceSummary}>
              Retailer: {money(product.pricing?.retailer?.[0]?.unitPrice || 0)}  ·  Dealer: {money(product.pricing?.small_dealer?.[0]?.unitPrice || 0)}  ·  Wholesale: {money(product.pricing?.wholesaler?.[0]?.unitPrice || 0)}
            </Text>
            <View style={styles.actionRow}>
              <Pressable style={styles.secondaryButton} onPress={() => startEdit(product)}>
                <Text style={styles.secondaryText}>Edit</Text>
              </Pressable>
              <Pressable style={styles.secondaryButton} onPress={() => startEdit(product)}>
                <Text style={styles.secondaryText}>Availability</Text>
              </Pressable>
              <Pressable style={styles.deleteButton} onPress={() => deleteProduct(product)}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))
      }
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3FAFA' },
  content: { padding: 16, paddingBottom: 40 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  heading: { fontSize: 21, fontWeight: '800', color: '#252525' },
  subheading: { color: '#707070', marginTop: 4, fontSize: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#252525', marginBottom: 12 },
  formCard: { backgroundColor: '#FFFFFF', padding: 15, borderRadius: 14, marginBottom: 20, borderWidth: 1, borderColor: '#DCECEC' },
  field: { marginBottom: 12 },
  label: { color: '#444', fontWeight: '700', marginBottom: 6, fontSize: 13 },
  input: { borderWidth: 1, borderColor: '#DCECEC', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10, color: '#252525', backgroundColor: '#FAFFFF', fontSize: 14 },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  hint: { color: '#707070', fontSize: 12, marginBottom: 10 },
  tierBox: { borderWidth: 1, borderColor: '#DCECEC', borderRadius: 10, padding: 10, marginBottom: 10 },
  tierTitle: { fontWeight: '800', color: '#08777A', marginBottom: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 7, gap: 8 },
  quantityLabel: { width: 90, color: '#555', fontSize: 13 },
  priceInput: { flex: 1, borderWidth: 1, borderColor: '#DCECEC', borderRadius: 8, padding: 9, color: '#252525' },
  statusToggle: { backgroundColor: '#F3FAFA', padding: 12, borderRadius: 9, marginVertical: 8 },
  statusText: { color: '#252525', fontWeight: '700' },
  statusAction: { color: '#08777A', fontSize: 12, marginTop: 3 },
  primaryButton: { backgroundColor: '#079FA3', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  secondaryButton: { borderWidth: 1, borderColor: '#08777A', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  secondaryText: { color: '#08777A', fontWeight: '700' },
  deleteButton: { borderWidth: 1, borderColor: '#C94B4B', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  deleteText: { color: '#C03939', fontWeight: '700' },
  actionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: 10 },
  disabled: { opacity: 0.6 },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 },
  link: { color: '#08777A', fontWeight: '700' },
  categoryFilters: { marginBottom: 12, maxHeight: 42 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 12 },
  filterChip: { borderWidth: 1, borderColor: '#DCECEC', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, marginRight: 6, marginBottom: 5, backgroundColor: '#FFFFFF' },
  filterChipActive: { backgroundColor: '#08777A', borderColor: '#08777A' },
  filterText: { color: '#555', fontSize: 12, fontWeight: '700' },
  filterTextActive: { color: '#FFFFFF' },
  customerList: { borderWidth: 1, borderColor: '#DCECEC', borderRadius: 10, marginTop: 8, marginBottom: 10, overflow: 'hidden' },
  customerOption: { flexDirection: 'row', alignItems: 'center', padding: 11, borderBottomWidth: 1, borderBottomColor: '#EDF3F3' },
  customerCheckbox: { width: 22, height: 22, borderWidth: 1.5, borderColor: '#AABBBB', borderRadius: 5, marginRight: 10, alignItems: 'center', justifyContent: 'center' },
  customerCheckboxSelected: { backgroundColor: '#08777A', borderColor: '#08777A' },
  customerCheckmark: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  customerDetails: { flex: 1 },
  customerName: { color: '#252525', fontWeight: '700', fontSize: 13 },
  customerMeta: { color: '#707070', fontSize: 11, marginTop: 3 },
  selectionCount: { color: '#08777A', fontSize: 12, fontWeight: '700', marginBottom: 12 },
  loader: { marginTop: 25 },
  empty: { color: '#707070', textAlign: 'center', marginTop: 25 },
  productCard: { backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#DCECEC', padding: 14, marginBottom: 11 },
  productTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  productName: { color: '#252525', fontSize: 16, fontWeight: '800' },
  productMeta: { color: '#707070', fontSize: 12, marginTop: 4 },
  badge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 },
  activeBadge: { backgroundColor: '#DDF4E6' },
  hiddenBadge: { backgroundColor: '#EEEEEE' },
  badgeText: { fontSize: 11, fontWeight: '800', color: '#333' },
  description: { color: '#555', marginTop: 10, fontSize: 13 },
  stock: { color: '#252525', fontWeight: '700', marginTop: 9 },
  priceSummary: { color: '#707070', fontSize: 11, marginTop: 6, lineHeight: 17 },
});
