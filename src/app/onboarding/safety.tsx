import { useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Body, Button, Screen, YesNo } from '../../components/ui';
import safety from '../../content/safety.json';
import { screeningResult } from '../../safety/rules';
import { setScreening } from '../../db/db';

/** Screen 2: PAR-Q style check. A "yes" advises clearance but does not block. */
export default function SafetyCheck() {
  const db = useSQLiteContext();
  const [answers, setAnswers] = useState<Record<string, boolean>>(
    Object.fromEntries(safety.screeningQuestions.map((q) => [q.id, false])),
  );
  const result = screeningResult(answers);

  async function next() {
    await setScreening(db, result);
    router.push('/onboarding/red-flags');
  }

  return (
    <Screen title="Status check">
      {safety.screeningQuestions.map((q) => (
        <YesNo key={q.id} text={q.text} value={answers[q.id]} onChange={(v) => setAnswers({ ...answers, [q.id]: v })} />
      ))}
      {result === 'clearance-advised' && <Body tone="warn">{safety.clearanceAdvice}</Body>}
      <Button label="Next" onPress={next} />
    </Screen>
  );
}
