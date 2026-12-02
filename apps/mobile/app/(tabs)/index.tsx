import type { HealthResponse } from '@monvella/contracts';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeWindCheckCard } from '@/components/NativeWindCheckCard';
import { fetchApiHealth, getApiBaseUrl } from '@/services/api-client';

export default function OverviewScreen() {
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
    <SafeAreaView className="flex-1 bg-surface-canvas">
      <ScrollView contentContainerClassName="gap-4 p-5">
        <View className="rounded-2xl bg-brand-900 p-5">
          <Text className="text-xs font-semibold uppercase tracking-wider text-brand-50">
            Project Foundation
          </Text>
          <Text className="mt-1 text-2xl font-bold text-white">Monvella</Text>
          <Text className="mt-1 text-sm text-slate-200">
            Android-first personal & collaborative budgeting with gamified financial learning.
          </Text>
        </View>

        <NativeWindCheckCard
          title="NativeWind Styling Active"
          badgeText="Tailwind v3"
          subtitle="Utility classes, spacing, borders, and brand palette tokens are configured via Metro + Babel."
        />

        <View className="rounded-2xl border border-slate-200 bg-white p-4">
          <Text className="text-base font-semibold text-slate-900">
            Backend Connectivity Probe
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            Target: {getApiBaseUrl()}/health
          </Text>

          <Pressable
            onPress={() => void handleCheckApi()}
            disabled={loading}
            className="mt-3 items-center rounded-xl bg-brand-600 px-4 py-3 active:opacity-80"
          >
            <Text className="text-sm font-semibold text-white">
              {loading ? 'Checking API...' : 'Check NestJS /health'}
            </Text>
          </Pressable>

          {health && (
            <View className="mt-3 rounded-xl bg-emerald-50 p-3">
              <Text className="text-xs font-medium text-emerald-800">
                Status: {health.status} | DB: {health.database} | DI: {health.dependencyInjection}
              </Text>
            </View>
          )}

          {error && (
            <View className="mt-3 rounded-xl bg-amber-50 p-3">
              <Text className="text-xs text-amber-800">{error}</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
