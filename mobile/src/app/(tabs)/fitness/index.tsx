import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Fill, GroupPhoto, Gradient, rgba } from '@/components/hero';
import { Icon, ICONS, SearchIcon } from '@/components/icons';
import { MuscleFigure } from '@/components/muscle-figure';
import { Row, Screen, Segmented, Txt } from '@/components/ui';
import { useUser } from '@/lib/auth';
import { MUSCLE_GROUPS, REGIONS, type Region } from '@/lib/fitness';
import { WOMEN_GROUPS, WOMEN_INTRO } from '@/lib/fitness-women';
import { useColors, useTabBarSpace } from '@/lib/theme';

type Track = 'women' | 'men';

export default function Fitness() {
  const user = useUser();
  const router = useRouter();
  const c = useColors();
  const bottom = useTabBarSpace();
  const params = useLocalSearchParams<{ for?: string }>();
  // Women see the women's section first. The choice is kept in the route so Back returns to it.
  const track: Track = params.for === 'women' || params.for === 'men' ? params.for : user.profile.gender === 'female' ? 'women' : 'men';
  const women = track === 'women';
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<Region>('all');
  const [showFilter, setShowFilter] = useState(false);

  const q = query.trim().toLowerCase();
  const groups = (women ? WOMEN_GROUPS : MUSCLE_GROUPS).filter(
    (g) =>
      (region === 'all' || g.region === region) &&
      (!q || g.name.toLowerCase().includes(q) || g.exercises.some((e) => e.name.toLowerCase().includes(q)))
  );

  return (
    <Screen bottomInset={bottom} contentStyle={{ gap: 14 }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.navigate('/home')} accessibilityLabel="Back to home" style={styles.iconBtn}>
          <Icon d={ICONS.back} size={24} color={c.icon} />
        </Pressable>
        <Txt variant="h2" center style={{ flex: 1 }}>Exercises</Txt>
        <Pressable
          onPress={() => setShowFilter(!showFilter)}
          accessibilityLabel="Filter by body area"
          accessibilityState={{ expanded: showFilter }}
          style={[styles.iconBtn, (showFilter || region !== 'all') && { backgroundColor: c.soft }]}>
          <Icon d={ICONS.filter} color={c.icon} />
        </Pressable>
      </View>

      <Segmented
        options={[
          { value: 'women', label: 'Women' },
          { value: 'men', label: 'Men' },
        ]}
        value={track}
        onChange={(v) => router.setParams({ for: v })}
      />

      {women && (
        <View style={[styles.intro, { backgroundColor: c.soft }]}>
          <Txt variant="small" style={{ lineHeight: 20 }}>{WOMEN_INTRO}</Txt>
        </View>
      )}

      <View style={[styles.search, { backgroundColor: c.soft }]}>
        <SearchIcon color={c.muted} />
        <TextInput
          placeholder="Search muscles or exercises"
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.searchInput, { color: c.text }]}
        />
      </View>

      {showFilter && (
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          {REGIONS.map((r) => {
            const on = region === r.id;
            return (
              <Pressable key={r.id} onPress={() => setRegion(r.id)} style={[styles.chip, { backgroundColor: on ? c.icon : c.soft }]}>
                <Txt variant="small" bold color={on ? '#fff' : c.text}>{r.label}</Txt>
              </Pressable>
            );
          })}
        </Row>
      )}

      {groups.map((g) => (
        <Pressable
          key={g.id}
          onPress={() => router.push({ pathname: '/fitness/[id]', params: { id: g.id, for: track } })}
          style={({ pressed }) => [styles.card, { backgroundColor: c.hero, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
          {g.image ? (
            <>
              <GroupPhoto image={g.image} />
              <Gradient stops={[[0, c.hero], [0.3, rgba(c.hero, 0.85)], [0.7, rgba(c.hero, 0.15)], [1, rgba(c.hero, 0)]]} />
            </>
          ) : (
            g.figure && (
              <Fill>
                <MuscleFigure {...g.figure} style={styles.figure} />
              </Fill>
            )
          )}
          <Txt bold color="#fff" style={styles.cardLabel}>{g.name}</Txt>
        </Pressable>
      ))}

      {!groups.length && <Txt muted center>No exercises match “{query}”.</Txt>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  intro: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 16, borderRadius: 14 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, height: '100%' },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center' },
  card: { height: 96, borderRadius: 16, overflow: 'hidden', justifyContent: 'center', paddingLeft: 20 },
  cardLabel: { fontSize: 16, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  figure: { position: 'absolute', right: 12, top: 6, bottom: 0, width: '56%' },
});
