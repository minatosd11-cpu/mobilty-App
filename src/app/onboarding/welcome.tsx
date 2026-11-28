import { router } from 'expo-router';
import { Body, Button, Screen } from '../../components/ui';

export default function Welcome() {
  return (
    <Screen title="A Player has been chosen.">
      <Body>
        Welcome to ALIGN. The System will guide you through daily quests to build strength, mobility and better posture
        habits.
      </Body>
      <Body tone="muted">
        Many people notice measurable change in 4–8 weeks. First, a few safety questions. This takes about a minute.
      </Body>
      <Button label="Begin" onPress={() => router.push('/onboarding/safety')} />
    </Screen>
  );
}
