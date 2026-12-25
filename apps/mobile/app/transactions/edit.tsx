import { useLocalSearchParams } from 'expo-router';
import { TransactionForm } from '@/features/transactions/components/TransactionForm';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionForm mode="edit" transactionId={id} />;
}
