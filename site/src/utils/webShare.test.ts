import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  canShareFiles,
  canShareText,
  dataUrlToFile,
  deliverFiles,
  getShareMode,
  isIOS,
  isLinkedInInAppBrowser,
  isTouchDevice,
  shareFiles,
  shareText,
  type ShareEnv,
} from './webShare';

const png = new File(['x'], 'card.png', { type: 'image/png' });
const env = (overrides: Partial<ShareEnv> = {}): ShareEnv => ({
  canShare: () => true,
  share: vi.fn().mockResolvedValue(undefined),
  writeText: vi.fn().mockResolvedValue(undefined),
  isTouchDevice: true,
  isIOS: false,
  ...overrides,
});
const cards = [1, 2, 3].map(
  (n) => new File(['x'], `wrapped_2026_0${n}.png`, { type: 'image/png' }),
);
const domError = (name: string) => Object.assign(new Error(name), { name });

describe('getShareMode', () => {
  it('uses native on a touch device that can share the file', () => {
    expect(getShareMode([png], env())).toBe('native');
  });
  it('uses download on desktop even when canShare is true', () => {
    expect(getShareMode([png], env({ isTouchDevice: false }))).toBe('download');
  });
  it('uses download when canShare is missing', () => {
    expect(getShareMode([png], env({ canShare: undefined }))).toBe('download');
  });
  it('uses download when canShare returns false', () => {
    expect(getShareMode([png], env({ canShare: () => false }))).toBe('download');
  });
  it('passes every file to canShare', () => {
    const canShare = vi.fn().mockReturnValue(true);
    getShareMode(cards, env({ canShare }));
    expect(canShare).toHaveBeenCalledWith({ files: cards });
  });
});

describe('deliverFiles', () => {
  const pdf = new File(['x'], 'wrapped_2026.pdf', { type: 'application/pdf' });

  it('keeps a PNG for the share sheet on a touch device', () => {
    const download = vi.fn();
    expect(deliverFiles([png], env(), download)).toBe('phone');
    expect(download).not.toHaveBeenCalled();
  });
  it('downloads a PNG on a touch device that cannot share it', () => {
    const download = vi.fn();
    expect(deliverFiles([png], env({ canShare: () => false }), download)).toBe('download');
    expect(download).toHaveBeenCalledWith(png);
  });
  it('keeps every file for the iPhone prompt on iPhone', () => {
    const download = vi.fn();
    expect(deliverFiles([pdf], env({ isIOS: true }), download)).toBe('ios');
    expect(deliverFiles([png], env({ isIOS: true }), download)).toBe('ios');
    expect(download).not.toHaveBeenCalled();
  });
  it('downloads every file on desktop', () => {
    const download = vi.fn();
    expect(deliverFiles([pdf], env({ isTouchDevice: false }), download)).toBe('download');
    expect(deliverFiles([png], env({ isTouchDevice: false }), download)).toBe('download');
    expect(download).toHaveBeenCalledTimes(2);
  });
  it('keeps the cards for the phone prompt on a touch device that can share them', () => {
    const download = vi.fn();
    expect(deliverFiles(cards, env(), download)).toBe('phone');
    expect(download).not.toHaveBeenCalled();
  });
  it('downloads each card on a touch device that cannot share them', () => {
    const download = vi.fn();
    expect(deliverFiles(cards, env({ canShare: () => false }), download)).toBe('download');
    expect(download).toHaveBeenCalledTimes(3);
  });
});

describe('canShareFiles', () => {
  it('returns true on a touch device with canShare', () => {
    expect(canShareFiles(env())).toBe(true);
  });
  it('returns false on desktop', () => {
    expect(canShareFiles(env({ isTouchDevice: false }))).toBe(false);
  });
  it('returns false when canShare is missing', () => {
    expect(canShareFiles(env({ canShare: undefined }))).toBe(false);
  });
});

describe('shareFiles', () => {
  it('calls share in the same tick as the call', () => {
    const e = env();
    void shareFiles([png], 't', {}, e);
    expect(e.share).toHaveBeenCalledTimes(1);
  });
  it('copies the text and shares the file with the text', async () => {
    const e = env();
    expect(await shareFiles([png], 'post text', {}, e)).toBe('shared');
    expect(e.writeText).toHaveBeenCalledWith('post text');
    expect(e.share).toHaveBeenCalledWith({ files: [png], text: 'post text' });
  });
  it('shares only the file when fileOnly is set, and still copies the text', async () => {
    const e = env();
    expect(await shareFiles([png], 'post text', { fileOnly: true }, e)).toBe('shared');
    expect(e.writeText).toHaveBeenCalledWith('post text');
    expect(e.share).toHaveBeenCalledWith({ files: [png] });
  });
  it('returns cancelled on AbortError', async () => {
    const e = env({ share: vi.fn().mockRejectedValue(domError('AbortError')) });
    expect(await shareFiles([png], 't', {}, e)).toBe('cancelled');
  });
  it('returns failed on other errors', async () => {
    const e = env({ share: vi.fn().mockRejectedValue(domError('NotAllowedError')) });
    expect(await shareFiles([png], 't', {}, e)).toBe('failed');
  });
  it('returns failed when share is missing', async () => {
    expect(await shareFiles([png], 't', {}, env({ share: undefined }))).toBe('failed');
  });
  it('still shares when writeText rejects', async () => {
    const e = env({ writeText: vi.fn().mockRejectedValue(domError('NotAllowedError')) });
    expect(await shareFiles([png], 't', {}, e)).toBe('shared');
  });
  it('still shares when writeText is missing', async () => {
    expect(await shareFiles([png], 't', {}, env({ writeText: undefined }))).toBe('shared');
  });
  it('shares every file in one call', async () => {
    const e = env();
    await shareFiles(cards, 'post', { fileOnly: true }, e);
    expect(e.share).toHaveBeenCalledWith({ files: cards });
    expect(e.writeText).toHaveBeenCalledWith('post');
  });
});

describe('shareText', () => {
  it('calls share in the same tick as the call', () => {
    const e = env();
    void shareText('t', e);
    expect(e.share).toHaveBeenCalledTimes(1);
  });
  it('copies the text and shares only the text', async () => {
    const e = env();
    expect(await shareText('post text', e)).toEqual({ result: 'shared', copied: true });
    expect(e.writeText).toHaveBeenCalledWith('post text');
    expect(e.share).toHaveBeenCalledWith({ text: 'post text' });
  });
  it('returns cancelled on AbortError', async () => {
    const e = env({ share: vi.fn().mockRejectedValue(domError('AbortError')) });
    expect((await shareText('t', e)).result).toBe('cancelled');
  });
  it('returns failed on other errors', async () => {
    const e = env({ share: vi.fn().mockRejectedValue(domError('NotAllowedError')) });
    expect((await shareText('t', e)).result).toBe('failed');
  });
  it('returns failed and does not copy when share is missing', async () => {
    const e = env({ share: undefined });
    expect(await shareText('t', e)).toEqual({ result: 'failed', copied: false });
    expect(e.writeText).not.toHaveBeenCalled();
  });
  it('still shares when writeText rejects, and reports the copy failure', async () => {
    const e = env({ writeText: vi.fn().mockRejectedValue(domError('NotAllowedError')) });
    expect(await shareText('t', e)).toEqual({ result: 'shared', copied: false });
  });
  it('still shares when writeText is missing', async () => {
    expect(await shareText('t', env({ writeText: undefined }))).toEqual({
      result: 'shared',
      copied: false,
    });
  });
});

describe('canShareText', () => {
  it('returns true when share exists', () => {
    expect(canShareText(env())).toBe(true);
  });
  it('returns false when share is missing', () => {
    expect(canShareText(env({ share: undefined }))).toBe(false);
  });
});

describe('dataUrlToFile', () => {
  it('builds a File with the name and MIME type of the data URL', async () => {
    const file = await dataUrlToFile('data:image/png;base64,iVBORw0KGgo=', 'card.png');
    expect(file.name).toBe('card.png');
    expect(file.type).toBe('image/png');
    expect(file.size).toBe(8);
  });
});

describe('isTouchDevice', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns true when the primary pointer is coarse', () => {
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({ matches: query === '(pointer: coarse)' }),
    });
    expect(isTouchDevice()).toBe(true);
  });

  it('returns false when the primary pointer is fine', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(isTouchDevice()).toBe(false);
  });
});

describe('isLinkedInInAppBrowser', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns true in the LinkedIn app browser', () => {
    vi.stubGlobal('navigator', {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.1',
    });
    expect(isLinkedInInAppBrowser()).toBe(true);
  });

  it('returns false in Safari', () => {
    vi.stubGlobal('navigator', {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    });
    expect(isLinkedInInAppBrowser()).toBe(false);
  });
});

describe('isIOS', () => {
  const iphone =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const mac =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  const android =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

  it('returns true on iPhone', () => {
    expect(isIOS(iphone, 5)).toBe(true);
  });
  it('returns true on iPad, which reports a Mac user agent with touch points', () => {
    expect(isIOS(mac, 5)).toBe(true);
  });
  it('returns false on a Mac without touch', () => {
    expect(isIOS(mac, 0)).toBe(false);
  });
  it('returns false on Android', () => {
    expect(isIOS(android, 5)).toBe(false);
  });
});
