import { ActivityIndicator, Pressable, Text } from 'react-native';
import { ThemeTokens } from '@/theme/colors';

export interface AuthButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  secondaryTone?: 'cobalt' | 'primary';
  loading?: boolean;
  disabled?: boolean;
}

export function AuthButton({
  label,
  onPress,
  variant = 'primary',
  secondaryTone = 'cobalt',
  loading = false,
  disabled = false,
}: AuthButtonProps) {
  const isPrimary = variant === 'primary';
  const isDisabled = disabled || loading;

  const containerClass = isPrimary
    ? 'bg-cobalt'
    : 'bg-surface';

  const textClass = isPrimary
    ? 'text-surface'
    : secondaryTone === 'primary'
      ? 'text-ink-primary'
      : 'text-cobalt';

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={`h-[52px] w-full items-center justify-center rounded-[16px] ${containerClass} ${
        isDisabled ? 'opacity-60' : 'active:opacity-85'
      }`}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={isPrimary ? ThemeTokens.surface : ThemeTokens.cobalt}
        />
      ) : (
        <Text className={`text-[14px] font-semibold leading-[20px] ${textClass}`}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
