import type { RefObject } from 'react';
import { Alert, Platform, type View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';
import { TRADEMARK_NAME } from '@/lib/branding';

const SHARE_FILENAME = 'vitality-score.png';
const SHARE_DIALOG_TITLE = `Share your ${TRADEMARK_NAME}`;
const SHARE_CONFIRM_TITLE = 'Before you share';
const SHARE_CONFIRM_MESSAGE =
  'You are responsible for what you choose to share. This image may contain personal health information, and once you share it, others may save, forward, or redistribute it. Only continue if you are comfortable sharing it with the people or services you choose.';

const isUserCancellation = (error: unknown): boolean =>
  error instanceof Error && (error.name === 'AbortError' || error.name === 'NotAllowedError');

async function confirmVitalityShare(): Promise<boolean> {
  if (Platform.OS === 'web') {
    if (typeof window?.confirm === 'function') {
      return window.confirm(`${SHARE_CONFIRM_TITLE}\n\n${SHARE_CONFIRM_MESSAGE}`);
    }
    return true;
  }

  return new Promise((resolve) => {
    Alert.alert(SHARE_CONFIRM_TITLE, SHARE_CONFIRM_MESSAGE, [
      {
        text: 'Cancel',
        style: 'cancel',
        onPress: () => resolve(false),
      },
      {
        text: 'Continue Sharing',
        onPress: () => resolve(true),
      },
    ]);
  });
}

/**
 * Snapshot an off-screen Vitality Score card to a PNG and hand it to the OS share sheet.
 *
 * Native: capture to a temp file, then `expo-sharing`. Web: capture to a data URI, then the
 * Web Share API when files are supported, otherwise a plain download. User cancellation is
 * swallowed silently; only real failures surface an alert.
 */
export async function shareVitalityScoreImage(ref: RefObject<View | null>): Promise<void> {
  const node = ref.current;
  if (!node) return;
  if (!(await confirmVitalityShare())) return;

  try {
    if (Platform.OS === 'web') {
      const dataUri = await captureRef(node, { format: 'png', quality: 1, result: 'data-uri' });
      await shareOnWeb(dataUri);
      return;
    }

    const uri = await captureRef(node, { format: 'png', quality: 1, result: 'tmpfile' });
    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Sharing unavailable', 'Sharing is not available on this device.');
      return;
    }
    await Sharing.shareAsync(uri, {
      mimeType: 'image/png',
      dialogTitle: SHARE_DIALOG_TITLE,
      UTI: 'public.png',
    });
  } catch (error) {
    if (isUserCancellation(error)) return;
    console.warn(`Failed to share ${TRADEMARK_NAME} image`, error);
    Alert.alert(
      'Could not create image',
      `Something went wrong creating your ${TRADEMARK_NAME} image. Please try again.`,
    );
  }
}

async function shareOnWeb(dataUri: string): Promise<void> {
  const response = await fetch(dataUri);
  const blob = await response.blob();
  const file = new File([blob], SHARE_FILENAME, { type: 'image/png' });

  const nav = navigator as Navigator & {
    canShare?: (data?: { files?: File[] }) => boolean;
  };

  if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: SHARE_DIALOG_TITLE });
      return;
    } catch (error) {
      if (isUserCancellation(error)) return;
      // Fall through to download for any non-cancellation share failure.
    }
  }

  downloadDataUri(dataUri);
}

function downloadDataUri(dataUri: string): void {
  const link = document.createElement('a');
  link.href = dataUri;
  link.download = SHARE_FILENAME;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
