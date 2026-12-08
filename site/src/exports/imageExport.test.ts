import { describe, expect, it } from 'vitest';
import { isWebKit } from './imageExport';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  firefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0',
};

describe('isWebKit', () => {
  it('returns true for Safari and every iPhone browser', () => {
    expect(isWebKit(UA.iphoneSafari)).toBe(true);
    expect(isWebKit(UA.iphoneChrome)).toBe(true);
    expect(isWebKit(UA.macSafari)).toBe(true);
  });
  it('returns false for Chrome on desktop and Android, and for Firefox', () => {
    expect(isWebKit(UA.macChrome)).toBe(false);
    expect(isWebKit(UA.androidChrome)).toBe(false);
    expect(isWebKit(UA.firefox)).toBe(false);
  });
});
