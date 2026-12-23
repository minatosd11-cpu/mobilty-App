// Lets Metro bundle expo-sqlite's WebAssembly file for the web build.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('wasm');
// The on-device pose engine and its model (scripts/pose-assets.js).
config.resolver.assetExts.push('bin', 'task');

module.exports = config;
