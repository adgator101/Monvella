import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, View } from 'react-native';

export interface FoundationPlaceholderProps {
  title: string;
  subsystem: string;
  description: string;
}

export function FoundationPlaceholder({
  title,
  subsystem,
  description,
}: FoundationPlaceholderProps) {
  return (
    <SafeAreaView className="flex-1 bg-surface-canvas">
      <View className="flex-1 justify-center px-6">
        <View className="rounded-2xl border border-slate-200 bg-white p-6">
          <Text className="mb-1 text-xs font-semibold uppercase tracking-wider text-brand-600">
            {subsystem}
          </Text>
          <Text className="mb-2 text-2xl font-bold text-slate-900">{title}</Text>
          <Text className="text-sm leading-6 text-slate-600">{description}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
