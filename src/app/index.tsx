import { Redirect } from 'expo-router';
import { usePlayer } from '../state/player';

/** Entry: new users go to onboarding, everyone else to home. A reported red flag keeps training locked. */
export default function Index() {
  const { profile } = usePlayer();
  if (profile.redFlags === 'blocked') return <Redirect href="/blocked" />;
  return <Redirect href={profile.onboardedAt ? '/home' : '/onboarding/welcome'} />;
}
