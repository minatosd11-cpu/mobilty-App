// Copies the pose engine out of node_modules so it is bundled with the app and works offline.
// Runs after npm install. The .bin names stop Metro from treating the scripts as app code.
const fs = require('fs');
const path = require('path');
const from = path.join(__dirname, '../node_modules/@mediapipe/tasks-vision');
const to = path.join(__dirname, '../assets/pose');
for (const [a, b] of [['vision_bundle.mjs', 'vision.bin'], ['wasm/vision_wasm_internal.js', 'loader.bin'], ['wasm/vision_wasm_internal.wasm', 'engine.bin']])
  fs.copyFileSync(path.join(from, a), path.join(to, b));
