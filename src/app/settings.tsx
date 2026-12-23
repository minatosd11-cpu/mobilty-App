import { router } from 'expo-router';
import { Back, Body, Button, Chip, Panel, Row, Screen, Small, YesNo } from '../components/ui';
import { classes } from '../content';
import { usePlayer } from '../state/player';
import { askForReminders } from '../system/reminders';

const hour = (h: number) => `${String(h).padStart(2, '0')}:00`;

export default function Settings() {
  const { settings: s, save, player } = usePlayer();
  return (
    <Screen title="Settings" bare>
      <Back onPress={() => router.back()} />
      <Panel title="Style">
        <YesNo text="Calm mode (no game, plain words)" value={s.calm} onChange={(calm) => save({ calm })} />
        <YesNo text="Voice in workouts" value={s.voice} onChange={(voice) => save({ voice })} />
        <YesNo text="Vibration" value={s.haptics} onChange={(haptics) => save({ haptics })} />
        <YesNo text="Sound" value={s.sound} onChange={(sound) => save({ sound })} />
      </Panel>
      <Panel title="Reminders">
        <Body>How many a day?</Body>
        <Row>
          {[0, 1, 2, 3].map((n) => (
            <Chip
              key={n}
              label={String(n)}
              selected={s.reminders === n}
              onPress={async () => {
                if (n > 0) await askForReminders();
                await save({ reminders: n });
              }}
            />
          ))}
        </Row>
        {(['quietStart', 'quietEnd'] as const).map((k) => (
          <Row key={k}>
            <Body>{k === 'quietStart' ? 'Quiet from' : 'Quiet until'}</Body>
            <Chip label="−" selected={false} onPress={() => save({ [k]: (s[k] + 23) % 24 })} />
            <Body>{hour(s[k])}</Body>
            <Chip label="+" selected={false} onPress={() => save({ [k]: (s[k] + 1) % 24 })} />
          </Row>
        ))}
        <Small>Never more than 3 a day. From day 43 there is only one. They stop if you do not open the app for 2 weeks.</Small>
      </Panel>
      <Panel title="Training">
        <Button label="Change my targets" kind="secondary" onPress={() => router.push('/onboarding/target')} />
        {(player.day >= 45 || s.classId) && (
          <Row wrap>
            {classes.map((c) => (
              <Chip key={c.id} label={c.name} selected={s.classId === c.id} onPress={() => save({ classId: c.id })} />
            ))}
          </Row>
        )}
        <Button label="Re-check warning signs" kind="secondary" onPress={() => router.push('/onboarding/red-flags')} />
      </Panel>
      <Panel title="Your data">
        <Small>Everything stays on this device. ALIGN has no account and sends nothing. Deleting the app deletes your data.</Small>
      </Panel>
    </Screen>
  );
}
