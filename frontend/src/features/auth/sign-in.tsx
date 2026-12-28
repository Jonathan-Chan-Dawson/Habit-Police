import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Officer } from '@/components/art/officer';
import { center, Label } from '@/components/ui';
import { colors, column, palette, typeface } from '@/constants/precinct';
import { authMessage, type AuthMode, checkForm, passwordLength } from '@/services/sign-in';
import { supabase } from '@/services/supabase';

function Field({
  label,
  inputRef,
  ...props
}: TextInputProps & { label: string; inputRef?: React.Ref<React.ComponentRef<typeof TextInput>> }) {
  return (
    <View style={{ gap: 6 }}>
      <Label size={14} weight="bold" color={colors.muted}>
        {label}
      </Label>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
        style={{
          minHeight: 50,
          paddingHorizontal: 14,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: '#4a6186',
          backgroundColor: '#101c30',
          color: colors.paper,
          fontFamily: typeface.body,
          fontSize: 16,
        }}
      />
    </View>
  );
}

// Shown outside SessionProvider, so this screen cannot use the shared Button and its sounds.
function Action({
  title,
  onPress,
  disabled,
  main = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  main?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        center,
        {
          minHeight: main ? 50 : 44,
          borderRadius: 16,
          paddingHorizontal: 16,
          backgroundColor: main ? colors.blue : 'transparent',
          opacity: disabled ? 0.5 : pressed ? 0.72 : 1,
        },
      ]}
    >
      <Label
        weight={main ? 'heavy' : 'bold'}
        color={main ? colors.ink : colors.blue}
        style={{ textAlign: 'center' }}
      >
        {title}
      </Label>
    </Pressable>
  );
}

export function SignIn({
  notice,
  configured,
  onDemo,
}: {
  notice?: string;
  configured: boolean;
  onDemo: () => void;
}) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [failure, setFailure] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [pending, setPending] = useState(false);
  const locked = useRef(false);
  const passwordField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const joining = mode === 'signup';

  async function submit() {
    if (locked.current) return;
    const problem = checkForm(mode, email, password);
    setFailure(problem);
    const auth = supabase()?.auth;
    if (problem || !auth) return;
    locked.current = true;
    setPending(true);
    try {
      const credentials = { email: email.trim(), password };
      if (joining) {
        const { data, error } = await auth.signUp({
          ...credentials,
          options:
            Platform.OS === 'web' ? { emailRedirectTo: window.location.origin } : undefined,
        });
        if (error) throw error;
        // Without a session, Supabase is waiting for the email link.
        if (!data.session) {
          setSentTo(credentials.email);
          setPassword('');
          setMode('signin');
        }
      } else {
        const { error } = await auth.signInWithPassword(credentials);
        if (error) throw error;
      }
      // On success the gate replaces this screen.
    } catch (error) {
      setFailure(authMessage(error));
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  const message = failure ?? (sentTo ? undefined : notice);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.hq.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            column,
            { maxWidth: 420, flexGrow: 1, justifyContent: 'center', padding: 20, gap: 16 },
          ]}
        >
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Officer size={132} motion={false} happy />
            <Label accessibilityRole="header" size={28} weight="heavy">
              Habit Police
            </Label>
            <Label color={colors.muted} style={{ textAlign: 'center' }}>
              {joining
                ? 'Create an account to keep your cases on file.'
                : 'Sign in to open your cases.'}
            </Label>
          </View>
          {!configured ? (
            <Label accessibilityRole="alert" style={{ textAlign: 'center' }}>
              Sign-in is not set up on this site yet. You can still try the demo.
            </Label>
          ) : (
            <View style={{ gap: 14 }}>
              {sentTo && (
                <Label accessibilityLiveRegion="polite" color={palette.academy.accent}>
                  Check {sentTo} for a confirmation link. If you already have an account, sign in
                  below.
                </Label>
              )}
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordField.current?.focus()}
              />
              <Field
                key={mode}
                label={joining ? `Password (at least ${passwordLength} characters)` : 'Password'}
                inputRef={passwordField}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete={joining ? 'new-password' : 'current-password'}
                textContentType={joining ? 'newPassword' : 'password'}
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
              />
              {message && (
                <Label accessibilityRole="alert" color="#ffaaa6">
                  {message}
                </Label>
              )}
              <Action
                main
                disabled={pending}
                title={
                  pending
                    ? joining
                      ? 'Creating account…'
                      : 'Signing in…'
                    : joining
                      ? 'Create account'
                      : 'Sign in'
                }
                onPress={() => void submit()}
              />
              <Action
                disabled={pending}
                title={joining ? 'Already have an account? Sign in' : 'New here? Create an account'}
                onPress={() => {
                  setMode(joining ? 'signin' : 'signup');
                  setFailure(undefined);
                  setSentTo(undefined);
                }}
              />
            </View>
          )}
          <View style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 12, gap: 2 }}>
            <Action disabled={pending} title="Try the demo" onPress={onDemo} />
            <Label size={13} color={colors.muted} style={{ textAlign: 'center' }}>
              Sample cases, no account needed. Nothing is saved to an account.
            </Label>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
