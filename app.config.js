const appJson = require('./app.json');

const isTruthy = (value) => value === '1' || value === 'true';

const shouldEnforceBuildEnv = () => {
  if (isTruthy(process.env.EAS_BUILD)) return true;
  if (process.env.EAS_BUILD_PROFILE) return true;
  if (process.env.CI && !process.argv.includes('start')) return true;

  const argv = process.argv.join(' ');
  return argv.includes('export') || argv.includes('update');
};

const assertRequiredEnv = () => {
  if (!shouldEnforceBuildEnv()) return;

  const missingKeys = ['EXPO_PUBLIC_MAPBOX_TOKEN'].filter(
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

  if (isLocalIosSimulator && expoConfig.ios) {
    delete expoConfig.ios.associatedDomains;
  }

  return expoConfig;
};
