import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { withUnit } from '../measure/measure';
import { Back, Body, Small, colors, useAccent } from './ui';

export type ChartPoint = { day: number; value: number; label: string };
const H = 170;
const M = { left: 34, right: 14, top: 12, bottom: 24 };

/** One metric over the 90 days. The green area is the target range. Touch a point to read it. */
export function LineChart({ points, unit, band, range }: { points: ChartPoint[]; unit: string; band: [number, number] | null; range?: [number, number] }) {
  const accent = useAccent();
  const [w, setW] = useState(320);
  const [picked, setPicked] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  if (points.length === 0) return <Small>No measurements yet.</Small>;

  const values = [...points.map((p) => p.value), ...(range ?? band ?? [])];
  const pad = (Math.max(...values) - Math.min(...values) || 2) * 0.12;
  const lo = range ? range[0] : Math.min(...values) < 0 ? Math.min(...values) - pad : Math.max(0, Math.min(...values) - pad), hi = range ? range[1] : Math.max(...values) + pad;
  const lastDay = Math.max(90, ...points.map((p) => p.day));
  const x = (d: number) => M.left + ((d - 1) / (lastDay - 1)) * (w - M.left - M.right);
  const y = (v: number) => M.top + (1 - (v - lo) / (hi - lo)) * (H - M.top - M.bottom);
  const ticks = [lo, (lo + hi) / 2, hi];
  const shown = points[picked ?? points.length - 1];

  return (
    <View style={{ gap: 6 }}>
      <Body>
        {shown.label}: {withUnit(shown.value, unit)}
      </Body>
      <Pressable
        onLayout={(e) => setW(e.nativeEvent.layout.width || 320)}
        onPress={(e) => {
          const at = e.nativeEvent.locationX;
          setPicked(points.reduce((best, p, i) => (Math.abs(x(p.day) - at) < Math.abs(x(points[best].day) - at) ? i : best), 0));
        }}
        accessibilityLabel={`Chart with ${points.length} measurements, latest ${withUnit(points.at(-1)!.value, unit)}`}
      >
        <View pointerEvents="none">
          <Svg width={w} height={H}>
            {band && <Rect x={M.left} width={w - M.left - M.right} y={y(Math.min(band[1], hi))} height={y(Math.max(band[0], lo)) - y(Math.min(band[1], hi))} fill={colors.good} opacity={0.12} />}
            {ticks.map((t) => (
              <Line key={`l${t}`} x1={M.left} x2={w - M.right} y1={y(t)} y2={y(t)} stroke="#22314f" strokeWidth={1} />
            ))}
            {ticks.map((t) => (
              <SvgText key={t} x={M.left - 6} y={y(t) + 4} fill={colors.muted} fontSize={11} textAnchor="end">
                {Math.round(t)}
              </SvgText>
            ))}
            {[1, 28, 56, 90].map((d) => (
              <SvgText key={d} x={x(d)} y={H - 6} fill={colors.muted} fontSize={11} textAnchor="middle">
                {d === 1 ? 'Day 1' : d}
              </SvgText>
            ))}
            <Path d={points.map((p, i) => `${i ? 'L' : 'M'}${x(p.day)},${y(p.value)}`).join('')} stroke={accent} strokeWidth={2} fill="none" strokeLinejoin="round" />
            {points.map((p, i) => (
              <Circle key={i} cx={x(p.day)} cy={y(p.value)} r={p === shown ? 6 : points.length > 20 ? 2.5 : 4} fill={accent} stroke="#101c34" strokeWidth={2} />
            ))}
          </Svg>
        </View>
      </Pressable>
      <Back label={table ? 'Hide numbers' : 'Show numbers'} onPress={() => setTable(!table)} />
      {table &&
        points.map((p, i) => (
          <Small key={i}>
            {p.label} (day {p.day}): {withUnit(p.value, unit)}
          </Small>
        ))}
    </View>
  );
}
