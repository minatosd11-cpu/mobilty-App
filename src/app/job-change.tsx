import { router } from 'expo-router';
import { Back, Body, Button, Screen, Small, useWords } from '../components/ui';
import { classes } from '../content';
import { usePlayer } from '../state/player';

/** Around day 45: the class sets what the next 45 days train more. */
export default function JobChange() {
  const { save } = usePlayer();
  const say = useWords();
  return (
    <Screen title={say('Job Change Quest', 'Choose your focus')}>
      <Back onPress={() => router.back()} />
      {classes.map((c) => (
        <Button
          key={c.id}
          label={`${say(`${c.name}: `, '')}${c.text}`}
          kind="secondary"
          onPress={async () => {
            await save({ classId: c.id });
            router.back();
          }}
        />
      ))}
      <Body>You can change this later in Settings.</Body>
      <Small>Every path keeps both mobility and strength work.</Small>
    </Screen>
  );
}
