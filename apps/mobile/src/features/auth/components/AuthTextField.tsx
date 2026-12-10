import { useState } from 'react';
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { ThemeTokens } from '@/theme/colors';

export interface AuthTextFieldProps
  extends Omit<TextInputProps, 'secureTextEntry'> {
  label: string;
  helperText?: string;
  errorText?: string;
  isPassword?: boolean;
}

export function AuthTextField({
  label,
  helperText,
  errorText,
  isPassword = false,
  ...inputProps
}: AuthTextFieldProps) {
  const [hidden, setHidden] = useState(isPassword);
  const hasError = Boolean(errorText);

  return (
    <View>
      <Text className="mb-2 text-[12px] font-medium leading-[16px] text-ink-primary">
        {label}
      </Text>
      <View
        className={`h-[52px] flex-row items-center rounded-[16px] bg-surface px-4 ${
          hasError ? 'border border-danger' : ''
        }`}
      >
        <TextInput
          {...inputProps}
          secureTextEntry={isPassword ? hidden : false}
          placeholderTextColor={ThemeTokens.textSecondary}
          className="flex-1 text-[14px] leading-[20px] text-ink-primary"
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            className="ml-2 pl-2"
          >
            <Text className="text-[12px] font-semibold leading-[18px] text-cobalt">
              {hidden ? 'Show' : 'Hide'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {errorText ? (
        <Text className="mt-2 text-[11px] leading-[16px] text-danger">
          {errorText}
        </Text>
      ) : helperText ? (
        <Text className="mt-2 text-[11px] leading-[16px] text-ink-secondary">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}
