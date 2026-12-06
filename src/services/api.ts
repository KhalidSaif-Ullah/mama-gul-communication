
import {
  getIdToken,
  signInWithCustomToken,
  signOut,
} from 'firebase/auth';

import { auth } from '../firebaseConfig';

export const API_URL = 'https://mama-gul-backend.vercel.app/api';

export type UserRole = 'customer' | 'admin';

export async function registerCustomer(details: {
  username: string;
  password: string;
  shopName: string;
  phoneNumber: string;
  city: string;
}) {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(details),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Registration failed.');
  }

  return result;
}

export async function loginUser(username: string, password: string) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || 'Login failed.');
  }

  if (!result.token || !result.role) {
    throw new Error('The server returned an invalid login response.');
  }

  const credential = await signInWithCustomToken(auth, result.token);
  const idToken = await getIdToken(credential.user);

  return {
    role: result.role as UserRole,
    profile: result.profile,
    idToken,
  };
}

export async function getApiToken() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Please log in again.');
  }

  return getIdToken(user);
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await getApiToken();

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || 'The request could not be completed.');
  }
  return result as T;
}

export async function logoutUser() {
  await signOut(auth);
}