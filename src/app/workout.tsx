import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Figure, useClock } from '../anim/Figure';
import { duration, keyAt, mirrored, tempoText, type View as CameraView } from '../anim/rig';
import { ExerciseTags } from '../components/ExerciseTags';
import { PointPicker, RewardPanel } from '../components/Reward';
import { Back, Body, Button, Chip, PainPicker, Panel, RedFlagList, Row, Screen, Small, YesNo, colors, useAccent, useWords } from '../components/ui';
import { animations, content, exercise, formRules, loot, repSec } from '../content';
import safety from '../content/safety.json';
import type { ExerciseDone } from '../db/db';
import { daysBetween } from '../game/dates';
import type { Feel, SessionKind } from '../game/rules';
import { needsRedFlagCheck, sessionAfterCheck } from '../safety/rules';
import { usePlayer, type Rewards } from '../state/player';
import { useFeedback } from '../system/feedback';
import { buildSession, doseText, minutesFor, type Item } from '../training/plan';

type Kind = Exclude<SessionKind, 'walk'>;
const NAMES: Record<Kind, [string, string]> = {
  full: ['Daily Quest', 'Full session'],
  micro: ['Micro-quest', 'Short session'],
  gentle: ['Gentle session', 'Gentle session'],
  dungeon: ['Weekly Dungeon', 'Long session'],
  recovery: ['Recovery quest', 'Recovery session'],
  hidden: ['Hidden Quest', 'Posture reset'],
};

/** Pain check, exercise list, guided player, reward. */
export default function Workout() {
  const { kind: asked } = useLocalSearchParams<{ kind: Kind }>();
  const { profile } = usePlayer();
  const [check, setCheck] = useState<{ pain: number; kind: Kind } | null>(null);
  const [reward, setReward] = useState<Rewards | null>(null);

  if (profile.redFlags !== 'clear') return <Redirect href="/blocked" />;
  if (reward) return <Finished reward={reward} />;
  if (!check) return <PreFlight asked={asked} onReady={(pain, kind) => setCheck({ pain, kind })} />;
  return <Session kind={check.kind} pain={check.pain} onDone={setReward} />;
}

function PreFlight({ asked, onReady }: { asked: Kind; onReady: (pain: number, kind: Kind) => void }) {
  const { player, profile } = usePlayer();
  const say = useWords();
  const [pain, setPain] = useState<number | null>(null);
  const [notSettled, setNotSettled] = useState(false);
  const askSettled = player.lastTraining !== null && daysBetween(player.lastTraining.date, player.today) <= 2;
  const kind = pain === null ? asked : sessionAfterCheck(asked, pain, notSettled);

  return (
    <Screen title={say(...NAMES[asked])}>
      <Back onPress={() => router.back()} />
      {profile.screening === 'clearance-advised' && <Body tone="warn">{safety.clearanceAdvice}</Body>}
      <Body bold>Any pain today? (0 = none, 10 = worst)</Body>
      <PainPicker value={pain} onChange={setPain} />
      {askSettled && (
        <YesNo text="Did discomfort from your last session stay longer than 24 hours?" value={notSettled} onChange={setNotSettled} />
      )}
      {pain !== null && needsRedFlagCheck(pain) && <RedFlagList onYes={() => router.push('/onboarding/red-flags')} />}
      {pain !== null && kind !== asked && (
        <Body tone="warn">Today becomes a gentle session: easy mobility only. It earns the same XP. Resting today is fine too.</Body>
      )}
      {pain !== null && kind === asked && pain > 3 && asked !== 'gentle' && (
        <>
          <Body tone="warn">Your pain is above 3/10. A gentle session is the better choice today. It earns the same XP.</Body>
          <Button label="Do the gentle session" onPress={() => onReady(pain, 'gentle')} />
        </>
      )}
      <Button
        label={pain !== null && needsRedFlagCheck(pain) ? 'None of these, continue gently' : 'Continue'}
        kind={pain !== null && kind === asked && pain > 3 ? 'secondary' : 'primary'}
        disabled={pain === null}
        onPress={() => onReady(pain!, kind)}
      />
      <Small>{safety.painRule}</Small>
    </Screen>
  );
}

function Session({ kind, pain, onDone }: { kind: Kind; pain: number; onDone: (r: Rewards) => void }) {
  const { player, profile, settings, finishSession } = usePlayer();
  const say = useWords();
  const [items, setItems] = useState<(Item & { note?: string })[]>(() =>
    buildSession(content, kind, { targets: profile.targets, steps: player.steps, turn: player.turn, classId: settings.classId, repSec }),
  );
  const [index, setIndex] = useState(-1); // -1 = the list
  const [step, setStep] = useState<'work' | 'feel' | 'hurt'>('work');
  const [done, setDone] = useState<ExerciseDone[]>([]);
  const started = useRef(Date.now());
  const saving = useRef(false);

  useEffect(() => {
    // The browser can refuse to keep the screen on; the session works without it.
    activateKeepAwakeAsync('workout').catch(() => {});
    return () => void deactivateKeepAwake('workout')?.catch?.(() => {});
  }, []);

  async function finish(all: ExerciseDone[]) {
    if (saving.current) return;
    saving.current = true;
    if (all.length === 0) return router.back();
    onDone(await finishSession(kind, pain, Math.max(1, Math.round((Date.now() - started.current) / 60000)), all));
  }

  if (index === -1) {
    const equipment = [...new Set(items.flatMap((i) => exercise(i.exerciseId).equipment))];
    return (
      <Screen title={say(...NAMES[kind])}>
        <Back onPress={() => router.back()} />
        <Body>
          {items.length} {items.length === 1 ? 'exercise' : 'exercises'}, about {Math.max(1, minutesFor(items, repSec))} minutes.
        </Body>
        {items.map((i, n) => (
          <View key={i.exerciseId}>
            <Body>
              {n + 1}. {exercise(i.exerciseId).name}
            </Body>
            <Small>{doseText(i)}</Small>
          </View>
        ))}
        {equipment.length > 0 && <Small>You need: {equipment.join(', ')}</Small>}
        <Button label="Start" onPress={() => { started.current = Date.now(); setIndex(0); }} />
      </Screen>
    );
  }

  const item = items[index];
  const ex = exercise(item.exerciseId);
  const next = (all: ExerciseDone[]) => {
    setDone(all);
    if (index + 1 >= items.length) return finish(all);
    setStep('work');
    setIndex(index + 1);
  };
  const log = (feel: Feel): ExerciseDone => ({
    exerciseId: ex.id, type: ex.type, sets: item.sets, feel,
    holdSec: feel === 'painful' ? 0 : item.sets * (item.holdSec ?? (item.reps ?? 0) * (animations[ex.id].keys.find((k) => k.label === 'Hold' || k.label === 'Press')?.sec ?? 0)),
  });

  if (step === 'hurt') {
    const easier = ex.regression;
    return (
      <Screen title="Exercise stopped">
        <Body>Good call. Stopping when something hurts is part of training well.</Body>
        <Body bold>Easier version</Body>
        <Body>{easier.text}</Body>
        <Button
          label="Do the easier version"
          onPress={() => {
            const all = [...done, log('painful')];
            const swap = easier.id
              ? { ...item, exerciseId: easier.id, ...pickDose(easier.id), note: easier.text }
              : { ...item, sets: 1, note: easier.text };
            setItems([...items.slice(0, index + 1), swap, ...items.slice(index + 1)]);
            setDone(all);
            setStep('work');
            setIndex(index + 1);
          }}
        />
        <Button label="Skip this exercise" kind="secondary" onPress={() => next([...done, log('painful')])} />
        <Small>The easier version earns full XP. {safety.painRule}</Small>
        <Button label="End the session" kind="secondary" onPress={() => finish([...done, log('painful')])} />
      </Screen>
    );
  }
  if (step === 'feel')
    return (
      <Screen title="How did it feel?">
        <Body>{ex.name}</Body>
        <Button label="Easy" onPress={() => next([...done, log('easy')])} />
        <Button label="Right" onPress={() => next([...done, log('right')])} />
        <Button label="Hard" onPress={() => next([...done, log('hard')])} />
        <Button label="Painful" kind="secondary" onPress={() => setStep('hurt')} />
        <Small>Your answers decide when the load goes up.</Small>
      </Screen>
    );

  return (
    <PlayExercise
      key={index}
      item={item}
      label={`${index + 1} / ${items.length}`}
      onDone={() => setStep('feel')}
      onHurt={() => setStep('hurt')}
      onEnd={() => finish(done)}
    />
  );
}

const pickDose = (id: string) => {
  const { sets, reps, holdSec, restSec, perSide } = exercise(id).dose;
  return { sets, reps, holdSec, restSec, perSide: !!perSide };
};

const READY = 5;
const SWITCH = 6;

function PlayExercise({ item, label, onDone, onHurt, onEnd }: {
  item: Item & { note?: string };
  label: string;
  onDone: () => void;
  onHurt: () => void;
  onEnd: () => void;
}) {
  const ex = exercise(item.exerciseId);
  const { settings } = usePlayer();
  const accent = useAccent();
  const fx = useFeedback();
  const base = animations[ex.animationId];
  const other = useMemo(() => (item.perSide ? mirrored(base) : base), [base, item.perSide]);

  // Units of work: every set, left and right separately. Unit 0 starts after a short "get ready".
  const sides = item.perSide ? 2 : 1;
  const units = item.sets * sides;
  const [unit, setUnit] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'work' | 'rest'>('ready');
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [view, setView] = useState<CameraView>(base.start ?? 'side');
  const [time, setTime] = useClock(!paused, slow && phase === 'work' && !item.holdSec ? 0.5 : 1);

  const animation = unit % sides === 1 ? other : base;
  const rep = duration(animation);
  const switching = phase === 'rest' && unit % sides === 1;
  const waitFor = phase === 'ready' ? READY : switching ? SWITCH : item.restSec;
  const workFor = item.holdSec ?? item.reps! * rep;

  // Holds stay in the hold position; everything else keeps looping.
  const holdKey = base.keys.findIndex((k) => k.label === 'Hold');
  const holdAt = item.holdSec && holdKey >= 0 ? base.keys.slice(0, holdKey + 1).reduce((n, k) => n + k.sec, 0) - 0.05 : Infinity;
  const shown = phase === 'work' ? Math.min(time, holdAt) : time;
  const beat = keyAt(animation, shown);
  const key = animation.keys[beat.index];

  useEffect(() => {
    fx.say(`${ex.name}. ${item.note ?? ex.cues[0]}`);
    return fx.hush;
  }, []);

  useEffect(() => {
    if (phase !== 'work' && time >= waitFor) {
      setPhase('work');
      setTime(0);
      fx.buzz();
      fx.say('Go');
    } else if (phase === 'work' && time >= workFor) {
      fx.buzz();
      if (unit + 1 >= units) return onDone();
      setUnit(unit + 1);
      setPhase('rest');
      setTime(0);
      fx.say((unit + 1) % sides === 1 ? 'Switch sides' : `Rest. ${ex.cues[(unit + 1) % 3]}`);
    }
  }, [time]);

  useEffect(() => {
    if (phase === 'work' && !paused) fx.tick();
  }, [phase, beat.index, beat.count]);
  useEffect(() => {
    if (phase === 'work' && !paused && !item.holdSec) fx.say(key.label);
  }, [phase, beat.index]);

  const big =
    phase === 'ready' ? `Get ready ${Math.ceil(waitFor - time)}`
    : phase === 'rest' ? `${switching ? 'Switch sides' : 'Rest'} ${Math.max(0, Math.ceil(waitFor - time))}`
    : item.holdSec ? clockText(Math.max(0, Math.ceil(workFor - time)))
    : `${Math.min(item.reps!, Math.floor(time / rep) + 1)} / ${item.reps}`;

  return (
    <Screen title={ex.name} bare>
      <Panel title={ex.name} right={label}>
        <Row wrap>
          <Chip label="Side" selected={view === 'side'} onPress={() => setView('side')} />
          <Chip label={base.view2 === 'front' ? 'Front' : 'Top'} selected={view === base.view2} onPress={() => setView(base.view2)} />
          {!item.holdSec && <Chip label="0.5x" selected={slow} onPress={() => setSlow(!slow)} />}
          <Chip label="Mistake" selected={wrong} onPress={() => setWrong(!wrong)} />
        </Row>
        <Figure
          animation={animation} time={shown} view={view} wrong={wrong} accent={accent}
          suit={loot.find((l) => l.id === settings.skin)?.color} aura={loot.find((l) => l.id === settings.aura)?.color}
        />
        {wrong && <Body tone="danger">Avoid: {ex.commonMistakes[0]}.</Body>}
        <Text style={{ color: colors.text, fontSize: 44, fontWeight: '800', textAlign: 'center' }}>{big}</Text>
        <Text style={{ color: accent, fontFamily: 'monospace', fontSize: 16, textAlign: 'center' }}>
          {phase !== 'work' ? `Next: set ${Math.floor(unit / sides) + 1} of ${item.sets}`
            : item.holdSec ? `Set ${Math.floor(unit / sides) + 1} of ${item.sets} · breathe slowly`
            : `${key.label} ${beat.count} · ${key.breath === 'in' ? 'breathe in' : key.breath === 'out' ? 'breathe out' : 'keep breathing'}`}
        </Text>
        {!item.holdSec && <Small>Tempo: {tempoText(base)}</Small>}
        <Row>
          <View style={{ flex: 1 }}>
            <Button label={paused ? 'Resume' : 'Pause'} kind="secondary" onPress={() => setPaused(!paused)} />
          </View>
          <View style={{ flex: 1 }}>
            {phase === 'work' ? (
              <Button label="Done" onPress={() => setTime(workFor)} />
            ) : (
              <Button label="Skip wait" onPress={() => setTime(waitFor)} />
            )}
          </View>
        </Row>
        {formRules[ex.id] && (
          <Button label="Camera form check" kind="secondary" onPress={() => { setPaused(true); router.push(`/form?id=${ex.id}`); }} />
        )}
        <Button label="It hurts, stop" kind="secondary" onPress={onHurt} />
      </Panel>
      <Panel>
        {item.note && <Body tone="warn">{item.note}</Body>}
        {ex.cues.map((c) => (
          <Body key={c}>• {c}</Body>
        ))}
        <ExerciseTags ex={ex} />
        <Small>{safety.painRule}</Small>
        <Back label="End session" onPress={onEnd} />
      </Panel>
    </Screen>
  );
}

const clockText = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} s`);

function Finished({ reward }: { reward: Rewards }) {
  const { player } = usePlayer();
  const say = useWords();
  const fx = useFeedback();
  useEffect(() => fx.chime(), []);
  return (
    <Screen title="Done" bare>
      <RewardPanel reward={reward} />
      <PointPicker />
      <Panel>
        <Body>
          {say(`Rank ${player.rank} · Level ${player.level} · `, '')}
          {player.streak.current}-day streak
        </Body>
        <Small>Some discomfort up to 3/10 is OK if it is gone within 24 hours. If it stays longer, tell the app before your next session.</Small>
        <Button label="Back to today" onPress={() => router.back()} />
      </Panel>
    </Screen>
  );
}
