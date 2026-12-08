// Home screen header: avatar, a greeting with the user's first name, and the streak pill.
import { Pressable, StyleSheet, View } from 'react-native';

import { Gradient } from '@/components/hero';
import { Row, Txt } from '@/components/ui';
import { useColors } from '@/lib/theme';

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomeHeader({ name, streak, onAvatar }: { name: string; streak: number; onAvatar: () => void }) {
  const c = useColors();
  const first = name.trim().split(/\s+/)[0] || name;
  const today = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
  return (
    <Row between style={{ gap: 12 }}>
      <Row style={{ gap: 12, flex: 1 }}>
        <Pressable
          onPress={onAvatar}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          style={({ pressed }) => [styles.avatar, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
          <Gradient diagonal stops={[[0, c.avatarFrom], [1, c.avatarTo]]} />
          <Txt bold color="#fff" style={{ fontSize: 19 }}>{first[0]?.toUpperCase()}</Txt>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Txt variant="small" muted>{today}</Txt>
          <Txt variant="h2" numberOfLines={1}>{greeting()}, {first} 👋</Txt>
        </View>
      </Row>
      <StreakPill streak={streak} />
    </Row>
  );
}

export function StreakPill({ streak }: { streak: number }) {
  const c = useColors();
  const on = streak > 0;
  return (
    <View
      accessibilityLabel={`${streak} day streak`}
      style={[styles.pill, { backgroundColor: on ? c.streakBg : c.soft }]}>
      <Txt style={{ fontSize: 15 }}>🔥</Txt>
      <Txt bold color={on ? c.streak : c.muted} style={{ fontSize: 15 }}>{streak}</Txt>
      <Txt color={on ? c.streak : c.muted} style={{ fontSize: 12, fontWeight: '600' }}>{streak === 1 ? 'day' : 'days'}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 17 },
});
