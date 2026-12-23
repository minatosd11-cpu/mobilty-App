import { useRef } from 'react';
import { WebView } from 'react-native-webview';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { FILES, MODULES, PAGE, type PageCommand, type PageMessage, type PoseHostProps } from './page';

const CHUNK = 1 << 20; // base64 letters per message, a multiple of 4

/** Runs the pose page in a WebView. localhost as base makes the page a secure one, which the camera needs. */
export function PoseHost({ onReady, onMessage }: PoseHostProps) {
  const web = useRef<WebView<object>>(null);
  const post = (m: object) => web.current?.postMessage(JSON.stringify(m));

  async function load() {
    for (const name of FILES) {
      const asset = await Asset.fromModule(MODULES[name]).downloadAsync();
      const all = await new File(asset.localUri!).base64();
      for (let i = 0; i < all.length; i += CHUNK) post({ t: 'file', name, data: all.slice(i, i + CHUNK), last: i + CHUNK >= all.length });
    }
  }

  return (
    <WebView<object>
      ref={web}
      style={{ flex: 1, backgroundColor: '#05070d' }}
      originWhitelist={['*']}
      source={{ html: PAGE, baseUrl: 'https://localhost/' }}
      javaScriptEnabled
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      mediaCapturePermissionGrantType="grant"
      onMessage={(e) => {
        const m: PageMessage = JSON.parse(e.nativeEvent.data);
        if (m.t === 'hello') load().catch((err) => onMessage({ t: 'error', message: String(err) }));
        if (m.t === 'ready') onReady((c: PageCommand) => post(c));
        onMessage(m);
      }}
    />
  );
}
