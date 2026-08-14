import { useCallback, useEffect, useRef } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

import { applyOtaUpdate, resolveAvailableAppUpdate } from '@/lib/appUpdateChecks';
import { TRADEMARK_NAME } from '@/lib/branding';
import { getTraceErrorDetails, recordStartupTrace } from '@/lib/startupTrace';

type AppUpdateControllerProps = {
  enabled?: boolean;
};

const CHECK_COOLDOWN_MS = 1000 * 60 * 30;

async function openExternalUrl(url: string, failureTitle: string, failureMessage: string) {
  try {
    await Linking.openURL(url);
  } catch (error) {
    recordStartupTrace('app_update_open_url_failed', {
      url,
      ...getTraceErrorDetails(error),
    });
    Alert.alert(failureTitle, failureMessage);
  }
}

export function AppUpdateController({ enabled = true }: AppUpdateControllerProps) {
  const isCheckingRef = useRef(false);
  const lastCheckedAtRef = useRef(0);
  const lastPromptKeyRef = useRef<string | null>(null);
  const promptVisibleRef = useRef(false);

  const showPrompt = useCallback(
    (
      promptKey: string,
      title: string,
      message: string,
      confirmLabel: string,
      onConfirm: () => void,
    ) => {
      if (promptVisibleRef.current || lastPromptKeyRef.current === promptKey) {
        return;
      }

      promptVisibleRef.current = true;
      lastPromptKeyRef.current = promptKey;

      Alert.alert(
        title,
        message,
        [
          {
            text: 'Later',
            style: 'cancel',
            onPress: () => {
              promptVisibleRef.current = false;
            },
          },
          {
            text: confirmLabel,
            onPress: () => {
              promptVisibleRef.current = false;
              onConfirm();
            },
          },
        ],
        {
          cancelable: true,
          onDismiss: () => {
            promptVisibleRef.current = false;
          },
        },
      );
    },
    [],
  );

  const runCheck = useCallback(
    async (reason: 'launch' | 'foreground') => {
      if (!enabled || Platform.OS === 'web' || __DEV__ || isCheckingRef.current) {
        return;
      }

      const now = Date.now();
      if (reason === 'foreground' && now - lastCheckedAtRef.current < CHECK_COOLDOWN_MS) {
        return;
      }

      lastCheckedAtRef.current = now;
      isCheckingRef.current = true;

      try {
        const updatePrompt = await resolveAvailableAppUpdate({
          androidPackageName: Constants.expoConfig?.android?.package ?? null,
          bundleIdentifier: Constants.expoConfig?.ios?.bundleIdentifier ?? null,
          channel: Updates.channel,
          checkForUpdateAsync: Updates.checkForUpdateAsync,
          // nativeApplicationVersion is the installed binary's version (Info.plist /
          // versionName); expoConfig.version can report the OTA bundle's version instead,
          // which would wrongly suppress the store prompt after an OTA update.
          currentVersion: Constants.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null,
          isDevEnvironment: __DEV__,
          platformOs: Platform.OS,
          reason,
          runtimeUpdatesEnabled: Updates.isEnabled,
        });

        if (!updatePrompt) {
          return;
        }

        if (updatePrompt.kind === 'store') {
          const storeName = Platform.OS === 'android' ? 'Google Play' : 'the App Store';
          showPrompt(
            updatePrompt.promptKey,
            updatePrompt.title,
            updatePrompt.message,
            updatePrompt.confirmLabel,
            () => {
              void openExternalUrl(
                updatePrompt.storeUrl,
                `Unable to open ${Platform.OS === 'android' ? 'Google Play' : 'App Store'}`,
                `Please open ${storeName} and update ${TRADEMARK_NAME} manually.`,
              );
            },
          );
          return;
        }

        showPrompt(
          updatePrompt.promptKey,
          updatePrompt.title,
          updatePrompt.message,
          updatePrompt.confirmLabel,
          () => {
            void (async () => {
              const updateApplied = await applyOtaUpdate({
                fetchUpdateAsync: Updates.fetchUpdateAsync,
                reloadAsync: Updates.reloadAsync,
              });
              if (!updateApplied) {
                Alert.alert(
                  'Unable to update',
                  'We could not install the latest update right now. Please try again in a moment.',
                );
              }
            })();
          },
        );
      } catch (error) {
        recordStartupTrace('app_update_check_failed', {
          reason,
          ...getTraceErrorDetails(error),
        });
      } finally {
        isCheckingRef.current = false;
      }
    },
    [enabled, showPrompt],
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }

    void runCheck('launch');
  }, [enabled, runCheck]);

  useEffect(() => {
    if (!enabled || Platform.OS === 'web') {
      return;
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void runCheck('foreground');
      }
    });

    return () => {
      subscription.remove();
    };
  }, [enabled, runCheck]);

  return null;
}
