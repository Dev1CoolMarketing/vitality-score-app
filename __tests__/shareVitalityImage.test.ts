import { type View } from 'react-native';
import * as MailComposer from 'expo-mail-composer';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import {
  downloadVitalityScoreImage,
  downloadVitalityScorePdf,
  emailVitalityScoreImage,
} from '@/lib/shareVitalityImage';

describe('Vitality report exports', () => {
  const ref = { current: {} as View };

  afterEach(() => jest.clearAllMocks());

  it('opens an email draft with the image attached', async () => {
    await emailVitalityScoreImage(ref);
    expect(captureRef).toHaveBeenCalledWith(ref.current, {
      format: 'png', quality: 1, result: 'tmpfile',
    });
    expect(MailComposer.composeAsync).toHaveBeenCalledWith(expect.objectContaining({
      attachments: ['file:///tmp/vitality-score.png'],
      subject: 'My Vitality Score',
    }));
  });

  it('opens the save/share sheet for an image', async () => {
    await downloadVitalityScoreImage(ref);
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///tmp/vitality-score.png', {
      dialogTitle: 'Save or share image', mimeType: 'image/png', UTI: 'public.png',
    });
  });

  it('creates and shares a PDF', async () => {
    await downloadVitalityScorePdf(ref);
    expect(Print.printToFileAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('data:image/png;base64,'),
    });
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///tmp/vitality-score.pdf', {
      dialogTitle: 'Save or share PDF', mimeType: 'application/pdf', UTI: 'com.adobe.pdf',
    });
  });
});
