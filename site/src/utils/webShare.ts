/**
 * Share exported files through the system share sheet, or download them.
 */

export type ShareMode = 'native' | 'download';
// 'phone' shows the Android prompt. 'ios' shows the iPhone prompt. 'download' shows the download instructions.
export type PromptMode = 'phone' | 'ios' | 'download';
export type ShareResult = 'shared' | 'cancelled' | 'failed';

export interface ShareEnv {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
  writeText?: (text: string) => Promise<void>;
  isTouchDevice: boolean;
  isIOS: boolean;
}

// Return true when the primary pointer is a finger. A touchscreen laptop has a mouse as its primary pointer.
export function isTouchDevice(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

// Return true in the browser inside the LinkedIn app. It can lack the share sheet and can fail to download files.
export function isLinkedInInAppBrowser(): boolean {
  return navigator.userAgent.includes('LinkedInApp');
}

/**
 * Return true on iPhone and iPad. iPadOS Safari reports a Mac user agent, so a Mac with touch points is an iPad.
 */
export function isIOS(
  userAgent: string = navigator.userAgent,
  maxTouchPoints: number = navigator.maxTouchPoints,
): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * Read the share functions from the browser. Each method is bound, because an unbound call throws "Illegal invocation".
 */
function getBrowserShareEnv(): ShareEnv {
  const clipboard = navigator.clipboard;
  return {
    canShare:
      typeof navigator.canShare === 'function' ? navigator.canShare.bind(navigator) : undefined,
    share: typeof navigator.share === 'function' ? navigator.share.bind(navigator) : undefined,
    writeText:
      typeof clipboard?.writeText === 'function' ? clipboard.writeText.bind(clipboard) : undefined,
    isTouchDevice: isTouchDevice(),
    isIOS: isIOS(),
  };
}

/**
 * Return true on touch devices that can share files.
 * Desktop share sheets usually do not list LinkedIn, so desktops download the file.
 */
export function canShareFiles(env: ShareEnv = getBrowserShareEnv()): boolean {
  return env.isTouchDevice && typeof env.canShare === 'function';
}

/**
 * Return true when the browser has a share sheet.
 * Do not use navigator.canShare({ text }). Some browsers return false for text-only data even when share works.
 */
export function canShareText(env: ShareEnv = getBrowserShareEnv()): boolean {
  return typeof env.share === 'function';
}

/**
 * Use the share sheet only on touch devices that can share the file.
 */
export function getShareMode(file: File, env: ShareEnv = getBrowserShareEnv()): ShareMode {
  return canShareFiles(env) && env.canShare?.({ files: [file] }) ? 'native' : 'download';
}

/**
 * Copy the post text and open the share sheet with the file.
 * Set fileOnly to leave the text out of the share. On iOS, a share with text can hide Save to Files or save a text file.
 * Call this directly from a tap handler. Safari rejects the share if an await comes first.
 */
export async function shareFile(
  file: File,
  text: string,
  { fileOnly = false }: { fileOnly?: boolean } = {},
  env: ShareEnv = getBrowserShareEnv(),
): Promise<ShareResult> {
  const { result } = await copyAndShare(
    text,
    fileOnly ? { files: [file] } : { files: [file], text },
    env,
  );
  return result;
}

/**
 * Copy the text and open the share sheet with only the text. Return the share result and whether the text was copied.
 * The LinkedIn Android app fills in a new post from a text-only share. It drops the text from a share with a file.
 * Call this directly from a tap handler. The browser rejects the share if an await comes first.
 */
export function shareText(
  text: string,
  env: ShareEnv = getBrowserShareEnv(),
): Promise<TextShareOutcome> {
  return copyAndShare(text, { text }, env);
}

export interface TextShareOutcome {
  result: ShareResult;
  copied: boolean;
}

async function copyAndShare(
  text: string,
  data: ShareData,
  env: ShareEnv,
): Promise<TextShareOutcome> {
  if (!env.share) {
    return { result: 'failed', copied: false };
  }

  // Start the copy, but do not wait for it. The share sheet must open in the same tick as the tap.
  const copy = env.writeText
    ? env.writeText(text).then(
        () => true,
        () => false,
      )
    : Promise.resolve(false);

  let result: ShareResult;
  try {
    await env.share(data);
    result = 'shared';
  } catch (error) {
    result = error instanceof Error && error.name === 'AbortError' ? 'cancelled' : 'failed';
  }
  return { result, copied: await copy };
}

/**
 * Save the file with a temporary download link.
 */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Revoke later. Some browsers cancel the download if the URL is revoked at once.
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}

/**
 * Save an exported file, and return the prompt to show.
 * iPhone keeps every file for the iPhone prompt, where each save needs a tap.
 * Other phones keep a PDF for the prompt. iPhone Safari opens a downloaded PDF in a viewer and does not save it.
 * Phones keep a PNG for the share sheet, because only Save Image puts it in Photos.
 * Desktops download every file.
 */
export function deliverFile(
  file: File,
  env: ShareEnv = getBrowserShareEnv(),
  download: (file: File) => void = downloadFile,
): PromptMode {
  if (env.isIOS) {
    return 'ios';
  }
  if (env.isTouchDevice && file.type === 'application/pdf') {
    return 'phone';
  }
  if (getShareMode(file, env) === 'native') {
    return 'phone';
  }
  download(file);
  return 'download';
}

/**
 * Convert a data URL to a File with the same MIME type.
 */
export async function dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
  const blob = await fetch(dataUrl).then((response) => response.blob());
  return new File([blob], filename, { type: blob.type });
}
