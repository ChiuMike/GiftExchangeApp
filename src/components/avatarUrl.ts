import type { AvatarId } from '../game/types';

// Every avatar SVG in src/assets/avatars, as a URL Vite serves (dev) or fingerprints (build).
const urls = import.meta.glob<string>('../assets/avatars/*.svg', { query: '?url', import: 'default', eager: true });

// '' for an id with no SVG; the reducer only admits ids from AVATAR_IDS, which all have one.
export function avatarUrl(id: AvatarId): string {
  return urls[`../assets/avatars/${id}.svg`] ?? '';
}
