import { Linking } from 'react-native';

const PACKAGE = 'com.sylldevlearning.volleymanager';
export const PLAY_STORE_APP_URL = `market://details?id=${PACKAGE}`;
export const PLAY_STORE_WEB_URL = `https://play.google.com/store/apps/details?id=${PACKAGE}`;

/**
 * Opens the Play Store listing so the user can rate the app and post ideas in a
 * review. Not the in-app review API: Google forbids starting it from a button
 * (its quota may show nothing). Falls back to the web page without the Play app.
 */
export async function openStoreListing(): Promise<boolean> {
  for (const url of [PLAY_STORE_APP_URL, PLAY_STORE_WEB_URL]) {
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      // try the next one
    }
  }
  return false;
}
