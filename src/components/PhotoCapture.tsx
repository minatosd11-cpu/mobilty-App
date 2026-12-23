import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useSQLiteContext } from 'expo-sqlite';
import Svg, { Line, Path } from 'react-native-svg';
import { addPhoto } from '../db/db';
import { usePlayer } from '../state/player';
import { useFeedback } from '../system/feedback';
import { keepPhoto } from '../system/photo-store';
import { Back, Body, Button, Row, Screen, Small, useAccent } from './ui';

const SIDE = 'M50 14c6 0 9 5 9 11s-3 10-6 11c1 3 4 5 5 10 2 8 1 18-1 26-1 5 1 10 1 17 0 14-3 26-4 38l-1 20h8v5H46l-1-24c-1-14-3-26-2-39 0-7 1-12 0-18-2-9-2-19 1-26 2-4 4-6 4-9-4-2-6-6-6-11 0-6 3-11 8-11z';
const BACK = 'M50 14c6 0 9 5 9 11 0 5-2 9-5 11v4c4 3 12 3 14 8 3 9 4 24 6 36l-4 1c-3-8-5-16-7-24-1 9-1 16 1 24 2 16 0 38-1 62h-9l-4-52-4 52h-9c-1-24-3-46-1-62 2-8 2-15 1-24-2 8-4 16-7 24l-4-1c2-12 3-27 6-36 2-5 10-5 14-8v-4c-3-2-5-6-5-11 0-6 3-11 9-11z';

/** Camera with a body outline and a self-timer, so photos can be compared. Or pick one from the phone. */
export function PhotoCapture({ view, onClose }: { view: 'side' | 'back'; onClose: (saved: boolean) => void }) {
  const db = useSQLiteContext();
  const accent = useAccent();
  const fx = useFeedback();
  const { refresh } = usePlayer();
  const [permission, ask] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [ready, setReady] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function keep(uri: string) {
    try {
      await addPhoto(db, view, await keepPhoto(uri, `${view}-${Date.now()}.jpg`));
      await refresh();
      onClose(true);
    } catch {
      setError('The photo could not be saved. Please try again.');
    }
  }

  async function shoot() {
    try {
      const shot = await camera.current?.takePictureAsync({ quality: 0.7 });
      if (shot) await keep(shot.uri);
    } catch {
      setError('The camera could not take the photo. Please try again.');
    }
  }

  useEffect(() => {
    if (left === null) return;
    if (left === 0) {
      setLeft(null);
      shoot();
      return;
    }
    if (left <= 3) fx.say(String(left));
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  async function pick() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled) await keep(r.assets[0].uri);
  }

  return (
    <Screen title={view === 'side' ? 'Side photo' : 'Back photo'}>
      <Back onPress={() => onClose(false)} />
      <Small>
        Put the phone at chest height, about 2.5 metres away. Stand inside the outline, relaxed
        {view === 'side' ? ', and turn sideways to the camera.' : ', with your back to the camera.'}
      </Small>
      {permission?.granted ? (
        <View style={styles.box}>
          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} mirror={false} onCameraReady={() => setReady(true)} />
          <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 160" pointerEvents="none">
            <Path d={view === 'side' ? SIDE : BACK} fill="none" stroke={accent} strokeWidth={0.8} strokeDasharray="2 1.5" />
            <Line x1={50} x2={50} y1={4} y2={156} stroke={accent} strokeWidth={0.3} opacity={0.6} />
          </Svg>
          {left !== null && <Text style={styles.count}>{left}</Text>}
        </View>
      ) : (
        <Button label="Allow the camera" onPress={async () => { if (!(await ask()).granted) setError('No camera access. You can pick a photo instead.'); }} />
      )}
      {permission?.granted && (
        <>
          <Button label={left === null ? 'Start 10-second timer' : 'Stop timer'} disabled={!ready} onPress={() => setLeft(left === null ? 10 : null)} />
          <Row>
            <View style={{ flex: 1 }}>
              <Button label="Take now" kind="secondary" disabled={!ready} onPress={shoot} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Flip camera" kind="secondary" onPress={() => setFacing(facing === 'front' ? 'back' : 'front')} />
            </View>
          </Row>
        </>
      )}
      <Button label="Pick a photo from this device" kind="secondary" onPress={pick} />
      {error !== '' && <Body tone="warn">{error}</Body>}
      <Small>Photos stay on this phone. ALIGN never uploads them.</Small>
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 100 / 160, maxHeight: 520, alignSelf: 'center', overflow: 'hidden', borderRadius: 4, backgroundColor: '#000' },
  count: { position: 'absolute', alignSelf: 'center', top: '35%', fontSize: 96, fontWeight: '900', color: '#fff' },
});
