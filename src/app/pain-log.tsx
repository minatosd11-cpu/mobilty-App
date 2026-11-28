import { useCallback, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Body, Button, Chip, Screen, colors } from '../components/ui';
import safety from '../content/safety.json';
import { needsRedFlagCheck } from '../safety/rules';
import { addPainLog, listPainLogs, type PainEntry } from '../db/db';

const AREAS = ['Neck', 'Shoulders', 'Upper back', 'Lower back', 'Other'];
const SCORES = Array.from({ length: 11 }, (_, i) => i);

/** Pain log: 0–10 score, area, note. A score of 7+ shows the red-flag list. */
export default function PainLog() {
  const db = useSQLiteContext();
  const [score, setScore] = useState<number | null>(null);
  const [area, setArea] = useState(AREAS[0]);
  const [note, setNote] = useState('');
  const [history, setHistory] = useState<PainEntry[]>([]);
  const [showFlags, setShowFlags] = useState(false);

  const load = useCallback(() => {
    listPainLogs(db).then(setHistory);
  }, [db]);
  useFocusEffect(load);

  async function save() {
    if (score === null) return;
    const flags = needsRedFlagCheck(score);
    await addPainLog(db, score, area, note, flags);
    setShowFlags(flags);
    setScore(null);
    setNote('');
    load();
  }

  return (
    <Screen title="Pain log">
      <Body>How much pain right now? (0 = none, 10 = worst)</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {SCORES.map((s) => (
          <Chip key={s} label={String(s)} selected={score === s} onPress={() => setScore(s)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {AREAS.map((a) => (
          <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} />
        ))}
      </View>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Note (optional)"
        placeholderTextColor={colors.muted}
        style={{ color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: 6, padding: 10 }}
      />
      <Button label="Save" onPress={save} disabled={score === null} />

      {showFlags && (
        <>
          <Body tone="danger">That is a high score. Do you have any of these?</Body>
          {safety.redFlags.map((f) => (
            <Body key={f.id} tone="danger">
              • {f.text}
            </Body>
          ))}
          <Body tone="danger">If yes: {safety.redFlagStop}</Body>
          <Button label="I have one of these" onPress={() => router.push('/onboarding/red-flags')} />
        </>
      )}

      <Body tone="muted">Recent entries</Body>
      {history.map((h) => (
        <Body key={h.id}>
          {h.loggedAt.slice(0, 10)} · {h.score}/10 · {h.area}
          {h.note ? ` · ${h.note}` : ''}
        </Body>
      ))}
    </Screen>
  );
}
