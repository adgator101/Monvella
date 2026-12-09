import type {
  LoginRequest,
  RegisterRequest,
  UserProfileResponse,
} from '@monvella/contracts';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiError,
  configureAuthSessionHandlers,
  fetchMeRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
} from '@/services/api-client';
import {
  clearStoredTokens,
  getStoredFramework,
  getStoredTokens,
  saveStoredFramework,
  saveStoredTokens,
  type BudgetFrameworkId,
} from './token-storage';

interface AuthContextValue {
  user: UserProfileResponse | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  onboardingPending: boolean;
  sessionError: string | null;
  selectedFramework: BudgetFrameworkId;
  signUp: (payload: RegisterRequest) => Promise<void>;
  signIn: (payload: LoginRequest) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<UserProfileResponse>;
  retryHydration: () => Promise<void>;
  selectFramework: (framework: BudgetFrameworkId) => Promise<void>;
  completeOnboarding: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [onboardingPending, setOnboardingPending] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [selectedFramework, setSelectedFramework] =
    useState<BudgetFrameworkId>('50/30/20');

  useEffect(() => {
    configureAuthSessionHandlers({
      onSessionExpired: () => {
        setOnboardingPending(false);
        setSessionError(null);
        setUser(null);
      },
    });
    return () => configureAuthSessionHandlers({});
  }, []);

  const hydrateSession = useCallback(async () => {
    setIsLoading(true);
    setSessionError(null);
    try {
      const [tokens, storedFramework] = await Promise.all([
        getStoredTokens(),
        getStoredFramework(),
      ]);
      setSelectedFramework(storedFramework);

      if (!tokens) {
        setUser(null);
        return;
      }

      const profile = await fetchMeRequest();
      setUser(profile);
    } catch (err) {
      if (err instanceof ApiError && err.isNetworkError) {
        setSessionError(err.message);
      } else {
        await clearStoredTokens();
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  const signUp = useCallback(async (payload: RegisterRequest) => {
    const response = await registerRequest(payload);
    await saveStoredTokens({
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    });
    setSessionError(null);
    setOnboardingPending(true);
    setUser(response.user);
  }, []);

  const signIn = useCallback(async (payload: LoginRequest) => {
    const response = await loginRequest(payload);
    await saveStoredTokens({
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
    });
    setSessionError(null);
    setOnboardingPending(false);
    setUser(response.user);
  }, []);

  const signOut = useCallback(async () => {
    const tokens = await getStoredTokens();
    if (tokens) {
      try {
        await logoutRequest();
      } catch {
        // Clear local tokens even if the backend session already expired or is unreachable.
      }
    }
    await clearStoredTokens();
    setSessionError(null);
    setOnboardingPending(false);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async (): Promise<UserProfileResponse> => {
    const profile = await fetchMeRequest();
    setUser(profile);
    return profile;
  }, []);

  const selectFramework = useCallback(
    async (framework: BudgetFrameworkId) => {
      setSelectedFramework(framework);
      await saveStoredFramework(framework);
    },
    [],
  );

  const completeOnboarding = useCallback(() => {
    setOnboardingPending(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null,
      onboardingPending,
      sessionError,
      selectedFramework,
      signUp,
      signIn,
      signOut,
      refreshProfile,
      retryHydration: hydrateSession,
      selectFramework,
      completeOnboarding,
    }),
    [
      user,
      isLoading,
      onboardingPending,
      sessionError,
      selectedFramework,
      signUp,
      signIn,
      signOut,
      refreshProfile,
      hydrateSession,
      selectFramework,
      completeOnboarding,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
