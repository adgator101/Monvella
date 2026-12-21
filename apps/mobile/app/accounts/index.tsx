import type { AccountResponse, AccountsListResponse } from '@monvella/contracts';
import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronLeft, Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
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
import { AccountTypeIcon } from '@/features/transactions/components/Icons';
import { getAccountTypeDisplay } from '@/features/transactions/format';
import { fetchAccountsRequest } from '@/services/api-client';
import { ThemeTokens } from '@/theme/colors';
import { formatMoney } from '@/utils/money';

function AccountCard({ account }: { account: AccountResponse }) {
  return (
    <View className="rounded-[16px] bg-surface p-4">
      <View className="flex-row items-center">
        <View className="h-11 w-11 items-center justify-center rounded-[14px] bg-base">
          <AccountTypeIcon
            type={account.type}
            size={20}
            color={ThemeTokens.cobalt}
          />
        </View>
        <View className="ml-3 flex-1 pr-2">
          <Text
            numberOfLines={1}
            className="text-[14px] font-semibold leading-[19px] text-ink-primary"
          >
            {account.name}
          </Text>
          <Text className="mt-0.5 text-[11px] leading-[15px] text-ink-secondary">
            {getAccountTypeDisplay(account.type, account.customTypeName)}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-[15px] font-semibold leading-[20px] text-cobalt">
            {formatMoney(account.currentBalance, account.currency, {
              hideZeroDecimals: false,
            })}
          </Text>
          <Text className="mt-0.5 text-[10px] leading-[14px] text-ink-secondary">
            Current balance
          </Text>
        </View>
      </View>

      <View className="mt-3 flex-row items-center justify-between border-t border-base pt-2.5">
        <Text className="text-[11px] text-ink-secondary">Opening balance</Text>
        <Text className="text-[11px] font-medium text-ink-primary">
          {formatMoney(account.openingBalance, account.currency, {
            hideZeroDecimals: false,
          })}
        </Text>
      </View>
    </View>
  );
}

export default function AccountsScreen() {
  const router = useRouter();
  const [data, setData] = useState<AccountsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAccounts = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const response = await fetchAccountsRequest();
      setData(response);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load your accounts.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadAccounts(false);
    }, [loadAccounts]),
  );

  return (
    <SafeAreaView className="flex-1 bg-base" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-10 pt-3"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadAccounts(true)}
            tintColor={ThemeTokens.cobalt}
          />
        }
      >
        {/* Header */}
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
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
                Accounts
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => router.push('/accounts/create')}
            accessibilityRole="button"
            className="h-10 flex-row items-center gap-1 rounded-[20px] bg-cobalt px-3.5 active:opacity-85"
          >
            <Plus size={16} color={ThemeTokens.surface} />
            <Text className="text-[12px] font-semibold text-surface">New</Text>
          </Pressable>
        </View>

        {loading && !data ? (
          <View className="mt-10 items-center justify-center rounded-[16px] bg-surface p-8">
            <ActivityIndicator size="large" color={ThemeTokens.cobalt} />
            <Text className="mt-3 text-[13px] text-ink-secondary">
              Loading your accounts...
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
                onPress={() => void loadAccounts(false)}
              />
            </View>
          </View>
        ) : null}

        {data ? (
          <View className="mt-5 gap-4">
            {/* Total Balance Card */}
            <View className="rounded-[16px] bg-surface p-5">
              <Text className="text-[12px] font-medium text-ink-secondary">
                Total balance
              </Text>
              <Text className="mt-1 text-[31px] font-semibold leading-[40px] tracking-[-0.6px] text-cobalt">
                {formatMoney(data.totalBalance, data.currency, {
                  hideZeroDecimals: false,
                })}
              </Text>
              <Text className="mt-2 text-[11px] leading-[15px] text-ink-secondary">
                Calculated from opening balances, income, expenses, and
                transfers across {data.accounts.length}{' '}
                {data.accounts.length === 1 ? 'account' : 'accounts'}.
              </Text>
            </View>

            {data.accounts.length === 0 ? (
              <View className="rounded-[16px] bg-surface p-6">
                <Text className="text-[16px] font-semibold text-ink-primary">
                  No accounts yet
                </Text>
                <Text className="mt-1 text-[13px] leading-[19px] text-ink-secondary">
                  Add your cash wallet, bank account, digital wallet, or a
                  custom account to start recording transactions.
                </Text>
                <View className="mt-5">
                  <AuthButton
                    label="Create your first account"
                    variant="primary"
                    onPress={() => router.push('/accounts/create')}
                  />
                </View>
              </View>
            ) : (
              <View className="gap-3">
                {data.accounts.map((account) => (
                  <AccountCard key={account.id} account={account} />
                ))}
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
