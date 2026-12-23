import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Figure, useClock } from '../../anim/Figure';
import type { Animation } from '../../anim/rig';
import { PointPicker } from '../../components/Reward';
import { Bar, Body, Button, Chip, Panel, Row, Screen, Small, colors, useAccent } from '../../components/ui';
import { classes, content, loot, titles } from '../../content';
import { usePlayer } from '../../state/player';

const IDLE: Animation = {
  view2: 'front', hands: 'body', glow: [], base: { hl: [4, -50, 9], hr: [4, -50, 9], al: [2, 6, -12], ar: [-2, 6, 12] }, wrong: {},
  keys: [
    { label: 'In', sec: 2.5, breath: 'in', pose: { b: 3, se: 1.5, hl: [2, -49, 11], hr: [2, -49, 11] } },
    { label: 'Out', sec: 2.5, breath: 'out', pose: {} },
  ],
};

/** Status window: rank, stats, class, titles and cosmetics. In calm mode only the plain facts. */
export default function PlayerTab() {
  const { player: p, settings, loot: owned, profile, save } = usePlayer();
  const accent = useAccent();
  const [time] = useClock(!settings.calm);
  const cls = classes.find((c) => c.id === settings.classId);
  const top = Math.max(20, ...Object.values(p.stats)) * 1.1;
  const worn = (kind: 'theme' | 'aura' | 'skin') => settings[kind];

  const paths = <Body>Working on: {content.programs.filter((x) => profile.targets.some((t) => t === x.id)).map((x) => x.name).join(', ')}</Body>;

  if (settings.calm)
    return (
      <Screen title="You">
        {paths}
        <Body>Day {p.day} · {p.activeDates.length} active {p.activeDates.length === 1 ? 'day' : 'days'}</Body>
        <Button label="Settings" kind="secondary" onPress={() => router.push('/settings')} />
      </Screen>
    );

  return (
    <Screen title="Player" bare>
      <Panel title="Status" right={`Lv. ${p.level}`}>
        <Row>
          <View style={{ width: 130 }}>
            <Figure animation={IDLE} time={time} view="front" height={210} accent={accent} suit={loot.find((l) => l.id === settings.skin)?.color} aura={loot.find((l) => l.id === settings.aura)?.color} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: accent, fontSize: 56, fontWeight: '900' }}>{p.rank}</Text>
            <Small>{p.next ? `Rank ${p.next.id} at ${p.next.days} active days. You have ${p.activeDates.length}.` : 'Highest rank reached.'}</Small>
            {cls && <Body>{cls.name}</Body>}
            {settings.cycle > 1 && <Body>New Game+ {settings.cycle - 1}</Body>}
          </View>
        </Row>
        {(['STR', 'MOB', 'ALN', 'END', 'DSC'] as const).map((s) => (
          <Bar key={s} label={s} value={p.stats[s]} max={top} />
        ))}
        <Small>ALN (Alignment) only moves when your own measurements improve.</Small>
        {paths}
      </Panel>
      <PointPicker />

      <Panel title="Titles">
        {titles.map((t) => (
          <Body key={t.id} tone={p.titles.has(t.id) ? undefined : 'muted'}>
            {p.titles.has(t.id) ? `★ ${t.name}` : `☆ ${t.text}`}
          </Body>
        ))}
      </Panel>

      <Panel title="Inventory">
        {owned.length === 0 && <Small>Chests appear by chance when you clear a daily quest. They hold looks only, never an advantage.</Small>}
        {(['theme', 'aura', 'skin'] as const).map((kind) => {
          const have = loot.filter((l) => l.kind === kind && owned.includes(l.id));
          if (!have.length) return null;
          return (
            <Row key={kind} wrap>
              <Chip label="Default" selected={worn(kind) === null} onPress={() => save({ [kind]: null })} />
              {have.map((l) => (
                <Chip key={l.id} label={l.name} selected={worn(kind) === l.id} onPress={() => save({ [kind]: l.id })} />
              ))}
            </Row>
          );
        })}
      </Panel>

      {(p.day >= 90 || p.maintenance) && (
        <Panel title="New Game+">
          <Body>Start a new 90 days. You keep your level, rank, stats, skills and looks.</Body>
          <Button label="Start New Game+" onPress={() => router.push('/new-game')} />
        </Panel>
      )}
      <Button label="Settings" kind="secondary" onPress={() => router.push('/settings')} />
      <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>Looks change nothing about your training.</Text>
    </Screen>
  );
}
