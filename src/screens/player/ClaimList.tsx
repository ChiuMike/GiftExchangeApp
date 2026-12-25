import { useId, useState, type Ref } from 'react';
import { Avatar } from '../../components/Avatar';
import { Modal } from '../../components/Modal';
import type { Player, PlayerId } from '../../game/types';
import { nextPick } from './claimPick';
import styles from './player.module.css';

interface ClaimListProps {
  players: Player[]; // the offline players, in join order
  onClaim: (playerId: PlayerId) => void;
  sectionRef?: Ref<HTMLElement>; // the join page's 找回自己 pointer scrolls here
  titleRef?: Ref<HTMLParagraphElement>; // and focuses this
}

// join-phone.html: someone who joined before on another phone (or cleared it) taps their name to
// come back as that player. Nothing to show when every player is online.
export function ClaimList({ players, onClaim, sectionRef, titleRef }: ClaimListProps) {
  const [picked, setPicked] = useState<PlayerId | null>(null);
  const titleId = useId();
  // If that player comes back online (or is kicked) before the answer, forget the pick for good, so
  // the question can't return unasked when they drop offline again. Reset during render, before the
  // early return; nextPick settles in one step, so this re-renders at most once.
  const kept = nextPick(picked, players.map((p) => p.id));
  if (kept !== picked) setPicked(kept);
  const asking = players.find((p) => p.id === kept) ?? null;
  if (players.length === 0) return null;
  return (
    <section ref={sectionRef} className={styles.claim} aria-labelledby={titleId}>
      <p ref={titleRef} className={styles.claimTitle} id={titleId} tabIndex={-1}>已經加入過？點你的名字回到房間</p>
      <ul className={styles.claimList}>
        {players.map((p) => (
          <li key={p.id}>
            <button data-press="sink" className={styles.claimBtn} type="button" aria-label={`我是 ${p.nickname}`} onClick={() => setPicked(p.id)}>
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
        <button data-press="sink" className={styles.btnCancel} type="button" onClick={onCancel}>取消</button>
        <button data-press="sink" className={styles.btnPrimary} type="button" onClick={onConfirm}>是我</button>
      </div>
    </Modal>
  );
}
