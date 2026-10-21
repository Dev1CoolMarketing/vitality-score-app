#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { googleIosUrlScheme } = require('./googleIosUrlScheme');

const variants = {
  vitality: {
    name: 'Vitality Score',
    scheme: 'vitalityscore',
    bundleIdentifier: 'com.coolinc.vitalityscore',
  },
  vigor: {
    // Bare on purpose: copy appends the mark (`${TRADEMARK_NAME}™` → "Vigor™").
    name: 'Vigor',
    displayName: 'Vigor™',
    // Vigor has its own App Store release history, separate from Vitality's.
    version: '1.0.0',
    scheme: 'vigorscore',
    bundleIdentifier: 'com.coolinc.vigorscore',
  },
};

const variantName = process.env.APP_VARIANT;
const variant = variants[variantName];

if (!variant) {
  throw new Error(
    `APP_VARIANT must be "vitality" or "vigor" before configuring the native project; received "${variantName || ''}".`,
  );
}

const root = path.resolve(__dirname, '..');
// Variants without their own version follow app.json (Vitality's release history).
const version = variant.version ?? require(path.join(root, 'app.json')).expo.version;
const projectPath = path.join(root, 'ios/VitalityScore.xcodeproj/project.pbxproj');
const infoPlistPath = path.join(root, 'ios/VitalityScore/Info.plist');

const replaceRequired = (source, pattern, replacement, label) => {
  if (!pattern.test(source)) {
    throw new Error(`Could not find ${label}; refusing to produce a partially branded build.`);
  }
  return source.replace(pattern, replacement);
};

let project = fs.readFileSync(projectPath, 'utf8');
project = replaceRequired(
  project,
  /PRODUCT_BUNDLE_IDENTIFIER = com\.coolinc\.(?:vitalityscore|vigorscore);/g,
  `PRODUCT_BUNDLE_IDENTIFIER = ${variant.bundleIdentifier};`,
  'the iOS bundle identifier build setting',
);
project = replaceRequired(
  project,
  /MARKETING_VERSION = [^;]+;/g,
  `MARKETING_VERSION = ${version};`,
  'the iOS marketing version build setting',
);

let infoPlist = fs.readFileSync(infoPlistPath, 'utf8');
infoPlist = replaceRequired(
  infoPlist,
  /(<key>CFBundleDisplayName<\/key>\s*<string>)(?:Vitality Score|Vigor Score|Vigor™)(<\/string>)/,
  `$1${variant.displayName ?? variant.name}$2`,
  'CFBundleDisplayName',
);
infoPlist = replaceRequired(
  infoPlist,
  /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]*(<\/string>)/,
  `$1${version}$2`,
  'CFBundleShortVersionString',
);
infoPlist = infoPlist
  .replace(/<string>(?:vitalityscore|vigorscore)<\/string>/g, `<string>${variant.scheme}</string>`)
  .replace(
    /<string>com\.coolinc\.(?:vitalityscore|vigorscore)<\/string>/g,
    `<string>${variant.bundleIdentifier}</string>`,
  );

// The ios/ project is checked in, so prebuild never runs on EAS and the Google Sign-In
// config plugin in app.config.js can't add this. Each variant has its own iOS OAuth
// client (it's tied to the bundle id), so swap in the scheme for this build's client.
// Left untouched when the id is unset: the Google button hides itself then anyway.
const googleScheme = googleIosUrlScheme();
let googleSchemeNote = 'Google Sign-In: no iOS client id set, URL scheme unchanged';
if (googleScheme) {
  const googleUrlTypePattern =
    /\s*<dict>\s*<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>com\.googleusercontent\.apps\.[^<]+<\/string>\s*<\/array>\s*<\/dict>/g;
  infoPlist = infoPlist.replace(googleUrlTypePattern, '');
  infoPlist = replaceRequired(
    infoPlist,
    /(<key>CFBundleURLTypes<\/key>\s*<array>)/,
    `$1\n      <dict>\n        <key>CFBundleURLSchemes</key>\n        <array>\n          <string>${googleScheme}</string>\n        </array>\n      </dict>`,
    'CFBundleURLTypes',
  );
  googleSchemeNote = `Google Sign-In URL scheme ${googleScheme}`;
}
// Write both only after every pattern matched, so a failure never leaves a half-branded project.
fs.writeFileSync(projectPath, project);
fs.writeFileSync(infoPlistPath, infoPlist);

console.log(
  `Configured native iOS project for ${variant.displayName ?? variant.name} ${version} (${variant.bundleIdentifier}, ${variant.scheme}://). ${googleSchemeNote}.`,
);
