import type { AccountType } from '@monvella/contracts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { AuthTextField } from '@/features/auth/components/AuthTextField';
import { AccountTypeIcon } from '@/features/transactions/components/Icons';
import { ACCOUNT_TYPE_LABELS } from '@/features/transactions/format';
import { createAccountRequest } from '@/services/api-client';
import { ThemeTokens } from '@/theme/colors';
import { MONEY_INPUT_REGEX, normalizeMoneyInput } from '@/utils/money';

const ACCOUNT_TYPES: AccountType[] = [
  'CASH',
  'BANK',
  'DIGITAL_WALLET',
  'CUSTOM',
];

export default function CreateAccountScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('CASH');
  const [customTypeName, setCustomTypeName] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0.00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    setSuccessMessage(null);

    const trimmedName = name.trim();
    const trimmedCustom = customTypeName.trim();
    const normalizedBalance = normalizeMoneyInput(openingBalance || '0');

    if (!trimmedName) {
      setError('Please enter an account name.');
      return;
    }
    if (type === 'CUSTOM' && !trimmedCustom) {
      setError('Please specify a custom account type.');
      return;
    }
    if (!MONEY_INPUT_REGEX.test(normalizedBalance)) {
      setError(
        'Opening balance must be a non-negative amount with up to 2 decimal places.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAccountRequest({
        name: trimmedName,
        type,
        customTypeName: type === 'CUSTOM' ? trimmedCustom : undefined,
        openingBalance: normalizedBalance,
      });
      setSuccessMessage(`Created "${created.name}" successfully.`);
      setTimeout(() => {
        router.back();
      }, 300);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create account.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-base" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
          <View>
            <Text className="text-[9px] font-semibold leading-[12px] tracking-[1.6px] text-cobalt">
              MONVELLA
            </Text>
            <Text className="mt-1 text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
              Add account
            </Text>
          </View>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            className="h-10 items-center justify-center rounded-[20px] bg-surface px-4 active:opacity-80"
          >
            <Text className="text-[12px] font-medium text-cobalt">Cancel</Text>
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-5 px-5 pb-8 pt-3"
          keyboardShouldPersistTaps="handled"
        >
          {/* Opening balance card inspired by Figma amount card */}
          <View className="rounded-[16px] bg-surface p-4">
            <Text className="text-[12px] font-medium text-ink-secondary">
              Opening balance
            </Text>
            <View className="mt-2 flex-row items-baseline gap-2">
              <Text className="text-[14px] font-medium text-ink-secondary">
                NPR
              </Text>
              <TextInput
                value={openingBalance}
                onChangeText={setOpeningBalance}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={ThemeTokens.border}
                className="flex-1 text-[38px] font-semibold leading-[48px] tracking-[-1px] text-cobalt"
              />
            </View>
            <Text className="mt-1 text-[11px] text-ink-secondary">
              Current balance is always derived from this plus recorded activity.
            </Text>
          </View>

          {/* Account type selector */}
          <View>
            <Text className="mb-2.5 text-[14px] font-semibold text-ink-primary">
              Account type
            </Text>
            <View className="flex-row flex-wrap gap-2.5">
              {ACCOUNT_TYPES.map((item) => {
                const selected = item === type;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setType(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={`w-[48%] flex-row items-center gap-2.5 rounded-[16px] px-3.5 py-3.5 ${
                      selected
                        ? 'border-[1.5px] border-cobalt bg-sunflower'
                        : 'bg-surface'
                    }`}
                  >
                    <AccountTypeIcon
                      type={item}
                      size={18}
                      color={
                        selected
                          ? ThemeTokens.textPrimary
                          : ThemeTokens.cobalt
                      }
                    />
                    <Text className="flex-1 text-[12px] font-semibold text-ink-primary">
                      {ACCOUNT_TYPE_LABELS[item]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <AuthTextField
            label="Account name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Daily Cash, Nabil Savings, eSewa"
            maxLength={80}
          />

          {type === 'CUSTOM' ? (
            <AuthTextField
              label="Custom account type"
              value={customTypeName}
              onChangeText={setCustomTypeName}
              placeholder="e.g. Cooperative Savings"
              maxLength={50}
            />
          ) : null}

          {error ? (
            <View className="rounded-[14px] border border-danger bg-surface p-3.5">
              <Text className="text-[12px] font-medium text-danger">
                {error}
              </Text>
            </View>
          ) : null}

          {successMessage ? (
            <View className="rounded-[14px] border border-success bg-surface p-3.5">
              <Text className="text-[12px] font-medium text-success">
                {successMessage}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        <View className="bg-base px-5 pb-4 pt-2">
          <AuthButton
            label="Save account"
            variant="primary"
            loading={submitting}
            onPress={() => void handleSubmit()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
