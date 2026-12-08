import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, ErrorText, Input, Row, Screen, Segmented, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useColors } from '@/lib/theme';
import type { User } from '@/lib/types';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

export default function Login() {
  const { login } = useAuth();
  const c = useColors();
  const [mode, setMode] = useState<Mode>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', code: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [devCode, setDevCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function submit() {
    const cleanId = form.email.trim();
    if (!cleanId || !form.password || (mode === 'register' && !form.name.trim())) {
      return setError('Please fill in all fields');
    }
    if (mode === 'register' && !/^[a-z0-9._@-]{3,64}$/i.test(cleanId)) {
      return setError('User id must be 3-64 characters (letters, numbers, ., _, -, @, no spaces)');
    }
    if (form.password.length < 6) return setError('Password must be at least 6 characters');
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { token, user } = await api<{ token: string; user: User }>(`/auth/${mode}`, {
        method: 'POST',
        body:
          mode === 'register'
            ? { name: form.name.trim(), userId: cleanId, email: cleanId, password: form.password }
            : { userId: cleanId, email: cleanId, password: form.password },
      });
      await login(token, user);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function sendReset() {
    if (!form.email.trim() || !form.email.includes('@')) return setError('Enter a valid email');
    setError('');
    setNotice('');
    setDevCode('');
    setBusy(true);
    try {
      const res = await api<{ message: string; devCode?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: { email: form.email.trim() },
      });
      if (res.devCode) setDevCode(res.devCode);
      setCooldown(60);
      setMode('reset');
      setNotice('If an account exists for that email, a 6-digit reset code was sent.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReset() {
    if (form.code.trim().length !== 6) return setError('Enter the 6-digit code');
    if (form.password.length < 6) return setError('Password must be at least 6 characters');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match');
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: { email: form.email.trim(), code: form.code.trim(), password: form.password },
      });
      setDevCode('');
      setForm((f) => ({ ...f, password: '', confirmPassword: '', code: '' }));
      setMode('login');
      setNotice('Password reset successful. Log in with your new password.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const isResetFlow = mode === 'forgot' || mode === 'reset';

  return (
    <Screen edges={['top', 'bottom']} contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        <Txt style={{ fontSize: 56 }}>🍎</Txt>
        <Txt variant="h1">CalSnap</Txt>
        <Txt muted style={{ marginTop: 6 }}>Snap a photo. Know your calories.</Txt>
      </View>

      {!isResetFlow ? (
        <Segmented
          options={[
            { value: 'login', label: 'Log in' },
            { value: 'register', label: 'Sign up' },
          ]}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError('');
            setNotice('');
          }}
          style={{ marginBottom: 6 }}
        />
      ) : (
        <Row between style={{ marginBottom: 4 }}>
          <Pressable
            onPress={() => {
              setMode('login');
              setError('');
              setNotice('');
              setDevCode('');
            }}
            hitSlop={10}>
            <Txt variant="small" muted>← Back to log in</Txt>
          </Pressable>
          <Txt variant="small" muted bold>Reset password</Txt>
        </Row>
      )}

      {!!notice && (
        <Card style={{ paddingVertical: 12 }}>
          <Txt variant="small" color={c.good}>{notice}</Txt>
        </Card>
      )}

      {!isResetFlow && (
        <>
          {mode === 'register' && (
            <>
              <Txt variant="small" muted>Create a CalAI account with any User id (e.g. razan123 or name@gmail.com) and password.</Txt>
              <Input placeholder="Your name" value={form.name} onChangeText={set('name')} textContentType="name" autoComplete="name" />
            </>
          )}
          <Input
            placeholder="User id"
            value={form.email}
            onChangeText={set('email')}
            keyboardType="default"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
          />
          <Input
            placeholder={mode === 'register' ? 'Password (min 6 chars)' : 'Password'}
            value={form.password}
            onChangeText={set('password')}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            textContentType={mode === 'login' ? 'password' : 'newPassword'}
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          {mode === 'login' && (
            <Pressable
              onPress={() => {
                setForm((f) => ({ ...f, password: '', code: '', confirmPassword: '' }));
                setError('');
                setNotice('');
                setMode('forgot');
              }}
              style={{ alignSelf: 'flex-end' }}
              hitSlop={8}>
              <Txt variant="small" muted style={{ textDecorationLine: 'underline' }}>Forgot password?</Txt>
            </Pressable>
          )}
          <ErrorText>{error}</ErrorText>
          <Button title={mode === 'login' ? 'Log in' : 'Create account'} busy={busy} onPress={submit} />
        </>
      )}

      {mode === 'forgot' && (
        <>
          <Txt variant="small" muted>Enter your account email and we&apos;ll send a 6-digit password reset code.</Txt>
          <Input
            placeholder="Email"
            value={form.email}
            onChangeText={set('email')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="go"
            onSubmitEditing={sendReset}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Send reset code" busy={busy} disabled={!form.email.trim()} onPress={sendReset} />
        </>
      )}

      {mode === 'reset' && (
        <>
          <Txt variant="small" muted>Enter the 6-digit code for {form.email} and choose a new password.</Txt>
          {!!devCode && (
            <Card style={{ paddingVertical: 10 }}>
              <Txt variant="small" muted>Dev mode (no email service configured): use code {devCode}</Txt>
            </Card>
          )}
          <Input
            placeholder="6-digit code"
            value={form.code}
            onChangeText={set('code')}
            keyboardType="number-pad"
            maxLength={6}
            style={{ textAlign: 'center', letterSpacing: 6, fontSize: 20 }}
          />
          <Input
            placeholder="New password (min 6 chars)"
            value={form.password}
            onChangeText={set('password')}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <Input
            placeholder="Confirm new password"
            value={form.confirmPassword}
            onChangeText={set('confirmPassword')}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={submitReset}
          />
          <ErrorText>{error}</ErrorText>
          <Button title="Reset password" busy={busy} onPress={submitReset} />
          <Button
            title={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            variant="secondary"
            small
            disabled={cooldown > 0 || busy}
            onPress={sendReset}
          />
        </>
      )}
    </Screen>
  );
}
