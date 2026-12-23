import { useEffect, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { PhotoCapture } from '../components/PhotoCapture';
import { PhotoMarks, anglesFrom, type MarkId } from '../components/PhotoMarks';
import { Back, Body, Button, Chip, Panel, Row, Screen, Small, colors, useAccent, useWords } from '../components/ui';
import { metrics, testMetrics } from '../content';
import { addXp, saveMeasurement, setPhotoMarks, type Marks, type Photo } from '../db/db';
import { XP } from '../game/rules';
import { bossResult, withUnit, type Metric } from '../measure/measure';
import { usePlayer } from '../state/player';
import { useFeedback } from '../system/feedback';
import { imageRatio } from '../system/image-ratio';
import { photoUri } from '../system/photo-store';
import { useDetectedMarks } from '../pose/useDetectedMarks';

/** Baseline, 14-day re-tests and boss battles. Nothing is saved until the end, so stopping half way is safe. */
export default function Retest() {
  const db = useSQLiteContext();
  const { profile, player, measurements, refresh } = usePlayer();
  const say = useWords();
  const fx = useFeedback();
  const list = useMemo(() => testMetrics(profile.targets), [profile.targets]);
  const photoIds = list.filter((m) => m.input === 'photo').map((m) => m.id);
  // All photo angles come from one photo, so they are one step.
  const steps = useMemo(() => [...(photoIds.length ? ['photo'] : []), ...list.filter((m) => m.input !== 'photo').map((m) => m.id)], [list]);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ rows: ReturnType<typeof bossResult>; boss: boolean; first: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  async function next(more: Record<string, number>) {
    const all = { ...values, ...more };
    setValues(all);
    if (step + 1 < steps.length) return setStep(step + 1);
    if (saving) return;
    setSaving(true);
    const entries = Object.entries(all);
    if (entries.length === 0) return router.back();
    const due = player.retest;
    const first = measurements.length === 0;
    for (const [id, value] of entries) await saveMeasurement(db, id, value);
    if (due) await addXp(db, XP.boss, due.boss && !first ? 'boss' : 're-test');
    const now = [
      ...measurements.filter((m) => m.date !== player.today || !(m.metric in all)),
      ...entries.map(([metric, value]) => ({ metric, value, date: player.today })),
    ];
    await refresh();
    fx.chime();
    setResult({ rows: bossResult(metrics, now, player.today), boss: !!due?.boss && !first, first });
  }

  if (result) {
    const { rows, defeated } = result.rows;
    return (
      <Screen title={result.boss ? say(defeated ? 'Boss defeated' : 'The boss retreats', 'Results') : 'Results saved'}>
        {result.first && <Body>This is your starting point. Later results are compared to it.</Body>}
        {rows.map((r) => (
          <View key={r.metric.id}>
            <Body bold>{r.metric.name}</Body>
            <Body tone={r.verdict === 'clear' || r.verdict === 'small' ? 'good' : undefined}>
              {r.before} → {withUnit(r.now, r.metric.unit)} · {{ clear: 'clear improvement', small: 'small improvement', same: 'no real change', down: 'not as good as last time' }[r.verdict]}
            </Body>
          </View>
        ))}
        {result.boss && !defeated && rows.length > 0 && (
          <Body>No penalty and nothing lost. Many people see change in 4–8 weeks, and results move up and down a little.</Body>
        )}
        <Small>Changes smaller than the measuring error are shown as no real change.</Small>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  const id = steps[step];
  const head = `${step + 1} / ${steps.length}`;
  if (id === 'photo') return <PhotoStep head={head} ids={photoIds} onDone={next} />;
  const m = list.find((x) => x.id === id)!;
  return (
    <Screen title={m.name} bare>
      <Back onPress={() => router.back()} />
      <Panel title={m.name} right={head}>
        {m.how.map((h) => (
          <Body key={h}>• {h}</Body>
        ))}
        <ValueInput key={m.id} m={m} onSave={(v) => next({ [m.id]: v })} />
        <Button label="Skip this one" kind="secondary" onPress={() => next({})} />
        <Small>{m.note}</Small>
      </Panel>
    </Screen>
  );
}

function ValueInput({ m, onSave }: { m: Metric; onSave: (v: number) => void }) {
  const [text, setText] = useState('');
  const [scores, setScores] = useState<(number | null)[]>((m.items ?? []).map(() => null));
  const [from, setFrom] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const accent = useAccent();
  useEffect(() => {
    if (from === null) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [from]);

  if (m.input === 'score') {
    const scale = m.unit === '/100' ? 100 : 10;
    const full = scores.every((s) => s !== null);
    return (
      <>
        {m.items!.map((label, i) => (
          <View key={label} style={{ gap: 6 }}>
            <Body>{label}</Body>
            <Row wrap>
              {Array.from({ length: m.itemMax! + 1 }, (_, n) => (
                <Chip key={n} label={String(n)} selected={scores[i] === n} onPress={() => setScores(scores.map((s, j) => (j === i ? n : s)))} />
              ))}
            </Row>
          </View>
        ))}
        <Button label="Save" disabled={!full} onPress={() => onSave(Math.round((scores.reduce<number>((a, b) => a + b!, 0) / (scores.length * m.itemMax!)) * scale))} />
      </>
    );
  }

  const value = Number(text.replace(',', '.'));
  const running = from !== null;
  return (
    <>
      {m.input === 'timer' && (
        <>
          <Text style={{ color: accent, fontSize: 48, fontWeight: '800', textAlign: 'center' }}>{running ? Math.max(0, Math.floor((now - from) / 1000)) : text || 0} s</Text>
          <Button
            label={running ? 'Stop' : 'Start timer'}
            onPress={() => {
              if (running) setText(String(Math.round((Date.now() - from) / 1000)));
              else setNow(Date.now());
              setFrom(running ? null : Date.now());
            }}
          />
        </>
      )}
      <TextInput
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        placeholder={`Result in ${m.unit}`}
        placeholderTextColor={colors.muted}
        accessibilityLabel={`${m.name} result`}
        style={{ color: colors.text, borderColor: accent, borderWidth: 1, borderRadius: 4, padding: 12, fontSize: 20 }}
      />
      <Button label="Save" kind={m.input === 'timer' ? 'secondary' : 'primary'} disabled={running || text === '' || !(value >= 0 && value <= 600)} onPress={() => onSave(value)} />
    </>
  );
}

function PhotoStep({ head, ids, onDone }: { head: string; ids: string[]; onDone: (v: Record<string, number>) => void }) {
  const db = useSQLiteContext();
  const { photos, player } = usePlayer();
  const [camera, setCamera] = useState(false);
  const today = photos.findLast((p) => p.view === 'side' && p.date === player.today);
  if (camera) return <PhotoCapture view="side" onClose={() => setCamera(false)} />;

  const marks: MarkId[] = [
    ...(ids.includes('cva') || ids.includes('shoulder-angle') ? (['ear', 'c7'] as const) : []),
    ...(ids.includes('shoulder-angle') ? (['shoulder'] as const) : []),
    ...(ids.includes('pelvic-tilt') ? (['asis', 'psis'] as const) : []),
  ];
  return (
    <Screen title="Side photo" bare>
      <Back onPress={() => router.back()} />
      <Panel title="Side photo" right={head}>
        {today ? (
          <Measure
            key={today.id}
            photo={today}
            marks={marks}
            onSave={async (m, ratio) => {
              await setPhotoMarks(db, today.id, m);
              const a = anglesFrom(m, ratio);
              onDone(Object.fromEntries(ids.map((id) => [id, a[id as keyof typeof a]])));
            }}
          />
        ) : (
          <Body>Take a side photo, standing relaxed. Do not stand straighter than normal, or you cannot see real change later.</Body>
        )}
        <Button label={today ? 'Take a new photo' : 'Take the side photo'} kind={today ? 'secondary' : 'primary'} onPress={() => setCamera(true)} />
        <Button label="Skip this one" kind="secondary" onPress={() => onDone({})} />
        <Small>Photo angles move by a few degrees between tries. Same place, same light and same clothes help.</Small>
      </Panel>
    </Screen>
  );
}

function Measure({ photo, marks, onSave }: { photo: Photo; marks: MarkId[]; onSave: (m: Marks, ratio: number) => void }) {
  const uri = photoUri(photo.uri);
  const [ratio, setRatio] = useState<number | null>(null);
  const auto = useDetectedMarks(photo.marks ? null : uri);
  useEffect(() => {
    imageRatio(uri).then(setRatio);
  }, [uri]);

  if (ratio === null || auto.state === 'busy')
    return (
      <>
        <Body>Looking for your ear, shoulder and hip…</Body>
        {auto.view}
      </>
    );
  return (
    <PhotoMarks
      uri={uri}
      ratio={ratio}
      ids={marks}
      initial={photo.marks ?? auto.marks}
      found={auto.marks ? 'Points were found automatically. C7 and the hip bones are guesses, so check each one.' : 'Place each point by hand. Zoom in to be exact.'}
      onSave={(m) => onSave(m, ratio)}
    />
  );
}
