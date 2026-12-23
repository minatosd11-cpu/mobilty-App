import { Redirect } from 'expo-router';
import { usePlayer } from '../state/player';

/** Entry: new users go to onboarding, everyone else to home. */
export default function Index() {
  return <Redirect href={usePlayer().profile.onboardedAt ? '/home' : '/onboarding/welcome'} />;
}
