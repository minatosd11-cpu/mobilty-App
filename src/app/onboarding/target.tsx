import { useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Body, Button, Chip, Screen, Small } from '../../components/ui';
import { content } from '../../content';
import { setTargets, type Target } from '../../db/db';
import { usePlayer } from '../../state/player';

/** Screen 4, and "change targets" in Settings: pick one or more programs. */
export default function PickTarget() {
  const db = useSQLiteContext();
  const { profile, refresh } = usePlayer();
  const [picked, setPicked] = useState<Target[]>(profile.targets);

  function toggle(id: Target) {
    setPicked(picked.includes(id) ? picked.filter((t) => t !== id) : [...picked, id]);
  }

  async function next() {
    await setTargets(db, picked);
    await refresh();
    if (profile.onboardedAt) return router.back();
    router.push('/onboarding/photo');
  }

  return (
    <Screen title="Choose your path">
      <Body>What do you want to work on? Pick one or more.</Body>
      {content.programs.map((p) => (
        <Chip key={p.id} label={p.name} selected={picked.includes(p.id as Target)} onPress={() => toggle(p.id as Target)} />
      ))}
      <Small>One or two paths work best. With more, each one gets less time.</Small>
      {picked.includes('low-back') && (
        <Small>For low back pain, progress means less pain and easier daily life, not posture angles.</Small>
      )}
      <Button label={profile.onboardedAt ? 'Save' : 'Next'} onPress={next} disabled={picked.length === 0} />
    </Screen>
  );
}
