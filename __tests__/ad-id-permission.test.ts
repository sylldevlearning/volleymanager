import fs from 'fs';
import path from 'path';
import { ADS_ENABLED } from '../src/config/ads';
import { APP_VERSION } from '../src/utils/constants';

const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app.json'), 'utf8')).expo;
const AD_ID = 'com.google.android.gms.permission.AD_ID';

describe('1.2.7 — advertising ID follows the ads switch', () => {
  it('blocks AD_ID while ads are off, and only then', () => {
    const blocked: string[] = appJson.android.blockedPermissions ?? [];
    expect(blocked.includes(AD_ID)).toBe(!ADS_ENABLED);
  });

  it('never requests AD_ID explicitly while ads are off', () => {
    const requested: string[] = appJson.android.permissions ?? [];
    if (!ADS_ENABLED) expect(requested).not.toContain(AD_ID);
  });

  it('ships as 1.2.7 (17)', () => {
    expect(appJson.version).toBe('1.2.7');
    expect(appJson.android.versionCode).toBe(17);
    expect(APP_VERSION).toBe('1.2.7');
  });
});
