import { useRouter } from 'expo-router';
import { Check, Circle } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '@/features/auth/auth-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { AuthScreenShell } from '@/features/auth/components/AuthScreenShell';
import type { BudgetFrameworkId } from '@/features/auth/token-storage';
import { ThemeTokens } from '@/theme/colors';

interface FrameworkOption {
  id: BudgetFrameworkId;
  title: string;
  subtitle: string;
  badge?: string;
  caption?: string;
  segments: { flex: number; colorClass: string }[];
}

const FRAMEWORK_OPTIONS: FrameworkOption[] = [
  {
    id: '50/30/20',
    title: '50/30/20',
    subtitle: 'Needs / Wants / Savings',
    badge: 'A balanced start',
    caption: '50% needs · 30% wants · 20% savings',
    segments: [
      { flex: 50, colorClass: 'bg-cobalt' },
      { flex: 30, colorClass: 'bg-chart-warm' },
      { flex: 20, colorClass: 'bg-ink-primary' },
    ],
  },
  {
    id: '80/20',
    title: '80/20',
    subtitle: 'Save 20% first',
    segments: [
      { flex: 80, colorClass: 'bg-cobalt' },
      { flex: 20, colorClass: 'bg-chart-warm' },
    ],
  },
  {
    id: 'envelope',
    title: 'Envelope budgeting',
    subtitle: 'A place for every rupee',
    segments: [
      { flex: 1, colorClass: 'bg-cobalt' },
      { flex: 1, colorClass: 'bg-chart-warm' },
      { flex: 1, colorClass: 'bg-ink-primary' },
    ],
  },
];

export default function FrameworkPickerScreen() {
  const router = useRouter();
  const { selectedFramework, selectFramework, completeOnboarding } = useAuth();
  const [choice, setChoice] = useState<BudgetFrameworkId>(selectedFramework);
  const [saving, setSaving] = useState(false);

  const selectedOption =
    FRAMEWORK_OPTIONS.find((item) => item.id === choice) ??
    FRAMEWORK_OPTIONS[0];

  async function handleContinue() {
    setSaving(true);
    try {
      await selectFramework(choice);
      completeOnboarding();
      router.replace('/(tabs)');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthScreenShell
      showBackButton
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace('/(auth)/sign-up')
      }
      backAccessibilityLabel="Back to account setup"
      footer={
        <View className="pt-2">
          <Text className="mb-3 text-[11px] font-medium leading-[16px] text-cobalt">
            Selected: {selectedOption.title}
          </Text>
          <AuthButton
            label="Continue"
            variant="primary"
            loading={saving}
            onPress={() => void handleContinue()}
          />
        </View>
      }
    >
      <Text className="text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
        {'How do you want to\nbudget?'}
      </Text>
      <Text className="mt-2 text-[13px] leading-[19px] text-ink-secondary">
        Pick a framework. You can change it anytime.
      </Text>

      <View className="mt-6 gap-4">
        {FRAMEWORK_OPTIONS.map((option) => {
          const isSelected = option.id === choice;
          return (
            <Pressable
              key={option.id}
              onPress={() => setChoice(option.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              className={`rounded-[16px] bg-surface p-4 ${
                isSelected
                  ? 'border-[1.5px] border-cobalt'
                  : 'border-[1.5px] border-transparent'
              }`}
            >
              <View className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 text-[18px] font-semibold leading-[25px] text-ink-primary">
                  {option.title}
                </Text>

                {option.badge ? (
                  <View className="rounded-[8px] bg-sunflower px-2.5 py-1">
                    <Text className="text-[10px] font-medium leading-[14px] text-ink-primary">
                      {option.badge}
                    </Text>
                  </View>
                ) : null}

                {isSelected ? (
                  <View className="h-5 w-5 items-center justify-center rounded-full bg-cobalt">
                    <Check
                      size={12}
                      color={ThemeTokens.surface}
                      strokeWidth={3}
                    />
                  </View>
                ) : (
                  <Circle
                    size={20}
                    color={ThemeTokens.border}
                    strokeWidth={1.75}
                  />
                )}
              </View>

              <Text className="mt-1.5 text-[12px] leading-[17px] text-ink-secondary">
                {option.subtitle}
              </Text>

              <View className="mt-4 h-[10px] flex-row overflow-hidden rounded-[5px]">
                {option.segments.map((segment, index) => (
                  <View
                    key={`${option.id}-${index}`}
                    style={{ flex: segment.flex }}
                    className={`h-full ${segment.colorClass}`}
                  />
                ))}
              </View>

              {option.caption ? (
                <Text className="mt-3 text-[11px] leading-[16px] text-ink-secondary">
                  {option.caption}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <Text className="mt-4 text-[12px] leading-[18px] text-ink-secondary">
        A starting point, not a strict rule.
      </Text>
    </AuthScreenShell>
  );
}
