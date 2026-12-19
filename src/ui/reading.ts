/**
 * How long a toast stays up: long enough to read, at an easy pace for a phone held while fishing
 * (decisions entry 130). Short ones keep the old 3.6 seconds; the longest stay 12.
 */
export const TOAST_MS = { least: 3600, most: 12000, base: 1200, perChar: 65 };

export function toastMs(text: string): number {
  return Math.min(TOAST_MS.most, Math.max(TOAST_MS.least, TOAST_MS.base + text.length * TOAST_MS.perChar));
}
