import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getProfile, type Profile } from '../db/db';

/** Entry: new users go to onboarding, everyone else to home. */
export default function Index() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    getProfile(db).then(setProfile);
  }, [db]);

  if (!profile) return null;
  return <Redirect href={profile.onboardedAt ? '/home' : '/onboarding/welcome'} />;
}
