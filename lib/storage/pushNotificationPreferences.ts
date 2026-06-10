import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const PUSH_OPT_OUT_KEY = 'tmaps.push.opt_out';
const isWeb = Platform.OS === 'web';

function getWebStorage() {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage;
}

export async function readPushOptOut() {
  if (isWeb) {
    return getWebStorage()?.getItem(PUSH_OPT_OUT_KEY) === 'true';
  }
  return (await SecureStore.getItemAsync(PUSH_OPT_OUT_KEY)) === 'true';
}

export async function writePushOptOut(value: boolean) {
  if (isWeb) {
    const storage = getWebStorage();
    if (!storage) {
      return;
    }
    if (value) {
      storage.setItem(PUSH_OPT_OUT_KEY, 'true');
      return;
    }
    storage.removeItem(PUSH_OPT_OUT_KEY);
    return;
  }

  if (value) {
    await SecureStore.setItemAsync(PUSH_OPT_OUT_KEY, 'true');
    return;
  }

  await SecureStore.deleteItemAsync(PUSH_OPT_OUT_KEY);
}
