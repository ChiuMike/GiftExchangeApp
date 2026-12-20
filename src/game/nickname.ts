export function normalizeNickname(s: string): string {
  return s.trim();
}

export function nicknameLength(s: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(s)).length;
  }
  return Array.from(s).length;
}
