/**
 * Build LinkedIn share links with prefilled post text.
 */

import type { ShareInfo } from '@/types/wrappedStories';
import { currentYear } from '@utils/currentYear';
import { isTouchDevice } from '@utils/webShare';

const APP_URL = 'https://wrappedforlinkedin.onrender.com/';

type ShareTextInput = Pick<
  ShareInfo,
  'impressions' | 'membersReached' | 'year' | 'topBadgeSentence'
>;

/**
 * Build the prefilled post text. If the user has a badge, the text starts with the badge sentence.
 */
export function buildShareText({
  impressions,
  membersReached,
  year,
  topBadgeSentence,
}: ShareTextInput): string {
  const hashtags = `#WrappedForLinkedIn #${year}Recap #Render`;

  if (topBadgeSentence) {
    // The call to action names the current year, because new users get this year's Wrapped.
    return `${topBadgeSentence}\n\nGet your Wrapped for LinkedIn ${currentYear()}: ${APP_URL}\n\n${hashtags}`;
  }

  return [
    `🎁 Just got my Wrapped for LinkedIn ${year}!`,
    `This year: ${impressions || 0} impressions, ${membersReached || 0} people reached, and countless connections that mattered.`,
    `What's your LinkedIn story? Get yours here: ${APP_URL}`,
    hashtags,
  ].join('\n\n');
}

/**
 * Get the LinkedIn share URL with the prefilled post text.
 */
export function generateLinkedInShareUrl(input: ShareTextInput): string {
  return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(buildShareText(input))}`;
}

interface OpenShareEnv {
  isTouchDevice: boolean;
  writeText?: (text: string) => Promise<void>;
  open: (url: string, target: string) => unknown;
}

function getBrowserOpenShareEnv(): OpenShareEnv {
  const clipboard = navigator.clipboard;
  return {
    isTouchDevice: isTouchDevice(),
    writeText:
      typeof clipboard?.writeText === 'function' ? clipboard.writeText.bind(clipboard) : undefined,
    open: window.open.bind(window),
  };
}

/**
 * Open the LinkedIn share dialog in a new tab. Return true when the post text was copied.
 * On touch devices, also copy the post text, because the LinkedIn app ignores the text in the link.
 * Call this from a tap handler. Safari blocks the copy and the new tab after an await.
 */
export async function openLinkedInShare(
  input: ShareTextInput,
  env: OpenShareEnv = getBrowserOpenShareEnv(),
): Promise<boolean> {
  const copy = env.isTouchDevice ? env.writeText?.(buildShareText(input)) : undefined;
  env.open(generateLinkedInShareUrl(input), '_blank');
  if (!copy) {
    return false;
  }
  return copy.then(
    () => true,
    () => false,
  );
}
