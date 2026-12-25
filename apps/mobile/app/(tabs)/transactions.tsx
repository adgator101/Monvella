import type { TransactionResponse } from '@monvella/contracts';
import { useFocusEffect, useRouter } from 'expo-router';
import { Plus, Wallet } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { CategoryIcon } from '@/features/transactions/components/Icons';
import {
  formatTransactionShortDate,
  groupTransactionsByDate,
} from '@/features/transactions/format';
import { fetchTransactionsRequest } from '@/services/api-client';
import { ThemeTokens } from '@/theme/colors';
import { formatMoney } from '@/utils/money';

function TransactionRow({
  transaction,
  showSeparator,
  onPress,
}: {
  transaction: TransactionResponse;
  showSeparator: boolean;
  onPress: () => void;
}) {
  const isTransfer = transaction.type === 'TRANSFER';
  const isIncome = transaction.type === 'INCOME';
  const isVoided = transaction.voidedAt !== null;

  const title =
    transaction.description ||
    (isTransfer
      ? 'Account transfer'
      : transaction.category?.name || 'Transaction');

  const subtitle = isTransfer
    ? `${transaction.account.name} → ${transaction.destinationAccount?.name ?? 'Account'} · ${formatTransactionShortDate(transaction.occurredAt)}`
    : `${transaction.category?.name ?? 'Uncategorised'} · ${transaction.account.name} · ${formatTransactionShortDate(transaction.occurredAt)}`;

  const badgeBgClass = isVoided
    ? 'bg-base'
    : isTransfer
      ? 'bg-cobalt'
      : isIncome
        ? 'bg-sunflower'
        : 'bg-base';
  const iconColor = isVoided
    ? ThemeTokens.textSecondary
    : isTransfer
      ? ThemeTokens.surface
      : isIncome
        ? ThemeTokens.textPrimary
        : ThemeTokens.cobalt;

  const formattedAmount = formatMoney(transaction.amount, transaction.currency, {
    hideZeroDecimals: true,
    sign: isTransfer ? undefined : isIncome ? '+' : '-',
  });

  const amountColorClass = isVoided
    ? 'text-ink-secondary line-through'
    : isTransfer
      ? 'text-cobalt'
      : isIncome
        ? 'text-success'
        : 'text-ink-primary';

  const typeLabel = isTransfer ? 'Transfer' : isIncome ? 'Income' : 'Expense';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        isVoided
          ? `${title}, ${typeLabel}, voided, ${formattedAmount}`
          : `${title}, ${typeLabel}, ${formattedAmount}`
      }
      className={`min-h-[68px] flex-row items-center px-3 py-3 active:opacity-75 ${
        isVoided ? 'opacity-70' : ''
      }`}
    >
      <View
        className={`h-9 w-9 items-center justify-center rounded-[12px] ${badgeBgClass}`}
      >
        <CategoryIcon
          iconKey={isTransfer ? 'transfer' : transaction.category?.iconKey}
          size={18}
          color={iconColor}
        />
      </View>

      <View className="ml-3 flex-1 pr-2">
        <View className="flex-row items-center gap-1.5">
          <Text
            numberOfLines={1}
            className={`shrink text-[13px] font-semibold leading-[18px] ${
              isVoided ? 'text-ink-secondary' : 'text-ink-primary'
            }`}
          >
            {title}
          </Text>
          {isVoided ? (
            <View className="rounded-[6px] border border-line bg-base px-1.5 py-0.5">
              <Text className="text-[9px] font-semibold leading-[12px] text-ink-secondary">
                Voided
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          className="mt-0.5 text-[11px] leading-[15px] text-ink-secondary"
        >
          {subtitle}
        </Text>
      </View>

      <View className="items-end">
        <Text
          className={`text-[12px] font-semibold leading-[16px] ${amountColorClass}`}
        >
          {formattedAmount}
        </Text>
        <Text className="mt-0.5 text-[10px] leading-[14px] text-ink-secondary">
          {typeLabel}
        </Text>
      </View>

      {showSeparator ? (
        <View className="absolute bottom-0 left-[60px] right-3 h-px bg-base" />
      ) : null}
    </Pressable>
  );
}

export default function TransactionsScreen() {
  const router = useRouter();
  const [transactions, setTransactions] = useState<TransactionResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTransactions = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await fetchTransactionsRequest();
      setTransactions(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load transaction history.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadTransactions(false);
    }, [loadTransactions]),
  );

  const groups = useMemo(
    () => groupTransactionsByDate(transactions),
    [transactions],
  );

  return (
    <SafeAreaView className="flex-1 bg-base" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-8 pt-3"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadTransactions(true)}
            tintColor={ThemeTokens.cobalt}
          />
        }
      >
        {/* Header matching Monvella shared app header */}
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-[9px] font-semibold leading-[12px] tracking-[1.6px] text-cobalt">
              MONVELLA
            </Text>
            <Text className="mt-1 text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
              Transactions
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => router.push('/accounts')}
              accessibilityRole="button"
              className="h-10 flex-row items-center gap-1.5 rounded-[20px] bg-surface px-3.5 active:opacity-80"
            >
              <Wallet size={15} color={ThemeTokens.cobalt} />
              <Text className="text-[12px] font-medium text-cobalt">
                Accounts
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/transactions/new')}
              accessibilityRole="button"
              className="h-10 flex-row items-center gap-1 rounded-[20px] bg-cobalt px-3.5 active:opacity-85"
            >
              <Plus size={16} color={ThemeTokens.surface} />
              <Text className="text-[12px] font-semibold text-surface">
                Add
              </Text>
            </Pressable>
          </View>
        </View>

        {loading && transactions.length === 0 ? (
          <View className="mt-10 items-center justify-center rounded-[16px] bg-surface p-8">
            <ActivityIndicator size="large" color={ThemeTokens.cobalt} />
            <Text className="mt-3 text-[13px] text-ink-secondary">
              Loading your transactions...
            </Text>
          </View>
        ) : null}

        {error ? (
          <View className="mt-5 rounded-[16px] border border-danger bg-surface p-4">
            <Text className="text-[13px] font-medium text-danger">{error}</Text>
            <View className="mt-3">
              <AuthButton
                label="Retry"
                variant="secondary"
                secondaryTone="cobalt"
                onPress={() => void loadTransactions(false)}
              />
            </View>
          </View>
        ) : null}

        {!loading && !error && transactions.length === 0 ? (
          <View className="mt-8 rounded-[16px] bg-surface p-6">
            <Text className="text-[16px] font-semibold text-ink-primary">
              No transactions yet
            </Text>
            <Text className="mt-1.5 text-[13px] leading-[19px] text-ink-secondary">
              Create a financial account first, then record your income,
              expenses, or transfers to track exact balances.
            </Text>
            <View className="mt-5 gap-3">
              <AuthButton
                label="Record transaction"
                variant="primary"
                onPress={() => router.push('/transactions/new')}
              />
              <AuthButton
                label="Manage accounts"
                variant="secondary"
                secondaryTone="cobalt"
                onPress={() => router.push('/accounts')}
              />
            </View>
          </View>
        ) : null}

        {groups.length > 0 ? (
          <View className="mt-5 gap-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-[14px] font-semibold leading-[19px] text-ink-primary">
                Recent activity
              </Text>
              <Text className="text-[11px] font-medium leading-[15px] text-ink-secondary">
                Newest first
              </Text>
            </View>

            {groups.map((group) => (
              <View key={group.dateKey} className="gap-2">
                <Text className="text-[12px] font-semibold leading-[16px] text-ink-primary">
                  {group.label}
                </Text>
                <View className="overflow-hidden rounded-[17px] bg-surface">
                  {group.items.map((item, idx) => (
                    <TransactionRow
                      key={item.id}
                      transaction={item}
                      showSeparator={idx < group.items.length - 1}
                      onPress={() => router.push(`/transactions/${item.id}`)}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
