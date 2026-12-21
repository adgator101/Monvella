import type { TransactionResponse } from '@monvella/contracts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { CategoryIcon } from '@/features/transactions/components/Icons';
import { getAccountTypeDisplay } from '@/features/transactions/format';
import { fetchTransactionByIdRequest } from '@/services/api-client';
import { ThemeTokens } from '@/theme/colors';
import { formatMoney } from '@/utils/money';

function formatDetailDate(iso: string): string {
  const dateOnly = iso.slice(0, 10);
  const parsed = new Date(`${dateOnly}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatRecordedAt(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TransactionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [transaction, setTransaction] = useState<TransactionResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTransaction = useCallback(async () => {
    if (!id) {
      setError('Missing transaction identifier.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await fetchTransactionByIdRequest(id);
      setTransaction(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load transaction details.',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadTransaction();
  }, [loadTransaction]);

  const isTransfer = transaction?.type === 'TRANSFER';
  const isIncome = transaction?.type === 'INCOME';

  return (
    <SafeAreaView className="flex-1 bg-base" edges={['top', 'bottom']}>
      {/* Header */}
      <View className="flex-row items-center gap-2 px-5 pb-2 pt-3">
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="h-10 w-10 items-center justify-center rounded-[20px] bg-surface active:opacity-80"
        >
          <ChevronLeft size={20} color={ThemeTokens.textPrimary} />
        </Pressable>
        <View>
          <Text className="text-[9px] font-semibold leading-[12px] tracking-[1.6px] text-cobalt">
            MONVELLA
          </Text>
          <Text className="text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
            Transaction details
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pb-10 pt-3"
      >
        {loading ? (
          <View className="mt-10 items-center justify-center rounded-[16px] bg-surface p-8">
            <ActivityIndicator size="large" color={ThemeTokens.cobalt} />
            <Text className="mt-3 text-[13px] text-ink-secondary">
              Loading transaction details...
            </Text>
          </View>
        ) : null}

        {error ? (
          <View className="rounded-[16px] border border-danger bg-surface p-4">
            <Text className="text-[13px] font-medium text-danger">{error}</Text>
            <View className="mt-3">
              <AuthButton
                label="Retry"
                variant="secondary"
                secondaryTone="cobalt"
                onPress={() => void loadTransaction()}
              />
            </View>
          </View>
        ) : null}

        {transaction ? (
          <>
            {/* Summary hero card */}
            <View className="items-center rounded-[16px] bg-surface px-5 py-6">
              <View
                className={`h-14 w-14 items-center justify-center rounded-[16px] ${
                  isTransfer
                    ? 'bg-cobalt'
                    : isIncome
                      ? 'bg-sunflower'
                      : 'bg-base'
                }`}
              >
                <CategoryIcon
                  iconKey={
                    isTransfer ? 'transfer' : transaction.category?.iconKey
                  }
                  size={26}
                  color={
                    isTransfer
                      ? ThemeTokens.surface
                      : isIncome
                        ? ThemeTokens.textPrimary
                        : ThemeTokens.cobalt
                  }
                />
              </View>

              <View className="mt-3 rounded-[8px] bg-base px-3 py-1">
                <Text className="text-[11px] font-semibold text-ink-secondary">
                  {isTransfer
                    ? 'Transfer'
                    : isIncome
                      ? 'Income'
                      : 'Expense'}
                </Text>
              </View>

              <Text
                className={`mt-3 text-[32px] font-semibold leading-[40px] tracking-[-0.6px] ${
                  isTransfer
                    ? 'text-cobalt'
                    : isIncome
                      ? 'text-success'
                      : 'text-ink-primary'
                }`}
              >
                {formatMoney(transaction.amount, transaction.currency, {
                  hideZeroDecimals: false,
                  sign: isTransfer ? undefined : isIncome ? '+' : '-',
                })}
              </Text>

              <Text className="mt-1.5 text-[15px] font-semibold text-ink-primary">
                {transaction.description ||
                  (isTransfer
                    ? 'Account transfer'
                    : transaction.category?.name || 'Transaction')}
              </Text>
            </View>

            {/* Detail rows */}
            <View className="gap-3 rounded-[16px] bg-surface p-4">
              <Text className="text-[12px] font-semibold uppercase tracking-wider text-cobalt">
                Record Details
              </Text>

              <View className="flex-row items-center justify-between border-b border-base pb-3">
                <Text className="text-[13px] text-ink-secondary">Date</Text>
                <Text className="text-[13px] font-medium text-ink-primary">
                  {formatDetailDate(transaction.occurredAt)}
                </Text>
              </View>

              {isTransfer ? (
                <>
                  <View className="flex-row items-center justify-between border-b border-base pb-3">
                    <Text className="text-[13px] text-ink-secondary">
                      From account
                    </Text>
                    <View className="items-end">
                      <Text className="text-[13px] font-semibold text-ink-primary">
                        {transaction.account.name}
                      </Text>
                      <Text className="text-[11px] text-ink-secondary">
                        {getAccountTypeDisplay(
                          transaction.account.type,
                          transaction.account.customTypeName,
                        )}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between border-b border-base pb-3">
                    <Text className="text-[13px] text-ink-secondary">
                      To account
                    </Text>
                    <View className="items-end">
                      <Text className="text-[13px] font-semibold text-ink-primary">
                        {transaction.destinationAccount?.name ?? '—'}
                      </Text>
                      {transaction.destinationAccount ? (
                        <Text className="text-[11px] text-ink-secondary">
                          {getAccountTypeDisplay(
                            transaction.destinationAccount.type,
                            transaction.destinationAccount.customTypeName,
                          )}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View className="flex-row items-center justify-between border-b border-base pb-3">
                    <Text className="text-[13px] text-ink-secondary">
                      Account
                    </Text>
                    <View className="items-end">
                      <Text className="text-[13px] font-semibold text-ink-primary">
                        {transaction.account.name}
                      </Text>
                      <Text className="text-[11px] text-ink-secondary">
                        {getAccountTypeDisplay(
                          transaction.account.type,
                          transaction.account.customTypeName,
                        )}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between border-b border-base pb-3">
                    <Text className="text-[13px] text-ink-secondary">
                      Category
                    </Text>
                    <View className="items-end">
                      <Text className="text-[13px] font-semibold text-ink-primary">
                        {transaction.category?.name ?? 'Uncategorised'}
                      </Text>
                      {transaction.category?.parentName ? (
                        <Text className="text-[11px] text-ink-secondary">
                          Under {transaction.category.parentName}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </>
              )}

              {transaction.notes ? (
                <View className="border-b border-base pb-3">
                  <Text className="text-[13px] text-ink-secondary">Notes</Text>
                  <Text className="mt-1 text-[13px] leading-[19px] text-ink-primary">
                    {transaction.notes}
                  </Text>
                </View>
              ) : null}

              <View className="flex-row items-center justify-between">
                <Text className="text-[12px] text-ink-secondary">Recorded</Text>
                <Text className="text-[12px] font-medium text-ink-secondary">
                  {formatRecordedAt(transaction.createdAt)}
                </Text>
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
