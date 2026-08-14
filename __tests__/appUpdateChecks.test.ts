import {
  applyOtaUpdate,
  isProductionChannel,
  resolveAvailableAppUpdate,
} from '@/lib/appUpdateChecks';

const APP_STORE_URL = 'https://apps.apple.com/us/app/vitality-score/id6774288154';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.coolinc.vitalityscore';

describe('isProductionChannel', () => {
  it.each(['production', 'vitality-production', 'vigor-production', 'VITALITY-PRODUCTION'])(
    'treats %s as a production channel',
    (channel) => {
      expect(isProductionChannel(channel)).toBe(true);
    },
  );

  it.each(['preview', 'development', '', null, undefined])(
    'treats %s as a non-production channel',
    (channel) => {
      expect(isProductionChannel(channel)).toBe(false);
    },
  );
});

describe('appUpdateChecks', () => {
  it('prefers a newer App Store version on the vitality production channel', async () => {
    const checkForUpdateAsync = jest.fn();
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            version: '1.0.3',
            trackViewUrl: APP_STORE_URL,
          },
        ],
      }),
    });
    const recordTrace = jest.fn();

    const prompt = await resolveAvailableAppUpdate({
      bundleIdentifier: 'com.coolinc.vitalityscore',
      channel: 'vitality-production',
      checkForUpdateAsync,
      currentVersion: '1.0.2',
      fetchImpl: fetchMock as unknown as typeof fetch,
      platformOs: 'ios',
      reason: 'launch',
      recordTrace,
      runtimeUpdatesEnabled: true,
    });

    expect(prompt).toEqual({
      kind: 'store',
      confirmLabel: 'Update',
      latestVersion: '1.0.3',
      message:
        'A newer version of Vitality Score is available in the App Store. Update now for the latest fixes and improvements.',
      promptKey: 'store:1.0.3',
      storeUrl: APP_STORE_URL,
      title: 'Update available',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://itunes.apple.com/lookup?bundleId=com.coolinc.vitalityscore&country=us',
    );
    expect(checkForUpdateAsync).not.toHaveBeenCalled();
    expect(recordTrace).toHaveBeenCalledWith(
      'app_store_update_available',
      expect.objectContaining({
        currentVersion: '1.0.2',
        latestVersion: '1.0.3',
        reason: 'launch',
      }),
    );
  });

  it('checks the App Store on the vigor production channel too', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [{ version: '2.0.0', trackViewUrl: APP_STORE_URL }] }),
    });

    const prompt = await resolveAvailableAppUpdate({
      bundleIdentifier: 'com.coolinc.vigorscore',
      channel: 'vigor-production',
      checkForUpdateAsync: jest.fn(),
      currentVersion: '1.0.2',
      fetchImpl: fetchMock as unknown as typeof fetch,
      platformOs: 'ios',
      reason: 'launch',
      recordTrace: jest.fn(),
      runtimeUpdatesEnabled: true,
    });

    expect(prompt?.kind).toBe('store');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://itunes.apple.com/lookup?bundleId=com.coolinc.vigorscore&country=us',
    );
  });

  it('skips the store check entirely on a non-production channel', async () => {
    const fetchMock = jest.fn();
    const checkForUpdateAsync = jest.fn().mockResolvedValue({ isAvailable: false });

    const prompt = await resolveAvailableAppUpdate({
      bundleIdentifier: 'com.coolinc.vitalityscore',
      channel: 'preview',
      checkForUpdateAsync,
      currentVersion: '1.0.2',
      fetchImpl: fetchMock as unknown as typeof fetch,
      platformOs: 'ios',
      reason: 'launch',
      recordTrace: jest.fn(),
      runtimeUpdatesEnabled: true,
    });

    expect(prompt).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(checkForUpdateAsync).toHaveBeenCalledTimes(1);
  });

  it('prefers a newer Play Store version when a Play URL is configured', async () => {
    const checkForUpdateAsync = jest.fn();
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => 'AF_initDataCallback({data:[[["1.0.3"]],["stuff"]]});',
    });
    const recordTrace = jest.fn();

    const prompt = await resolveAvailableAppUpdate({
      androidPackageName: 'com.coolinc.vitalityscore',
      channel: 'vitality-production',
      checkForUpdateAsync,
      currentVersion: '1.0.2',
      fetchImpl: fetchMock as unknown as typeof fetch,
      platformOs: 'android',
      playStoreUrlFallback: PLAY_STORE_URL,
      reason: 'launch',
      recordTrace,
      runtimeUpdatesEnabled: true,
    });

    expect(prompt).toEqual({
      kind: 'store',
      confirmLabel: 'Update',
      latestVersion: '1.0.3',
      message:
        'A newer version of Vitality Score is available on Google Play. Update now for the latest fixes and improvements.',
      promptKey: 'store:1.0.3',
      storeUrl: PLAY_STORE_URL,
      title: 'Update available',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://play.google.com/store/apps/details?id=com.coolinc.vitalityscore&hl=en&gl=US',
    );
    expect(checkForUpdateAsync).not.toHaveBeenCalled();
  });

  it('skips the Play lookup entirely when no Play URL is configured', async () => {
    const checkForUpdateAsync = jest.fn().mockResolvedValue({ isAvailable: false });
    const fetchMock = jest.fn();

    const prompt = await resolveAvailableAppUpdate({
      androidPackageName: 'com.coolinc.vitalityscore',
      channel: 'vitality-production',
      checkForUpdateAsync,
      currentVersion: '1.0.2',
      fetchImpl: fetchMock as unknown as typeof fetch,
      platformOs: 'android',
      playStoreUrlFallback: '',
      reason: 'launch',
      recordTrace: jest.fn(),
      runtimeUpdatesEnabled: true,
    });

    expect(prompt).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(checkForUpdateAsync).toHaveBeenCalledTimes(1);
  });

  it('falls through to the OTA check when the Play listing is not published', async () => {
    const checkForUpdateAsync = jest.fn().mockResolvedValue({ isAvailable: false });
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: async () => '',
    });
    const recordTrace = jest.fn();

    const prompt = await resolveAvailableAppUpdate({
      androidPackageName: 'com.coolinc.vitalityscore',
      channel: 'vitality-production',
      checkForUpdateAsync,
      currentVersion: '1.0.2',
      fetchImpl: fetchMock as unknown as typeof fetch,
      platformOs: 'android',
      playStoreUrlFallback: PLAY_STORE_URL,
      reason: 'launch',
      recordTrace,
      runtimeUpdatesEnabled: true,
    });

    expect(prompt).toBeNull();
    expect(checkForUpdateAsync).toHaveBeenCalledTimes(1);
    expect(recordTrace).not.toHaveBeenCalledWith('app_update_check_failed', expect.anything());
  });

  it('returns an OTA prompt when an update is available on the current channel', async () => {
    const checkForUpdateAsync = jest.fn().mockResolvedValue({
      isAvailable: true,
      manifest: { id: 'ota-update-123' },
    });
    const recordTrace = jest.fn();

    const prompt = await resolveAvailableAppUpdate({
      channel: 'preview',
      checkForUpdateAsync,
      currentVersion: '1.0.2',
      platformOs: 'ios',
      reason: 'foreground',
      recordTrace,
      runtimeUpdatesEnabled: true,
    });

    expect(prompt).toEqual({
      kind: 'ota',
      confirmLabel: 'Install',
      message:
        'A new Vitality Score update is ready to install. Update now to load the latest improvements.',
      promptKey: 'ota:ota-update-123',
      title: 'Update ready',
      updateId: 'ota-update-123',
    });
    expect(checkForUpdateAsync).toHaveBeenCalledTimes(1);
    expect(recordTrace).toHaveBeenCalledWith(
      'ota_update_available',
      expect.objectContaining({
        channel: 'preview',
        reason: 'foreground',
        updateId: 'ota-update-123',
      }),
    );
  });

  it('records update check failures and returns no prompt', async () => {
    const recordTrace = jest.fn();
    const getTraceError = jest.fn(() => ({ errorMessage: 'lookup failed' }));

    const prompt = await resolveAvailableAppUpdate({
      bundleIdentifier: 'com.coolinc.vitalityscore',
      channel: 'vitality-production',
      checkForUpdateAsync: jest.fn(),
      currentVersion: '1.0.2',
      fetchImpl: jest.fn().mockRejectedValue(new Error('lookup failed')) as unknown as typeof fetch,
      getTraceError,
      platformOs: 'ios',
      reason: 'launch',
      recordTrace,
      runtimeUpdatesEnabled: true,
    });

    expect(prompt).toBeNull();
    expect(recordTrace).toHaveBeenCalledWith(
      'app_update_check_failed',
      expect.objectContaining({
        errorMessage: 'lookup failed',
        reason: 'launch',
      }),
    );
  });

  it('records OTA apply failures and reports the install as unsuccessful', async () => {
    const fetchUpdateAsync = jest.fn().mockRejectedValue(new Error('network failed'));
    const getTraceError = jest.fn(() => ({ errorMessage: 'network failed' }));
    const recordTrace = jest.fn();
    const reloadAsync = jest.fn();

    const updateApplied = await applyOtaUpdate({
      fetchUpdateAsync,
      getTraceError,
      recordTrace,
      reloadAsync,
    });

    expect(updateApplied).toBe(false);
    expect(reloadAsync).not.toHaveBeenCalled();
    expect(recordTrace).toHaveBeenCalledWith('ota_update_apply_failed', {
      errorMessage: 'network failed',
    });
  });
});
