#!/usr/bin/env node

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ENTITLEMENTS_REQUIRING_SIGNING = new Set([
  'com.apple.developer.associated-domains',
  'com.apple.developer.applesignin',
]);

function printHelp() {
  console.log(`Run the Expo iOS app on a simulator.

Usage:
  npm run ios:sim
  npm run ios:sim -- --no-build-cache

Optional env:
  IOS_SIMULATOR="iPhone 16" npm run ios:sim
`);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: {
      ...process.env,
      EXPO_LOCAL_IOS_SIMULATOR: '1',
      ...(options.env || {}),
    },
    ...options,
  });

  if (typeof result.status === 'number' && result.status !== 0) {
    const error = new Error(`Command failed: ${command} ${args.join(' ')}`);
    error.status = result.status;
    throw error;
  }

  if (result.error) {
    throw result.error;
  }
}

function runJson(command, args) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
  });

  if (typeof result.status === 'number' && result.status !== 0) {
    const stderr = (result.stderr || '').trim();
    throw new Error(stderr || `Command failed: ${command} ${args.join(' ')}`);
  }

  if (result.error) {
    throw result.error;
  }

  return JSON.parse(result.stdout);
}

function collectEntitlementsFiles(directory) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectEntitlementsFiles(fullPath));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.entitlements')) {
      files.push(fullPath);
    }
  }

  return files;
}

function stripSigningEntitlements(projectRoot) {
  const iosDirectory = path.join(projectRoot, 'ios');
  if (!fs.existsSync(iosDirectory)) {
    return [];
  }

  const entitlementsFiles = collectEntitlementsFiles(iosDirectory);
  const backups = [];

  for (const filePath of entitlementsFiles) {
    const original = fs.readFileSync(filePath, 'utf8');
    let updated = original;

    for (const entitlement of ENTITLEMENTS_REQUIRING_SIGNING) {
      const pattern = new RegExp(
        `\\s*<key>${entitlement.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}<\\/key>\\s*(<array>[\\s\\S]*?<\\/array>|<string>[\\s\\S]*?<\\/string>|<true\\/>|<false\\/>)\\s*`,
        'g',
      );
      updated = updated.replace(pattern, '\n');
    }

    if (updated !== original) {
      backups.push({ filePath, original });
      fs.writeFileSync(filePath, updated);
    }
  }

  return backups;
}

function restoreEntitlements(backups) {
  for (const backup of backups) {
    fs.writeFileSync(backup.filePath, backup.original);
  }
}

function isPhone(device) {
  return typeof device.name === 'string' && device.name.startsWith('iPhone');
}

function pickSimulator(devices, preferredName) {
  const normalized = devices.filter((device) => device && device.isAvailable);

  if (preferredName) {
    const exactMatch = normalized.find((device) => device.name === preferredName);
    if (exactMatch) {
      return exactMatch;
    }

    const partialMatch = normalized.find((device) => device.name.includes(preferredName));
    if (partialMatch) {
      return partialMatch;
    }
  }

  return (
    normalized.find((device) => device.state === 'Booted' && isPhone(device)) ||
    normalized.find((device) => isPhone(device)) ||
    normalized.find((device) => device.state === 'Booted') ||
    normalized[0] ||
    null
  );
}

function main() {
  const passthroughArgs = process.argv.slice(2);
  if (passthroughArgs.includes('--help') || passthroughArgs.includes('-h')) {
    printHelp();
    return;
  }

  const preferredName = process.env.IOS_SIMULATOR?.trim() || null;
  const projectRoot = path.resolve(__dirname, '..');
  const entitlementsBackups = [];
  let exitCode = 0;

  try {
    spawnSync('open', ['-a', 'Simulator'], { stdio: 'ignore' });

    const simulators = runJson('xcrun', ['simctl', 'list', 'devices', 'available', '-j']);
    const allDevices = Object.values(simulators.devices || {}).flat();
    const selected = pickSimulator(allDevices, preferredName);

    if (!selected) {
      throw new Error('No available iOS simulators were found.');
    }

    console.log(`Using simulator: ${selected.name} (${selected.udid})`);

    if (selected.state !== 'Booted') {
      spawnSync('xcrun', ['simctl', 'boot', selected.udid], { stdio: 'ignore' });
    }

    run('xcrun', ['simctl', 'bootstatus', selected.udid, '-b']);
    entitlementsBackups.push(...stripSigningEntitlements(projectRoot));
    run('npx', ['expo', 'run:ios', '--device', selected.udid, ...passthroughArgs]);
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : 'Unable to start the iOS simulator build.',
    );
    exitCode = error && typeof error.status === 'number' ? error.status : 1;
  } finally {
    restoreEntitlements(entitlementsBackups);
  }

  if (exitCode) {
    process.exit(exitCode);
  }
}

main();
