import type { TransactionResponse } from '@monvella/contracts';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ban, ChevronLeft, Pencil } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { CategoryIcon } from '@/features/transactions/components/Icons';
import { getAccountTypeDisplay } from '@/features/transactions/format';
import {
  fetchTransactionByIdRequest,
  voidTransactionRequest,
} from '@/services/api-client';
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

function formatTimestamp(iso: string): string {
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

  const [voidModalVisible, setVoidModalVisible] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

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

  useFocusEffect(
    useCallback(() => {
      void loadTransaction();
    }, [loadTransaction]),
  );

  async function handleConfirmVoid() {
    if (!transaction) return;
    setVoiding(true);
    setVoidError(null);
    try {
      const updated = await voidTransactionRequest(transaction.id);
      setTransaction(updated);
      setVoidModalVisible(false);
    } catch (err) {
      setVoidError(
        err instanceof Error
          ? err.message
          : 'Unable to void transaction. Please try again.',
      );
    } finally {
      setVoiding(false);
    }
  }

  const isTransfer = transaction?.type === 'TRANSFER';
  const isIncome = transaction?.type === 'INCOME';
  const isVoided = transaction?.voidedAt !== null && transaction !== null;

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
            <View
              className={`items-center rounded-[16px] bg-surface px-5 py-6 ${
                isVoided ? 'opacity-80' : ''
              }`}
            >
              <View
                className={`h-14 w-14 items-center justify-center rounded-[16px] ${
                  isVoided
                    ? 'bg-base'
                    : isTransfer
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
                    isVoided
                      ? ThemeTokens.textSecondary
                      : isTransfer
                        ? ThemeTokens.surface
                        : isIncome
                          ? ThemeTokens.textPrimary
                          : ThemeTokens.cobalt
                  }
                />
              </View>

              <View className="mt-3 flex-row items-center gap-2">
                <View className="rounded-[8px] bg-base px-3 py-1">
                  <Text className="text-[11px] font-semibold text-ink-secondary">
                    {isTransfer
                      ? 'Transfer'
                      : isIncome
                        ? 'Income'
                        : 'Expense'}
                  </Text>
                </View>

                {isVoided ? (
                  <View className="rounded-[8px] border border-line bg-base px-3 py-1">
                    <Text className="text-[11px] font-semibold text-ink-secondary">
                      Voided
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text
                className={`mt-3 text-[32px] font-semibold leading-[40px] tracking-[-0.6px] ${
                  isVoided
                    ? 'text-ink-secondary line-through'
                    : isTransfer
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

              <Text
                className={`mt-1.5 text-[15px] font-semibold ${
                  isVoided ? 'text-ink-secondary' : 'text-ink-primary'
                }`}
              >
                {transaction.description ||
                  (isTransfer
                    ? 'Account transfer'
                    : transaction.category?.name || 'Transaction')}
              </Text>
            </View>

            {/* Informational note for voided transactions */}
            {isVoided ? (
              <View className="rounded-[16px] border border-line bg-surface p-4">
                <Text className="text-[12px] font-semibold text-ink-primary">
                  Excluded from financial calculations
                </Text>
                <Text className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
                  This transaction was voided and is retained for statement
                  history only. It does not affect account balances or spending
                  summaries, and it cannot be edited.
                </Text>
              </View>
            ) : null}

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

              <View
                className={`flex-row items-center justify-between ${
                  transaction.voidedAt ? 'border-b border-base pb-3' : ''
                }`}
              >
                <Text className="text-[12px] text-ink-secondary">Recorded</Text>
                <Text className="text-[12px] font-medium text-ink-secondary">
                  {formatTimestamp(transaction.createdAt)}
                </Text>
              </View>

              {transaction.voidedAt ? (
                <View className="flex-row items-center justify-between">
                  <Text className="text-[12px] text-ink-secondary">Voided</Text>
                  <Text className="text-[12px] font-medium text-ink-secondary">
                    {formatTimestamp(transaction.voidedAt)}
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Actions: completely removed for voided transactions */}
            {!isVoided ? (
              <View className="gap-3 pt-1">
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/transactions/edit',
                      params: { id: transaction.id },
                    })
                  }
                  accessibilityRole="button"
                  className="h-[52px] w-full flex-row items-center justify-center gap-2 rounded-[16px] bg-cobalt active:opacity-85"
                >
                  <Pencil size={16} color={ThemeTokens.surface} />
                  <Text className="text-[14px] font-semibold leading-[20px] text-surface">
                    Edit Transaction
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setVoidError(null);
                    setVoidModalVisible(true);
                  }}
                  accessibilityRole="button"
                  className="h-[52px] w-full flex-row items-center justify-center gap-2 rounded-[16px] border border-danger bg-surface active:opacity-80"
                >
                  <Ban size={16} color={ThemeTokens.danger} />
                  <Text className="text-[14px] font-semibold leading-[20px] text-danger">
                    Void Transaction
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      {/* Void Transaction Confirmation Dialog */}
      <Modal
        visible={voidModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!voiding) setVoidModalVisible(false);
        }}
      >
        <Pressable
          onPress={() => {
            if (!voiding) setVoidModalVisible(false);
          }}
          className="flex-1 items-center justify-center bg-ink-primary/40 px-6"
        >
          <Pressable
            onPress={() => undefined}
            className="w-full max-w-[380px] rounded-[20px] bg-surface p-5"
          >
            <Text className="text-[18px] font-semibold leading-[24px] text-ink-primary">
              Void Transaction
            </Text>
            <Text className="mt-2 text-[13px] leading-[19px] text-ink-secondary">
              This transaction will be retained in your statement and history,
              but excluded from your account balances and future budget and
              spending analysis calculations.
            </Text>
            <Text className="mt-2 text-[12px] leading-[18px] text-ink-secondary">
              Voided transactions cannot be edited or restored.
            </Text>

            {voidError ? (
              <View className="mt-3 rounded-[12px] border border-danger bg-base p-3">
                <Text className="text-[12px] font-medium text-danger">
                  {voidError}
                </Text>
              </View>
            ) : null}

            <View className="mt-5 flex-row gap-2.5">
              <Pressable
                disabled={voiding}
                onPress={() => setVoidModalVisible(false)}
                accessibilityRole="button"
                className="h-[46px] flex-1 items-center justify-center rounded-[14px] bg-base active:opacity-80"
              >
                <Text className="text-[13px] font-semibold text-cobalt">
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                disabled={voiding}
                onPress={() => void handleConfirmVoid()}
                accessibilityRole="button"
                className={`h-[46px] flex-1 items-center justify-center rounded-[14px] bg-danger ${
                  voiding ? 'opacity-60' : 'active:opacity-85'
                }`}
              >
                {voiding ? (
                  <ActivityIndicator size="small" color={ThemeTokens.surface} />
                ) : (
                  <Text className="text-[13px] font-semibold text-surface">
                    Void Transaction
                  </Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
