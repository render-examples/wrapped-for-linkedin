import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildShareText, generateLinkedInShareUrl, openLinkedInShare } from './linkedinShareLink';

const textOf = (url: string) => new URL(url).searchParams.get('text');

describe('generateLinkedInShareUrl', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with the badge sentence when the user has a badge', () => {
    vi.useFakeTimers({ now: new Date(2026, 10, 1) });
    const url = generateLinkedInShareUrl({
      impressions: '1.2M',
      membersReached: '300K',
      year: 2026,
      topBadgeSentence: 'I hit a million impressions on LinkedIn this year. Did you?',
    });
    expect(url.startsWith('https://www.linkedin.com/feed/?shareActive=true&text=')).toBe(true);
    expect(textOf(url)).toBe(
      'I hit a million impressions on LinkedIn this year. Did you?\n\n' +
        'Get your Wrapped for LinkedIn 2026: https://wrappedforlinkedin.onrender.com/\n\n' +
        '#WrappedForLinkedIn #2026Recap #Render',
    );
  });

  it('names the current year in the call to action, not the data year', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 15) });
    const url = generateLinkedInShareUrl({
      impressions: '1.2M',
      membersReached: '300K',
      year: 2026,
      topBadgeSentence: 'I hit a million impressions on LinkedIn this year. Did you?',
    });
    expect(textOf(url)).toContain('Get your Wrapped for LinkedIn 2027: ');
    expect(textOf(url)).toContain('#2026Recap');
  });

  it('keeps the stats text when the user has no badge', () => {
    const url = generateLinkedInShareUrl({ impressions: '50K', membersReached: '20K', year: 2026 });
    expect(textOf(url)).toBe(
      '🎁 Just got my Wrapped for LinkedIn 2026!\n\n' +
        'This year: 50K impressions, 20K people reached, and countless connections that mattered.\n\n' +
        "What's your LinkedIn story? Get yours here: https://wrappedforlinkedin.onrender.com/\n\n" +
        '#WrappedForLinkedIn #2026Recap #Render',
    );
  });

  it('keeps shareActive and the text when the stats are empty', () => {
    const url = new URL(
      generateLinkedInShareUrl({ impressions: '', membersReached: '', year: 2026 }),
    );
    expect(url.searchParams.get('shareActive')).toBe('true');
    expect(url.searchParams.get('text')).toContain('0 impressions');
  });
});

describe('buildShareText', () => {
  it('keeps the badge and hashtags in a photo caption without a link', () => {
    const caption = buildShareText(
      {
        impressions: '1.2M',
        membersReached: '300K',
        year: 2026,
        topBadgeSentence: 'I hit a million impressions.',
      },
      { includeUrl: false },
    );
    expect(caption).toBe('I hit a million impressions.\n\n#WrappedForLinkedIn #2026Recap #Render');
  });

  it('keeps the stats and the question in a photo caption without a link', () => {
    const caption = buildShareText(
      { impressions: '50K', membersReached: '20K', year: 2026 },
      { includeUrl: false },
    );
    expect(caption).toBe(
      '🎁 Just got my Wrapped for LinkedIn 2026!\n\n' +
        'This year: 50K impressions, 20K people reached, and countless connections that mattered.\n\n' +
        "What's your LinkedIn story?\n\n" +
        '#WrappedForLinkedIn #2026Recap #Render',
    );
  });
});

describe('openLinkedInShare', () => {
  const input = { impressions: '50K', membersReached: '20K', year: 2026 };

  it('opens LinkedIn even when the copy fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    const open = vi.fn();
    const copied = await openLinkedInShare(input, { writeText, open });
    expect(open).toHaveBeenCalledOnce();
    expect(copied).toBe(false);
  });

  it('copies the post text on every device, because iPadOS can open the LinkedIn app with a fine pointer', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const open = vi.fn();
    const copied = await openLinkedInShare(input, { writeText, open });
    expect(writeText).toHaveBeenCalledWith(textOf(generateLinkedInShareUrl(input)));
    expect(open).toHaveBeenCalledWith(generateLinkedInShareUrl(input), '_blank');
    expect(copied).toBe(true);
  });

  it('copies and opens the composer with the same link-free caption', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const open = vi.fn();
    const caption = buildShareText(input, { includeUrl: false });
    await openLinkedInShare(caption, { writeText, open });
    expect(writeText).toHaveBeenCalledWith(caption);
    expect(textOf(open.mock.calls[0][0])).toBe(caption);
  });
});
