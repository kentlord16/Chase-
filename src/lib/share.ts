import { Capacitor } from '@capacitor/core';

const NATIVE_BASE: string = import.meta.env.VITE_SHARE_URL ?? 'https://kentlord16.github.io/Chase-/';

export function challengeUrl(code: string): string {
  const base = Capacitor.isNativePlatform() ? NATIVE_BASE : location.origin + location.pathname;
  return `${base}#/c/${code}`;
}

/** System share sheet when there is one, otherwise copy. Returns what happened for a toast. */
export async function shareLink(text: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ text, url, dialogTitle: 'Send challenge' });
      return 'shared';
    }
    if (navigator.share) { await navigator.share({ text, url }); return 'shared'; }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'failed';
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); return 'copied'; } catch { return 'failed'; }
}
