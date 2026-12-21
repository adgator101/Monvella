import type { CategoryResponse, CategoryType } from '@monvella/contracts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { AuthTextField } from '@/features/auth/components/AuthTextField';
import { CategoryIcon } from '@/features/transactions/components/Icons';
import {
  createCategoryRequest,
  fetchCategoriesRequest,
} from '@/services/api-client';
import { ThemeTokens } from '@/theme/colors';

const ICON_OPTIONS = [
  { key: 'food', label: 'Food' },
  { key: 'transport', label: 'Transport' },
  { key: 'bills', label: 'Bills' },
  { key: 'shopping', label: 'Shopping' },
  { key: 'entertainment', label: 'Leisure' },
  { key: 'health', label: 'Health' },
  { key: 'salary', label: 'Work' },
  { key: 'gift', label: 'Gift' },
];

export default function CreateCategoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();
  const initialType: CategoryType =
    params.type === 'INCOME' ? 'INCOME' : 'EXPENSE';

  const [type, setType] = useState<CategoryType>(initialType);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [iconKey, setIconKey] = useState<string>(
    initialType === 'INCOME' ? 'salary' : 'food',
  );
  const [parents, setParents] = useState<CategoryResponse[]>([]);
  const [loadingParents, setLoadingParents] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadParents = useCallback(async (selectedType: CategoryType) => {
    setLoadingParents(true);
    try {
      const list = await fetchCategoriesRequest(selectedType);
      // Only level-1 categories excluding system Uncategorised can be parents.
      setParents(list.filter((c) => !c.isUncategorised && c.parentId === null));
    } catch {
      setParents([]);
    } finally {
      setLoadingParents(false);
    }
  }, []);

  useEffect(() => {
    setParentId(null);
    void loadParents(type);
  }, [type, loadParents]);

  async function handleSubmit() {
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a category name.');
      return;
    }

    setSubmitting(true);
    try {
      await createCategoryRequest({
        name: trimmed,
        type,
        parentId: parentId ?? undefined,
        iconKey,
      });
      router.back();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create category.',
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
              New category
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
          {/* Separate income & expense structure selector */}
          <View className="flex-row rounded-[14px] bg-surface p-1">
            {(['EXPENSE', 'INCOME'] as CategoryType[]).map((item) => {
              const selected = type === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setType(item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={`flex-1 items-center rounded-[11px] py-2.5 ${
                    selected ? 'bg-cobalt' : 'bg-transparent'
                  }`}
                >
                  <Text
                    className={`text-[13px] font-semibold ${
                      selected ? 'text-surface' : 'text-ink-secondary'
                    }`}
                  >
                    {item === 'EXPENSE' ? 'Expense' : 'Income'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <AuthTextField
            label="Category name"
            value={name}
            onChangeText={setName}
            placeholder={
              type === 'EXPENSE' ? 'e.g. Coffee, Books' : 'e.g. Tutoring, Bonus'
            }
            maxLength={60}
          />

          {/* Icon selector */}
          <View>
            <Text className="mb-2.5 text-[14px] font-semibold text-ink-primary">
              Icon
            </Text>
            <View className="flex-row flex-wrap gap-2.5">
              {ICON_OPTIONS.map((option) => {
                const selected = option.key === iconKey;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => setIconKey(option.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={`h-[64px] w-[22.5%] items-center justify-center gap-1 rounded-[16px] ${
                      selected
                        ? 'border-[1.5px] border-cobalt bg-sunflower'
                        : 'bg-surface'
                    }`}
                  >
                    <CategoryIcon
                      iconKey={option.key}
                      size={18}
                      color={
                        selected ? ThemeTokens.textPrimary : ThemeTokens.cobalt
                      }
                    />
                    <Text className="text-[10px] font-medium text-ink-primary">
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Optional parent category (max depth 2) */}
          <View>
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-[14px] font-semibold text-ink-primary">
                Parent category
              </Text>
              <Text className="text-[11px] text-ink-secondary">Optional</Text>
            </View>
            {loadingParents ? (
              <ActivityIndicator size="small" color={ThemeTokens.cobalt} />
            ) : (
              <View className="flex-row flex-wrap gap-2">
                <Pressable
                  onPress={() => setParentId(null)}
                  accessibilityRole="button"
                  className={`rounded-[11px] px-3.5 py-2 ${
                    parentId === null
                      ? 'border border-cobalt bg-sunflower'
                      : 'border border-line bg-surface'
                  }`}
                >
                  <Text className="text-[12px] font-semibold text-ink-primary">
                    Top-level
                  </Text>
                </Pressable>
                {parents.map((parent) => {
                  const selected = parentId === parent.id;
                  return (
                    <Pressable
                      key={parent.id}
                      onPress={() => setParentId(parent.id)}
                      accessibilityRole="button"
                      className={`rounded-[11px] px-3.5 py-2 ${
                        selected
                          ? 'border border-cobalt bg-sunflower'
                          : 'border border-line bg-surface'
                      }`}
                    >
                      <Text className="text-[12px] font-medium text-ink-primary">
                        {parent.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <Text className="mt-2 text-[11px] leading-[15px] text-ink-secondary">
              Subcategories can be placed under top-level {type.toLowerCase()}{' '}
              categories only (maximum depth of 2 levels).
            </Text>
          </View>

          {error ? (
            <View className="rounded-[14px] border border-danger bg-surface p-3.5">
              <Text className="text-[12px] font-medium text-danger">
                {error}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        <View className="bg-base px-5 pb-4 pt-2">
          <AuthButton
            label="Save category"
            variant="primary"
            loading={submitting}
            onPress={() => void handleSubmit()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
