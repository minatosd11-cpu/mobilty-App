import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { RewardPanel } from '../../components/Reward';
import { Bar, Body, Button, Chip, Panel, Row, Screen, Small, useWords } from '../../components/ui';
import { phaseFor } from '../../content';
import safety from '../../content/safety.json';
import { DESK_MINUTES } from '../../system/plan-reminders';
import { usePlayer, type Rewards } from '../../state/player';

/** Today: the daily quest first, then anything that is open right now. */
export default function Home() {
  const { player: p, quest, profile, measurements, settings, save, tickTask, finishSession } = usePlayer();
  const say = useWords();
  const [reward, setReward] = useState<Rewards | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const phase = phaseFor(p.day);
  const session = quest.tasks.find((t) => t.id === 'session')!;
  const deskMinutes = settings.deskSince === null ? null : Math.max(0, Math.floor((now - settings.deskSince) / 60000));
  const first = measurements.length === 0;
  const boss = !!p.retest?.boss && !first;
  const full = quest.kind === 'full' && p.main === 'full';

  return (
    <Screen title="Status" bare>
      <Panel title={say('Status', 'Today')} right={`Day ${p.day}`}>
        {!settings.calm && <Bar label={`Lv.${p.level}`} value={p.xpInto} max={p.xpNeed} text={`${p.xpInto}/${p.xpNeed}`} />}
        <Body>
          {say(`Rank ${p.rank} · `, '')}
          {p.streak.current}-day streak
          {say(` · ${p.streak.shieldsLeft} shield${p.streak.shieldsLeft === 1 ? '' : 's'} left this week`, '')}
        </Body>
        <Small>
          {phase.name}: {phase.expect}
        </Small>
      </Panel>

      {profile.screening === 'clearance-advised' && (
        <Panel tone="warn">
          <Body tone="warn">{safety.clearanceAdvice}</Body>
        </Panel>
      )}

      {reward?.quest && <RewardPanel reward={reward} />}

      <Panel title={say('The Daily Quest has arrived.', "Today's tasks")}>
        {quest.tasks.map((t) => (
          <View key={t.id} style={{ gap: 8 }}>
            <Row>
              <View style={{ flex: 1 }}>
                <Body tone={t.done ? 'muted' : undefined}>
                  {t.done ? '✓' : '○'} {t.text}
                </Body>
              </View>
              {!t.done && (t.id === 'habit' || t.id === 'habit2') && (
                <Chip label="Done" selected={false} onPress={async () => setReward(await tickTask(t.id))} />
              )}
            </Row>
            {t.id === 'walk' && !t.done && (
              <Row>
                {[10, 20, 30].map((m) => (
                  <Chip key={m} label={`${m} min`} selected={false} onPress={async () => setReward(await finishSession('walk', null, m, []))} />
                ))}
              </Row>
            )}
          </View>
        ))}
        {!session.done && <Button label={full ? 'Start full session' : 'Start micro-quest'} onPress={() => router.push(`/workout?kind=${full ? 'full' : 'micro'}`)} />}
        {!session.done && full && (
          <Button label="Short on time? 5-minute version" kind="secondary" onPress={() => router.push('/workout?kind=micro')} />
        )}
        {quest.cleared && <Body tone="good">{say('Quest cleared. Rest well, Player.', 'All done for today.')}</Body>}
      </Panel>

      {p.retest && (
        <Panel title={boss ? say('Boss Battle', 'Re-test') : first ? 'First measurements' : 'Re-test'} tone="warn">
          <Body>
            {boss
              ? say('A boss blocks the road. Beat your own earlier numbers to defeat it.', 'Time to compare with your earlier numbers.')
              : first
                ? 'Measure where you start. Every later result is compared to this.'
                : 'It is time to measure again.'}
          </Body>
          <Button label={boss ? say('Enter the battle', 'Start') : 'Start'} onPress={() => router.push('/retest')} />
          <Small>There is no deadline. It waits for you.</Small>
        </Panel>
      )}

      {p.jobChangeOpen && (
        <Panel title={say('Job Change Quest', 'Choose your focus')} tone="warn">
          <Body>{say('The System offers you a class for the next 45 days.', 'Pick what the next 45 days should train more.')}</Body>
          <Button label="Choose" onPress={() => router.push('/job-change')} />
        </Panel>
      )}

      {p.streak.needsRecovery && (
        <Panel title={say('Penalty Zone', 'Catch up')}>
          <Body>You missed a day. That is normal, and nothing is lost. A 3-minute recovery quest keeps your streak.</Body>
          <Button label="Start recovery" onPress={() => router.push('/workout?kind=recovery')} />
        </Panel>
      )}

      {p.dungeon.state === 'open' && !session.done && full && (
        <Panel title={say('Weekly Dungeon', 'Long session')}>
          <Body>A longer and harder session. It counts as your session for today.</Body>
          <Button label={say('Enter the dungeon', 'Start long session')} kind="secondary" onPress={() => router.push('/workout?kind=dungeon')} />
        </Panel>
      )}
      {p.dungeon.state === 'resting' && (
        <Panel title={say('Weekly Dungeon', 'Long session')}>
          <Small>Closed for now: your pain was above 3/10 in the last 7 days. It opens again when that settles.</Small>
        </Panel>
      )}

      <Panel title={say('Hidden Quest', 'Desk timer')}>
        {deskMinutes === null ? (
          <>
            <Small>Sitting down to work? Start the timer. After {DESK_MINUTES} minutes you get a 1-minute reset.</Small>
            <Button label="Start desk timer" kind="secondary" onPress={() => save({ deskSince: Date.now() })} />
          </>
        ) : deskMinutes < DESK_MINUTES ? (
          <>
            <Body>Sitting for {deskMinutes} min.</Body>
            <Button label="I stood up" kind="secondary" onPress={() => save({ deskSince: null })} />
          </>
        ) : (
          <>
            <Body tone="warn">You have been sitting for over {DESK_MINUTES} minutes.</Body>
            <Button label="1-minute posture reset" onPress={() => router.push('/workout?kind=hidden')} />
          </>
        )}
      </Panel>

      <Panel>
        <Small>{safety.painRule}</Small>
        <Button label="Log pain" kind="secondary" onPress={() => router.push('/pain-log')} />
        <Button label="Re-check warning signs" kind="secondary" onPress={() => router.push('/onboarding/red-flags')} />
      </Panel>
    </Screen>
  );
}
