const appJson = require('./app.json');
const fs = require('fs');
const path = require('path');

const variants = {
  vitality: {
    name: 'Vitality Score',
    scheme: 'vitalityscore',
    domain: 'vitalityscore.org',
    bundleIdentifier: 'com.coolinc.vitalityscore',
  },
  vigor: {
    name: 'Vigor Score',
    scheme: 'vigorscore',
    domain: 'vigorscore.org',
    bundleIdentifier: 'com.coolinc.vigorscore',
  },
};

const isTruthy = (value) => value === '1' || value === 'true';

const shouldEnforceBuildEnv = () => {
  if (isTruthy(process.env.EAS_BUILD)) return true;
  if (process.env.EAS_BUILD_PROFILE) return true;

  const commandArgs = process.argv.slice(2);
  return commandArgs.includes('export') || commandArgs.includes('update');
};

const getNativeVariant = () => {
  try {
    const project = fs.readFileSync(
      path.join(__dirname, 'ios/VitalityScore.xcodeproj/project.pbxproj'),
      'utf8',
    );
    if (project.includes('PRODUCT_BUNDLE_IDENTIFIER = com.coolinc.vigorscore;')) {
      return 'vigor';
    }
  } catch {
    // Managed projects may not have a checked-in native iOS project.
  }
  return 'vitality';
};

const assertRequiredEnv = () => {
  if (!shouldEnforceBuildEnv()) return;

  const missingKeys = ['APP_VARIANT', 'EXPO_PUBLIC_TRADEMARK_NAME'].filter(
    (key) => !process.env[key]?.trim(),
  );

  if (!missingKeys.length) return;

  throw new Error(
    `Missing required mobile build env: ${missingKeys.join(
      ', ',
    )}. Set it in the EAS environment for this profile before building or publishing an update.`,
  );
};

module.exports = () => {
  assertRequiredEnv();

  const expoConfig = JSON.parse(JSON.stringify(appJson.expo));
  const isLocalIosSimulator = process.env.EXPO_LOCAL_IOS_SIMULATOR === '1';

  // APP_VARIANT is authoritative in EAS. For local development, the trademark
  // switch in .env selects Vigor and otherwise defaults to Vitality.
  const variantName =
    process.env.APP_VARIANT ||
    (process.env.EXPO_PUBLIC_TRADEMARK_NAME
      ? process.env.EXPO_PUBLIC_TRADEMARK_NAME === 'Vigor Score'
        ? 'vigor'
        : 'vitality'
      : getNativeVariant());
  const variant = variants[variantName];

  if (!variant) {
    throw new Error(`Unknown APP_VARIANT "${variantName}". Expected "vitality" or "vigor".`);
  }

  if (
    process.env.EXPO_PUBLIC_TRADEMARK_NAME &&
    process.env.EXPO_PUBLIC_TRADEMARK_NAME !== variant.name
  ) {
    throw new Error(
      `APP_VARIANT "${variantName}" requires EXPO_PUBLIC_TRADEMARK_NAME="${variant.name}".`,
    );
  }

  expoConfig.name = variant.name;
  expoConfig.scheme = variant.scheme;
  expoConfig.ios.bundleIdentifier = variant.bundleIdentifier;
  expoConfig.android.package = variant.bundleIdentifier;

  for (const intentFilter of expoConfig.android.intentFilters || []) {
    for (const data of intentFilter.data || []) {
      if (data.scheme === 'https') data.host = variant.domain;
    }
  }

  if (isLocalIosSimulator && expoConfig.ios) {
    delete expoConfig.ios.associatedDomains;
  }

  return expoConfig;
};
