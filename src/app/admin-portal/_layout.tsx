import { useEffect, useRef } from 'react';
import { Tabs, useRouter } from 'expo-router';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import { apiRequest, logoutUser } from '../../services/api';

const COLORS = {
  primary: '#079FA3',
  deep: '#08777A',
  muted: '#777777',
  white: '#FFFFFF',
  border: '#DCECEC',
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function AdminPortalLayout() {
  const router = useRouter();
  const registrationStarted = useRef(false);

  useEffect(() => {
    if (registrationStarted.current) return;
    registrationStarted.current = true;

    async function registerForPushNotifications() {
      try {
        if (!Device.isDevice) {
          console.log('Push notifications require a physical device.');
          return;
        }

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Order notifications',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            sound: 'default',
          });
        }

        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();

        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } =
            await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          console.warn('Admin notification permission was not granted.');
          return;
        }

        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          Constants.easConfig?.projectId;

        if (!projectId) {
          console.warn(
            'EAS project ID is not configured. Push registration skipped.'
          );
          return;
        }

        const token = (
          await Notifications.getExpoPushTokenAsync({ projectId })
        ).data;

        await apiRequest('/admin/push-token', {
          method: 'POST',
          body: JSON.stringify({ pushToken: token }),
        });

        console.log('Admin notification device registered.');
      } catch (error) {
        console.warn(
          'Admin notification registration failed:',
          error instanceof Error ? error.message : error
        );
      }
    }

    void registerForPushNotifications();
  }, []);

  async function handleLogout() {
    try {
      // Attempt token cleanup, but never prevent logout if cleanup fails.
      try {
        await apiRequest('/admin/push-token', {
          method: 'DELETE',
        });
      } catch (error) {
        console.warn('Could not unregister notification device:', error);
      }

      await logoutUser();
      router.replace('/');
    } catch (error) {
      Alert.alert(
        'Logout Failed',
        error instanceof Error ? error.message : 'Could not log out.'
      );
    }
  }

  function handleAccount() {
    router.push('/admin-portal/account');
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <AppHeader
        onAccount={handleAccount}
        onLogout={handleLogout}
      />

      <View style={styles.tabsContainer}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: COLORS.primary,
            tabBarInactiveTintColor: COLORS.muted,
            tabBarStyle: {
              backgroundColor: COLORS.white,
              borderTopColor: COLORS.border,
              borderTopWidth: 1,
              height: 62,
              paddingTop: 6,
              paddingBottom: 5,
              elevation: 8,
            },
            tabBarLabelStyle: {
              fontSize: 10,
              fontWeight: '700',
            },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: 'Home',
              tabBarIcon: ({ color }) => (
                <Text style={{ color, fontSize: 21 }}>⌂</Text>
              ),
            }}
          />

          <Tabs.Screen
            name="customers"
            options={{
              title: 'Customers',
              tabBarIcon: ({ color }) => (
                <Text style={{ color, fontSize: 21 }}>♙</Text>
              ),
            }}
          />

          <Tabs.Screen
            name="products"
            options={{
              title: 'Products',
              tabBarIcon: ({ color }) => (
                <Text style={{ color, fontSize: 21 }}>▣</Text>
              ),
            }}
          />

          <Tabs.Screen
            name="pricing"
            options={{
              title: 'Pricing',
              tabBarIcon: ({ color }) => (
                <Text style={{ color, fontSize: 21 }}>₨</Text>
              ),
            }}
          />

          <Tabs.Screen
            name="orders"
            options={{
              title: 'Orders',
              tabBarIcon: ({ color }) => (
                <Text style={{ color, fontSize: 21 }}>▤</Text>
              ),
            }}
          />

          <Tabs.Screen
            name="account"
            options={{
              href: null,
            }}
          />
        </Tabs>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3FAFA',
  },
  tabsContainer: {
    flex: 1,
  },
});
