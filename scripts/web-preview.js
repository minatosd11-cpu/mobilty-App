// Turns the Expo web export (dist/) into web-preview/, a copy that runs from any sub-path.
// Used to publish the private browser preview. Run: npm run preview:web
const fs = require('fs');
const path = require('path');

const src = path.resolve('dist');
const out = path.resolve('web-preview');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(src, out, { recursive: true });

const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

// The preview host reserves names starting with "_", so _expo/ becomes web/.
fs.renameSync(path.join(out, '_expo'), path.join(out, 'web'));
fs.rmSync(path.join(out, 'metadata.json'));

// Absolute "/_expo/..." and "/assets/..." URLs become relative to where index.html was served.
// In the sqlite worker there is no document, so the base comes from the worker's own URL.
const base = '(typeof document<"u"?document.baseURI:self.location.href.split("web/static/")[0])';
for (const f of walk(out).filter((f) => f.endsWith('.js'))) {
  const s = fs.readFileSync(f, 'utf8').replace(/"\/(_expo|assets)\//g, (m, d) => `${base}+"${d === '_expo' ? 'web' : d}/`);
  fs.writeFileSync(f, s);
}

// Pin the base to the served folder, then reset the path to "/" so expo-router starts at the app's root.
const boot = `<script>(function(){var b=document.createElement('base');b.href=location.href.replace(/[?#].*$/,'').replace(/[^/]*$/,'');document.head.prepend(b);try{history.replaceState(null,'','/')}catch(e){console.warn('replaceState failed',e)}})();</script>`;
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
html = html
  .replace('<head>', '<head>' + boot)
  .replace(/(src|href)="\/(?!\/)/g, '$1="./')
  .replace(/\.\/_expo\//g, './web/')
  .replace(
    '<title>ALIGN</title>',
    '<title>ALIGN preview</title>\n<meta name="claude:search" content="Browser preview of the ALIGN posture and mobility training app. Do safety questions, guided workouts with animated figures, daily quests, measurements, progress charts and a pain log. Dark phone-style screens with glowing blue System windows, like a role-playing game status screen.">',
  );
fs.writeFileSync(path.join(out, 'index.html'), html);

// Rename files that start with "_" and update every reference to them.
const under = walk(out).map((f) => path.basename(f)).filter((n) => n.startsWith('_'));
for (const f of walk(out).filter((f) => /\.(js|html)$/.test(f))) {
  let t = fs.readFileSync(f, 'utf8');
  for (const n of under) t = t.split(n).join('u' + n);
  fs.writeFileSync(f, t);
}
for (const f of walk(out)) {
  const n = path.basename(f);
  if (n.startsWith('_')) fs.renameSync(f, path.join(path.dirname(f), 'u' + n));
}

console.log(`web-preview/: ${walk(out).length} files`);
