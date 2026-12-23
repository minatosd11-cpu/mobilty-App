import { View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { LineChart } from '../../components/LineChart';
import { Body, Button, Panel, Row, Screen, Small, useAccent, useWords } from '../../components/ui';
import { content, metric, metrics, phases } from '../../content';
import { addDays, daysBetween, niceDate, weekOf } from '../../game/dates';
import { gain, stuckMetrics, verdict, withUnit, type Metric } from '../../measure/measure';
import { usePlayer } from '../../state/player';

const WORDS = {
  clear: 'Clear improvement since the start.',
  small: 'A small improvement. Part of it may be measuring error.',
  same: 'No real change yet. Many people notice change in 4–8 weeks.',
  down: 'Not as good as at the start. One result can be off, so look at the next one too.',
};

/** Charts, photos, weekly plan and the 90-day timeline. */
export default function Progress() {
  const { player: p, profile, measurements, photos, sessions } = usePlayer();
  const say = useWords();
  const accent = useAccent();
  const mine = content.programs.filter((x) => profile.targets.some((t) => t === x.id));
  const ids = [...new Set([...mine.flatMap((x) => x.metrics), 'pain'])].filter((id) => metrics.some((m) => m.id === id));
  const stuck = stuckMetrics(ids.map(metric), measurements, p.start, p.day);
  const dayOf = (d: string) => Math.max(1, daysBetween(p.start, d) + 1);
  const comparable = (['side', 'back'] as const).some((v) => photos.filter((x) => x.view === v).length > 1);
  const walkWeek = sessions.filter((s) => s.kind === 'walk' && weekOf(s.date) === weekOf(p.today)).reduce((n, s) => n + s.minutes, 0);

  // One pain value per day: the worst one.
  const painDays = Object.entries(
    p.painScores.reduce<Record<string, number>>((m, s) => ({ ...m, [s.date]: Math.max(m[s.date] ?? 0, s.score) }), {}),
  ).map(([date, value]) => ({ date, value }));
  const series = (m: Metric) => (m.id === 'pain' ? painDays : measurements.filter((x) => x.metric === m.id)).filter((x) => x.date >= p.start);

  const share = Math.min(1, p.adherence.done / p.adherence.planned);
  const round = 2 * Math.PI * 26;

  return (
    <Screen title="Progress" bare>
      <Panel title="This week">
        <Row>
          <Svg width={68} height={68} accessibilityLabel={`${p.adherence.done} of ${p.adherence.planned} sessions`}>
            <Circle cx={34} cy={34} r={26} stroke="#22314f" strokeWidth={8} fill="none" />
            <Circle cx={34} cy={34} r={26} stroke={accent} strokeWidth={8} fill="none" strokeDasharray={`${share * round} ${round}`} strokeLinecap={share ? 'round' : 'butt'} rotation={-90} origin="34,34" />
          </Svg>
          <View style={{ flex: 1 }}>
            <Body>
              {p.adherence.done} of {p.adherence.planned} main sessions
            </Body>
            <Small>{p.activeDates.length} active {p.activeDates.length === 1 ? 'day' : 'days'} in total{walkWeek ? ` · ${walkWeek} min walked this week` : ''}</Small>
          </View>
        </Row>
      </Panel>

      {stuck.length > 0 && (
        <Panel title="Time to adjust" tone="warn">
          <Body>{stuck.map((m) => m.name).join(', ')}: not much change so far. This is common.</Body>
          <Body>• Check your form with the Mistake button in each exercise.</Body>
          <Body>• Aim for 3 to 4 main sessions a week.</Body>
          <Body>• Ask a physiotherapist to look at your technique and plan.</Body>
        </Panel>
      )}

      {ids.map((id) => {
        const m = metric(id);
        const rows = series(m);
        const [first, last] = [rows[0], rows.at(-1)];
        return (
          <Panel key={id} title={m.name}>
            <LineChart points={rows.map((r) => ({ day: dayOf(r.date), value: r.value, label: niceDate(r.date) }))} unit={m.unit} band={m.band} range={id === 'pain' ? [0, 10] : undefined} />
            {rows.length > 1 && id !== 'pain' && (
              <Body>
                {gain(m, first.value, last!.value) >= 0 ? 'Better by' : 'Behind by'} {withUnit(Math.abs(gain(m, first.value, last!.value)), m.unit.replace(/^\/.*/, 'points'))}. {WORDS[verdict(m, first.value, last!.value)]}
              </Body>
            )}
            <Small>
              {m.band ? 'Green area = target range. ' : ''}
              {m.note}
            </Small>
          </Panel>
        );
      })}
      <Button label="Measure now" kind="secondary" onPress={() => router.push('/retest')} />

      <Panel title={say('Status Comparison', 'Before and after')}>
        {comparable ? (
          <Button label="Open the slider" onPress={() => router.push('/compare')} />
        ) : (
          <Small>Take a second photo of the same side to compare. Every 14 days works well.</Small>
        )}
        <Button label="Take a side photo" kind="secondary" onPress={() => router.push('/photo?view=side')} />
        <Button label="Take a back photo" kind="secondary" onPress={() => router.push('/photo?view=back')} />
        <Small>Photos stay on this phone.</Small>
      </Panel>

      <Panel title="Your 90 days">
        {phases.map((ph) => {
          const now = p.day >= ph.from && (ph.to === null || p.day <= ph.to);
          return (
            <View key={ph.id} style={{ borderLeftWidth: 3, borderLeftColor: now ? accent : '#22314f', paddingLeft: 10, gap: 2 }}>
              <Body bold>
                {ph.name} · day {ph.from}
                {ph.to ? `–${ph.to}` : '+'}
                {now ? ' · you are here' : ''}
              </Body>
              <Small>{ph.expect}</Small>
              <Small>{ph.focus}</Small>
              <Small>
                From {niceDate(addDays(p.start, ph.from - 1))}
              </Small>
            </View>
          );
        })}
      </Panel>
    </Screen>
  );
}
