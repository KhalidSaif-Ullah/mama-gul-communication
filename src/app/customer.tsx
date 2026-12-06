
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loginUser, registerCustomer } from '../services/api';

const COLORS = {
  primary: '#079FA3',
  deep: '#08777A',
  background: '#F3FAFA',
  white: '#FFFFFF',
  text: '#252525',
  muted: '#707070',
  border: '#DCECEC',
};

export default function CustomerScreen() {
  const router = useRouter();

  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';

    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSubscription = Keyboard.addListener(showEvent, () => {
      setKeyboardVisible(true);
    });

    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setKeyboardVisible(false);
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  async function handleSubmit() {
    if (!username.trim() || !password) {
      Alert.alert('Required', 'Enter your username and password.');
      return;
    }

    if (
      isRegistering &&
      (!shopName.trim() || !phoneNumber.trim() || !city.trim())
    ) {
      Alert.alert('Required', 'Complete all registration fields.');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      if (isRegistering) {
        const result = await registerCustomer({
          username: username.trim(),
          password,
          shopName: shopName.trim(),
          phoneNumber: phoneNumber.trim(),
          city: city.trim(),
        });

        setIsRegistering(false);
        setPassword('');
        setMessage(result.message);
      } else {
        const result = await loginUser(username.trim(), password);

        if (result.role !== 'customer') {
          Alert.alert('Access denied', 'This is the customer portal.');
          return;
        }

        router.replace('/customer-dashboard');
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Something went wrong.';

      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={COLORS.background}
      />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            keyboardVisible && styles.contentCompact,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.backButton,
              keyboardVisible && styles.backButtonCompact,
            ]}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>

          <View
            style={[
              styles.header,
              keyboardVisible && styles.headerCompact,
            ]}
          >
            <Image
              source={require('../../assets/images/mama-gul-logo.png')}
              style={[
                styles.logo,
                keyboardVisible && styles.logoCompact,
              ]}
              resizeMode="contain"
            />

            <Text
              style={[
                styles.title,
                keyboardVisible && styles.titleCompact,
              ]}
            >
              Customer Portal
            </Text>

            <Text style={styles.subtitle}>
              MAMA GUL COMMUNICATION
            </Text>
          </View>

          <View
            style={[
              styles.card,
              keyboardVisible && styles.cardCompact,
            ]}
          >
            <Text
              style={[
                styles.heading,
                keyboardVisible && styles.headingCompact,
              ]}
            >
              {isRegistering ? 'Create Account' : 'Customer Login'}
            </Text>

            <TextInput
              style={[
                styles.input,
                keyboardVisible && styles.inputCompact,
              ]}
              placeholder="Username"
              placeholderTextColor={COLORS.muted}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              editable={!loading}
              returnKeyType="next"
            />

            <TextInput
              style={[
                styles.input,
                keyboardVisible && styles.inputCompact,
              ]}
              placeholder="Password"
              placeholderTextColor={COLORS.muted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!loading}
              returnKeyType={isRegistering ? 'next' : 'done'}
              onSubmitEditing={
                isRegistering ? undefined : handleSubmit
              }
            />

            {isRegistering && (
              <>
                <TextInput
                  style={[
                    styles.input,
                    keyboardVisible && styles.inputCompact,
                  ]}
                  placeholder="Shop name"
                  placeholderTextColor={COLORS.muted}
                  value={shopName}
                  onChangeText={setShopName}
                  editable={!loading}
                  returnKeyType="next"
                />

                <TextInput
                  style={[
                    styles.input,
                    keyboardVisible && styles.inputCompact,
                  ]}
                  placeholder="Contact number"
                  placeholderTextColor={COLORS.muted}
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                  editable={!loading}
                  returnKeyType="next"
                />

                <TextInput
                  style={[
                    styles.input,
                    keyboardVisible && styles.inputCompact,
                  ]}
                  placeholder="City"
                  placeholderTextColor={COLORS.muted}
                  value={city}
                  onChangeText={setCity}
                  editable={!loading}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                />
              </>
            )}

            {!!message && (
              <Text style={styles.message}>{message}</Text>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.button,
                keyboardVisible && styles.buttonCompact,
                pressed && styles.buttonPressed,
                loading && styles.buttonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.buttonText}>
                  {isRegistering
                    ? 'Submit Registration'
                    : 'Login'}
                </Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                setIsRegistering(!isRegistering);
                setMessage('');
              }}
              disabled={loading}
              style={[
                styles.switchButton,
                keyboardVisible && styles.switchButtonCompact,
              ]}
            >
              <Text style={styles.switchText}>
                {isRegistering
                  ? 'Already have an account? Login'
                  : 'New customer? Create an account'}
              </Text>
            </Pressable>
          </View>

          {!keyboardVisible && (
            <Text style={styles.footer}>
              MAMA GUL COMMUNICATION
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardContainer: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 16,
  },
  contentCompact: {
    paddingTop: 2,
    paddingBottom: 4,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  backButtonCompact: {
    paddingVertical: 2,
  },
  backText: {
    color: COLORS.deep,
    fontSize: 16,
    fontWeight: '700',
  },
  header: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 24,
  },
  headerCompact: {
    marginTop: 0,
    marginBottom: 7,
  },
  logo: {
    width: 105,
    height: 110,
  },
  logoCompact: {
    width: 43,
    height: 45,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.deep,
  },
  titleCompact: {
    fontSize: 20,
  },
  subtitle: {
    color: COLORS.primary,
    fontWeight: '800',
    letterSpacing: 2,
    fontSize: 10,
    marginTop: 7,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardCompact: {
    padding: 12,
  },
  heading: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 18,
  },
  headingCompact: {
    fontSize: 17,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 12,
    backgroundColor: COLORS.white,
  },
  inputCompact: {
    paddingVertical: 8,
    marginBottom: 7,
  },
  message: {
    color: COLORS.deep,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 12,
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 9,
    padding: 15,
    alignItems: 'center',
    marginTop: 5,
  },
  buttonCompact: {
    paddingVertical: 10,
    marginTop: 2,
  },
  buttonPressed: {
    backgroundColor: COLORS.deep,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: COLORS.white,
    fontWeight: '800',
    fontSize: 15,
  },
  switchButton: {
    alignItems: 'center',
    padding: 16,
  },
  switchButtonCompact: {
    paddingVertical: 8,
  },
  switchText: {
    color: COLORS.deep,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
  },
  footer: {
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: '700',
    marginTop: 20,
    paddingVertical: 10,
  },
});