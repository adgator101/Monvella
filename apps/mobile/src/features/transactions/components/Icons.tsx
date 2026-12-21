import type { AccountType } from '@monvella/contracts';
import {
  ArrowLeftRight,
  Banknote,
  Briefcase,
  Building2,
  Bus,
  Gift,
  HeartPulse,
  Laptop,
  MoreHorizontal,
  Receipt,
  ShoppingBag,
  Smartphone,
  Star,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react-native';
import { ThemeTokens } from '@/theme/colors';

export function CategoryIcon({
  iconKey,
  size = 18,
  color = ThemeTokens.textPrimary,
}: {
  iconKey: string | null | undefined;
  size?: number;
  color?: string;
}) {
  switch (iconKey) {
    case 'food':
      return <Utensils size={size} color={color} />;
    case 'transport':
      return <Bus size={size} color={color} />;
    case 'bills':
      return <Receipt size={size} color={color} />;
    case 'shopping':
      return <ShoppingBag size={size} color={color} />;
    case 'entertainment':
      return <Star size={size} color={color} />;
    case 'health':
      return <HeartPulse size={size} color={color} />;
    case 'salary':
      return <Briefcase size={size} color={color} />;
    case 'freelance':
      return <Laptop size={size} color={color} />;
    case 'business':
      return <Building2 size={size} color={color} />;
    case 'investments':
      return <TrendingUp size={size} color={color} />;
    case 'gift':
      return <Gift size={size} color={color} />;
    case 'transfer':
      return <ArrowLeftRight size={size} color={color} />;
    case 'uncategorised':
      return <MoreHorizontal size={size} color={color} />;
    default:
      return <Tag size={size} color={color} />;
  }
}

export function AccountTypeIcon({
  type,
  size = 18,
  color = ThemeTokens.cobalt,
}: {
  type: AccountType;
  size?: number;
  color?: string;
}) {
  switch (type) {
    case 'CASH':
      return <Banknote size={size} color={color} />;
    case 'BANK':
      return <Building2 size={size} color={color} />;
    case 'DIGITAL_WALLET':
      return <Smartphone size={size} color={color} />;
    case 'CUSTOM':
    default:
      return <Wallet size={size} color={color} />;
  }
}
