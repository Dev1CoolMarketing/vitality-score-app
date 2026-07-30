#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const variants = {
  vitality: {
    name: 'Vitality Score',
    scheme: 'vitalityscore',
    bundleIdentifier: 'com.coolinc.vitalityscore',
  },
  vigor: {
    name: 'Vigor Score',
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
fs.writeFileSync(projectPath, project);

let infoPlist = fs.readFileSync(infoPlistPath, 'utf8');
infoPlist = replaceRequired(
  infoPlist,
  /(<key>CFBundleDisplayName<\/key>\s*<string>)(?:Vitality|Vigor) Score(<\/string>)/,
  `$1${variant.name}$2`,
  'CFBundleDisplayName',
);
infoPlist = infoPlist
  .replace(/<string>(?:vitalityscore|vigorscore)<\/string>/g, `<string>${variant.scheme}</string>`)
  .replace(
    /<string>com\.coolinc\.(?:vitalityscore|vigorscore)<\/string>/g,
    `<string>${variant.bundleIdentifier}</string>`,
  );
fs.writeFileSync(infoPlistPath, infoPlist);

console.log(
  `Configured native iOS project for ${variant.name} (${variant.bundleIdentifier}, ${variant.scheme}://).`,
);
