import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Dot, ErrorText, Field, Input, Row, Screen, Segmented, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useUser } from '@/lib/auth';
import { API_URL } from '@/lib/config';
import { useColors, useTabBarSpace } from '@/lib/theme';
import type { Nutrition, Profile, User } from '@/lib/types';
import { confirmAsync, MACROS } from '@/lib/utils';

const toForm = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? '' : String(v)])) as Record<keyof T, string>;

// Goals always include step and water goals (10,000 steps and 2,500 ml until the user sets them)
const withSteps = (g: User['goals']): Nutrition & { steps: number; water: number } => ({
  ...g,
  steps: g.steps ?? 10000,
  water: g.water ?? 2500,
});

export default function Settings() {
  const user = useUser();
  const { setUser, logout } = useAuth();
  const c = useColors();
  const bottom = useTabBarSpace();
  const [goals, setGoals] = useState(() => toForm(withSteps(user.goals)));
  const [profile, setProfile] = useState(() => ({
    age: user.profile.age == null ? '' : String(user.profile.age),
    heightCm: user.profile.heightCm == null ? '' : String(user.profile.heightCm),
    weightKg: user.profile.weightKg == null ? '' : String(user.profile.weightKg),
    targetWeightKg: user.profile.targetWeightKg == null ? '' : String(user.profile.targetWeightKg),
    gender: user.profile.gender,
    goal: user.profile.goal,
    activity: user.profile.activity,
  }));
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'goals' | 'profile' | null>(null);

  async function run(which: 'goals' | 'profile', fn: () => Promise<User>, ok: string) {
    setMsg('');
    setError('');
    setBusy(which);
    try {
      setUser(await fn());
      setMsg(ok);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const saveGoals = () =>
    run(
      'goals',
      async () => {
        // A cleared field means "leave as is", so don't send it (Number('') would be 0)
        const body = Object.fromEntries(
          Object.entries(goals)
            .filter(([, v]) => v.trim() !== '')
            .map(([k, v]) => [k, Number(v)])
        );
        const u = await api<User>('/auth/goals', { method: 'PUT', body });
        setGoals(toForm(withSteps(u.goals)));
        return u;
      },
      'Goals saved'
    );

  const recalc = () =>
    run(
      'profile',
      async () => {
        const n = (v: string) => (v === '' ? undefined : Number(v.replace(',', '.')));
        const body: Partial<Profile> = {
          gender: profile.gender,
          goal: profile.goal,
          activity: profile.activity,
          age: n(profile.age),
          heightCm: n(profile.heightCm),
          weightKg: n(profile.weightKg),
          targetWeightKg: n(profile.targetWeightKg),
        };
        const u = await api<User>('/auth/profile', { method: 'PUT', body: { profile: body } });
        setGoals(toForm(withSteps(u.goals)));
        return u;
      },
      'Profile saved and goals recalculated'
    );

  type P = typeof profile;
  const setP = <K extends keyof P>(k: K) => (v: P[K]) => setProfile((p) => ({ ...p, [k]: v }));

  async function confirmLogout() {
    if (await confirmAsync('Log out', 'Log out of CalSnap on this device?', 'Log out')) logout();
  }

  return (
    <Screen bottomInset={bottom} contentStyle={{ gap: 16 }}>
      <Txt variant="h1">Settings</Txt>

      <Card>
        <Row>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Txt variant="h2">{user.name[0]?.toUpperCase()}</Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt bold>{user.name}</Txt>
            <Txt variant="small" muted>{user.email}</Txt>
          </View>
        </Row>
      </Card>

      <PlanSummary plan={user.plan} />

      {!!msg && (
        <Card style={{ paddingVertical: 12 }}>
          <Txt variant="small" color={c.good}>✓ {msg}</Txt>
        </Card>
      )}
      <ErrorText>{error}</ErrorText>

      <Card style={{ gap: 12 }}>
        <Txt variant="h3">Daily goals</Txt>
        <Field label="🔥 Calories">
          <Input keyboardType="number-pad" value={goals.calories} onChangeText={(v) => setGoals({ ...goals, calories: v })} />
        </Field>
        <Row style={{ gap: 8 }}>
          {MACROS.map((m) => (
            <Field
              key={m.key}
              style={{ flex: 1 }}
              label={
                <Row style={{ gap: 6 }}>
                  <Dot color={m.color(c)} />
                  <Txt variant="small" muted bold>{m.label} (g)</Txt>
                </Row>
              }>
              <Input keyboardType="number-pad" value={goals[m.key]} onChangeText={(v) => setGoals({ ...goals, [m.key]: v })} />
            </Field>
          ))}
        </Row>
        <Field label="👟 Steps">
          <Input keyboardType="number-pad" value={goals.steps} onChangeText={(v) => setGoals({ ...goals, steps: v })} />
        </Field>
        <Field label="💧 Water (ml)">
          <Input keyboardType="number-pad" value={goals.water} onChangeText={(v) => setGoals({ ...goals, water: v })} />
        </Field>
        <Button title="Save goals" busy={busy === 'goals'} onPress={saveGoals} />
      </Card>

      <Card style={{ gap: 12 }}>
        <Txt variant="h3">Profile</Txt>
        <Row style={{ gap: 8 }}>
          <Field label="Age" style={{ flex: 1 }}>
            <Input keyboardType="number-pad" value={profile.age} onChangeText={setP('age')} />
          </Field>
          <Field label="Height (cm)" style={{ flex: 1 }}>
            <Input keyboardType="decimal-pad" value={profile.heightCm} onChangeText={setP('heightCm')} />
          </Field>
        </Row>
        <Row style={{ gap: 8 }}>
          <Field label="Weight (kg)" style={{ flex: 1 }}>
            <Input keyboardType="decimal-pad" value={profile.weightKg} onChangeText={setP('weightKg')} />
          </Field>
          <Field label="Target (kg)" style={{ flex: 1 }}>
            <Input keyboardType="decimal-pad" value={profile.targetWeightKg} onChangeText={setP('targetWeightKg')} />
          </Field>
        </Row>
        <Field label="Gender">
          <Segmented
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
            ]}
            value={profile.gender}
            onChange={setP('gender')}
          />
        </Field>
        <Field label="Goal">
          <Segmented
            options={[
              { value: 'lose', label: 'Lose' },
              { value: 'maintain', label: 'Maintain' },
              { value: 'gain', label: 'Gain' },
            ]}
            value={profile.goal}
            onChange={setP('goal')}
          />
        </Field>
        <Field label="Activity">
          <Segmented
            options={[
              { value: 'sedentary', label: 'Sitting' },
              { value: 'light', label: 'Light' },
              { value: 'moderate', label: 'Active' },
              { value: 'active', label: 'Very' },
            ]}
            value={profile.activity}
            onChange={setP('activity')}
          />
        </Field>
        <Button title="Save & recalculate goals" variant="secondary" busy={busy === 'profile'} onPress={recalc} />
      </Card>

      <Button title="Log out" variant="danger" onPress={confirmLogout} />

      <DeleteAccount hasPassword={user.hasPassword !== false} onDeleted={logout} />

      <Pressable onPress={() => WebBrowser.openBrowserAsync(`${API_URL}/privacypolicy.html`).catch(() => {})}>
        <Txt variant="small" muted center style={{ textDecorationLine: 'underline' }}>Privacy policy</Txt>
      </Pressable>
      {__DEV__ && <Txt variant="small" muted center>Server: {API_URL}</Txt>}
    </Screen>
  );
}

// Permanently deletes the account and all of its data, after asking for confirmation
function DeleteAccount({ hasPassword = true, onDeleted }: { hasPassword?: boolean; onDeleted: () => void }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api('/auth/me', { method: 'DELETE', body: hasPassword ? { password } : { confirm: password } });
      onDeleted();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (!open) return <Button title="Delete account" variant="danger" style={{ opacity: 0.8 }} onPress={() => setOpen(true)} />;

  const canConfirm = hasPassword ? Boolean(password) : password.trim().toUpperCase() === 'DELETE';
  return (
    <Card style={{ gap: 12 }}>
      <Txt variant="h3" color={c.danger}>Delete account</Txt>
      <Txt variant="small" muted>
        This permanently deletes your account, profile, food logs and photos, weight and step history. It can&apos;t be undone.
      </Txt>
      <Field label={hasPassword ? 'Enter your password to confirm' : 'Type DELETE to confirm'}>
        <Input
          secureTextEntry={hasPassword}
          autoComplete={hasPassword ? 'current-password' : 'off'}
          placeholder={hasPassword ? undefined : 'DELETE'}
          value={password}
          onChangeText={setPassword}
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Row style={{ gap: 10 }}>
        <Button
          title="Cancel"
          variant="secondary"
          disabled={busy}
          style={{ flex: 1 }}
          onPress={() => {
            setOpen(false);
            setPassword('');
            setError('');
          }}
        />
        <Button
          title={busy ? 'Deleting…' : 'Delete permanently'}
          disabled={busy || !canConfirm}
          style={{ flex: 1, backgroundColor: c.danger }}
          onPress={remove}
        />
      </Row>
    </Card>
  );
}

// "Your plan" card linking to the Plans screen
function PlanSummary({ plan }: { plan: User['plan'] }) {
  const c = useColors();
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const expires = plan?.expiresAt ? new Date(plan.expiresAt).getTime() : null;
  const active = plan?.tier === 'pro' && (expires == null || expires > now);
  const days = active && expires != null ? Math.max(0, Math.ceil((expires - now) / 86400000)) : null;
  // Only the server knows if this user can still start a trial and how long it is
  const [trial, setTrial] = useState<{ eligible?: boolean; days?: number } | null>(null);
  useEffect(() => {
    if (active) return;
    api<{ current?: { trialEligible?: boolean }; trialDays?: number }>('/billing/plans')
      .then((p) => setTrial({ eligible: p.current?.trialEligible, days: p.trialDays }))
      .catch(() => {});
  }, [active]);
  const [title, sub] = !active
    ? ['Free plan', trial?.eligible && trial.days ? `Try Pro free for ${trial.days} days` : 'Upgrade to Pro for more AI scans']
    : plan?.period === 'trial'
      ? ['Pro free trial', `${days} day${days === 1 ? '' : 's'} left`]
      : ['Pro', plan?.expiresAt ? `Renews on ${new Date(plan.expiresAt).toLocaleDateString()}` : 'Never expires'];
  return (
    <Card onPress={() => router.push('/plans')}>
      <Row between>
        <View style={{ flex: 1 }}>
          <Txt bold color={c.accent} style={{ fontSize: 12 }}>YOUR PLAN</Txt>
          <Txt bold>{active ? '★ ' : ''}{title}</Txt>
          <Txt variant="small" muted>{sub}</Txt>
        </View>
        <Txt muted>{active ? 'Manage →' : 'See plans →'}</Txt>
      </Row>
    </Card>
  );
}
