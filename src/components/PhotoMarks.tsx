import { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import type { Marks } from '../db/db';
import { cva, pelvicTilt, shoulderAngle, type Point } from '../measure/measure';
import { Body, Button, Chip, Row, Small, useAccent } from './ui';

export type MarkId = keyof Marks;
const NAMES: Record<MarkId, string> = {
  ear: 'Ear (front of the ear hole)',
  c7: 'C7 (the big bone at the base of the neck)',
  shoulder: 'Tip of the shoulder',
  asis: 'Front hip bone',
  psis: 'Back hip bone (the dimple)',
};
const SHORT: Record<MarkId, string> = { ear: 'Ear', c7: 'C7', shoulder: 'Shoulder', asis: 'Front hip', psis: 'Back hip' };
/** A rough standing figure facing right, as a share of the picture. Used until points are found or moved. */
const START: Marks = {
  ear: { x: 0.52, y: 0.14 }, c7: { x: 0.45, y: 0.21 }, shoulder: { x: 0.5, y: 0.26 }, asis: { x: 0.55, y: 0.5 }, psis: { x: 0.43, y: 0.48 },
};

export function anglesFrom(m: Marks, ratio: number) {
  // Marks are shares of width and height; the angle needs real proportions.
  const px = (p: Point) => ({ x: p.x, y: p.y * ratio });
  const facing = m.ear.x >= m.c7.x ? 1 : -1;
  return {
    cva: cva(px(m.ear), px(m.c7)),
    'shoulder-angle': shoulderAngle(px(m.c7), px(m.shoulder), facing),
    'pelvic-tilt': pelvicTilt(px(m.asis), px(m.psis)),
  };
}

/** Drag the points onto the photo. The chosen point moves with your finger from wherever you touch. */
export function PhotoMarks({ uri, ratio, initial, ids, found, onSave }: {
  uri: string;
  ratio: number; // height / width
  initial: Marks | null;
  ids: MarkId[];
  found: string | null; // message from automatic detection
  onSave: (m: Marks) => void;
}) {
  const accent = useAccent();
  const [marks, setMarks] = useState<Marks>(initial ?? START);
  const [active, setActive] = useState<MarkId>(ids[0]);
  const [w, setW] = useState(300);
  const [zoom, setZoom] = useState(1);
  const h = w * ratio;
  const live = useRef({ marks, active, w, h, zoom, from: marks[active] });
  live.current = { ...live.current, marks, active, w, h, zoom };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => void (live.current.from = live.current.marks[live.current.active]),
        onPanResponderMove: (_, g) => {
          const l = live.current;
          const clamp = (n: number) => Math.min(1, Math.max(0, n));
          setMarks({ ...l.marks, [l.active]: { x: clamp(l.from.x + g.dx / (l.w * l.zoom)), y: clamp(l.from.y + g.dy / (l.h * l.zoom)) } });
        },
      }),
    [],
  );

  // Zoomed in, the picture is centred on the chosen point as it was when it was chosen.
  const [center, setCenter] = useState(marks[ids[0]]);
  const shift = (c: number, size: number) => (zoom === 1 ? 0 : Math.min(0, Math.max(size - size * zoom, size / 2 - c * size * zoom)));
  const at = (p: Point) => ({ x: p.x * w * zoom + shift(center.x, w), y: p.y * h * zoom + shift(center.y, h) });
  const angles = anglesFrom(marks, ratio);
  const line = (a: MarkId, b: MarkId) => ids.includes(a) && ids.includes(b) && (
    <Line x1={at(marks[a]).x} y1={at(marks[a]).y} x2={at(marks[b]).x} y2={at(marks[b]).y} stroke={accent} strokeWidth={2} />
  );

  return (
    <>
      {found && <Small>{found}</Small>}
      <Row wrap>
        {ids.map((id) => (
          <Chip key={id} label={SHORT[id]} selected={active === id} onPress={() => { setActive(id); setCenter(marks[id]); }} />
        ))}
        <Chip label={zoom === 1 ? 'Zoom in' : 'Zoom out'} selected={zoom > 1} onPress={() => { setCenter(marks[active]); setZoom(zoom === 1 ? 2.5 : 1); }} />
      </Row>
      <Body>Drag to place: {NAMES[active]}</Body>
      <View {...pan.panHandlers} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[styles.box, { height: h }]} testID="marks">
        <Image source={{ uri }} style={{ position: 'absolute', left: shift(center.x, w), top: shift(center.y, h), width: w * zoom, height: h * zoom }} resizeMode="stretch" />
        <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
          {line('ear', 'c7')}
          {line('c7', 'shoulder')}
          {line('asis', 'psis')}
          {ids.map((id) => (
            <Circle key={id} cx={at(marks[id]).x} cy={at(marks[id]).y} r={active === id ? 11 : 7} fill={active === id ? `${accent}55` : 'none'} stroke={active === id ? '#fff' : accent} strokeWidth={2} />
          ))}
        </Svg>
      </View>
      {ids.includes('ear') && <Body>Neck angle: {angles.cva}°</Body>}
      {ids.includes('shoulder') && <Body>Forward shoulder angle: {angles['shoulder-angle']}°</Body>}
      {ids.includes('asis') && <Body>Pelvic tilt (estimate): {angles['pelvic-tilt']}°</Body>}
      <Button label="Save these points" onPress={() => onSave(marks)} />
    </>
  );
}

const styles = StyleSheet.create({ box: { width: '100%', overflow: 'hidden', borderRadius: 4, backgroundColor: '#000' } });
