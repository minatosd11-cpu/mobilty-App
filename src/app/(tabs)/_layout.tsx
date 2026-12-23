import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { colors, useAccent } from '../../components/ui';
import { usePlayer } from '../../state/player';

const ICONS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  train: 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12',
  progress: 'M4 20V4M4 20h16M8 15l4-5 3 3 5-7',
  player: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7',
};
const icon = (d: string) => ({ focused }: { focused: boolean }): ReactNode => (
  <TabIcon d={d} focused={focused} />
);
function TabIcon({ d, focused }: { d: string; focused: boolean }) {
  const accent = useAccent();
  return (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path d={d} stroke={focused ? accent : colors.muted} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
  );
}

/** The four main tabs. Training is locked while a red flag is reported. */
export default function TabsLayout() {
  const accent = useAccent();
  const { bottom } = useSafeAreaInsets();
  const { profile, settings } = usePlayer();
  if (!profile.onboardedAt) return <Redirect href="/" />;
  if (profile.redFlags === 'blocked') return <Redirect href="/blocked" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: '#0a1222', borderTopColor: '#1d2c4a', height: 56 + bottom },
        tabBarItemStyle: { paddingVertical: 2 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Today', tabBarIcon: icon(ICONS.home) }} />
      <Tabs.Screen name="train" options={{ title: 'Train', tabBarIcon: icon(ICONS.train) }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: icon(ICONS.progress) }} />
      <Tabs.Screen name="player" options={{ title: settings.calm ? 'You' : 'Player', tabBarIcon: icon(ICONS.player) }} />
    </Tabs>
  );
}
