import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import type { Marks } from '../db/db';
import { asDataUrl } from '../system/photo-store';
import { marksFrom } from './pose';
import { PoseHost } from './PoseHost';

const GIVE_UP_MS = 25000;

/** Looks for the body points in a photo, on the device. After 25 seconds, or on any error, you place them by hand. */
export function useDetectedMarks(uri: string | null) {
  const [state, setState] = useState<'busy' | 'done'>(uri ? 'busy' : 'done');
  const [marks, setMarks] = useState<Marks | null>(null);
  useEffect(() => {
    if (state !== 'busy') return;
    const id = setTimeout(() => setState('done'), GIVE_UP_MS);
    return () => clearTimeout(id);
  }, [state]);

  const view =
    uri && state === 'busy' ? (
      <View style={{ width: 1, height: 1, opacity: 0.01 }}>
        <PoseHost
          onReady={async (send) => send({ t: 'photo', src: await asDataUrl(uri) })}
          onMessage={async (m) => {
            if (m.t === 'error') setState('done');
            if (m.t !== 'marks') return;
            if (m.points) {
              const { width, height } = await Image.getSize(uri);
              setMarks(marksFrom(m.points, height / width));
            }
            setState('done');
          }}
        />
      </View>
    ) : null;
  return { state, marks, view };
}
