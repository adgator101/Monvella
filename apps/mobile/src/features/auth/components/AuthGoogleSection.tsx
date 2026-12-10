import { Alert, Text, View } from 'react-native';
import { AuthButton } from './AuthButton';

export function AuthGoogleSection({ disabled = false }: { disabled?: boolean }) {
  function handleGooglePress() {
    Alert.alert(
      'Google Sign-In Unavailable',
      'Email and password authentication is active in this build. Google sign-in will be added in a future update.',
    );
  }

  return (
    <View className="mt-4">
      <View className="mb-4 flex-row items-center gap-3">
        <View className="h-px flex-1 bg-line" />
        <Text className="text-[11px] leading-[16px] text-ink-secondary">or</Text>
        <View className="h-px flex-1 bg-line" />
      </View>

      <AuthButton
        label="Continue with Google"
        variant="secondary"
        secondaryTone="primary"
        disabled={disabled}
        onPress={handleGooglePress}
      />
    </View>
  );
}
