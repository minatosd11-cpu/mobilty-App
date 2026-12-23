import { useState } from 'react';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { PhotoCapture } from '../../components/PhotoCapture';
import { Body, Button, Screen, Small } from '../../components/ui';
import { finishOnboarding } from '../../db/db';
import { usePlayer } from '../../state/player';
import { askForReminders } from '../../system/reminders';

/** Screen 5: Day 0 photos. Saved in the app's own storage on this phone only. Skippable. */
export default function DayZeroPhoto() {
  const db = useSQLiteContext();
  const { photos, refresh } = usePlayer();
  const [view, setView] = useState<'side' | 'back' | null>(null);

  async function finish() {
    await finishOnboarding(db);
    await askForReminders();
    await refresh();
    router.dismissAll();
    router.replace('/home');
  }

  if (view) return <PhotoCapture view={view} onClose={() => setView(null)} />;

  return (
    <Screen title="Day 0 status">
      <Body>
        Take a side photo and a back photo, standing relaxed in fitted clothes. Later photos are compared to these.
      </Body>
      <Small>Photos stay on this phone. ALIGN never uploads them.</Small>
      {(['side', 'back'] as const).map((v) => (
        <Button
          key={v}
          label={photos.some((p) => p.view === v) ? `✓ ${v} photo saved` : `Take ${v} photo`}
          kind="secondary"
          onPress={() => setView(v)}
        />
      ))}
      <Button label={photos.length ? 'Finish' : 'Skip for now'} onPress={finish} />
    </Screen>
  );
}
