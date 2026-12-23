import { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Back, Body, Button, Chip, Row, Screen, Small, useAccent, useWords } from '../components/ui';
import { deletePhoto } from '../db/db';
import { niceDate } from '../game/dates';
import { usePlayer } from '../state/player';
import { photoUri, removePhoto } from '../system/photo-store';

/** Before/after slider: first photo on the left, the chosen later one on the right. */
export default function Compare() {
  const db = useSQLiteContext();
  const { photos, refresh } = usePlayer();
  const accent = useAccent();
  const say = useWords();
  const views = (['side', 'back'] as const).filter((v) => photos.some((p) => p.view === v));
  const [view, setView] = useState(views.find((v) => photos.filter((p) => p.view === v).length > 1) ?? views[0]);
  const mine = photos.filter((p) => p.view === view);
  const [picked, setPicked] = useState<number | null>(null);
  const after = mine.find((p) => p.id === picked) ?? mine.at(-1);
  const [w, setW] = useState(300);
  const [cut, setCut] = useState(0.5);
  const width = useRef(w);
  width.current = w;
  const start = useRef(0.5);
  const now = useRef(cut);
  now.current = cut;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => void (start.current = now.current),
        onPanResponderMove: (_, g) => setCut(Math.min(1, Math.max(0, start.current + g.dx / width.current))),
      }),
    [],
  );

  if (!after)
    return (
      <Screen title="Before and after">
        <Back onPress={() => router.back()} />
        <Body>No photos yet.</Body>
      </Screen>
    );
  const h = w * 1.5;

  return (
    <Screen title={say('Status Comparison', 'Before and after')}>
      <Back onPress={() => router.back()} />
      <Row>
        {views.map((v) => (
          <Chip key={v} label={v === 'side' ? 'Side' : 'Back'} selected={view === v} onPress={() => { setView(v); setPicked(null); }} />
        ))}
      </Row>
      <View {...pan.panHandlers} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[styles.box, { height: h }]}>
        <Image source={{ uri: photoUri(after.uri) }} style={{ width: w, height: h }} resizeMode="cover" />
        <View style={[styles.left, { width: w * cut }]}>
          <Image source={{ uri: photoUri(mine[0].uri) }} style={{ width: w, height: h }} resizeMode="cover" />
        </View>
        <View style={[styles.bar, { left: w * cut - 2, backgroundColor: accent }]} />
        <View style={[styles.knob, { left: w * cut - 18, borderColor: accent }]} />
      </View>
      <Body>
        {niceDate(mine[0].date)} ‹ drag › {niceDate(after.date)}
      </Body>
      <Row wrap>
        {mine.map((p) => (
          <Chip key={p.id} label={niceDate(p.date)} selected={p.id === after.id} onPress={() => setPicked(p.id)} />
        ))}
      </Row>
      <Small>Light, clothes and how you stand change a photo a lot. Your measurements tell more.</Small>
      <Button
        label={`Delete the photo from ${niceDate(after.date)}`}
        kind="secondary"
        onPress={async () => {
          removePhoto(after.uri);
          await deletePhoto(db, after.id);
          setPicked(null);
          await refresh();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', overflow: 'hidden', borderRadius: 4, backgroundColor: '#000' },
  left: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  bar: { position: 'absolute', top: 0, bottom: 0, width: 4 },
  knob: { position: 'absolute', top: '46%', width: 36, height: 36, borderRadius: 18, borderWidth: 3, backgroundColor: '#05070dcc' },
});
