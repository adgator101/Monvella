import '../global.css';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { ThemeTokens } from '@/theme/colors';

function RootNavigator() {
  const {
    isAuthenticated,
    isLoading,
    onboardingPending,
    sessionError,
    retryHydration,
    signOut,
  } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading || sessionError) {
      return;
    }

    const segmentList = segments as string[];
    const inAuthGroup = segmentList[0] === '(auth)';
    const onFrameworkPicker = segmentList[1] === 'framework-picker';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/welcome');
      return;
    }

    if (isAuthenticated && inAuthGroup) {
      if (onboardingPending) {
        if (!onFrameworkPicker) {
          router.replace('/(auth)/framework-picker');
        }
        return;
      }
      router.replace('/(tabs)');
    }
  }, [
    isAuthenticated,
    isLoading,
    onboardingPending,
    router,
    segments,
    sessionError,
  ]);

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-base">
        <ActivityIndicator size="large" color={ThemeTokens.cobalt} />
      </View>
    );
  }

  if (!isAuthenticated && sessionError) {
    return (
      <View className="flex-1 justify-center bg-base px-5">
        <View className="rounded-[16px] bg-surface p-6">
          <Text className="text-[18px] font-semibold text-ink-primary">
            Unable to restore session
          </Text>
          <Text className="mt-2 text-[13px] leading-[19px] text-ink-secondary">
            {sessionError}
          </Text>
          <View className="mt-6 gap-3">
            <AuthButton
              label="Retry connection"
              variant="primary"
              onPress={() => void retryHydration()}
            />
            <AuthButton
              label="Return to welcome"
              variant="secondary"
              secondaryTone="cobalt"
              onPress={() => void signOut()}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: ThemeTokens.bgBase },
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="accounts/index" />
      <Stack.Screen
        name="accounts/create"
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="categories/create"
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="transactions/new"
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen
        name="transactions/edit"
        options={{ presentation: 'modal' }}
      />
      <Stack.Screen name="transactions/[id]" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}
