import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { AuthScreenShell } from '@/features/auth/components/AuthScreenShell';
import { BudgetCompassPreview } from '@/features/auth/components/BudgetCompassPreview';

const BENEFIT_PILLS = [
  'Track spending',
  'Build a budget',
  'Learn as you go',
] as const;

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <AuthScreenShell
      footer={
        <View className="gap-3">
          <AuthButton
            label="Get started"
            variant="primary"
            onPress={() => router.push('/(auth)/sign-up')}
          />
          <AuthButton
            label="Log in"
            variant="secondary"
            secondaryTone="cobalt"
            onPress={() => router.push('/(auth)/log-in')}
          />
        </View>
      }
    >
      <View className="mt-6">
        <Text className="text-[34px] font-semibold leading-[40px] text-ink-primary">
          {'Know where your\nmoney goes.'}
        </Text>
        <Text className="mt-4 text-[13px] leading-[19px] text-ink-secondary">
          Spend with intention. Save for what’s next.
        </Text>

        <View className="mt-7">
          <BudgetCompassPreview />
        </View>

        <View className="mt-5 flex-row gap-[7px]">
          {BENEFIT_PILLS.map((label) => (
            <View
              key={label}
              className="h-[34px] flex-1 items-center justify-center rounded-[11px] bg-sunflower px-2"
            >
              <Text
                numberOfLines={1}
                className="text-[10px] font-medium leading-[14px] text-ink-primary"
              >
                {label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </AuthScreenShell>
  );
}
