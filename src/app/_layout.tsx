import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { migrate } from '../db/db';
import { colors } from '../components/ui';
import { PlayerProvider } from '../state/player';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="align.db" onInit={migrate}>
      <PlayerProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </PlayerProvider>
    </SQLiteProvider>
  );
}
