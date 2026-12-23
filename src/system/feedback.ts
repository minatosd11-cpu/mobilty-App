import { useMemo } from 'react';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { usePlayer } from '../state/player';

let chimePlayer: AudioPlayer | null = null;

/** Voice, vibration and sound. Each follows its own switch in Settings. */
export function useFeedback() {
  const { voice, haptics, sound } = usePlayer().settings;
  return useMemo(
    () => ({
      say: (text: string) => {
        if (!voice) return;
        Speech.stop();
        Speech.speak(text, { language: 'en-US', rate: 0.95 });
      },
      hush: () => {
        Speech.stop();
      },
      tick: () => {
        if (haptics) Haptics.selectionAsync().catch(() => {}); // some devices have no motor
      },
      buzz: () => {
        if (haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      },
      chime: () => {
        if (!sound) return;
        chimePlayer ??= createAudioPlayer(require('../../assets/chime.wav'));
        chimePlayer.seekTo(0);
        chimePlayer.play();
      },
    }),
    [voice, haptics, sound],
  );
}
