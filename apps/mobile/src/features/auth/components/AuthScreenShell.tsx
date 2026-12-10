import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeTokens } from '@/theme/colors';

export interface AuthScreenShellProps {
  showBackButton?: boolean;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
}

function PixelSmileyMark() {
  return (
    <View
      className="h-10 w-10 rounded-[13px] bg-sunflower"
      accessibilityLabel="Monvella mark"
    >
      <View className="absolute left-[10.71px] top-[11.43px] h-[5px] w-[5px] bg-ink-primary" />
      <View className="absolute left-[24.29px] top-[11.43px] h-[5px] w-[5px] bg-ink-primary" />
      <View className="absolute left-[10.71px] top-[23.57px] h-[5px] w-[5px] bg-ink-primary" />
      <View className="absolute left-[17.14px] top-[27.14px] h-[5px] w-[5.71px] bg-ink-primary" />
      <View className="absolute left-[24.29px] top-[23.57px] h-[5px] w-[5px] bg-ink-primary" />
    </View>
  );
}

export function AuthScreenShell({
  showBackButton = false,
  onBack,
  backAccessibilityLabel = 'Go back',
  children,
  footer,
}: AuthScreenShellProps) {
  return (
    <SafeAreaView className="flex-1 bg-base" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-1 px-5 pb-6 pt-4">
            <View className="flex-row items-start justify-between">
              <View>
                <Text className="text-[9px] font-semibold leading-[12px] tracking-[1.6px] text-cobalt">
                  MONVELLA
                </Text>
                {showBackButton && onBack ? (
                  <Pressable
                    onPress={onBack}
                    accessibilityRole="button"
                    accessibilityLabel={backAccessibilityLabel}
                    className="mt-5 h-10 w-10 items-center justify-center rounded-full bg-surface active:opacity-80"
                  >
                    <ArrowLeft size={20} color={ThemeTokens.cobalt} strokeWidth={2} />
                  </Pressable>
                ) : null}
              </View>
              <PixelSmileyMark />
            </View>

            <View className="mt-6 flex-1">{children}</View>

            {footer ? <View className="mt-6">{footer}</View> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
