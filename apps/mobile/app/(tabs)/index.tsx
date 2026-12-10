import type { HealthResponse } from '@monvella/contracts';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeWindCheckCard } from '@/components/NativeWindCheckCard';
import { useAuth } from '@/features/auth/auth-context';
import { fetchApiHealth, getApiBaseUrl } from '@/services/api-client';

export default function OverviewScreen() {
  const { user, selectedFramework, signOut } = useAuth();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleCheckApi() {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchApiHealth();
      setHealth(result);
    } catch (err) {
      setHealth(null);
      setError(err instanceof Error ? err.message : 'Unable to reach API');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-base">
      <ScrollView contentContainerClassName="gap-4 p-5">
        <View className="rounded-2xl bg-brand-900 p-5">
          <Text className="text-xs font-semibold uppercase tracking-wider text-brand-50">
            Signed In
          </Text>
          <Text className="mt-1 text-2xl font-bold text-white">
            {user ? `Hi, ${user.displayName}` : 'Monvella'}
          </Text>
          {user ? (
            <Text className="mt-1 text-sm text-surface opacity-85">
              {user.email} · {user.preferredCurrency} · Framework: {selectedFramework}
            </Text>
          ) : null}
          <Pressable
            onPress={() => void signOut()}
            className="mt-4 self-start rounded-xl bg-sunflower px-4 py-2 active:opacity-80"
          >
            <Text className="text-xs font-semibold text-ink-primary">
              Log out
            </Text>
          </Pressable>
        </View>

        <NativeWindCheckCard
          title="NativeWind Styling Active"
          badgeText="Tailwind v3"
          subtitle="Utility classes, spacing, borders, and theme tokens are configured via Metro + Babel."
        />

        <View className="rounded-2xl border border-line bg-surface p-4">
          <Text className="text-base font-semibold text-ink-primary">
            Backend Connectivity Probe
          </Text>
          <Text className="mt-1 text-xs text-ink-secondary">
            Target: {getApiBaseUrl()}/health
          </Text>

          <Pressable
            onPress={() => void handleCheckApi()}
            disabled={loading}
            className="mt-3 items-center rounded-xl bg-cobalt px-4 py-3 active:opacity-80"
          >
            <Text className="text-sm font-semibold text-surface">
              {loading ? 'Checking API...' : 'Check NestJS /health'}
            </Text>
          </Pressable>

          {health && (
            <View className="mt-3 rounded-xl bg-base p-3">
              <Text className="text-xs font-medium text-ink-primary">
                Status: {health.status} | DB: {health.database} | DI:{' '}
                {health.dependencyInjection}
              </Text>
            </View>
          )}

          {error && (
            <View className="mt-3 rounded-xl bg-base p-3">
              <Text className="text-xs text-danger">{error}</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
