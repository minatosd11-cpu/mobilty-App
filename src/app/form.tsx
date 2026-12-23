import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { Back, Body, Button, Screen, Small, colors, useAccent } from '../components/ui';
import { exercise, formRules } from '../content';
import { FORM_START, formStep, type FormState } from '../pose/pose';
import { PoseHost } from '../pose/PoseHost';
import type { PageCommand } from '../pose/page';
import { useFeedback } from '../system/feedback';

/** Optional camera check: counts reps and points out big form breaks. Video stays on the device and is not saved. */
export default function FormCheck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rule = formRules[id];
  const accent = useAccent();
  const fx = useFeedback();
  const [permission, ask] = useCameraPermissions();
  const [state, setState] = useState<FormState>(FORM_START);
  const [status, setStatus] = useState('Starting the camera check…');
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const live = useRef({ state: FORM_START, at: 0, spoke: 0 });
  const send = useRef<((c: PageCommand) => void) | null>(null);

  function frame(points: Parameters<typeof formStep>[2], ratio: number) {
    const now = Date.now();
    const l = live.current;
    const next = formStep(l.state, rule, points, ratio, l.at ? Math.min(0.5, (now - l.at) / 1000) : 0);
    if (next.reps > l.state.reps) {
      fx.tick();
      fx.say(String(next.reps));
    } else if (next.warning && now - l.spoke > 4000) {
      l.spoke = now;
      fx.say(next.warning);
    }
    l.state = next;
    l.at = now;
    setStatus('');
    setState(next);
  }

  return (
    <Screen title={`Camera check: ${exercise(id).name}`}>
      <Back onPress={() => router.back()} />
      <Small>{rule.camera}</Small>
      {permission?.granted ? (
        <>
          <View style={{ height: 380, borderRadius: 4, overflow: 'hidden' }}>
            <PoseHost
              onReady={(s) => {
                send.current = s;
                s({ t: 'camera', facing });
              }}
              onMessage={(m) => {
                if (m.t === 'frame') frame(m.points, m.ratio);
                if (m.t === 'error') setStatus(`The camera check could not start on this device. You can train without it. (${m.message})`);
              }}
            />
          </View>
          <Text style={{ color: colors.text, fontSize: 44, fontWeight: '800', textAlign: 'center' }}>
            {rule.hold ? `${Math.floor(state.heldSec)} s` : `${state.reps} reps`}
          </Text>
          {status !== '' ? <Body tone="muted">{status}</Body>
            : !state.visible ? <Body tone="warn">I cannot see you fully. Step back a little.</Body>
            : state.warning ? <Body tone="danger">{state.warning}</Body>
            : <Text style={{ color: accent, fontSize: 16 }}>Looking good</Text>}
          <Button label="Flip camera" kind="secondary" onPress={() => {
            const f = facing === 'user' ? 'environment' : 'user';
            setFacing(f);
            send.current?.({ t: 'camera', facing: f });
          }} />
        </>
      ) : (
        <>
          <Button label="Allow the camera" onPress={ask} />
          {permission?.status === 'denied' && <Body tone="warn">No camera access here. You can train without it.</Body>}
        </>
      )}
      <Small>The video stays on this device and is not saved. The check only sees big form breaks. It is no medical assessment.</Small>
    </Screen>
  );
}
