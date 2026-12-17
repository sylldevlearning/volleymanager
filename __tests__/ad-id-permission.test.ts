import fs from 'fs';
import path from 'path';
import { ADS_ENABLED } from '../src/config/ads';
import { APP_VERSION } from '../src/utils/constants';

const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app.json'), 'utf8')).expo;
const AD_PERMISSIONS = [
  'com.google.android.gms.permission.AD_ID',
  'android.permission.ACCESS_ADSERVICES_AD_ID',
  'android.permission.ACCESS_ADSERVICES_ATTRIBUTION',
  'android.permission.ACCESS_ADSERVICES_TOPICS',
];

describe('1.2.7 — advertising ID follows the ads switch', () => {
  it.each(AD_PERMISSIONS)('blocks %s while ads are off, and only then', (permission) => {
    const blocked: string[] = appJson.android.blockedPermissions ?? [];
    expect(blocked.includes(permission)).toBe(!ADS_ENABLED);
  });

  it('never requests an advertising permission explicitly while ads are off', () => {
    const requested: string[] = appJson.android.permissions ?? [];
    if (!ADS_ENABLED) AD_PERMISSIONS.forEach((permission) => expect(requested).not.toContain(permission));
  });

  // The AD_ID block shipped in 1.2.7 (18); later versions keep it and move the code up
  it('ships after 1.2.7 (18), one version everywhere', () => {
    expect(appJson.version).toBe('1.3.0');
    expect(appJson.android.versionCode).toBe(19);
    expect(APP_VERSION).toBe(appJson.version);
    expect(require('../package.json').version).toBe(appJson.version);
  });
});
