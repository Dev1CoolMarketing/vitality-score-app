// apps/mobile/metro.config.js
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname, {
  // Web imports app/globals.css (Tailwind base styles via postcss.config.js).
  isCSSEnabled: true,
});

// Ensure resolver + assetExts exist
config.resolver = config.resolver || {};
config.resolver.assetExts = config.resolver.assetExts || [];

// ✅ Add .webp support without nuking defaults
if (!config.resolver.assetExts.includes('webp')) {
  config.resolver.assetExts.push('webp');
}

module.exports = config;
