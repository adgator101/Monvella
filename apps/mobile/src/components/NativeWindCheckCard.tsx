import { Text, View } from 'react-native';

export interface NativeWindCheckCardProps {
  title: string;
  subtitle: string;
  badgeText: string;
}

/**
 * Verification component confirming NativeWind utility classes compile and apply cleanly.
 */
export function NativeWindCheckCard({
  title,
  subtitle,
  badgeText,
}: NativeWindCheckCardProps) {
  return (
    <View className="w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-base font-semibold text-slate-900">{title}</Text>
        <View className="rounded-full bg-brand-50 px-3 py-1">
          <Text className="text-xs font-medium text-brand-600">{badgeText}</Text>
        </View>
      </View>
      <Text className="text-sm leading-5 text-slate-600">{subtitle}</Text>
    </View>
  );
}
