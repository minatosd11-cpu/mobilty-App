import { useState } from 'react';
import { TextInput } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Back, Body, Button, Chip, PainPicker, RedFlagList, Row, Screen, Small, colors } from '../components/ui';
import safety from '../content/safety.json';
import { addPainLog } from '../db/db';
import { localDate, niceDate } from '../game/dates';
import { needsRedFlagCheck } from '../safety/rules';
import { usePlayer } from '../state/player';

const AREAS = ['Neck', 'Shoulders', 'Upper back', 'Lower back', 'Other'];

/** Pain log: 0–10 score, area, note. A score of 7+ shows the red-flag list. */
export default function PainLog() {
  const db = useSQLiteContext();
  const { pain, refresh } = usePlayer();
  const [score, setScore] = useState<number | null>(null);
  const [area, setArea] = useState(AREAS[0]);
  const [note, setNote] = useState('');
  const [showFlags, setShowFlags] = useState(false);

  async function save() {
    if (score === null) return;
    const flags = needsRedFlagCheck(score);
    await addPainLog(db, score, area, note, flags);
    await refresh();
    setShowFlags(flags);
    setScore(null);
    setNote('');
  }

  return (
    <Screen title="Pain log">
      <Back onPress={() => router.back()} />
      <Body>How much pain right now? (0 = none, 10 = worst)</Body>
      <PainPicker value={score} onChange={setScore} />
      <Row wrap>
        {AREAS.map((a) => (
          <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} />
        ))}
      </Row>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Note (optional)"
        placeholderTextColor={colors.muted}
        style={{ color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: 4, padding: 10 }}
      />
      <Button label="Save" onPress={save} disabled={score === null} />
      {showFlags && <RedFlagList onYes={() => router.push('/onboarding/red-flags')} />}
      <Small>{safety.painRule}</Small>
      <Body tone="muted">Recent entries</Body>
      {pain.length === 0 && <Small>Nothing logged yet.</Small>}
      {pain.slice(0, 30).map((h) => (
        <Body key={h.id}>
          {niceDate(localDate(new Date(h.loggedAt)))} · {h.score}/10 · {h.area}
          {h.note ? ` · ${h.note}` : ''}
        </Body>
      ))}
    </Screen>
  );
}
