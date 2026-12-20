// The host's keyboard: the arrow keys, and Page Up / Page Down, which most presenter remotes send.
export function keyToNav(key: string): 'back' | 'next' | null {
  switch (key) {
    case 'ArrowRight':
    case 'PageDown':
      return 'next';
    case 'ArrowLeft':
    case 'PageUp':
      return 'back';
    default:
      return null;
  }
}
