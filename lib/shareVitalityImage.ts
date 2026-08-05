import type { RefObject } from 'react';
import { Alert, Platform, type View } from 'react-native';
import * as MailComposer from 'expo-mail-composer';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { TRADEMARK_NAME } from '@/lib/branding';

const IMAGE_FILENAME = 'vitality-score.png';
const SHARE_EMAIL_SUBJECT = `My ${TRADEMARK_NAME}`;
const SHARE_EMAIL_BODY = `I am sharing my ${TRADEMARK_NAME} report. Please see the attached image.`;

const isUserCancellation = (error: unknown): boolean =>
  error instanceof Error && (error.name === 'AbortError' || error.name === 'NotAllowedError');

const getNode = (ref: RefObject<View | null>) => ref.current;

export async function emailVitalityScoreImage(ref: RefObject<View | null>): Promise<void> {
  const node = getNode(ref);
  if (!node) return;
  try {
    if (Platform.OS === 'web') {
      const dataUri = await captureRef(node, { format: 'png', quality: 1, result: 'data-uri' });
      downloadDataUri(dataUri, IMAGE_FILENAME);
      Alert.alert('Image downloaded', `Attach the downloaded ${IMAGE_FILENAME} to your email.`);
      return;
    }
    const uri = await captureRef(node, { format: 'png', quality: 1, result: 'tmpfile' });
    if (!(await MailComposer.isAvailableAsync())) {
      Alert.alert('Email unavailable', 'Set up an email account on this device, then try again. Email attachments are not available in the iOS Simulator.');
      return;
    }
    await MailComposer.composeAsync({ attachments: [uri], body: SHARE_EMAIL_BODY, subject: SHARE_EMAIL_SUBJECT });
  } catch (error) {
    handleExportError(error, 'email');
  }
}

export async function downloadVitalityScoreImage(ref: RefObject<View | null>): Promise<void> {
  const node = getNode(ref);
  if (!node) return;
  try {
    const result = Platform.OS === 'web' ? 'data-uri' : 'tmpfile';
    const uri = await captureRef(node, { format: 'png', quality: 1, result });
    if (Platform.OS === 'web') {
      downloadDataUri(uri, IMAGE_FILENAME);
      return;
    }
    await shareFile(uri, 'image/png', 'public.png', 'Save or share image');
  } catch (error) {
    handleExportError(error, 'image');
  }
}

export async function downloadVitalityScorePdf(ref: RefObject<View | null>): Promise<void> {
  const node = getNode(ref);
  if (!node) return;
  try {
    const base64 = await captureRef(node, { format: 'png', quality: 1, result: 'base64' });
    const { uri } = await Print.printToFileAsync({ html: buildPdfHtml(base64) });
    if (Platform.OS !== 'web') {
      await shareFile(uri, 'application/pdf', 'com.adobe.pdf', 'Save or share PDF');
    }
  } catch (error) {
    handleExportError(error, 'PDF');
  }
}

export const shareVitalityScoreImage = emailVitalityScoreImage;

async function shareFile(uri: string, mimeType: string, UTI: string, dialogTitle: string) {
  if (!(await Sharing.isAvailableAsync())) {
    Alert.alert('Saving unavailable', 'Saving or sharing files is not available on this device.');
    return;
  }
  await Sharing.shareAsync(uri, { dialogTitle, mimeType, UTI });
}

function buildPdfHtml(base64Image: string): string {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>@page { margin: 24px; } body { margin: 0; background: #F7F3E8; display: flex; align-items: center; justify-content: center; } img { display: block; width: 100%; height: auto; object-fit: contain; }</style></head><body><img src="data:image/png;base64,${base64Image}" alt="${TRADEMARK_NAME} report" /></body></html>`;
}

function handleExportError(error: unknown, output: string): void {
  if (isUserCancellation(error)) return;
  console.warn(`Failed to create ${TRADEMARK_NAME} ${output}`, error);
  Alert.alert(`Could not create ${output}`, `Something went wrong creating your ${TRADEMARK_NAME} ${output}. Please try again.`);
}

function downloadDataUri(dataUri: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUri;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
