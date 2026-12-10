import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth/auth-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { ThemeTokens } from '@/theme/colors';

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileScreen() {
  const { user, selectedFramework, refreshProfile, signOut } = useAuth();
  const [loading, setLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await refreshProfile();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load profile information.',
      );
    } finally {
      setLoading(false);
    }
  }, [refreshProfile]);

  useEffect(() => {
    void handleRefresh();
  }, [handleRefresh]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await signOut();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-base" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={loading && user !== null}
            onRefresh={() => void handleRefresh()}
            tintColor={ThemeTokens.cobalt}
          />
        }
      >
        <View className="flex-1 px-5 pb-8 pt-4">
          <Text className="text-[9px] font-semibold leading-[12px] tracking-[1.6px] text-cobalt">
            MONVELLA
          </Text>
          <Text className="mt-4 text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
            Profile
          </Text>
          <Text className="mt-1 text-[13px] leading-[19px] text-ink-secondary">
            Your Monvella account and preferences.
          </Text>

          {loading && !user ? (
            <View className="mt-10 items-center justify-center rounded-[16px] bg-surface p-8">
              <ActivityIndicator size="large" color={ThemeTokens.cobalt} />
              <Text className="mt-3 text-[13px] text-ink-secondary">
                Loading your profile...
              </Text>
            </View>
          ) : null}

          {error ? (
            <View className="mt-5 rounded-[16px] border border-danger bg-surface p-4">
              <Text className="text-[13px] font-medium text-danger">
                {error}
              </Text>
              <View className="mt-3">
                <AuthButton
                  label="Retry"
                  variant="secondary"
                  secondaryTone="cobalt"
                  loading={loading}
                  onPress={() => void handleRefresh()}
                />
              </View>
            </View>
          ) : null}

          {!loading && !user ? (
            <View className="mt-6 rounded-[16px] bg-surface p-6">
              <Text className="text-[16px] font-semibold text-ink-primary">
                No profile loaded
              </Text>
              <Text className="mt-1 text-[13px] text-ink-secondary">
                Unable to display account details right now.
              </Text>
              <View className="mt-4">
                <AuthButton
                  label="Refresh profile"
                  variant="primary"
                  loading={loading}
                  onPress={() => void handleRefresh()}
                />
              </View>
            </View>
          ) : null}

          {user ? (
            <View className="mt-6 gap-4">
              <View className="flex-row items-center gap-4 rounded-[16px] bg-surface p-4">
                <View className="h-14 w-14 items-center justify-center rounded-[16px] bg-sunflower">
                  <Text className="text-[18px] font-semibold text-ink-primary">
                    {getInitials(user.displayName)}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[18px] font-semibold text-ink-primary">
                    {user.displayName}
                  </Text>
                  <Text className="mt-0.5 text-[13px] text-ink-secondary">
                    {user.email}
                  </Text>
                </View>
              </View>

              <View className="rounded-[16px] bg-surface p-4">
                <Text className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-cobalt">
                  Account Details
                </Text>

                <View className="gap-3">
                  <View className="flex-row items-center justify-between border-b border-line pb-3">
                    <Text className="text-[13px] text-ink-secondary">
                      Preferred currency
                    </Text>
                    <View className="rounded-[8px] bg-sunflower px-2.5 py-1">
                      <Text className="text-[12px] font-semibold text-ink-primary">
                        {user.preferredCurrency}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between border-b border-line pb-3">
                    <Text className="text-[13px] text-ink-secondary">
                      Budget framework
                    </Text>
                    <Text className="text-[13px] font-medium text-ink-primary">
                      {selectedFramework}
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between border-b border-line pb-3">
                    <Text className="text-[13px] text-ink-secondary">
                      Member since
                    </Text>
                    <Text className="text-[13px] font-medium text-ink-primary">
                      {formatDate(user.createdAt)}
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <Text className="text-[13px] text-ink-secondary">
                      Account ID
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="ml-4 max-w-[180px] text-[12px] font-medium text-ink-secondary"
                    >
                      {user.id}
                    </Text>
                  </View>
                </View>
              </View>

              <View className="mt-2 gap-3">
                <AuthButton
                  label="Refresh profile"
                  variant="secondary"
                  secondaryTone="cobalt"
                  loading={loading}
                  onPress={() => void handleRefresh()}
                />
                <AuthButton
                  label="Log out"
                  variant="primary"
                  loading={loggingOut}
                  onPress={() => void handleLogout()}
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
