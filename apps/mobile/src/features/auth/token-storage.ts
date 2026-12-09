import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_TOKEN_KEY = 'monvella_access_token';
const REFRESH_TOKEN_KEY = 'monvella_refresh_token';
const FRAMEWORK_KEY = 'monvella_selected_framework';

export type BudgetFrameworkId = '50/30/20' | '80/20' | 'envelope';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function getStoredTokens(): Promise<StoredTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([
    getItem(ACCESS_TOKEN_KEY),
    getItem(REFRESH_TOKEN_KEY),
  ]);

  if (!accessToken || !refreshToken) {
    return null;
  }
  return { accessToken, refreshToken };
}

export async function saveStoredTokens(tokens: StoredTokens): Promise<void> {
  await Promise.all([
    setItem(ACCESS_TOKEN_KEY, tokens.accessToken),
    setItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
  ]);
}

export async function clearStoredTokens(): Promise<void> {
  await Promise.all([
    deleteItem(ACCESS_TOKEN_KEY),
    deleteItem(REFRESH_TOKEN_KEY),
  ]);
}

export async function getStoredFramework(): Promise<BudgetFrameworkId> {
  const value = await getItem(FRAMEWORK_KEY);
  if (value === '50/30/20' || value === '80/20' || value === 'envelope') {
    return value;
  }
  return '50/30/20';
}

export async function saveStoredFramework(
  framework: BudgetFrameworkId,
): Promise<void> {
  await setItem(FRAMEWORK_KEY, framework);
}
