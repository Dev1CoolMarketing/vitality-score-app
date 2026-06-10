// apps/mobile/metro.config.js
const { getDefaultConfig } = require('expo/metro-config');

let withNativeWind = null;
try {
  // nativewind/metro can be ESM; guard require so the config still loads if the import shape changes.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const nw = require('nativewind/metro');
  withNativeWind = nw.withNativeWind ?? nw.default ?? null;
} catch (error) {
  console.warn('[metro.config] NativeWind not applied:', error?.message || error);
}

/** @type {import('expo/metro-config').MetroConfig} */
let config = getDefaultConfig(__dirname, {
  // ✅ Needed for CSS + NativeWind in SDK 53+
  isCSSEnabled: true,
});

// Ensure resolver + assetExts exist
config.resolver = config.resolver || {};
config.resolver.assetExts = config.resolver.assetExts || [];

// ✅ Add .webp support without nuking defaults
if (!config.resolver.assetExts.includes('webp')) {
  config.resolver.assetExts.push('webp');
}

// ✅ NativeWind (only if the helper loaded)
if (withNativeWind) {
  config = withNativeWind(config, {
    input: './app/globals.css', // or './global.css' if that’s where your CSS actually is
  });
}

module.exports = config;
