import { useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Body, Button, Screen, YesNo } from '../../components/ui';
import safety from '../../content/safety.json';
import { redFlagResult } from '../../safety/rules';
import { setRedFlags } from '../../db/db';
import { usePlayer } from '../../state/player';

/** Screen 3: red flags. Any "yes" blocks training. Also reachable from home to re-check. */
export default function RedFlags() {
  const db = useSQLiteContext();
  const { profile, refresh } = usePlayer();
  const [answers, setAnswers] = useState<Record<string, boolean>>(
    Object.fromEntries(safety.redFlags.map((f) => [f.id, false])),
  );
  const result = redFlagResult(answers);

  async function next() {
    await setRedFlags(db, result);
    await refresh();
    if (result === 'blocked') return router.replace('/blocked');
    if (profile.onboardedAt) return router.dismissTo('/home');
    router.replace('/onboarding/target');
  }

  return (
    <Screen title="Warning signs">
      <Body>Do you have any of these right now?</Body>
      {safety.redFlags.map((f) => (
        <YesNo key={f.id} text={f.text} value={answers[f.id]} onChange={(v) => setAnswers({ ...answers, [f.id]: v })} />
      ))}
      {result === 'blocked' && <Body tone="danger">{safety.redFlagStop}</Body>}
      <Button label="Next" onPress={next} />
    </Screen>
  );
}
