import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest, logoutUser } from '../services/api';

type Product = {
  productId: string;
  name: string;
  description: string;
  category: string;
  imageUrl?: string;
  grade: string;
  stock: number;
  unitPrice: number;
};

type CartItem = {
  product: Product;
  quantity: number;
};

type Order = {
  orderId: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  totalAmount: number;
  status: string;
  createdAt: string;
};

type CustomerProfile = {
  username: string;
  shopName: string;
  phoneNumber: string;
  city: string;
  createdAt: string;
};

type Page = 'home' | 'catalogue' | 'orders' | 'account';

const C = {
  primary: '#079FA3',
  deep: '#08777A',
  background: '#F3FAFA',
  white: '#FFFFFF',
  text: '#252525',
  muted: '#707070',
  border: '#DCECEC',
};

export default function CustomerDashboard() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState<Page>('home');
  const [showCart, setShowCart] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [previewPrice, setPreviewPrice] = useState<number | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [shopName, setShopName] = useState('');
  const [city, setCity] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const result = await apiRequest<{ products: Product[] }>('/products?quantity=1');
      setProducts(result.products || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const result = await apiRequest<{ orders: Order[] }>('/orders');
      setOrders(result.orders || []);
    } catch (err) {
      Alert.alert(
        'Orders unavailable',
        err instanceof Error ? err.message : 'Could not load orders.'
      );
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    try {
      const result = await apiRequest<{ profile: CustomerProfile }>('/profile');
      setProfile(result.profile);
      setShopName(result.profile.shopName || '');
      setCity(result.profile.city || '');
    } catch (err) {
      Alert.alert(
        'Profile unavailable',
        err instanceof Error ? err.message : 'Could not load your account details.'
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const saveProfile = useCallback(async () => {
    if (shopName.trim().length < 2 || city.trim().length < 2) {
      Alert.alert(
        'Check your details',
        'Shop name and city must each contain at least 2 characters.'
      );
      return;
    }

    setProfileSaving(true);
    try {
      const result = await apiRequest<{
        message: string;
        profile: CustomerProfile;
      }>('/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          shopName: shopName.trim(),
          city: city.trim(),
        }),
      });

      setProfile(result.profile);
      setShopName(result.profile.shopName);
      setCity(result.profile.city);
      Alert.alert('Profile updated', result.message);
    } catch (err) {
      Alert.alert(
        'Update failed',
        err instanceof Error ? err.message : 'Could not update your account details.'
      );
    } finally {
      setProfileSaving(false);
    }
  }, [shopName, city]);

  useEffect(() => {
    if (page === 'account') {
      loadProfile();
    }
  }, [page, loadProfile]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (!selectedProduct) {
      setPreviewPrice(null);
      setPriceLoading(false);
      return;
    }

    let active = true;
    setPriceLoading(true);
    setPreviewPrice(null);

    apiRequest<{ products: Product[] }>(
      `/products?quantity=${selectedQuantity}`
    )
      .then(result => {
        if (!active) return;

        const match = (result.products || []).find(
          item => item.productId === selectedProduct.productId
        );

        setPreviewPrice(match ? match.unitPrice : null);
      })
      .catch(() => {
        if (active) setPreviewPrice(null);
      })
      .finally(() => {
        if (active) setPriceLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedProduct, selectedQuantity]);

  function addToCart(product: Product) {
    if (product.stock < 1) {
      Alert.alert('Out of stock', 'This product is currently unavailable.');
      return;
    }

    const existing = cart.find(
      item => item.product.productId === product.productId
    );

    setSelectedProduct(product);
    setSelectedQuantity(
      Math.min(existing?.quantity || 1, product.stock)
    );
  }

  function confirmAddToCart() {
    if (!selectedProduct || previewPrice === null || priceLoading) return;

    const product = selectedProduct;
    const quantity = selectedQuantity;

    setCart(current => {
      const existing = current.find(
        item => item.product.productId === product.productId
      );

      if (existing) {
        return current.map(item =>
          item.product.productId === product.productId
            ? { product, quantity }
            : item
        );
      }

      return [...current, { product, quantity }];
    });

    setSelectedProduct(null);
    setShowCart(false);

    Alert.alert(
      'Cart updated',
      `${product.name} · ${quantity} unit(s) added.`
    );
  }

  function changeQuantity(productId: string, amount: number) {
    setCart(current =>
      current
        .map(item => {
          if (item.product.productId !== productId) return item;

          return {
            ...item,
            quantity: Math.min(
              item.product.stock,
              item.quantity + amount
            ),
          };
        })
        .filter(item => item.quantity > 0)
    );
  }

  async function placeOrder() {
    if (cart.length === 0 || submitting) return;

    Alert.alert(
      'Confirm order',
      'Place this order? Final quantity-based prices will be calculated by the server.',
      [
        { text: 'Review cart', style: 'cancel' },
        {
          text: 'Place order',
          onPress: async () => {
            setSubmitting(true);

            try {
              const result = await apiRequest<{
                message: string;
                order: { orderId: string; totalAmount: number };
              }>('/orders', {
                method: 'POST',
                body: JSON.stringify({
                  items: cart.map(item => ({
                    productId: item.product.productId,
                    quantity: item.quantity,
                  })),
                }),
              });

              setCart([]);
              setShowCart(false);

              await loadProducts();
              await loadOrders();

              setPage('orders');

              Alert.alert(
                'Order placed',
                `Order #${result.order.orderId.slice(0, 8)}\nTotal: PKR ${result.order.totalAmount.toLocaleString()}`
              );
            } catch (err) {
              Alert.alert(
                'Order failed',
                err instanceof Error ? err.message : 'Could not place your order.'
              );
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  }

  async function handleLogout() {
    await logoutUser();
    router.replace('/');
  }

  const cartCount = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const categories = [
    'All',
    ...Array.from(
      new Set(products.map(product => product.category).filter(Boolean))
    ).sort(),
  ];

  const visibleProducts = products.filter(product => {
    const categoryMatch =
      category === 'All' || product.category === category;

    const term = search.trim().toLowerCase();

    const searchMatch =
      !term ||
      [
        product.name,
        product.category,
        product.grade,
        product.description,
      ].some(value => value?.toLowerCase().includes(term));

    return categoryMatch && searchMatch;
  });

  function openProducts() {
    setPage('catalogue');
    setShowCart(false);
  }

  function openOrders() {
    setPage('orders');
    setShowCart(false);
    loadOrders();
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View>
          <View style={styles.brandBlock}>
            <Image
              source={require('../../assets/images/mama-gul-logo.png')}
              style={styles.headerLogo}
              resizeMode="contain"
            />
            <View style={styles.brandText}>
              <Text style={styles.brand}>MAMA GUL</Text>
          <Text style={styles.subtitle}>CUSTOMER PORTAL</Text>
            </View>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              setPage('catalogue');
              setShowCart(true);
            }}
            style={styles.headerCart}
          >
            <Text style={styles.headerCartText}>Cart ({cartCount})</Text>
          </Pressable>

          <Pressable onPress={handleLogout} style={styles.logoutButton}>
            <Text style={styles.logout}>Logout</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.mainContent}>
        {page === 'home' && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.homeCard}>
              <Text style={styles.homeEyebrow}>MAMA GUL COMMUNICATION</Text>
              <Text style={styles.homeTitle}>Welcome</Text>
              <Text style={styles.homeDescription}>
                Browse mobile accessories, view your applicable prices and
                place orders directly through the app.
              </Text>

              <Pressable
                style={styles.homeButton}
                onPress={openProducts}
              >
                <Text style={styles.buttonText}>Browse Products</Text>
              </Pressable>
            </View>

            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryNumber}>{products.length}</Text>
                <Text style={styles.summaryLabel}>Products</Text>
              </View>

              <View style={styles.summaryCard}>
                <Text style={styles.summaryNumber}>{cartCount}</Text>
                <Text style={styles.summaryLabel}>Cart items</Text>
              </View>

              <View style={styles.summaryCard}>
                <Text style={styles.summaryNumber}>{orders.length}</Text>
                <Text style={styles.summaryLabel}>Orders</Text>
              </View>
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Featured products</Text>
              <Pressable onPress={openProducts}>
                <Text style={styles.link}>View all</Text>
              </Pressable>
            </View>

            {loading ? (
              <ActivityIndicator
                style={styles.loader}
                size="large"
                color={C.primary}
              />
            ) : error ? (
              <View style={styles.center}>
                <Text style={styles.error}>{error}</Text>
                <Pressable style={styles.primaryButton} onPress={loadProducts}>
                  <Text style={styles.buttonText}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              products.slice(0, 3).map(product => (
                <ProductCard
                  key={product.productId}
                  product={product}
                  onAdd={() => addToCart(product)}
                />
              ))
            )}

            {!loading && !error && products.length === 0 && (
              <Text style={styles.empty}>No products are available right now.</Text>
            )}
          </ScrollView>
        )}

        {page === 'catalogue' && (
          <View style={styles.flex}>
            {!showCart ? (
              <>
                <View style={styles.catalogueTools}>
                  <TextInput
                    style={styles.searchInput}
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Search products, categories or grades"
                    placeholderTextColor="#929292"
                    autoCapitalize="none"
                  />

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                  >
                    <View style={styles.filterRow}>
                      {categories.map(item => (
                        <Pressable
                          key={item}
                          onPress={() => setCategory(item)}
                          style={[
                            styles.filterChip,
                            category === item && styles.filterChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.filterText,
                              category === item && styles.filterTextActive,
                            ]}
                          >
                            {item}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                </View>

                {loading ? (
                  <ActivityIndicator
                    style={styles.loader}
                    size="large"
                    color={C.primary}
                  />
                ) : error ? (
                  <View style={styles.center}>
                    <Text style={styles.error}>{error}</Text>
                    <Pressable style={styles.primaryButton} onPress={loadProducts}>
                      <Text style={styles.buttonText}>Retry</Text>
                    </Pressable>
                  </View>
                ) : (
                  <ScrollView contentContainerStyle={styles.content}>
                    {visibleProducts.map(product => (
                      <ProductCard
                        key={product.productId}
                        product={product}
                        onAdd={() => addToCart(product)}
                      />
                    ))}

                    {visibleProducts.length === 0 && (
                      <Text style={styles.empty}>
                        No products match your search.
                      </Text>
                    )}
                  </ScrollView>
                )}
              </>
            ) : (
              <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.sectionHeading}>
                  <Text style={styles.sectionTitle}>Your Cart</Text>
                  <Pressable onPress={() => setShowCart(false)}>
                    <Text style={styles.link}>Back to Products</Text>
                  </Pressable>
                </View>

                {cart.map(item => (
                  <View
                    key={item.product.productId}
                    style={styles.cartCard}
                  >
                    <View style={styles.cartProduct}>
                      <Text style={styles.productName}>
                        {item.product.name}
                      </Text>
                      <Text style={styles.muted}>
                        {item.product.category} · {item.product.grade}
                      </Text>
                      <Text style={styles.muted}>
                        Quantity: {item.quantity}
                      </Text>
                    </View>

                    <View style={styles.quantityControls}>
                      <Pressable
                        style={styles.quantityButton}
                        onPress={() =>
                          changeQuantity(item.product.productId, -1)
                        }
                      >
                        <Text style={styles.quantityText}>−</Text>
                      </Pressable>

                      <Text style={styles.quantityValue}>
                        {item.quantity}
                      </Text>

                      <Pressable
                        style={styles.quantityButton}
                        onPress={() =>
                          changeQuantity(item.product.productId, 1)
                        }
                        disabled={item.quantity >= item.product.stock}
                      >
                        <Text style={styles.quantityText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}

                {cart.length === 0 ? (
                  <Text style={styles.empty}>Your cart is empty.</Text>
                ) : (
                  <>
                    <Text style={styles.note}>
                      Final prices are calculated by the server using your
                      account pricing and the quantities ordered.
                    </Text>

                    <Pressable
                      style={[
                        styles.primaryButton,
                        submitting && styles.disabledButton,
                      ]}
                      onPress={placeOrder}
                      disabled={submitting}
                    >
                      {submitting ? (
                        <ActivityIndicator color={C.white} />
                      ) : (
                        <Text style={styles.buttonText}>Place Order</Text>
                      )}
                    </Pressable>
                  </>
                )}
              </ScrollView>
            )}
          </View>
        )}

        {page === 'orders' && (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>My Orders</Text>
              <Pressable onPress={loadOrders} style={styles.refreshButton}>
                <Text style={styles.refreshText}>Refresh</Text>
              </Pressable>
            </View>

            {orders.map(order => (
              <View key={order.orderId} style={styles.card}>
                <View style={styles.orderHeading}>
                  <Text style={styles.productName}>
                    Order #{order.orderId.slice(0, 8)}
                  </Text>
                  <Text style={styles.status}>
                    {order.status.toUpperCase()}
                  </Text>
                </View>

                <Text style={styles.muted}>
                  {new Date(order.createdAt).toLocaleString()}
                </Text>

                {order.items?.map((item, index) => (
                  <Text
                    key={`${order.orderId}-${index}`}
                    style={styles.orderItem}
                  >
                    {item.name} × {item.quantity} — PKR{' '}
                    {item.lineTotal.toLocaleString()}
                  </Text>
                ))}

                <Text style={styles.orderTotal}>
                  Total: PKR {order.totalAmount.toLocaleString()}
                </Text>
              </View>
            ))}

            {orders.length === 0 && (
              <Text style={styles.empty}>
                You have not placed any orders yet.
              </Text>
            )}
          </ScrollView>
        )}

        {page === 'account' && (
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.accountCard}>
              <Text style={styles.accountTitle}>My Account</Text>
              <Text style={styles.muted}>
                View and update your shop details
              </Text>
              <View style={styles.accountDivider} />

              {profileLoading ? (
                <ActivityIndicator color={C.primary} size="large" />
              ) : (
                <>
                  <Text style={styles.profileLabel}>Username</Text>
                  <View style={styles.profileReadOnly}>
                    <Text style={styles.profileReadOnlyText}>
                      {profile?.username || 'Not available'}
                    </Text>
                  </View>

                  <Text style={styles.profileLabel}>Phone Number</Text>
                  <View style={styles.profileReadOnly}>
                    <Text style={styles.profileReadOnlyText}>
                      {profile?.phoneNumber || 'Not available'}
                    </Text>
                  </View>
                  <Text style={styles.profileHint}>
                    Phone number changes require a separate verification process.
                  </Text>

                  <Text style={styles.profileLabel}>Shop Name</Text>
                  <TextInput
                    style={styles.profileInput}
                    value={shopName}
                    onChangeText={setShopName}
                    placeholder="Enter your shop name"
                    placeholderTextColor={C.muted}
                    maxLength={100}
                    autoCapitalize="words"
                  />

                  <Text style={styles.profileLabel}>City</Text>
                  <TextInput
                    style={styles.profileInput}
                    value={city}
                    onChangeText={setCity}
                    placeholder="Enter your city"
                    placeholderTextColor={C.muted}
                    maxLength={60}
                    autoCapitalize="words"
                  />

                  <Pressable
                    style={[
                      styles.profileSaveButton,
                      profileSaving && styles.disabledButton,
                    ]}
                    onPress={saveProfile}
                    disabled={profileSaving}
                  >
                    {profileSaving ? (
                      <ActivityIndicator color={C.white} />
                    ) : (
                      <Text style={styles.profileSaveText}>Save Changes</Text>
                    )}
                  </Pressable>
                </>
              )}
            </View>

            <View style={styles.accountCard}>
              <Text style={styles.accountTitle}>Account Summary</Text>
              <Text style={styles.accountLine}>
                Available products: {products.length}
              </Text>
              <Text style={styles.accountLine}>
                Orders placed: {orders.length}
              </Text>
              <Text style={styles.accountLine}>
                Items in cart: {cartCount}
              </Text>
            </View>

            <Pressable style={styles.secondaryButton} onPress={openOrders}>
              <Text style={styles.secondaryText}>View Order History</Text>
            </Pressable>

            <Pressable style={styles.logoutPanel} onPress={handleLogout}>
              <Text style={styles.logoutPanelText}>Log Out</Text>
            </Pressable>
          </ScrollView>
        )}
      </View>

      <View style={styles.bottomNav}>
        <Tab
          label="Home"
          active={page === 'home'}
          onPress={() => setPage('home')}
        />
        <Tab
          label="Products"
          active={page === 'catalogue'}
          onPress={openProducts}
        />
        <Tab
          label="Orders"
          active={page === 'orders'}
          onPress={openOrders}
        />
        <Tab
          label="Account"
          active={page === 'account'}
          onPress={() => setPage('account')}
        />
      </View>

      <Modal
        visible={!!selectedProduct}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedProduct(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeading}>
              <Text style={styles.modalTitle}>Add to Cart</Text>
              <Pressable onPress={() => setSelectedProduct(null)}>
                <Text style={styles.link}>Close</Text>
              </Pressable>
            </View>

            {selectedProduct && (
              <>
                {selectedProduct.imageUrl ? (
                  <Image
                    source={{ uri: selectedProduct.imageUrl }}
                    style={styles.modalImage}
                    resizeMode="cover"
                  />
                ) : null}

                <Text style={styles.productName}>
                  {selectedProduct.name}
                </Text>
                <Text style={styles.muted}>
                  {selectedProduct.category} · {selectedProduct.grade}
                </Text>

                <Text style={styles.modalLabel}>Select quantity</Text>

                <View style={styles.modalQuantityRow}>
                  <Pressable
                    style={styles.quantityButton}
                    disabled={selectedQuantity <= 1}
                    onPress={() =>
                      setSelectedQuantity(q => Math.max(1, q - 1))
                    }
                  >
                    <Text style={styles.quantityText}>−</Text>
                  </Pressable>

                  <Text style={styles.quantityValue}>
                    {selectedQuantity}
                  </Text>

                  <Pressable
                    style={styles.quantityButton}
                    disabled={selectedQuantity >= selectedProduct.stock}
                    onPress={() =>
                      setSelectedQuantity(q =>
                        Math.min(selectedProduct.stock, q + 1)
                      )
                    }
                  >
                    <Text style={styles.quantityText}>+</Text>
                  </Pressable>

                  <Text style={styles.muted}>
                    Max {selectedProduct.stock}
                  </Text>
                </View>

                <View style={styles.priceSummary}>
                  <Text style={styles.priceSummaryText}>
                    Unit price:{' '}
                    {priceLoading
                      ? 'Loading...'
                      : previewPrice === null
                        ? 'Unavailable'
                        : `PKR ${previewPrice.toLocaleString()}`}
                  </Text>

                  <Text style={styles.priceTotal}>
                    Estimated total:{' '}
                    {previewPrice === null
                      ? '—'
                      : `PKR ${(previewPrice * selectedQuantity).toLocaleString()}`}
                  </Text>

                  <Text style={styles.muted}>
                    Price is based on the selected quantity and your account's
                    applicable pricing.
                  </Text>
                </View>

                <Pressable
                  style={[
                    styles.primaryButton,
                    (priceLoading || previewPrice === null) &&
                      styles.disabledButton,
                  ]}
                  disabled={priceLoading || previewPrice === null}
                  onPress={confirmAddToCart}
                >
                  <Text style={styles.buttonText}>
                    Confirm Add to Cart
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.cancelButton}
                  onPress={() => setSelectedProduct(null)}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ProductCard({
  product,
  onAdd,
}: {
  product: Product;
  onAdd: () => void;
}) {
  return (
    <View style={styles.card}>
      {product.imageUrl ? (
        <Image
          source={{ uri: product.imageUrl }}
          style={styles.productImage}
          resizeMode="cover"
        />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Text style={styles.placeholderText}>MAMA GUL</Text>
        </View>
      )}

      <View style={styles.productDetails}>
        <Text style={styles.productName}>{product.name}</Text>
        <Text style={styles.muted}>
          {product.category} · {product.grade}
        </Text>

        {!!product.description && (
          <Text style={styles.description}>{product.description}</Text>
        )}

        <Text style={styles.price}>
          PKR {product.unitPrice.toLocaleString()} / unit
        </Text>

        <Text style={styles.stock}>
          {product.stock > 0
            ? `${product.stock} available`
            : 'Out of stock'}
        </Text>

        <Pressable
          disabled={product.stock < 1}
          onPress={onAdd}
          style={[
            styles.primaryButton,
            product.stock < 1 && styles.disabledButton,
          ]}
        >
          <Text style={styles.buttonText}>Add to Cart</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Tab({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tab, active && styles.activeTab]}
    >
      <Text style={[styles.tabText, active && styles.activeTabText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandText: {
    justifyContent: 'center',
  },
  headerLogo: {
    width: 43,
    height: 43,
  },
  container: { flex: 1, backgroundColor: C.background },
  flex: { flex: 1 },
  mainContent: { flex: 1 },

  header: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { fontSize: 22, fontWeight: '900', color: C.deep },
  subtitle: { fontSize: 10, letterSpacing: 2, color: C.primary, marginTop: 3 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerCart: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  headerCartText: { color: C.deep, fontSize: 12, fontWeight: '800' },
  logoutButton: { padding: 8 },
  logout: { color: C.deep, fontWeight: '800' },

  bottomNav: {
    flexDirection: 'row',
    backgroundColor: C.white,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingVertical: 5,
    paddingHorizontal: 5,
  },
  tab: { flex: 1, paddingVertical: 11, alignItems: 'center', borderRadius: 8 },
  activeTab: { backgroundColor: C.primary },
  tabText: { color: C.muted, fontSize: 12, fontWeight: '700' },
  activeTabText: { color: C.white },

  content: { padding: 14, paddingBottom: 25, gap: 12 },
  loader: { marginTop: 45 },
  center: { alignItems: 'center', padding: 20 },

  homeCard: {
    backgroundColor: C.deep,
    borderRadius: 14,
    padding: 20,
  },
  homeEyebrow: {
    color: '#BCEBEC',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  homeTitle: {
    color: C.white,
    fontSize: 25,
    fontWeight: '900',
    marginTop: 9,
  },
  homeDescription: {
    color: '#E3F5F5',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },
  homeButton: {
    backgroundColor: C.primary,
    padding: 13,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 17,
  },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: {
    flex: 1,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    padding: 12,
  },
  summaryNumber: { color: C.deep, fontSize: 20, fontWeight: '900' },
  summaryLabel: { color: C.muted, fontSize: 10, marginTop: 4 },

  sectionHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { color: C.text, fontSize: 18, fontWeight: '900' },
  link: { color: C.deep, fontWeight: '800', fontSize: 12 },

  catalogueTools: {
    paddingHorizontal: 14,
    paddingTop: 8,
    backgroundColor: C.background,
  },
  searchInput: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    minHeight: 42,
    color: C.text,
  },
  filterRow: { flexDirection: 'row', gap: 7, paddingVertical: 9 },
  filterChip: {
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipActive: { backgroundColor: C.deep, borderColor: C.deep },
  filterText: { color: C.muted, fontSize: 11, fontWeight: '700' },
  filterTextActive: { color: C.white },

  card: {
    backgroundColor: C.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  productImage: { width: '100%', height: 170, backgroundColor: '#EAF3F3' },
  imagePlaceholder: {
    height: 110,
    backgroundColor: '#E5F4F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: { color: C.deep, fontWeight: '900', letterSpacing: 2 },
  productDetails: { padding: 15 },
  productName: { color: C.text, fontSize: 16, fontWeight: '800' },
  muted: { color: C.muted, fontSize: 12, marginTop: 5 },
  description: { color: '#505050', marginTop: 8, lineHeight: 19 },
  price: { color: C.deep, fontSize: 19, fontWeight: '900', marginTop: 10 },
  stock: { color: C.muted, fontSize: 12, marginTop: 4, marginBottom: 10 },
  primaryButton: {
    backgroundColor: C.primary,
    padding: 13,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: C.white, fontWeight: '800' },
  disabledButton: { opacity: 0.45 },
  empty: { color: C.muted, textAlign: 'center', padding: 28 },
  error: { color: '#B42318', textAlign: 'center', marginBottom: 12 },

  cartCard: {
    backgroundColor: C.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cartProduct: { flex: 1 },
  quantityControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#E5F4F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityText: { color: C.deep, fontSize: 20, fontWeight: '800' },
  quantityValue: {
    color: C.text,
    fontWeight: '800',
    minWidth: 18,
    textAlign: 'center',
  },
  note: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 18,
    padding: 12,
    backgroundColor: C.white,
    borderRadius: 8,
  },

  refreshButton: { padding: 8 },
  refreshText: { color: C.deep, fontWeight: '700' },
  orderHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    paddingBottom: 4,
  },
  status: { color: C.deep, fontSize: 10, fontWeight: '900' },
  orderItem: { color: C.text, fontSize: 13, paddingHorizontal: 14, paddingTop: 8 },
  orderTotal: {
    color: C.deep,
    fontSize: 16,
    fontWeight: '900',
    padding: 14,
  },

  profileLabel: {
    color: C.text,
    fontSize: 13,
    fontWeight: '800',
    marginTop: 13,
    marginBottom: 6,
  },
  profileReadOnly: {
    backgroundColor: '#F1F6F6',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 9,
    padding: 13,
  },
  profileReadOnlyText: {
    color: C.muted,
    fontSize: 14,
  },
  profileHint: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 5,
  },
  profileInput: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: C.text,
    fontSize: 14,
  },
  profileSaveButton: {
    backgroundColor: C.primary,
    padding: 14,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 20,
  },
  profileSaveText: {
    color: C.white,
    fontWeight: '800',
  },
  accountCard: {
    backgroundColor: C.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 18,
  },
  accountTitle: { color: C.text, fontSize: 19, fontWeight: '900' },
  accountDivider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 14,
  },
  accountLine: { color: C.muted, paddingVertical: 8 },
  secondaryButton: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    padding: 13,
    borderRadius: 9,
    alignItems: 'center',
  },
  secondaryText: { color: C.deep, fontWeight: '800' },
  logoutPanel: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: '#E7B9B9',
    padding: 13,
    borderRadius: 9,
    alignItems: 'center',
  },
  logoutPanelText: { color: '#B42318', fontWeight: '800' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: C.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { color: C.text, fontSize: 19, fontWeight: '900' },
  modalImage: {
    width: '100%',
    height: 130,
    borderRadius: 10,
    marginBottom: 12,
    backgroundColor: '#EAF3F3',
  },
  modalLabel: { color: C.text, fontWeight: '800', marginTop: 18 },
  modalQuantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginVertical: 12,
  },
  priceSummary: {
    backgroundColor: '#F3FAFA',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    padding: 13,
    gap: 8,
  },
  priceSummaryText: { color: C.deep, fontWeight: '800' },
  priceTotal: { color: C.deep, fontSize: 18, fontWeight: '900' },
  cancelButton: { padding: 12, alignItems: 'center' },
  cancelText: { color: C.muted, fontWeight: '800' },
});
