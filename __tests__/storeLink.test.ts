import { Linking } from 'react-native';
import { openStoreListing, PLAY_STORE_APP_URL, PLAY_STORE_WEB_URL } from '../src/features/review/storeLink';

describe('openStoreListing', () => {
  let openURL: jest.SpyInstance;

  beforeEach(() => {
    openURL = jest.spyOn(Linking, 'openURL');
  });

  afterEach(() => openURL.mockRestore());

  it('points to this app on Google Play', () => {
    expect(PLAY_STORE_APP_URL).toBe('market://details?id=com.sylldevlearning.volleymanager');
    expect(PLAY_STORE_WEB_URL).toBe('https://play.google.com/store/apps/details?id=com.sylldevlearning.volleymanager');
  });

  it('opens the Play Store app', async () => {
    openURL.mockResolvedValue(true);
    expect(await openStoreListing()).toBe(true);
    expect(openURL).toHaveBeenCalledWith(PLAY_STORE_APP_URL);
  });

  it('falls back to the web page without the Play Store app', async () => {
    openURL.mockRejectedValueOnce(new Error('no handler')).mockResolvedValueOnce(true);
    expect(await openStoreListing()).toBe(true);
    expect(openURL).toHaveBeenLastCalledWith(PLAY_STORE_WEB_URL);
  });

  it('returns false when nothing can open the page', async () => {
    openURL.mockRejectedValue(new Error('no browser'));
    expect(await openStoreListing()).toBe(false);
  });
});
