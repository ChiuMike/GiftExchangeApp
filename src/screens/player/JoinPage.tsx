import { useId, useRef, useState, type FormEvent } from 'react';
import { Avatar } from '../../components/Avatar';
import { PhoneShell } from '../../components/PhoneShell';
import { AVATAR_IDS, NICKNAME_MAX } from '../../game/constants';
import { joinProblem } from '../../game/join';
import { nicknameLength, normalizeNickname } from '../../game/nickname';
import type { AvatarId, JoinRequest, Player, PlayerId } from '../../game/types';
import { isOffline, type Presence } from '../../net/hooks';
import { ClaimList } from './ClaimList';
import { joinHint } from './joinHint';
import { joinErrorMessage } from './joinErrorMessage';
import type { JoinStatus } from './joinStatus';
import styles from './player.module.css';

interface JoinPageProps {
  players: Record<PlayerId, Player>;
  online: Presence;
  joinOpen: boolean;
  ownId: PlayerId | null; // this phone's saved player id, if any
  status: JoinStatus;
  gaveUp: boolean; // the last 加入 could not be sent, and nothing has been changed since
  onJoin: (form: Pick<JoinRequest, 'nickname' | 'avatar'>) => void;
  onEdit: () => void; // the form changed
  onClaim: (playerId: PlayerId) => void;
}

// join-phone.html: pick an avatar and a nickname, then 加入; below, the offline players to claim.
export function JoinPage({ players, online, joinOpen, ownId, status, gaveUp, onJoin, onEdit, onClaim }: JoinPageProps) {
  const [avatar, setAvatar] = useState<AvatarId>('');
  const [nickname, setNickname] = useState('');
  // Whether the 找回自己 pointer has a place above the form: it follows the offline list until the guest
  // starts on the form, then stays as it was, so another phone locking or waking never moves the avatars
  // under a finger. null: not started yet.
  const [pointerSlot, setPointerSlot] = useState<boolean | null>(null);
  const avatarLabel = useId();
  const nickId = useId();
  const hintId = useId();
  const claimSection = useRef<HTMLElement>(null);
  const claimTitle = useRef<HTMLParagraphElement>(null);

  // Checked against the other players: while this phone's own join lands, the first of the two
  // updates can already list it.
  const others = Object.fromEntries(Object.entries(players).filter(([id]) => id !== ownId));
  const taken = new Set(Object.values(others).map((p) => p.avatar));
  const problem = joinProblem(others, joinOpen, { nickname, avatar });
  const pending = status.kind === 'pending';
  // the host's answer to the last 加入, otherwise what's wrong with the form now (but not just an
  // unfinished one); nothing while waiting for the host
  const error =
    status.kind === 'failed' ? status.error
    : status.kind === 'idle' && problem !== 'nickname-empty' && problem !== 'avatar-invalid' ? problem
    : null;
  // what is wrong with the form comes first: 再試一次 would not help with that
  const errorText =
    error !== null ? joinErrorMessage(error)
    : status.kind === 'idle' && gaveUp ? '連不上，再試一次'
    : null;
  // while the form is unfinished, the line under the disabled 加入 says what is missing
  const unfinished = problem === 'nickname-empty' || problem === 'avatar-invalid';
  const hint =
    status.kind === 'idle' && error === null && unfinished
      ? joinHint(avatar !== '' && !taken.has(avatar), normalizeNickname(nickname) === '')
      : null;

  const offline = Object.values(players)
    .filter((p) => isOffline(online, p.id))
    .sort((a, b) => a.order - b.order);

  // someone who joined before, on this phone or another, is offered their name before a new player
  const toClaimList = () => {
    const section = claimSection.current;
    const title = claimTitle.current;
    if (!section || !title) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    title.focus({ preventScroll: true });
  };

  const slot = pointerSlot ?? offline.length > 0;
  const started = () => {
    if (pointerSlot === null) setPointerSlot(offline.length > 0);
    onEdit();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (problem === null && !pending) onJoin({ nickname, avatar });
  };

  return (
    <PhoneShell testId="screen-join">
      {joinOpen && slot && (
        // kept, invisible, while its place is kept but nobody is offline: it never points at an empty list
        <button
          data-press="sink"
          className={`${styles.btnSmall} ${styles.toClaim}${offline.length === 0 ? ` ${styles.keptPlace}` : ''}`}
          type="button"
          onClick={toClaimList}
          inert={offline.length === 0}
        >
          之前加入過？點這裡找回自己<span aria-hidden="true"> ↓</span>
        </button>
      )}
      {joinOpen ? (
        <form className={`${styles.join} ${styles.card}`} aria-label="加入房間" onSubmit={submit} noValidate>
          <p className={styles.fieldLabel} id={avatarLabel}>頭像</p>
          <ul className={styles.avatarGrid} aria-labelledby={avatarLabel}>
            {AVATAR_IDS.map((id) => (
              <li key={id}>
                <button
                  data-press="shrink"
                  className={styles.pick}
                  type="button"
                  aria-label={`頭像 ${id}`}
                  aria-pressed={id === avatar}
                  disabled={taken.has(id)}
                  onClick={() => {
                    setAvatar(id);
                    started();
                  }}
                >
                  <Avatar id={id} size={46} className={styles.pickImg} />
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.nickHead}>
            <label className={styles.fieldLabel} htmlFor={nickId}>暱稱</label>
            <span className={styles.count}>
              <span className={styles.num}>{nicknameLength(normalizeNickname(nickname))}</span>
              {' / '}
              <span className={styles.num}>{NICKNAME_MAX}</span>
            </span>
          </div>
          <input
            className={styles.nick}
            id={nickId}
            type="text"
            aria-label="暱稱"
            autoComplete="off"
            spellCheck={false}
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              started();
            }}
          />
          {errorText !== null && (
            <p className={styles.fieldError} role="alert">
              <span className={styles.mark} aria-hidden="true">!</span>
              {errorText}
            </p>
          )}
          <button data-press="sink" className={styles.btnPrimary} type="submit" disabled={pending || problem !== null} aria-describedby={hint !== null ? hintId : undefined}>
            {pending ? '加入中…' : '加入'}
          </button>
          {hint !== null && <p className={styles.joinHint} id={hintId}>{hint}</p>}
        </form>
      ) : (
        <section className={`${styles.message} ${styles.card}`} aria-live="polite">
          <p className={styles.messageText}>{joinErrorMessage('game-started')}</p>
        </section>
      )}
      <ClaimList players={offline} onClaim={onClaim} sectionRef={claimSection} titleRef={claimTitle} />
    </PhoneShell>
  );
}
