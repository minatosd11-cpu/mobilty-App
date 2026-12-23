import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Back, Body, Button, Screen, Small } from '../components/ui';
import { setStartDate } from '../db/db';
import { usePlayer } from '../state/player';

/** After day 90: a new 90 days, with nothing taken away. */
export default function NewGame() {
  const db = useSQLiteContext();
  const { settings, player, save } = usePlayer();
  return (
    <Screen title="New Game+">
      <Back onPress={() => router.back()} />
      <Body>The day counter goes back to day 1 and the re-tests open again. Your level, rank, stats, skills, photos and results stay.</Body>
      <Button label="Change my targets first" kind="secondary" onPress={() => router.push('/onboarding/target')} />
      <Button
        label="Start"
        onPress={async () => {
          await setStartDate(db, player.today);
          await save({ cycle: settings.cycle + 1, classId: null });
          router.back();
        }}
      />
      <Small>Not now? In maintenance, 2 to 3 sessions a week are enough for many people.</Small>
    </Screen>
  );
}
