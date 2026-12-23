// The page that runs pose detection inside a WebView (phone) or an iframe (browser). It gets the engine and the
// model as bytes from the app, so nothing is downloaded and no picture ever leaves the device.
export const FILES = ['vision', 'loader', 'engine', 'model'] as const;

export const PAGE = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#05070d;overflow:hidden}canvas{width:100%;height:100%;object-fit:contain;display:block}video{display:none}</style></head>
<body><canvas id="c"></canvas><video id="v" playsinline muted></video><script>
var files={},parts={},landmarker,mode='',stream,timer;
function send(m){var s=JSON.stringify(m);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage(s,'*')}
function fail(e){send({t:'error',message:String(e&&e.message||e)})}
function bytes(b){var s=atob(b),n=s.length,u=new Uint8Array(n);for(var i=0;i<n;i++)u[i]=s.charCodeAt(i);return u}
function join(a){var n=a.reduce(function(x,y){return x+y.length},0),u=new Uint8Array(n),o=0;a.forEach(function(p){u.set(p,o);o+=p.length});return u}
function url(u,type){return URL.createObjectURL(new Blob([u],{type:type}))}
async function boot(){
  var v=await import(url(files.vision,'text/javascript'));
  landmarker=await v.PoseLandmarker.createFromOptions(
    {wasmLoaderPath:url(files.loader,'text/javascript'),wasmBinaryPath:url(files.engine,'application/wasm')},
    {baseOptions:{modelAssetBuffer:files.model,delegate:'CPU'},runningMode:'IMAGE',numPoses:1});
  files={};send({t:'ready'})}
async function set(m){if(mode!==m){await landmarker.setOptions({runningMode:m});mode=m}}
async function photo(src){
  await set('IMAGE');var i=new Image();i.src=src;await i.decode();
  var r=landmarker.detect(i);send({t:'marks',points:r.landmarks[0]||null})}
var BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];
async function camera(facing){
  clearTimeout(timer);if(stream)stream.getTracks().forEach(function(t){t.stop()});
  await set('VIDEO');
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:facing,width:{ideal:640},height:{ideal:480}}});
  var v=document.getElementById('v'),c=document.getElementById('c'),g=c.getContext('2d');v.srcObject=stream;await v.play();
  (function step(){
    var t0=performance.now();
    if(v.readyState>=2){
      c.width=v.videoWidth;c.height=v.videoHeight;g.drawImage(v,0,0);
      var p=landmarker.detectForVideo(v,t0).landmarks[0];
      if(p){g.strokeStyle='#3aa8ff';g.lineWidth=4;BONES.forEach(function(b){g.beginPath();g.moveTo(p[b[0]].x*c.width,p[b[0]].y*c.height);g.lineTo(p[b[1]].x*c.width,p[b[1]].y*c.height);g.stroke()})}
      send({t:'frame',points:p||null,ratio:c.height/c.width})}
    timer=setTimeout(step,Math.max(10,80-(performance.now()-t0)))})()}
function on(e){var m=e.data;if(typeof m==='string'){try{m=JSON.parse(m)}catch(x){return}}
  if(!m||!m.t)return;
  if(m.t==='file'){(parts[m.name]=parts[m.name]||[]).push(typeof m.data==='string'?bytes(m.data):new Uint8Array(m.data));if(m.last){files[m.name]=join(parts[m.name]);delete parts[m.name]}
    if(files.vision&&files.loader&&files.engine&&files.model)boot().catch(fail)}
  if(m.t==='photo')photo(m.src).catch(fail);
  if(m.t==='camera')camera(m.facing).catch(fail)}
window.addEventListener('message',on);document.addEventListener('message',on);send({t:'hello'});
</script></body></html>`;

export type PagePoint = { x: number; y: number; visibility: number };
export type PageMessage =
  | { t: 'hello' }
  | { t: 'ready' }
  | { t: 'marks'; points: PagePoint[] | null }
  | { t: 'frame'; points: PagePoint[] | null; ratio: number }
  | { t: 'error'; message: string };
export type PageCommand = { t: 'photo'; src: string } | { t: 'camera'; facing: 'user' | 'environment' };
export type PoseHostProps = { onReady: (send: (c: PageCommand) => void) => void; onMessage: (m: PageMessage) => void };

export const MODULES = {
  vision: require('../../assets/pose/vision.bin'),
  loader: require('../../assets/pose/loader.bin'),
  engine: require('../../assets/pose/engine.bin'),
  model: require('../../assets/pose/pose_landmarker_lite.task'),
} as Record<(typeof FILES)[number], number>;
