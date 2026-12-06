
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
import { loginUser } from '../services/api';

const COLORS = {
  primary: '#079FA3',
  deep: '#08777A',
  background: '#F3FAFA',
  white: '#FFFFFF',
  text: '#252525',
  muted: '#707070',
  border: '#DCECEC',
};

export default function AdminScreen() {
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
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

  async function handleLogin() {
    if (!username.trim() || !password) {
      Alert.alert('Required', 'Enter your admin username and password.');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const result = await loginUser(username.trim(), password);

      if (result.role !== 'admin') {
        Alert.alert('Access denied', 'This is the admin portal.');
        return;
      }

      router.replace('/admin-portal');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Login failed.'
      );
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
              styles.main,
              keyboardVisible && styles.mainCompact,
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
              Admin Portal
            </Text>

            <Text style={styles.subtitle}>
              MAMA GUL COMMUNICATION
            </Text>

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
                Admin Login
              </Text>

              <TextInput
                style={[
                  styles.input,
                  keyboardVisible && styles.inputCompact,
                ]}
                placeholder="Admin username"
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
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />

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
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.buttonText}>Login</Text>
                )}
              </Pressable>
            </View>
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
  main: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 15,
  },
  mainCompact: {
    flexGrow: 0,
    paddingVertical: 0,
  },
  logo: {
    width: 105,
    height: 110,
    marginBottom: 10,
  },
  logoCompact: {
    width: 43,
    height: 45,
    marginBottom: 2,
  },
  title: {
    fontSize: 27,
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
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 20,
    marginTop: 25,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardCompact: {
    padding: 12,
    marginTop: 9,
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
    color: '#B42318',
    fontSize: 13,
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
  footer: {
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: '700',
    marginTop: 15,
    paddingVertical: 10,
  },
});
