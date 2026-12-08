import { create } from 'zustand';
import { ADS_ENABLED } from '../../config/ads';

type AdsModule = typeof import('react-native-google-mobile-ads');

// Dynamic require — react-native-google-mobile-ads needs a native build.
// On Expo Go / web / Jest the module is unavailable: no ads, no crash.
let adsModule: AdsModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  adsModule = require('react-native-google-mobile-ads');
} catch {
  // Native module unavailable
}

export function getAdsModule(): AdsModule | null {
  return adsModule;
}

interface AdsState {
  /** True once consent allows ad requests and the SDK is initialized. */
  canShowAds: boolean;
}

export const useAdsStore = create<AdsState>(() => ({ canShowAds: false }));

let started = false;
let sdkInitialized = false;

/** Initializes the SDK the first time ads are allowed; hides them when they no longer are. */
async function applyConsent(canRequestAds: boolean): Promise<void> {
  if (!adsModule) return;
  if (!canRequestAds) {
    useAdsStore.setState({ canShowAds: false });
    return;
  }
  if (!sdkInitialized) {
    sdkInitialized = true;
    try {
      await adsModule.default().initialize();
    } catch (e) {
      if (__DEV__) console.warn('MobileAds init error:', e);
    }
  }
  useAdsStore.setState({ canShowAds: true });
}

/**
 * GDPR: asks Google's UMP SDK for consent (it shows the form only when needed,
 * e.g. first launch in the EEA, and stores the choice itself), then initializes
 * the SDK only if ads may be requested. A failed update falls back to the
 * stored choice. Safe to call more than once.
 */
export async function initAds(): Promise<void> {
  if (!ADS_ENABLED || !adsModule || started) return;
  started = true;

  try {
    await adsModule.AdsConsent.gatherConsent();
  } catch (e) {
    if (__DEV__) console.warn('Ads consent error:', e);
  }

  let canRequestAds = false;
  try {
    const info = await adsModule.AdsConsent.getConsentInfo();
    canRequestAds = info.canRequestAds === true;
  } catch {
    // Unknown consent state → no ads
  }
  await applyConsent(canRequestAds);
}

/** True when UMP requires a way to change the consent choice (EEA / UK users). */
export async function isPrivacyOptionsRequired(): Promise<boolean> {
  if (!ADS_ENABLED || !adsModule) return false;
  try {
    const info = await adsModule.AdsConsent.getConsentInfo();
    return info.privacyOptionsRequirementStatus === adsModule.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    return false;
  }
}

/** Settings › "Paramètres de confidentialité": reopens the consent form and applies the new choice. */
export async function openPrivacyOptions(): Promise<void> {
  if (!ADS_ENABLED || !adsModule) return;
  try {
    const info = await adsModule.AdsConsent.showPrivacyOptionsForm();
    await applyConsent(info.canRequestAds === true);
  } catch (e) {
    if (__DEV__) console.warn('Privacy options form error:', e);
  }
}
