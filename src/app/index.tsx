
import { useRouter } from 'expo-router';
import {
    Image,
    Pressable,
    StatusBar,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const COLORS = {
  primary: '#079FA3',
  deep: '#08777A',
  background: '#F3FAFA',
  white: '#FFFFFF',
  text: '#252525',
  muted: '#707070',
  border: '#DCECEC',
};

export default function HomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      <View style={styles.content}>
        <View style={styles.brand}>
          <Image
            source={require('../../assets/images/mama-gul-logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />

          <Text style={styles.brandName}>MAMA GUL</Text>
          <Text style={styles.brandSubtitle}>COMMUNICATION</Text>
        </View>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>MOBILE ACCESSORIES</Text>

          <Text style={styles.title}>
            Quality products.{'\n'}
            Better connections.
          </Text>

          <Text style={styles.description}>
            Explore our mobile accessories collection
            with pricing designed for your business.
          </Text>
        </View>

        <View style={styles.actions}>
          <Text style={styles.sectionTitle}>GET STARTED</Text>

          <Pressable
            style={({ pressed }) => [
              styles.portalButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => router.push('/customer')}
          >
            {({ pressed }) => (
              <>
                <Text style={[
                  styles.buttonTitle,
                  pressed && styles.pressedTitle,
                ]}>
                  Customer Portal
                </Text>
                <Text style={[
                  styles.buttonSubtitle,
                  pressed && styles.pressedSubtitle,
                ]}>
                  Browse products and place orders
                </Text>
              </>
            )}
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.portalButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => router.push('/admin')}
          >
            {({ pressed }) => (
              <>
                <Text style={[
                  styles.buttonTitle,
                  pressed && styles.pressedTitle,
                ]}>
                  Admin Portal
                </Text>
                <Text style={[
                  styles.buttonSubtitle,
                  pressed && styles.pressedSubtitle,
                ]}>
                  Manage products, customers and orders
                </Text>
              </>
            )}
          </Pressable>
        </View>

        <Text style={styles.footer}>
          MAMA GUL COMMUNICATION
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingVertical: 25,
  },
  brand: {
    alignItems: 'center',
    marginTop: 5,
  },
  logo: {
    width: 115,
    height: 125,
    marginBottom: 8,
  },
  brandName: {
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 3,
    color: COLORS.deep,
  },
  brandSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 4,
    marginTop: 5,
    color: COLORS.muted,
  },
  hero: {
    marginTop: 20,
  },
  eyebrow: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 2,
  },
  title: {
    color: COLORS.text,
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 43,
    marginTop: 14,
  },
  description: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 23,
    marginTop: 14,
  },
  actions: {
    gap: 14,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    color: COLORS.text,
    marginBottom: 3,
  },
  portalButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  buttonPressed: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.primary,
  },
  buttonTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '800',
  },
  buttonSubtitle: {
    color: '#E5FFFF',
    fontSize: 12,
    marginTop: 6,
  },
  pressedTitle: {
    color: COLORS.deep,
  },
  pressedSubtitle: {
    color: COLORS.muted,
  },
  footer: {
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: '700',
    marginTop: 15,
  },
});
