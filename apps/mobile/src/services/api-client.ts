import { Platform } from 'react-native';
import {
  clearStoredTokens,
  getStoredTokens,
  saveStoredTokens,
} from '@/features/auth/token-storage';
import { createApiClient } from './api-client-core';

export {
  ApiError,
  type AuthSessionHandlers,
  type StoredTokens,
} from './api-client-core';

const DEFAULT_API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:3000/v1'
    : 'http://localhost:3000/v1';

export function getApiBaseUrl(): string {
  return process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_BASE_URL;
}

const client = createApiClient({
  getBaseUrl: getApiBaseUrl,
  tokenStore: {
    getTokens: getStoredTokens,
    saveTokens: saveStoredTokens,
    clearTokens: clearStoredTokens,
  },
});

export const configureAuthSessionHandlers = client.configureAuthSessionHandlers;
export const authenticatedRequest = client.authenticatedRequest;
export const refreshSessionSingleFlight = client.refreshSessionSingleFlight;
export const fetchApiHealth = client.fetchApiHealth;
export const registerRequest = client.registerRequest;
export const loginRequest = client.loginRequest;
export const refreshTokensRequest = client.refreshTokensRequest;
export const logoutRequest = client.logoutRequest;
export const fetchMeRequest = client.fetchMeRequest;
export const fetchAccountsRequest = client.fetchAccountsRequest;
export const fetchAccountByIdRequest = client.fetchAccountByIdRequest;
export const createAccountRequest = client.createAccountRequest;
export const fetchCategoriesRequest = client.fetchCategoriesRequest;
export const createCategoryRequest = client.createCategoryRequest;
export const fetchCategorySummaryRequest = client.fetchCategorySummaryRequest;
export const fetchTransactionsRequest = client.fetchTransactionsRequest;
export const fetchTransactionByIdRequest = client.fetchTransactionByIdRequest;
export const createTransactionRequest = client.createTransactionRequest;
export const updateTransactionRequest = client.updateTransactionRequest;
export const voidTransactionRequest = client.voidTransactionRequest;
