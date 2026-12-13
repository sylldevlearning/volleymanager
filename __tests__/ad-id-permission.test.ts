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

  it('ships as 1.2.7 (18)', () => {
    expect(appJson.version).toBe('1.2.7');
    expect(appJson.android.versionCode).toBe(18);
    expect(APP_VERSION).toBe('1.2.7');
  });
});
