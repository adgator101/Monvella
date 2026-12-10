import { Text, View } from 'react-native';
import Needs50Arc from '@/assets/auth/needs-50-compass-arc.svg';
import Savings20Arc from '@/assets/auth/savings-20-compass-arc.svg';
import Wants30Arc from '@/assets/auth/wants-30-compass-arc.svg';

const COMPASS_LEGEND = [
  { label: 'Needs 50%', chipClass: 'bg-cobalt' },
  { label: 'Wants 30%', chipClass: 'bg-chart-warm' },
  { label: 'Savings 20%', chipClass: 'bg-ink-primary' },
] as const;

export function BudgetCompassPreview() {
  return (
    <View className="rounded-[16px] bg-surface p-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-[14px] font-semibold leading-[20px] text-ink-primary">
          A plan for every rupee
        </Text>
        <View className="rounded-[10px] bg-base px-3 py-[5px]">
          <Text className="text-[12px] font-semibold leading-[16px] text-cobalt">
            50/30/20
          </Text>
        </View>
      </View>

      <View className="mt-6 flex-row items-center justify-between">
        <View className="relative h-[180px] w-[180px] items-center justify-center">
          <View className="absolute bottom-0 right-0 top-0 w-[90px]">
            <Needs50Arc width={90} height={180} />
          </View>
          <View className="absolute bottom-0 left-0 top-[62.19px] w-[90px]">
            <Wants30Arc width={90} height={117.81} />
          </View>
          <View className="absolute left-[4.4px] top-0 h-[65.8px] w-[85.6px]">
            <Savings20Arc width={85.6} height={65.8} />
          </View>
          <Text className="text-center text-[22px] font-semibold leading-[27px] text-ink-primary">
            {'Your\nbudget'}
          </Text>
        </View>

        <View className="ml-4 flex-1 gap-8">
          {COMPASS_LEGEND.map((item) => (
            <View key={item.label} className="flex-row items-center gap-2">
              <View className={`h-[10px] w-[10px] rounded-[2px] ${item.chipClass}`} />
              <Text className="text-[11px] font-medium leading-[16px] text-ink-primary">
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <Text className="mt-5 text-[11px] leading-[16px] text-ink-secondary">
        One simple split. More room for your goals.
      </Text>
    </View>
  );
}
