import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useCountUp } from '@/components/count-up';
import { ErrorText, Screen, Txt } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useColors, type Palette } from '@/lib/theme';
import type { User } from '@/lib/types';

type PlansData = {
  current: { plan: 'free' | 'trial' | 'pro'; daysLeft?: number; expiresAt?: string; trialEligible?: boolean };
  limits: { free: number; pro: number };
  trialDays: number;
  price: number;
  prices: { android: number; web: number; ios: number };
  platform: string;
};

const PLATFORM_NAME: Record<string, string> = { android: 'Android', ios: 'iPhone', web: 'the website' };
// In the Android / iPhone app, Pro can only be sold through Google Play Billing / Apple In-App
// Purchase, and the app may not point people to cheaper prices elsewhere (store rules). Until store
// billing is connected, the apps show Pro as "coming soon" and don't compare prices.
const IN_APP = Platform.OS !== 'web';
const shortDate = (d: string) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function Plans() {
  const { setUser } = useAuth();
  const router = useRouter();
  const c = useColors();
  const [data, setData] = useState<PlansData | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<'' | 'trial' | 'pro'>('');

  useEffect(() => {
    api<PlansData>('/billing/plans').then(setData).catch((e) => setError(e.message));
  }, []);

  async function startTrial() {
    setBusy('trial');
    setError('');
    setMsg('');
    try {
      setData(await api<PlansData>('/billing/trial', { method: 'POST' }));
      setUser(await api<User>('/auth/me'));
      setMsg('Your free Pro trial has started. Enjoy more AI scans every day! 🎉');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  async function upgrade() {
    setBusy('pro');
    setError('');
    setMsg('');
    try {
      await api('/billing/checkout', { method: 'POST' });
    } catch (e) {
      // 501 until a payment provider is connected: shown as information, not as an error
      if (e instanceof ApiError && e.status === 501) setMsg(e.message);
      else setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  const back = (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.navigate('/settings'))} hitSlop={10}>
      <Txt variant="small" muted>← Settings</Txt>
    </Pressable>
  );

  if (!data) {
    return (
      <Screen>
        {back}
        {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator style={{ marginTop: 120 }} color={c.muted} />}
      </Screen>
    );
  }

  const { current: cur, limits, trialDays, price, prices, platform } = data;
  const isTrial = cur.plan === 'trial';
  const isPaid = cur.plan === 'pro';

  const freeAction = <PlanButton c={c} disabled title={cur.plan === 'free' ? 'Current' : 'You return here when Pro ends'} />;

  const trialAction = isTrial ? (
    <>
      <PlanButton c={c} disabled title="Current" />
      <Sub c={c}>{cur.daysLeft} day{cur.daysLeft === 1 ? '' : 's'} left · ends {cur.expiresAt ? shortDate(cur.expiresAt) : ''}</Sub>
    </>
  ) : cur.trialEligible ? (
    <PlanButton c={c} primary disabled={busy === 'trial'} onPress={startTrial} title={busy === 'trial' ? 'Starting…' : `Start ${trialDays}-day free trial`} />
  ) : (
    <PlanButton c={c} disabled title={isPaid ? "You're on Pro" : 'Free trial already used'} />
  );

  const proAction = isPaid ? (
    <>
      <PlanButton c={c} disabled title="Current" />
      <Sub c={c}>{cur.expiresAt ? `Renews on ${shortDate(cur.expiresAt)}` : 'Never expires'}</Sub>
    </>
  ) : IN_APP ? (
    <PlanButton c={c} disabled title="Coming soon" />
  ) : (
    <PlanButton c={c} primary disabled={busy === 'pro'} onPress={upgrade} title={busy === 'pro' ? 'Please wait…' : `Upgrade for ₹${price}/month`} />
  );

  return (
    <Screen contentStyle={{ gap: 16 }}>
      {back}
      <View style={{ alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <Txt variant="h1" center style={{ fontSize: 30 }}>Choose your plan</Txt>
        <Txt muted center style={{ fontSize: 15, lineHeight: 22 }}>
          Scan more meals with AI. Try Pro free for {trialDays} days. No payment needed to start.
        </Txt>
      </View>

      {!!msg && (
        <View style={[styles.msg, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
          <Txt variant="small" style={{ fontSize: 14 }}>{msg}</Txt>
        </View>
      )}
      <ErrorText>{error}</ErrorText>

      <PlanCard
        c={c}
        name="Free"
        price={0}
        current={cur.plan === 'free'}
        features={[
          <><B>{limits.free}</B> AI food scans a day (photo or text)</>,
          'Unlimited manual food logging',
          'Personal calorie and macro goals',
          'Weight log, streaks and progress charts',
        ]}
        action={freeAction}
      />
      <PlanCard
        c={c}
        name="Free trial"
        price={0}
        unit={`for ${trialDays} days`}
        note={`Then ₹${price}/month if you choose Pro`}
        badge="Try Pro"
        current={isTrial}
        intro="Everything in Pro, free:"
        features={[
          <><B>{limits.pro}</B> AI food scans a day for <B>{trialDays} days</B></>,
          'No payment details needed to start',
          <>Back to Free automatically after {trialDays} days, unless you pay <B>₹{price}</B></>,
          'One trial per account',
        ]}
        action={trialAction}
      />
      <PlanCard
        c={c}
        name="Pro"
        price={price}
        badge="Best value"
        highlight
        current={isPaid}
        intro="Everything in Free, plus:"
        features={[
          <><B>{limits.pro}</B> AI food scans a day, instead of {limits.free}</>,
          'Scan every meal: breakfast, lunch, dinner and snacks',
          'Photo and text analysis with portion estimates',
          "Supports CalSnap's development",
        ]}
        action={proAction}
      />

      <Txt variant="small" muted center style={{ lineHeight: 19, marginTop: 6 }}>
        {IN_APP
          ? 'Prices are per month in Indian rupees.'
          : `Prices are per month in Indian rupees. Pro costs ₹${prices.android} on Android, ₹${prices.web} on the website and ₹${prices.ios} on iPhone (App Store fees). You're on ${PLATFORM_NAME[platform] || 'the website'}.`}
      </Txt>
    </Screen>
  );
}

const B = ({ children }: { children: ReactNode }) => <Txt bold style={{ fontSize: 14 }}>{children}</Txt>;

function Sub({ children, c }: { children: ReactNode; c: Palette }) {
  return <Txt variant="small" bold center color={c.accent}>{children}</Txt>;
}

function PlanButton({ title, primary, disabled, onPress, c }: { title: string; primary?: boolean; disabled?: boolean; onPress?: () => void; c: Palette }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.planBtn,
        primary ? { backgroundColor: c.accent, borderColor: 'transparent' } : { backgroundColor: c.soft, borderColor: c.planLine },
        pressed && { transform: [{ scale: 0.98 }] },
        primary && disabled && { opacity: 0.6 },
      ]}>
      <Txt bold style={{ fontSize: 15 }} color={primary ? '#fff' : disabled ? c.muted : c.text}>{title}</Txt>
    </Pressable>
  );
}

type PlanCardProps = {
  c: Palette;
  name: string;
  price: number;
  unit?: string;
  note?: string;
  intro?: string;
  features: ReactNode[];
  badge?: string;
  current?: boolean;
  highlight?: boolean;
  action: ReactNode;
};

function PlanCard({ c, name, price, unit = '/month', note, intro, features, badge, current, highlight, action }: PlanCardProps) {
  const shown = useCountUp(price);
  return (
    <View
      style={[
        styles.plan,
        { backgroundColor: c.planBg, borderColor: c.planLine },
        highlight && { borderColor: c.accent, borderWidth: 2 },
        current && { borderColor: c.accent, borderWidth: 1.5, shadowColor: c.accent, shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
      ]}>
      <View style={styles.head}>
        <Txt bold color={highlight ? c.accent : c.text} style={{ fontSize: 17 }}>{name}</Txt>
        {current ? (
          <View style={[styles.pill, { backgroundColor: c.accentSoft }]}>
            <Txt bold color={c.accent} style={{ fontSize: 12 }}>Current</Txt>
          </View>
        ) : badge ? (
          <View style={[styles.pill, { backgroundColor: c.soft }]}>
            <Txt bold muted style={{ fontSize: 12 }}>{badge}</Txt>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        <Txt style={{ fontSize: 38, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>₹{shown}</Txt>
        <Txt muted style={{ fontSize: 15 }}>{unit}</Txt>
      </View>
      {note && <Txt variant="small" muted style={{ marginTop: -8 }}>{note}</Txt>}
      {intro && <Txt bold style={{ fontSize: 14 }}>{intro}</Txt>}
      <View style={{ gap: 12 }}>
        {features.map((f, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <Svg width={16} height={16} viewBox="0 0 16 16" style={{ marginTop: 2 }}>
              <Path d="M3 8.5l3 3 7-7" fill="none" stroke={c.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Txt style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{f}</Txt>
          </View>
        ))}
      </View>
      <View style={{ paddingTop: 10, gap: 8 }}>{action}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  msg: { padding: 12, borderRadius: 12, borderWidth: 1 },
  plan: { gap: 14, paddingTop: 24, paddingHorizontal: 22, paddingBottom: 22, borderRadius: 18, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 26 },
  pill: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999 },
  planBtn: { height: 46, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
