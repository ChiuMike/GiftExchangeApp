import type { AvatarId } from '../game/types';
import { avatarUrl } from './avatarUrl';
import styles from './Avatar.module.css';

interface AvatarProps {
  id: AvatarId;
  size: number; // px, square
  offline?: boolean; // grey and faded, like an offline player's card (lobby-host.html)
  className?: string;
}

// Decorative (alt ""): a name is always shown next to it.
export function Avatar({ id, size, offline = false, className }: AvatarProps) {
  const src = avatarUrl(id);
  const cls = [styles.avatar, offline ? styles.offline : '', className ?? ''].filter(Boolean).join(' ');
  if (src === '') return <span className={cls} style={{ width: size, height: size }} aria-hidden="true" />;
  return <img className={cls} src={src} width={size} height={size} alt="" draggable={false} />;
}
