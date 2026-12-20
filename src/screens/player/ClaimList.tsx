import { useId, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import type { Player, PlayerId } from '../../game/types';
import styles from './player.module.css';

interface ClaimListProps {
  players: Player[]; // the offline players, in join order
  onClaim: (playerId: PlayerId) => void;
}

// join-phone.html: someone who joined before on another phone (or cleared it) taps their name to
// come back as that player. Nothing to show when every player is online.
export function ClaimList({ players, onClaim }: ClaimListProps) {
  const [picked, setPicked] = useState<Player | null>(null);
  const titleId = useId();
  // the question goes away if that player comes back online meanwhile
  const asking = picked && players.some((p) => p.id === picked.id) ? picked : null;
  if (players.length === 0) return null;
  return (
    <section className={styles.claim} aria-labelledby={titleId}>
      <p className={styles.claimTitle} id={titleId}>已經加入過？點你的名字回到房間</p>
      <ul className={styles.claimList}>
        {players.map((p) => (
          <li key={p.id}>
            <button className={styles.claimBtn} type="button" aria-label={`我是 ${p.nickname}`} onClick={() => setPicked(p)}>
              <Avatar id={p.avatar} size={38} />
              <span className={styles.claimName}>{p.nickname}</span>
            </button>
          </li>
        ))}
      </ul>
      {asking && (
        <ClaimConfirm
          player={asking}
          onCancel={() => setPicked(null)}
          onConfirm={() => {
            setPicked(null);
            onClaim(asking.id);
          }}
        />
      )}
    </section>
  );
}

// join-phone.html ?v=claim
function ClaimConfirm({ player, onCancel, onConfirm }: { player: Player; onCancel: () => void; onConfirm: () => void }) {
  const question = `你是 ${player.nickname} 嗎？`;
  return (
    <Modal title={question} onClose={onCancel} headless alert>
      <div className={styles.dialogWho}>
        <Avatar id={player.avatar} size={64} />
        <h2 className={styles.dialogQ}>{question}</h2>
      </div>
      <div className={styles.dialogActions}>
        <button className={styles.btnCancel} type="button" onClick={onCancel}>取消</button>
        <button className={styles.btnPrimary} type="button" onClick={onConfirm}>是我</button>
      </div>
    </Modal>
  );
}
