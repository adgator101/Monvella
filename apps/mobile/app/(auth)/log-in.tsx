import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useAuth } from '@/features/auth/auth-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { AuthGoogleSection } from '@/features/auth/components/AuthGoogleSection';
import { AuthScreenShell } from '@/features/auth/components/AuthScreenShell';
import { AuthTextField } from '@/features/auth/components/AuthTextField';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LogInScreen() {
  const router = useRouter();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleLogIn() {
    const normalizedEmail = email.trim().toLowerCase();

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (password.length === 0) {
      setFormError('Enter your password.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await signIn({ email: normalizedEmail, password });
      router.replace('/(tabs)');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to log in. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleForgotPassword() {
    Alert.alert(
      'Password Reset',
      'Self-service password recovery is not available in this release.',
    );
  }

  return (
    <AuthScreenShell
      showBackButton
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace('/(auth)/welcome')
      }
      backAccessibilityLabel="Back to welcome"
      footer={
        <View className="flex-row items-center justify-center pt-4">
          <Text className="text-[12px] leading-[18px] text-ink-secondary">
            New to Monvella?{' '}
          </Text>
          <Pressable
            onPress={() => router.replace('/(auth)/sign-up')}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text className="text-[12px] font-semibold leading-[18px] text-cobalt">
              Create an account
            </Text>
          </Pressable>
        </View>
      }
    >
      <Text className="text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
        Welcome back
      </Text>
      <Text className="mt-2 text-[13px] leading-[19px] text-ink-secondary">
        Log in to pick up where you left off.
      </Text>

      <View className="mt-8 gap-4">
        <AuthTextField
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            if (formError) setFormError(null);
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="next"
        />

        <AuthTextField
          label="Password"
          placeholder="••••••••"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (formError) setFormError(null);
          }}
          isPassword
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={() => void handleLogIn()}
        />
      </View>

      <Pressable
        onPress={handleForgotPassword}
        hitSlop={8}
        accessibilityRole="button"
        className="mt-4 self-end"
      >
        <Text className="text-[12px] font-semibold leading-[18px] text-cobalt">
          Forgot password?
        </Text>
      </Pressable>

      {formError ? (
        <Text className="mt-3 text-[12px] leading-[18px] text-danger">
          {formError}
        </Text>
      ) : null}

      <View className="mt-6">
        <AuthButton
          label="Log in"
          variant="primary"
          loading={submitting}
          onPress={() => void handleLogIn()}
        />
      </View>

      <AuthGoogleSection disabled={submitting} />
    </AuthScreenShell>
  );
}
