import type {
  AccountResponse,
  AccountsListResponse,
  AuthResponse,
  AuthTokensResponse,
  CategoryResponse,
  CategorySummaryResponse,
  CategoryType,
  CreateAccountRequest,
  CreateCategoryRequest,
  CreateTransactionRequest,
  HealthResponse,
  LoginRequest,
  RefreshTokenRequest,
  RegisterRequest,
  TransactionResponse,
  UpdateTransactionRequest,
  UserProfileResponse,
} from '@monvella/contracts';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export interface TokenStoreAdapter {
  getTokens: () => Promise<StoredTokens | null>;
  saveTokens: (tokens: StoredTokens) => Promise<void>;
  clearTokens: () => Promise<void>;
}

export interface AuthSessionHandlers {
  onTokensRefreshed?: (tokens: StoredTokens) => void;
  onSessionExpired?: () => void;
}

export class ApiError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
  }

  get isNetworkError(): boolean {
    return this.statusCode === 0;
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload === 'object' && payload !== null && 'message' in payload) {
    const raw = (payload as { message: unknown }).message;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map(String).join('\n');
    }
    if (typeof raw === 'string' && raw.length > 0) {
      return raw;
    }
  }
  return fallback;
}

export function createApiClient(options: {
  getBaseUrl: () => string;
  tokenStore: TokenStoreAdapter;
}) {
  let sessionHandlers: AuthSessionHandlers = {};
  let inFlightRefresh: Promise<StoredTokens> | null = null;

  function configureAuthSessionHandlers(handlers: AuthSessionHandlers): void {
    sessionHandlers = handlers;
  }

  async function rawRequest<T>(
    path: string,
    init: RequestInit & { accessToken?: string } = {},
  ): Promise<T> {
    const { accessToken, headers, ...rest } = init;

    let response: Response;
    try {
      response = await fetch(`${options.getBaseUrl()}${path}`, {
        ...rest,
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          ...headers,
        },
      });
    } catch {
      throw new ApiError(
        0,
        'Unable to reach the Monvella server. Check your connection and try again.',
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      throw new ApiError(
        response.status,
        extractErrorMessage(
          body,
          `Request failed with status ${response.status}`,
        ),
      );
    }

    return body as T;
  }

  function refreshTokensRequest(
    payload: RefreshTokenRequest,
  ): Promise<AuthTokensResponse> {
    return rawRequest<AuthTokensResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * Coordinates refresh-token rotation across concurrent 401 responses so only one
   * POST /v1/auth/refresh request runs at a time (preventing token reuse revocation).
   */
  async function refreshSessionSingleFlight(
    failedAccessToken?: string,
  ): Promise<StoredTokens> {
    const currentTokens = await options.tokenStore.getTokens();
    if (!currentTokens?.refreshToken) {
      await options.tokenStore.clearTokens();
      sessionHandlers.onSessionExpired?.();
      throw new ApiError(401, 'Session expired. Please log in again.');
    }

    if (
      failedAccessToken &&
      currentTokens.accessToken !== failedAccessToken &&
      !inFlightRefresh
    ) {
      return currentTokens;
    }

    if (!inFlightRefresh) {
      inFlightRefresh = (async () => {
        try {
          const latestTokens = await options.tokenStore.getTokens();
          if (!latestTokens?.refreshToken) {
            throw new ApiError(401, 'Session expired. Please log in again.');
          }

          const rotated = await refreshTokensRequest({
            refreshToken: latestTokens.refreshToken,
          });
          const nextTokens: StoredTokens = {
            accessToken: rotated.accessToken,
            refreshToken: rotated.refreshToken,
          };
          await options.tokenStore.saveTokens(nextTokens);
          sessionHandlers.onTokensRefreshed?.(nextTokens);
          return nextTokens;
        } catch (err) {
          if (!(err instanceof ApiError && err.isNetworkError)) {
            await options.tokenStore.clearTokens();
            sessionHandlers.onSessionExpired?.();
          }
          throw err;
        } finally {
          inFlightRefresh = null;
        }
      })();
    }

    return inFlightRefresh;
  }

  /**
   * Executes an authenticated request, attaching the Bearer access token and
   * retrying once after a single-flight refresh on 401.
   */
  async function authenticatedRequest<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const tokens = await options.tokenStore.getTokens();
    if (!tokens?.accessToken) {
      await options.tokenStore.clearTokens();
      sessionHandlers.onSessionExpired?.();
      throw new ApiError(401, 'Authentication required. Please log in.');
    }

    try {
      return await rawRequest<T>(path, {
        ...init,
        accessToken: tokens.accessToken,
      });
    } catch (err) {
      if (!(err instanceof ApiError) || err.statusCode !== 401) {
        throw err;
      }

      const refreshed = await refreshSessionSingleFlight(tokens.accessToken);
      try {
        return await rawRequest<T>(path, {
          ...init,
          accessToken: refreshed.accessToken,
        });
      } catch (retryErr) {
        if (retryErr instanceof ApiError && retryErr.statusCode === 401) {
          await options.tokenStore.clearTokens();
          sessionHandlers.onSessionExpired?.();
        }
        throw retryErr;
      }
    }
  }

  return {
    configureAuthSessionHandlers,
    authenticatedRequest,
    refreshSessionSingleFlight,
    fetchApiHealth: (): Promise<HealthResponse> =>
      rawRequest<HealthResponse>('/health', { method: 'GET' }),
    registerRequest: (payload: RegisterRequest): Promise<AuthResponse> =>
      rawRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    loginRequest: (payload: LoginRequest): Promise<AuthResponse> =>
      rawRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    refreshTokensRequest,
    logoutRequest: (): Promise<void> =>
      authenticatedRequest<void>('/auth/logout', { method: 'POST' }),
    fetchMeRequest: (): Promise<UserProfileResponse> =>
      authenticatedRequest<UserProfileResponse>('/users/me', { method: 'GET' }),
    fetchAccountsRequest: (): Promise<AccountsListResponse> =>
      authenticatedRequest<AccountsListResponse>('/accounts', { method: 'GET' }),
    fetchAccountByIdRequest: (id: string): Promise<AccountResponse> =>
      authenticatedRequest<AccountResponse>(`/accounts/${id}`, {
        method: 'GET',
      }),
    createAccountRequest: (
      payload: CreateAccountRequest,
    ): Promise<AccountResponse> =>
      authenticatedRequest<AccountResponse>('/accounts', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    fetchCategoriesRequest: (
      type?: CategoryType,
    ): Promise<CategoryResponse[]> =>
      authenticatedRequest<CategoryResponse[]>(
        type ? `/categories?type=${encodeURIComponent(type)}` : '/categories',
        { method: 'GET' },
      ),
    createCategoryRequest: (
      payload: CreateCategoryRequest,
    ): Promise<CategoryResponse> =>
      authenticatedRequest<CategoryResponse>('/categories', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    fetchCategorySummaryRequest: (
      type: CategoryType,
    ): Promise<CategorySummaryResponse> =>
      authenticatedRequest<CategorySummaryResponse>(
        `/categories/summary?type=${encodeURIComponent(type)}`,
        { method: 'GET' },
      ),
    fetchTransactionsRequest: (): Promise<TransactionResponse[]> =>
      authenticatedRequest<TransactionResponse[]>('/transactions', {
        method: 'GET',
      }),
    fetchTransactionByIdRequest: (id: string): Promise<TransactionResponse> =>
      authenticatedRequest<TransactionResponse>(`/transactions/${id}`, {
        method: 'GET',
      }),
    createTransactionRequest: (
      payload: CreateTransactionRequest,
    ): Promise<TransactionResponse> =>
      authenticatedRequest<TransactionResponse>('/transactions', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateTransactionRequest: (
      id: string,
      payload: UpdateTransactionRequest,
    ): Promise<TransactionResponse> =>
      authenticatedRequest<TransactionResponse>(`/transactions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    voidTransactionRequest: (id: string): Promise<TransactionResponse> =>
      authenticatedRequest<TransactionResponse>(`/transactions/${id}/void`, {
        method: 'POST',
      }),
  };
}
