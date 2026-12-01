const appJson = require('./app.json');
const fs = require('fs');
const path = require('path');
const { googleIosUrlScheme } = require('./scripts/googleIosUrlScheme');

const variants = {
  vitality: {
    name: 'Vitality Score',
    scheme: 'vitalityscore',
    domain: 'vitalityscore.org',
    bundleIdentifier: 'com.coolinc.vitalityscore',
  },
  vigor: {
    // Bare on purpose: copy appends the mark (`${TRADEMARK_NAME}™` → "Vigor™").
    name: 'Vigor',
    displayName: 'Vigor™',
    // Vigor has its own App Store release history, separate from Vitality's.
    version: '1.0.1',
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

/**
 * When EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is absent we omit the plugin entirely, so a build
 * without Google credentials still succeeds -- the sign-in button hides itself too.
 * This only reaches prebuild; the checked-in ios/ project gets the same scheme from
 * scripts/configure-app-variant.js.
 */
const withGoogleSignIn = (expoConfig) => {
  const iosUrlScheme = googleIosUrlScheme();
  if (!iosUrlScheme) return expoConfig;
  expoConfig.plugins = [
    ...(expoConfig.plugins ?? []),
    ['@react-native-google-signin/google-signin', { iosUrlScheme }],
  ];
  return expoConfig;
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
      ? process.env.EXPO_PUBLIC_TRADEMARK_NAME === variants.vigor.name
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

  expoConfig.name = variant.displayName ?? variant.name;
  if (variant.version) expoConfig.version = variant.version;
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

  return withGoogleSignIn(expoConfig);
};
