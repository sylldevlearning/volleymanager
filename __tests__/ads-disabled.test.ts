import React from 'react';
import fs from 'fs';
import path from 'path';
import { render } from '@testing-library/react-native';

const mockGatherConsent = jest.fn().mockResolvedValue({});
const mockGetConsentInfo = jest.fn().mockResolvedValue({ canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' });
const mockShowPrivacyOptionsForm = jest.fn().mockResolvedValue({ canRequestAds: true });
const mockInitialize = jest.fn().mockResolvedValue([]);

jest.mock('react-native-google-mobile-ads', () => {
  const { View } = jest.requireActual('react-native');
  const R = jest.requireActual('react');
  return {
    __esModule: true,
    default: () => ({ initialize: mockInitialize }),
    AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED', NOT_REQUIRED: 'NOT_REQUIRED' },
    AdsConsent: { gatherConsent: mockGatherConsent, getConsentInfo: mockGetConsentInfo, showPrivacyOptionsForm: mockShowPrivacyOptionsForm },
    BannerAd: (props: object) => R.createElement(View, { ...props, testID: 'banner-ad' }),
    BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: 'ANCHORED_ADAPTIVE_BANNER' },
    TestIds: { BANNER: 'test-banner' },
  };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { ADS_ENABLED } = require('../src/config/ads') as typeof import('../src/config/ads');
const svc = require('../src/features/ads/adsService') as typeof import('../src/features/ads/adsService');
const { AdBanner } = require('../src/components/ads/AdBanner') as typeof import('../src/components/ads/AdBanner');
/* eslint-enable @typescript-eslint/no-require-imports */

describe('1.2.6 — ads switched off (ADS_ENABLED = false)', () => {
  it('the single switch is off', () => {
    expect(ADS_ENABLED).toBe(false);
  });

  it('AdMob is never initialized and no consent form is shown', async () => {
    await svc.initAds();
    expect(mockGatherConsent).not.toHaveBeenCalled();
    expect(mockInitialize).not.toHaveBeenCalled();
    expect(svc.useAdsStore.getState().canShowAds).toBe(false);
  });

  it('no privacy options row, and the form never opens', async () => {
    expect(await svc.isPrivacyOptionsRequired()).toBe(false);
    await svc.openPrivacyOptions();
    expect(mockShowPrivacyOptionsForm).not.toHaveBeenCalled();
    expect(mockInitialize).not.toHaveBeenCalled();
  });

  it('the banner renders nothing, not even an empty container', () => {
    svc.useAdsStore.setState({ canShowAds: true });
    const { toJSON } = render(React.createElement(AdBanner, { unitId: 'ca-app-pub-x' }));
    expect(toJSON()).toBeNull();
    svc.useAdsStore.setState({ canShowAds: false });
  });

  it('the AdMob code stays in place so it can be switched back on', () => {
    const root = path.join(__dirname, '..');
    expect(fs.readFileSync(path.join(root, 'app.config.ts'), 'utf8')).toContain('react-native-google-mobile-ads');
    expect(fs.existsSync(path.join(root, 'src/components/ads/AdBanner.tsx'))).toBe(true);
  });
});
