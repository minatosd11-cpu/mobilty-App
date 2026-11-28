import { useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Body, Button, Chip, Screen } from '../../components/ui';
import { setTargets, type Target } from '../../db/db';

const OPTIONS: { id: Target; label: string }[] = [
  { id: 'rounded-shoulders', label: 'Rounded shoulders' },
  { id: 'forward-head', label: 'Forward head' },
];

/** Screen 4: pick one or both MVP programs. */
export default function PickTarget() {
  const db = useSQLiteContext();
  const [picked, setPicked] = useState<Target[]>([]);

  function toggle(id: Target) {
    setPicked(picked.includes(id) ? picked.filter((t) => t !== id) : [...picked, id]);
  }

  async function next() {
    await setTargets(db, picked);
    router.push('/onboarding/photo');
  }

  return (
    <Screen title="Choose your path">
      <Body>What do you want to work on? Pick one or both.</Body>
      {OPTIONS.map((o) => (
        <Chip key={o.id} label={o.label} selected={picked.includes(o.id)} onPress={() => toggle(o.id)} />
      ))}
      <Button label="Next" onPress={next} disabled={picked.length === 0} />
    </Screen>
  );
}
