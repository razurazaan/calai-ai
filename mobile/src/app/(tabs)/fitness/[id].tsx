import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GroupPhoto } from '@/components/hero';
import { Icon, ICONS } from '@/components/icons';
import { Card, Row, Screen, Txt } from '@/components/ui';
import { findGroup } from '@/lib/fitness';
import { findWomenGroup } from '@/lib/fitness-women';
import { useColors, useTabBarSpace, type Palette } from '@/lib/theme';

// A muscle group's exercises. `for=women` shows the women's section, whose exercises carry extra
// detail (targets, rest, tips, mistakes, easier option); each part only shows when present.
export default function Muscle() {
  const { id, for: track } = useLocalSearchParams<{ id: string; for?: string }>();
  const women = track === 'women';
  const router = useRouter();
  const c = useColors();
  const bottom = useTabBarSpace();
  const [open, setOpen] = useState<number | null>(null);
  const group = women ? findWomenGroup(id) : findGroup(id);
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/home'));

  if (!group) return <Redirect href="/home" />;

  return (
    <Screen bottomInset={bottom} contentStyle={{ gap: 14 }}>
      <View style={styles.header}>
        <Pressable onPress={back} accessibilityLabel="Back to exercises" style={styles.iconBtn}>
          <Icon d={ICONS.back} size={24} color={c.icon} />
        </Pressable>
        <Txt variant="h2" center style={{ flex: 1 }}>{group.name}</Txt>
        <View style={styles.iconBtn} />
      </View>

      {group.image && (
        <View style={[styles.banner, { backgroundColor: c.hero }]} accessibilityRole="image" accessibilityLabel={`${group.name} workout`}>
          <GroupPhoto image={group.image} />
        </View>
      )}

      <View style={[styles.hero, { backgroundColor: c.hero }]}>
        <Txt variant="small" color={c.heroText} style={{ fontSize: 14, lineHeight: 20 }}>{group.about}</Txt>
      </View>

      <Txt variant="h3">{group.exercises.length} exercises</Txt>

      {group.exercises.map((ex, i) => {
        const isOpen = open === i;
        return (
          <Card key={ex.name}>
            <Pressable onPress={() => setOpen(isOpen ? null : i)} accessibilityState={{ expanded: isOpen }}>
              <Row between style={{ alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Txt bold>{i + 1}. {ex.name}</Txt>
                  <Row style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                    {[ex.equipment, ex.level, ex.rest && `Rest ${ex.rest}`].filter(Boolean).map((t) => (
                      <View key={t as string} style={[styles.tag, { backgroundColor: c.soft }]}>
                        <Txt muted style={{ fontSize: 12 }}>{t}</Txt>
                      </View>
                    ))}
                  </Row>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt bold color={c.icon}>{ex.sets} × {ex.reps}</Txt>
                  <Txt variant="small" muted>sets × reps</Txt>
                </View>
              </Row>
            </Pressable>

            {isOpen && (
              <View style={[styles.detail, { borderTopColor: c.line }]}>
                {ex.about && <Txt style={styles.body}>{ex.about}</Txt>}

                {ex.targets && (
                  <Row style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                    <Txt variant="small" muted>Works</Txt>
                    {ex.targets.map((t) => (
                      <View key={t} style={[styles.tag, { backgroundColor: c.icon }]}>
                        <Txt color="#fff" style={{ fontSize: 12 }}>{t}</Txt>
                      </View>
                    ))}
                  </Row>
                )}

                {ex.tips && <Heading c={c}>How to do it</Heading>}
                <List items={ex.steps} numbered c={c} />

                {ex.tips && (
                  <>
                    <Heading c={c}>Tips</Heading>
                    <List items={ex.tips} marker={c.good} c={c} />
                  </>
                )}

                {ex.mistakes && (
                  <>
                    <Heading c={c}>Avoid</Heading>
                    <List items={ex.mistakes} marker={c.danger} c={c} />
                  </>
                )}

                {ex.easier && (
                  <View style={[styles.easier, { backgroundColor: c.soft }]}>
                    <Txt style={styles.body}>
                      <Txt bold style={styles.body}>Easier option: </Txt>
                      {ex.easier}
                    </Txt>
                  </View>
                )}
              </View>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}

function Heading({ children, c }: { children: string; c: Palette }) {
  return (
    <Txt bold color={c.icon} style={{ marginTop: 14, fontSize: 13, letterSpacing: 0.5, textTransform: 'uppercase' }}>
      {children}
    </Txt>
  );
}

function List({ items, numbered, marker, c }: { items: string[]; numbered?: boolean; marker?: string; c: Palette }) {
  return (
    <View style={{ marginTop: 6, gap: 4 }}>
      {items.map((s, i) => (
        <View key={s} style={{ flexDirection: 'row', gap: 8 }}>
          <Txt style={[styles.body, { minWidth: 16 }]} color={marker ?? c.text}>{numbered ? `${i + 1}.` : '•'}</Txt>
          <Txt style={[styles.body, { flex: 1 }]}>{s}</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  banner: { height: 190, borderRadius: 20, overflow: 'hidden' },
  hero: { padding: 16, borderRadius: 20 },
  tag: { paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999 },
  detail: { marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  body: { fontSize: 14, lineHeight: 21 },
  easier: { marginTop: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 },
});
