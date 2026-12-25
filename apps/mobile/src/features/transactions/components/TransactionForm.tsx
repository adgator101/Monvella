import type {
  AccountResponse,
  CategoryResponse,
  TransactionType,
} from '@monvella/contracts';
import { useFocusEffect, useRouter } from 'expo-router';
import { Calendar, ChevronRight, Plus, Wallet } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import {
  AccountTypeIcon,
  CategoryIcon,
} from '@/features/transactions/components/Icons';
import {
  getAccountTypeDisplay,
  toDateInputString,
} from '@/features/transactions/format';
import {
  createTransactionRequest,
  fetchAccountsRequest,
  fetchCategoriesRequest,
  fetchTransactionByIdRequest,
  updateTransactionRequest,
} from '@/services/api-client';
import { ThemeTokens } from '@/theme/colors';
import {
  MONEY_INPUT_REGEX,
  formatMoney,
  normalizeMoneyInput,
  parseToMinorUnits,
} from '@/utils/money';

type AccountPickerTarget = 'account' | 'destination' | null;

export interface TransactionFormProps {
  mode: 'create' | 'edit';
  transactionId?: string;
}

const CREATE_TYPE_META: Record<
  TransactionType,
  { title: string; amountLabel: string; cta: string; tabLabel: string }
> = {
  EXPENSE: {
    title: 'Add expense',
    amountLabel: 'Amount spent',
    cta: 'Save expense',
    tabLabel: 'Expense',
  },
  INCOME: {
    title: 'Add income',
    amountLabel: 'Amount received',
    cta: 'Save income',
    tabLabel: 'Income',
  },
  TRANSFER: {
    title: 'Record transfer',
    amountLabel: 'Transfer amount',
    cta: 'Record transfer',
    tabLabel: 'Transfer',
  },
};

const EDIT_TYPE_META: Record<
  TransactionType,
  { title: string; amountLabel: string; cta: string; tabLabel: string }
> = {
  EXPENSE: {
    title: 'Edit expense',
    amountLabel: 'Amount spent',
    cta: 'Save changes',
    tabLabel: 'Expense',
  },
  INCOME: {
    title: 'Edit income',
    amountLabel: 'Amount received',
    cta: 'Save changes',
    tabLabel: 'Income',
  },
  TRANSFER: {
    title: 'Edit transfer',
    amountLabel: 'Transfer amount',
    cta: 'Save changes',
    tabLabel: 'Transfer',
  },
};

export function TransactionForm({
  mode,
  transactionId,
}: TransactionFormProps) {
  const router = useRouter();
  const isEdit = mode === 'edit';
  const initializedEditRef = useRef(false);
  const originalDateOnlyRef = useRef<string | null>(null);

  const todayStr = useMemo(() => toDateInputString(new Date()), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toDateInputString(d);
  }, []);

  const [type, setType] = useState<TransactionType>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [occurredAt, setOccurredAt] = useState(todayStr);
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [isVoidedTransaction, setIsVoidedTransaction] = useState(false);

  const [accounts, setAccounts] = useState<AccountResponse[]>([]);
  const [currency, setCurrency] = useState('NPR');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null,
  );
  const [destinationAccountId, setDestinationAccountId] = useState<
    string | null
  >(null);

  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<
    string | null
  >(null);

  const [pickerTarget, setPickerTarget] = useState<AccountPickerTarget>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFormData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isEdit) {
        if (!transactionId) {
          setError('Missing transaction identifier.');
          return;
        }

        const [accountsRes, allCategories, existingTx] = await Promise.all([
          fetchAccountsRequest(),
          fetchCategoriesRequest(),
          fetchTransactionByIdRequest(transactionId),
        ]);

        setAccounts(accountsRes.accounts);
        setCurrency(existingTx.currency || accountsRes.currency);
        setCategories(allCategories);

        if (existingTx.voidedAt !== null) {
          setIsVoidedTransaction(true);
          return;
        }

        if (!initializedEditRef.current) {
          initializedEditRef.current = true;
          const dateOnly = existingTx.occurredAt.slice(0, 10);
          originalDateOnlyRef.current = dateOnly;
          setType(existingTx.type);
          setAmount(existingTx.amount);
          setOccurredAt(dateOnly);
          setDescription(existingTx.description ?? '');
          setNotes(existingTx.notes ?? '');
          setSelectedAccountId(existingTx.account.id);
          setDestinationAccountId(existingTx.destinationAccount?.id ?? null);

          if (existingTx.type !== 'TRANSFER' && existingTx.category) {
            if (existingTx.category.parentId) {
              setSelectedParentId(existingTx.category.parentId);
              setSelectedSubcategoryId(existingTx.category.id);
            } else {
              setSelectedParentId(existingTx.category.id);
              setSelectedSubcategoryId(null);
            }
          } else {
            setSelectedParentId(null);
            setSelectedSubcategoryId(null);
          }
        }
        return;
      }

      const [accountsRes, allCategories] = await Promise.all([
        fetchAccountsRequest(),
        fetchCategoriesRequest(),
      ]);
      setAccounts(accountsRes.accounts);
      setCurrency(accountsRes.currency);
      setCategories(allCategories);

      setSelectedAccountId((prev) =>
        prev && accountsRes.accounts.some((a) => a.id === prev)
          ? prev
          : (accountsRes.accounts[0]?.id ?? null),
      );
      setDestinationAccountId((prev) => {
        if (prev && accountsRes.accounts.some((a) => a.id === prev)) {
          return prev;
        }
        return accountsRes.accounts[1]?.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load transaction form data.',
      );
    } finally {
      setLoading(false);
    }
  }, [isEdit, transactionId]);

  useFocusEffect(
    useCallback(() => {
      void loadFormData();
    }, [loadFormData]),
  );

  const visibleCategories = useMemo(() => {
    if (type === 'TRANSFER') return [];
    return categories.filter((c) => c.type === type);
  }, [categories, type]);

  const uncategorisedCategory = useMemo(
    () => visibleCategories.find((c) => c.isUncategorised) ?? null,
    [visibleCategories],
  );

  const selectedParent = useMemo(() => {
    if (!selectedParentId) return uncategorisedCategory;
    return (
      visibleCategories.find((c) => c.id === selectedParentId) ??
      uncategorisedCategory
    );
  }, [selectedParentId, visibleCategories, uncategorisedCategory]);

  const selectedSubcategory = useMemo(() => {
    if (!selectedParent || !selectedSubcategoryId) return null;
    return (
      selectedParent.subcategories.find(
        (s) => s.id === selectedSubcategoryId,
      ) ?? null
    );
  }, [selectedParent, selectedSubcategoryId]);

  const activeCategoryPillLabel =
    selectedSubcategory?.name ?? selectedParent?.name ?? 'Uncategorised';

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) ?? null,
    [accounts, selectedAccountId],
  );
  const destinationAccount = useMemo(
    () => accounts.find((a) => a.id === destinationAccountId) ?? null,
    [accounts, destinationAccountId],
  );

  function handleChangeType(nextType: TransactionType) {
    setType(nextType);
    setSelectedParentId(null);
    setSelectedSubcategoryId(null);
    if (nextType === 'TRANSFER' && !destinationAccountId) {
      const alt = accounts.find((a) => a.id !== selectedAccountId);
      setDestinationAccountId(alt?.id ?? null);
    }
    setError(null);
  }

  function handleSelectParent(category: CategoryResponse) {
    setSelectedParentId(category.id);
    setSelectedSubcategoryId(null);
  }

  function getDateDisplayLabel(): string {
    if (occurredAt === todayStr) return 'Today';
    if (occurredAt === yesterdayStr) return 'Yesterday';
    return occurredAt;
  }

  async function handleSubmit() {
    setError(null);

    const normalizedAmount = normalizeMoneyInput(amount);
    if (!MONEY_INPUT_REGEX.test(normalizedAmount)) {
      setError('Enter a valid amount with up to 2 decimal places.');
      return;
    }
    const minorUnits = parseToMinorUnits(normalizedAmount);
    if (minorUnits === null || minorUnits <= 0n) {
      setError('Amount must be greater than zero.');
      return;
    }

    if (!selectedAccountId) {
      setError('Please select an account first.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredAt.trim())) {
      setError('Date must use YYYY-MM-DD format.');
      return;
    }

    if (type === 'TRANSFER') {
      if (!destinationAccountId) {
        setError('Please select a destination account for this transfer.');
        return;
      }
      if (destinationAccountId === selectedAccountId) {
        setError('Transfers must use two distinct accounts.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isEdit && transactionId) {
        const trimmedDate = occurredAt.trim();
        await updateTransactionRequest(transactionId, {
          type,
          accountId: selectedAccountId,
          destinationAccountId:
            type === 'TRANSFER' ? (destinationAccountId ?? undefined) : null,
          categoryId:
            type === 'TRANSFER'
              ? null
              : (selectedSubcategoryId ?? selectedParentId ?? null),
          amount: normalizedAmount,
          occurredAt:
            trimmedDate === originalDateOnlyRef.current
              ? undefined
              : trimmedDate,
          description: description.trim() || null,
          notes: notes.trim() || null,
        });
      } else {
        const effectiveCategoryId =
          type === 'TRANSFER'
            ? undefined
            : (selectedSubcategoryId ?? selectedParentId ?? undefined);

        await createTransactionRequest({
          type,
          accountId: selectedAccountId,
          destinationAccountId:
            type === 'TRANSFER'
              ? (destinationAccountId ?? undefined)
              : undefined,
          categoryId: effectiveCategoryId,
          amount: normalizedAmount,
          occurredAt: occurredAt.trim(),
          description: description.trim() || undefined,
          notes: notes.trim() || undefined,
        });
      }
      router.back();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEdit
            ? 'Unable to save transaction changes.'
            : 'Unable to save transaction.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const meta = (isEdit ? EDIT_TYPE_META : CREATE_TYPE_META)[type];

  return (
    <SafeAreaView className="flex-1 bg-base" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header matching Figma node 43:3 (51:7) */}
        <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
          <View>
            <Text className="text-[9px] font-semibold leading-[12px] tracking-[1.6px] text-cobalt">
              MONVELLA
            </Text>
            <Text className="mt-1 text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
              {meta.title}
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

        {loading ? (
          <View className="flex-1 items-center justify-center px-5">
            <ActivityIndicator size="large" color={ThemeTokens.cobalt} />
            <Text className="mt-3 text-[13px] text-ink-secondary">
              {isEdit
                ? 'Loading transaction...'
                : 'Loading accounts and categories...'}
            </Text>
          </View>
        ) : isVoidedTransaction ? (
          <View className="flex-1 justify-center px-5">
            <View className="rounded-[16px] bg-surface p-6">
              <Text className="text-[16px] font-semibold text-ink-primary">
                Transaction is voided
              </Text>
              <Text className="mt-1.5 text-[13px] leading-[19px] text-ink-secondary">
                Voided transactions are retained in your statement history for
                reference and cannot be edited.
              </Text>
              <View className="mt-5">
                <AuthButton
                  label="Go back"
                  variant="primary"
                  onPress={() => router.back()}
                />
              </View>
            </View>
          </View>
        ) : accounts.length === 0 ? (
          <View className="flex-1 justify-center px-5">
            <View className="rounded-[16px] bg-surface p-6">
              <Text className="text-[16px] font-semibold text-ink-primary">
                {isEdit ? 'Unable to load transaction' : 'Create an account first'}
              </Text>
              <Text className="mt-1.5 text-[13px] leading-[19px] text-ink-secondary">
                {error ||
                  'Every income, expense, and transfer must be associated with a financial account.'}
              </Text>
              <View className="mt-5">
                <AuthButton
                  label={isEdit ? 'Go back' : 'Add your first account'}
                  variant="primary"
                  onPress={() =>
                    isEdit ? router.back() : router.push('/accounts/create')
                  }
                />
              </View>
            </View>
          </View>
        ) : (
          <>
            <ScrollView
              className="flex-1"
              contentContainerClassName="gap-4 px-5 pb-6 pt-2"
              keyboardShouldPersistTaps="handled"
            >
              {/* 3-way transaction type selector */}
              <View className="flex-row rounded-[14px] bg-surface p-1">
                {(['EXPENSE', 'INCOME', 'TRANSFER'] as TransactionType[]).map(
                  (item) => {
                    const selected = item === type;
                    return (
                      <Pressable
                        key={item}
                        onPress={() => handleChangeType(item)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        className={`flex-1 items-center rounded-[11px] py-2 ${
                          selected ? 'bg-cobalt' : 'bg-transparent'
                        }`}
                      >
                        <Text
                          className={`text-[12px] font-semibold ${
                            selected ? 'text-surface' : 'text-ink-secondary'
                          }`}
                        >
                          {CREATE_TYPE_META[item].tabLabel}
                        </Text>
                      </Pressable>
                    );
                  },
                )}
              </View>

              {/* Amount card matching Figma node 43:3 (51:12) */}
              <View className="rounded-[16px] bg-surface p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="text-[12px] font-medium text-ink-secondary">
                    {meta.amountLabel}
                  </Text>
                  {type !== 'TRANSFER' ? (
                    <View className="rounded-[11px] bg-sunflower px-3 py-1.5">
                      <Text className="text-[12px] font-semibold text-ink-primary">
                        {activeCategoryPillLabel}
                      </Text>
                    </View>
                  ) : (
                    <View className="rounded-[11px] bg-base px-3 py-1.5">
                      <Text className="text-[11px] font-semibold text-cobalt">
                        Transfer
                      </Text>
                    </View>
                  )}
                </View>

                <View className="mt-1 flex-row items-baseline gap-2">
                  <Text className="text-[14px] font-medium text-ink-secondary">
                    {currency}
                  </Text>
                  <TextInput
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={ThemeTokens.border}
                    className="flex-1 text-[42px] font-semibold leading-[54px] tracking-[-1px] text-cobalt"
                  />
                </View>

                <Text className="mt-1 text-[10px] text-ink-secondary">
                  {currency === 'NPR' ? 'Nepalese rupees' : currency}
                </Text>
              </View>

              {/* Category grid matching Figma node 43:3 (51:19) */}
              {type !== 'TRANSFER' ? (
                <View>
                  <View className="mb-2.5 flex-row items-center justify-between">
                    <Text className="text-[14px] font-semibold leading-[20px] text-ink-primary">
                      Category
                    </Text>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/categories/create',
                          params: { type },
                        })
                      }
                      accessibilityRole="button"
                      className="flex-row items-center gap-1"
                    >
                      <Plus size={14} color={ThemeTokens.cobalt} />
                      <Text className="text-[12px] font-semibold text-cobalt">
                        New
                      </Text>
                    </Pressable>
                  </View>

                  <View className="flex-row flex-wrap gap-[10px]">
                    {visibleCategories.map((category) => {
                      const isSelected =
                        selectedParent?.id === category.id ||
                        (selectedParentId === null && category.isUncategorised);
                      return (
                        <Pressable
                          key={category.id}
                          onPress={() => handleSelectParent(category)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected }}
                          className={`h-[68px] w-[22.5%] items-center justify-center rounded-[16px] px-1 ${
                            isSelected
                              ? 'border-[1.5px] border-cobalt bg-sunflower'
                              : 'bg-surface'
                          }`}
                        >
                          <CategoryIcon
                            iconKey={category.iconKey}
                            size={18}
                            color={
                              isSelected
                                ? ThemeTokens.textPrimary
                                : ThemeTokens.cobalt
                            }
                          />
                          <Text
                            numberOfLines={1}
                            className="mt-2 text-[10px] font-medium text-ink-primary"
                          >
                            {category.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {/* Subcategory selector row when selected parent has subcategories */}
                  {selectedParent && selectedParent.subcategories.length > 0 ? (
                    <View className="mt-3">
                      <Text className="mb-1.5 text-[11px] font-medium text-ink-secondary">
                        Subcategory under {selectedParent.name} (optional)
                      </Text>
                      <View className="flex-row flex-wrap gap-2">
                        <Pressable
                          onPress={() => setSelectedSubcategoryId(null)}
                          accessibilityRole="button"
                          className={`rounded-[11px] px-3 py-1.5 ${
                            selectedSubcategoryId === null
                              ? 'border border-cobalt bg-sunflower'
                              : 'border border-line bg-surface'
                          }`}
                        >
                          <Text className="text-[11px] font-semibold text-ink-primary">
                            {selectedParent.name}
                          </Text>
                        </Pressable>
                        {selectedParent.subcategories.map((sub) => {
                          const subSelected = selectedSubcategoryId === sub.id;
                          return (
                            <Pressable
                              key={sub.id}
                              onPress={() => setSelectedSubcategoryId(sub.id)}
                              accessibilityRole="button"
                              className={`rounded-[11px] px-3 py-1.5 ${
                                subSelected
                                  ? 'border border-cobalt bg-sunflower'
                                  : 'border border-line bg-surface'
                              }`}
                            >
                              <Text className="text-[11px] font-medium text-ink-primary">
                                {sub.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Details section matching Figma node 43:3 (51:47) */}
              <View className="gap-3">
                <Text className="text-[14px] font-semibold leading-[20px] text-ink-primary">
                  Details
                </Text>

                {/* Date & Account row */}
                <View className="flex-row gap-3">
                  <Pressable
                    onPress={() => setShowCustomDate((prev) => !prev)}
                    accessibilityRole="button"
                    className="h-[60px] flex-1 flex-row items-center rounded-[16px] bg-surface px-3.5"
                  >
                    <Calendar size={16} color={ThemeTokens.cobalt} />
                    <View className="ml-2.5 flex-1">
                      <Text className="text-[10px] font-medium text-ink-secondary">
                        Date
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="text-[13px] font-semibold text-ink-primary"
                      >
                        {getDateDisplayLabel()}
                      </Text>
                    </View>
                    <ChevronRight size={15} color={ThemeTokens.textSecondary} />
                  </Pressable>

                  <Pressable
                    onPress={() => setPickerTarget('account')}
                    accessibilityRole="button"
                    className="h-[60px] flex-1 flex-row items-center rounded-[16px] bg-surface px-3.5"
                  >
                    <Wallet size={16} color={ThemeTokens.cobalt} />
                    <View className="ml-2.5 flex-1">
                      <Text className="text-[10px] font-medium text-ink-secondary">
                        {type === 'TRANSFER' ? 'From account' : 'Account'}
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="text-[13px] font-semibold text-ink-primary"
                      >
                        {selectedAccount?.name ?? 'Select'}
                      </Text>
                    </View>
                    <ChevronRight size={15} color={ThemeTokens.textSecondary} />
                  </Pressable>
                </View>

                {/* Destination Account picker for transfers */}
                {type === 'TRANSFER' ? (
                  <Pressable
                    onPress={() => setPickerTarget('destination')}
                    accessibilityRole="button"
                    className="h-[60px] flex-row items-center rounded-[16px] bg-surface px-4"
                  >
                    <Wallet size={16} color={ThemeTokens.cobalt} />
                    <View className="ml-3 flex-1">
                      <Text className="text-[10px] font-medium text-ink-secondary">
                        To account (destination)
                      </Text>
                      <Text
                        numberOfLines={1}
                        className="text-[13px] font-semibold text-ink-primary"
                      >
                        {destinationAccount?.name ??
                          (accounts.length < 2
                            ? 'Add another account first'
                            : 'Select destination account')}
                      </Text>
                    </View>
                    <ChevronRight size={15} color={ThemeTokens.textSecondary} />
                  </Pressable>
                ) : null}

                {/* Quick date presets & custom YYYY-MM-DD input */}
                {showCustomDate ? (
                  <View className="gap-2.5 rounded-[16px] bg-surface p-3.5">
                    <View className="flex-row gap-2">
                      <Pressable
                        onPress={() => setOccurredAt(todayStr)}
                        className={`rounded-[10px] px-3 py-1.5 ${
                          occurredAt === todayStr ? 'bg-sunflower' : 'bg-base'
                        }`}
                      >
                        <Text className="text-[12px] font-medium text-ink-primary">
                          Today
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setOccurredAt(yesterdayStr)}
                        className={`rounded-[10px] px-3 py-1.5 ${
                          occurredAt === yesterdayStr
                            ? 'bg-sunflower'
                            : 'bg-base'
                        }`}
                      >
                        <Text className="text-[12px] font-medium text-ink-primary">
                          Yesterday
                        </Text>
                      </Pressable>
                    </View>
                    <TextInput
                      value={occurredAt}
                      onChangeText={setOccurredAt}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={ThemeTokens.textSecondary}
                      className="h-11 rounded-[12px] bg-base px-3 text-[13px] text-ink-primary"
                    />
                  </View>
                ) : null}

                {/* Description field */}
                <View>
                  <View className="mb-1.5 flex-row items-center justify-between">
                    <Text className="text-[12px] font-medium text-ink-primary">
                      {type === 'EXPENSE'
                        ? 'Expense name'
                        : type === 'INCOME'
                          ? 'Income source'
                          : 'Description'}
                    </Text>
                    <Text className="text-[10px] text-ink-secondary">
                      Optional
                    </Text>
                  </View>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    maxLength={160}
                    placeholder={
                      type === 'EXPENSE'
                        ? 'e.g. Momo, groceries'
                        : type === 'INCOME'
                          ? 'e.g. Monthly salary'
                          : 'e.g. eSewa top-up'
                    }
                    placeholderTextColor={ThemeTokens.textSecondary}
                    className="h-[44px] rounded-[14px] bg-surface px-3.5 text-[13px] text-ink-primary"
                  />
                </View>

                {/* Note field */}
                <View>
                  <View className="mb-1.5 flex-row items-center justify-between">
                    <Text className="text-[12px] font-medium text-ink-primary">
                      Note
                    </Text>
                    <Text className="text-[10px] text-ink-secondary">
                      Optional
                    </Text>
                  </View>
                  <TextInput
                    value={notes}
                    onChangeText={setNotes}
                    maxLength={1000}
                    multiline
                    textAlignVertical="top"
                    placeholder="Add a note..."
                    placeholderTextColor={ThemeTokens.textSecondary}
                    className="min-h-[60px] rounded-[14px] bg-surface px-3.5 py-3 text-[13px] text-ink-primary"
                  />
                </View>
              </View>

              {error ? (
                <View className="rounded-[14px] border border-danger bg-surface p-3.5">
                  <Text className="text-[12px] font-medium text-danger">
                    {error}
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            {/* Fixed bottom save action matching Figma node 43:3 (51:65) */}
            <View className="bg-base px-5 pb-4 pt-2">
              <AuthButton
                label={meta.cta}
                variant="primary"
                loading={submitting}
                onPress={() => void handleSubmit()}
              />
            </View>
          </>
        )}

        {/* Account Selection Modal */}
        <Modal
          visible={pickerTarget !== null}
          transparent
          animationType="slide"
          onRequestClose={() => setPickerTarget(null)}
        >
          <Pressable
            onPress={() => setPickerTarget(null)}
            className="flex-1 justify-end bg-ink-primary/40"
          >
            <Pressable
              onPress={() => undefined}
              className="rounded-t-[24px] bg-base px-5 pb-8 pt-5"
            >
              <Text className="text-[16px] font-semibold text-ink-primary">
                {pickerTarget === 'destination'
                  ? 'Select destination account'
                  : 'Select account'}
              </Text>
              <View className="mt-4 gap-2.5">
                {accounts.map((account) => {
                  const isSelected =
                    pickerTarget === 'destination'
                      ? destinationAccountId === account.id
                      : selectedAccountId === account.id;
                  const isDisabled =
                    type === 'TRANSFER' &&
                    pickerTarget === 'destination' &&
                    account.id === selectedAccountId;

                  return (
                    <Pressable
                      key={account.id}
                      disabled={isDisabled}
                      onPress={() => {
                        if (pickerTarget === 'destination') {
                          setDestinationAccountId(account.id);
                        } else {
                          setSelectedAccountId(account.id);
                        }
                        setPickerTarget(null);
                      }}
                      className={`flex-row items-center rounded-[16px] p-3.5 ${
                        isSelected
                          ? 'border-[1.5px] border-cobalt bg-sunflower'
                          : 'bg-surface'
                      } ${isDisabled ? 'opacity-40' : 'active:opacity-80'}`}
                    >
                      <View className="h-10 w-10 items-center justify-center rounded-[12px] bg-base">
                        <AccountTypeIcon
                          type={account.type}
                          size={18}
                          color={ThemeTokens.cobalt}
                        />
                      </View>
                      <View className="ml-3 flex-1">
                        <Text className="text-[13px] font-semibold text-ink-primary">
                          {account.name}
                        </Text>
                        <Text className="text-[11px] text-ink-secondary">
                          {getAccountTypeDisplay(
                            account.type,
                            account.customTypeName,
                          )}
                        </Text>
                      </View>
                      <Text className="text-[12px] font-semibold text-cobalt">
                        {formatMoney(account.currentBalance, account.currency, {
                          hideZeroDecimals: true,
                        })}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
