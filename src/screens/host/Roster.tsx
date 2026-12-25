import { Avatar } from '../../components/Avatar';
import type { GiftNo, Player, PlayerId } from '../../game/types';
import { isOffline, type Presence } from '../../net/hooks';
import styles from './Roster.module.css';

interface RosterProps {
  players: Record<PlayerId, Player>;
  online: Presence;
  holders: Record<PlayerId, GiftNo>; // who has won which gift so far (public); empty before the first sale
}

export const ROSTER_MANY = 16; // from 17 players the list has 10 rows a column instead of 8

// The player list on the left of the game screens (numbers-host.html, gift-up-host.html): two columns in
// joining order, an avatar and a name each, 「離線」 for a phone that has dropped and 「N 號禮物」 for
// whoever has won a gift. It knows nothing about who brought which gift.
export function Roster({ players, online, holders }: RosterProps) {
  const list = Object.values(players).sort((a, b) => a.order - b.order);
  const many = list.length > ROSTER_MANY;
  const hasHolders = Object.keys(holders).length > 0; // gift-up-host.html: both tags on one name, so 離線 goes inline
  const cls = [styles.roster, many ? styles.many : '', hasHolders ? styles.withGifts : ''].filter(Boolean).join(' ');
  return (
    <section className={cls} aria-label="玩家名單" data-light-ui>
      <ul>
        {list.map((p) => {
          const offline = isOffline(online, p.id);
          const won = holders[p.id];
          return (
            <li
              key={p.id}
              className={offline ? `${styles.member} ${styles.offline}` : styles.member}
              data-testid={`roster-${p.id}`}
              data-offline={String(offline)}
            >
              <Avatar id={p.avatar} size={many ? 40 : 46} offline={offline} />
              <div className={styles.who}>
                <span className={styles.name}>{p.nickname}</span>
                {offline && <span className={`${styles.tag} ${styles.tagOffline}`}>離線</span>}
                {won !== undefined && <span className={`${styles.tag} ${styles.tagWon}`}>{won} 號禮物</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
