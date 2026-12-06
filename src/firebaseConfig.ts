import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, type Auth } from 'firebase/auth';
// @ts-expect-error Firebase 12 React Native export is resolved by Metro but missing from shared TypeScript declarations.
import { getReactNativePersistence } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyD59Lp0HGRN7uvaUz9GykEha2M8GVSlmZ4",
  authDomain: 'mama-gul-communication.firebaseapp.com',
  projectId: 'mama-gul-communication',
  storageBucket: 'mama-gul-communication.firebasestorage.app',
  messagingSenderId: '1095302928862',
  appId: '1:5302928862:web:022a78ed9f052d84e0a54f',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let auth: Auth;

try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error: any) {
  if (error.code === 'auth/already-initialized') {
    auth = getAuth(app);
  } else {
    throw error;
  }
}

export { app, auth };
