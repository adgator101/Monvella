import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useAuth } from '@/features/auth/auth-context';
import { AuthButton } from '@/features/auth/components/AuthButton';
import { AuthGoogleSection } from '@/features/auth/components/AuthGoogleSection';
import { AuthScreenShell } from '@/features/auth/components/AuthScreenShell';
import { AuthTextField } from '@/features/auth/components/AuthTextField';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleCreateAccount() {
    const trimmedName = displayName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setFormError('Full name must be between 2 and 60 characters.');
      return;
    }
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (password.length < 8 || password.length > 128 || !/\S/.test(password)) {
      setFormError('Password must be 8–128 characters and not blank.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await signUp({
        displayName: trimmedName,
        email: normalizedEmail,
        password,
      });
      router.replace('/(auth)/framework-picker');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Unable to create account. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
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
            Already have an account?{' '}
          </Text>
          <Pressable
            onPress={() => router.replace('/(auth)/log-in')}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text className="text-[12px] font-semibold leading-[18px] text-cobalt">
              Log in
            </Text>
          </Pressable>
        </View>
      }
    >
      <Text className="text-[23px] font-semibold leading-[29px] tracking-[-0.46px] text-ink-primary">
        {'Create your\naccount'}
      </Text>
      <Text className="mt-2 text-[13px] leading-[19px] text-ink-secondary">
        Start tracking in under a minute.
      </Text>

      <View className="mt-6 gap-4">
        <AuthTextField
          label="Full name"
          placeholder="Aaditya Thapa"
          value={displayName}
          onChangeText={(text) => {
            setDisplayName(text);
            if (formError) setFormError(null);
          }}
          autoCapitalize="words"
          textContentType="name"
          autoComplete="name"
          returnKeyType="next"
        />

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
          helperText="At least 8 characters"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={() => void handleCreateAccount()}
        />
      </View>

      {formError ? (
        <Text className="mt-4 text-[12px] leading-[18px] text-danger">
          {formError}
        </Text>
      ) : null}

      <View className="mt-6">
        <AuthButton
          label="Create account"
          variant="primary"
          loading={submitting}
          onPress={() => void handleCreateAccount()}
        />
      </View>

      <AuthGoogleSection disabled={submitting} />
    </AuthScreenShell>
  );
}
