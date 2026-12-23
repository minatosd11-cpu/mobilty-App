import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Back, Body, Button, Panel, Screen, Small, useWords } from '../../components/ui';
import { content, exercise } from '../../content';
import { setSkillStep } from '../../db/db';
import { usePlayer } from '../../state/player';
import { canStepUp, itemFor, levelOf, doseText, type Skill } from '../../training/plan';

/** Extra sessions, the skill tree and the exercise library. */
export default function Train() {
  const { profile, player, skills } = usePlayer();
  const say = useWords();
  const [all, setAll] = useState(false);
  const mine = content.programs.filter((p) => profile.targets.some((t) => t === p.id));
  const skillIds = [...new Set(mine.flatMap((p) => p.strength))];

  return (
    <Screen title="Train" bare>
      <Panel title="Sessions">
        <Small>Your main session is on the Today tab. These are always open.</Small>
        <Button label="5-minute micro-quest" kind="secondary" onPress={() => router.push('/workout?kind=micro')} />
        <Button label="Gentle mobility session" kind="secondary" onPress={() => router.push('/workout?kind=gentle')} />
      </Panel>

      <Panel title={say('Skill tree', 'Strength levels')}>
        <Small>A skill can go up every 2 weeks, when it feels easy or right and your pain stays at 3/10 or less.</Small>
        {skillIds.map((id) => {
          const skill = content.skills.find((s) => s.id === id)!;
          const row = skills.find((s) => s.skillId === id);
          return <SkillRow key={id} skill={skill} step={row?.step ?? 0} since={row?.since ?? player.start} />;
        })}
      </Panel>

      {mine.map((p) => (
        <Library key={p.id} title={p.name} ids={[...p.mobility, ...p.strength.flatMap((s) => content.skills.find((k) => k.id === s)!.levels)]} />
      ))}
      {all ? (
        <Library title="All exercises" ids={content.exercises.map((e) => e.id)} />
      ) : (
        <Button label={`Show all ${content.exercises.length} exercises`} kind="secondary" onPress={() => setAll(true)} />
      )}
    </Screen>
  );
}

function SkillRow({ skill, step, since }: { skill: Skill; step: number; since: string }) {
  const db = useSQLiteContext();
  const { exercises, player, refresh } = usePlayer();
  const [asking, setAsking] = useState(false);
  const item = itemFor(content, skill.id, { [skill.id]: step });
  const ex = exercise(item.exerciseId);
  const up = canStepUp(skill, step, since, player.today, exercises, player.worstPain(14));

  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: '#1d2c4a', paddingTop: 10 }}>
      <Body bold>
        {skill.name} Lv.{levelOf(step) + 1}
        {step % 2 ? '+' : ''} <Body tone="muted">of {skill.levels.length}</Body>
      </Body>
      <Small>
        {ex.name} · {doseText(item)}
      </Small>
      {!up.ok && <Small>{up.why}</Small>}
      {up.ok && !asking && <Button label="Level up this skill" onPress={() => setAsking(true)} />}
      {asking && (
        <>
          <Body>Form check. Can you do all three, every rep?</Body>
          {ex.cues.map((c) => (
            <Body key={c}>• {c}</Body>
          ))}
          <Button
            label="Yes, level up"
            onPress={async () => {
              await setSkillStep(db, skill.id, step + 1);
              await refresh();
              setAsking(false);
            }}
          />
          <Button label="Not yet" kind="secondary" onPress={() => setAsking(false)} />
        </>
      )}
    </View>
  );
}

function Library({ title, ids }: { title: string; ids: string[] }) {
  return (
    <Panel title={title}>
      {ids.map((id) => (
        <View key={id}>
          <Back label={`${exercise(id).name} ›`} onPress={() => router.push(`/exercise/${id}`)} />
          <Small>
            {exercise(id).type} · evidence: {exercise(id).evidenceTag}
          </Small>
        </View>
      ))}
    </Panel>
  );
}
