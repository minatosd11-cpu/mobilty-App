import { useCallback, useState } from 'react';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Body, Button, Screen } from '../components/ui';
import safety from '../content/safety.json';
import { getProfile, type Profile } from '../db/db';

/** Home. The Daily Quest arrives in slice 3; for now it shows status and the pain log. */
export default function Home() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);

  useFocusEffect(
    useCallback(() => {
      getProfile(db).then(setProfile);
    }, [db]),
  );

  if (!profile) return null;
  if (profile.redFlags === 'blocked') return <Redirect href="/blocked" />;

  return (
    <Screen title="Status">
      <Body>Paths: {profile.targets.join(', ') || 'none'}</Body>
      <Body tone="muted">Started: {profile.startDate}</Body>
      {profile.screening === 'clearance-advised' && <Body tone="warn">{safety.clearanceAdvice}</Body>}
      <Body tone="muted">Daily quests and workouts arrive in the next update.</Body>
      <Body tone="muted">{safety.painRule}</Body>
      <Button label="Log pain" onPress={() => router.push('/pain-log')} />
      <Button label="Re-check warning signs" kind="secondary" onPress={() => router.push('/onboarding/red-flags')} />
    </Screen>
  );
}
