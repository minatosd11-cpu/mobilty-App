import { useState } from 'react';
import { Image } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Body, Button, Screen } from '../../components/ui';
import { addPhoto, finishOnboarding } from '../../db/db';

type View = 'side' | 'back';

/** Screen 5: Day 0 photos. Saved in the app's own storage on this phone only. Skippable. */
export default function DayZeroPhoto() {
  const db = useSQLiteContext();
  const [taken, setTaken] = useState<Partial<Record<View, string>>>({});
  const [error, setError] = useState('');

  async function take(view: View) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return setError('Camera permission is needed to take the photo.');
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (result.canceled) return;
    const dir = new Directory(Paths.document, 'photos');
    dir.create({ idempotent: true });
    const dest = new File(dir, `day0-${view}-${Date.now()}.jpg`);
    await new File(result.assets[0].uri).copy(dest);
    await addPhoto(db, view, dest.uri);
    setTaken({ ...taken, [view]: dest.uri });
  }

  async function finish() {
    await finishOnboarding(db);
    router.dismissAll();
    router.replace('/home');
  }

  return (
    <Screen title="Day 0 status">
      <Body>
        Take a side photo and a back photo, standing relaxed in fitted clothes. Later photos are compared to these.
      </Body>
      <Body tone="muted">Photos stay on this phone. ALIGN never uploads them.</Body>
      {(['side', 'back'] as const).map((v) =>
        taken[v] ? (
          <Image key={v} source={{ uri: taken[v] }} style={{ width: 120, height: 160, borderRadius: 6 }} />
        ) : (
          <Button key={v} label={`Take ${v} photo`} kind="secondary" onPress={() => take(v)} />
        ),
      )}
      {error !== '' && <Body tone="warn">{error}</Body>}
      <Button label={taken.side || taken.back ? 'Finish' : 'Skip for now'} onPress={finish} />
    </Screen>
  );
}
