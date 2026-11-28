import { router } from 'expo-router';
import { Body, Button, Screen } from '../components/ui';
import safety from '../content/safety.json';

/** Training is locked while a red flag is reported. */
export default function Blocked() {
  return (
    <Screen title="Training locked">
      <Body tone="danger">{safety.redFlagStop}</Body>
      <Body tone="muted">When a doctor has checked you and the signs are gone, you can answer the questions again.</Body>
      <Button label="Answer again" kind="secondary" onPress={() => router.replace('/onboarding/red-flags')} />
    </Screen>
  );
}
