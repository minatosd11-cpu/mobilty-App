import { Text, View } from 'react-native';
import type { StatId } from '../game/rules';
import { usePlayer, type Rewards } from '../state/player';
import { Body, Button, Panel, Row, Small, colors, useAccent, useWords } from './ui';

const STATS: { id: StatId; text: string }[] = [
  { id: 'STR', text: 'Strength' },
  { id: 'MOB', text: 'Mobility' },
  { id: 'END', text: 'Endurance' },
  { id: 'DSC', text: 'Discipline' },
];

/** Bonus points from level-ups. ALN is not on the list: it only moves with real measurements. */
export function PointPicker() {
  const { player, settings, save } = usePlayer();
  if (settings.calm || player.unspent <= 0) return null;
  return (
    <Panel title="Level up" right={`Lv. ${player.level}`}>
      <Body>
        You have {player.unspent} stat {player.unspent === 1 ? 'point' : 'points'} to place.
      </Body>
      {STATS.map((s) => (
        <Row key={s.id}>
          <View style={{ flex: 1 }}>
            <Body>
              {s.id} · {s.text}: {player.stats[s.id]}
            </Body>
          </View>
          <Button label="+1" onPress={() => save({ spent: { ...settings.spent, [s.id]: settings.spent[s.id] + 1 } })} />
        </Row>
      ))}
      <Small>Alignment (ALN) is not on this list. It only moves when a measurement improves.</Small>
    </Panel>
  );
}

export function RewardPanel({ reward }: { reward: Rewards }) {
  const accent = useAccent();
  const say = useWords();
  const { settings } = usePlayer();
  if (settings.calm) return reward.quest ? <Panel title="Done for today"><Body>All of today's tasks are complete.</Body></Panel> : null;
  return (
    <Panel title={reward.quest ? 'Quest clear' : 'Reward'}>
      <Text style={{ color: accent, fontSize: 40, fontWeight: '800', textAlign: 'center' }}>+{reward.xp} XP</Text>
      {reward.quest && <Body>{say('The System acknowledges your effort.', '')}</Body>}
      {reward.chest && (
        <View style={{ borderWidth: 1, borderColor: reward.chest.color, borderRadius: 4, padding: 12, gap: 4 }}>
          <Text style={{ color: reward.chest.color, fontWeight: '700', fontSize: 16 }}>A chest appeared: {reward.chest.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Put it on in the Player tab.</Text>
        </View>
      )}
    </Panel>
  );
}
