import { useEffect, useRef } from 'react';
import { Asset } from 'expo-asset';
import { FILES, MODULES, PAGE, type PageCommand, type PageMessage, type PoseHostProps } from './page';

/** Browser version of the pose page: an iframe that gets the same bytes. */
export function PoseHost({ onReady, onMessage }: PoseHostProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const live = useRef({ onReady, onMessage });
  live.current = { onReady, onMessage };

  useEffect(() => {
    const post = (m: object) => frame.current?.contentWindow?.postMessage(m, '*');
    async function load() {
      for (const name of FILES) {
        const res = await fetch(Asset.fromModule(MODULES[name]).uri);
        if (!res.ok) throw new Error(`Could not read ${name}`);
        post({ t: 'file', name, data: await res.arrayBuffer(), last: true });
      }
    }
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      const m: PageMessage = JSON.parse(e.data);
      if (m.t === 'hello') load().catch((err) => live.current.onMessage({ t: 'error', message: String(err) }));
      if (m.t === 'ready') live.current.onReady((c: PageCommand) => post(c));
      live.current.onMessage(m);
    };
    window.addEventListener('message', listen);
    if (frame.current) frame.current.srcdoc = PAGE;
    return () => window.removeEventListener('message', listen);
  }, []);

  return <iframe ref={frame} allow="camera" title="Pose check" style={{ border: 0, width: '100%', height: '100%' }} />;
}
