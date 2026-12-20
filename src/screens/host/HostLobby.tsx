import { useId, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { HostControls } from '../../components/HostControls';
import { Modal } from '../../components/Modal';
import { QrCode } from '../../components/QrCode';
import { MAX_PLAYERS } from '../../game/constants';
import type { NavLabels } from '../../game/nav';
import type { GameState, Player, PlayerId } from '../../game/types';
import { joinUrl } from '../../net/urls';
import { SettingsModal } from './SettingsModal';
import styles from './HostLobby.module.css';

interface HostLobbyProps {
  state: GameState;
  online: Record<PlayerId, true>;
  hostKey: string;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
  onKick: (playerId: PlayerId) => void;
}

const GRID_CELLS = 16; // the 4×4 grid in the mockup; more players get a fifth row

// lobby-host.html: room code and QR code on the left, the players who joined on the right, › below.
export function HostLobby({ state, online, hostKey, labels, onBack, onNext, onKick }: HostLobbyProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kicking, setKicking] = useState<Player | null>(null);
  const players = Object.values(state.players).sort((a, b) => a.order - b.order);
  const many = players.length > GRID_CELLS;
  // the page's own origin, so phones on the LAN reach this same server (never localhost)
  const join = joinUrl(state.code, window.location, import.meta.env.BASE_URL);

  return (
    <div className={styles.lobby}>
      <section className={styles.room} aria-label="房間" data-light-ui>
        <p className={styles.roomLabel}>房間代碼</p>
        <p className={styles.roomCode} data-testid="room-code">{state.code}</p>
        <div className={styles.qr}>
          <QrCode text={join} size={260} label="加入房間的 QR code" />
        </div>
        <p className={styles.qrHint}>手機掃碼加入</p>
        <div className={styles.settings}>
          <button data-press="sink" className={styles.btnSettings} type="button" aria-label="設定" onClick={() => setSettingsOpen(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <g fill="none" stroke="currentColor">
                <circle cx="12" cy="12" r="8" strokeWidth="4" strokeDasharray="3.14 3.14" />
                <circle cx="12" cy="12" r="5.5" strokeWidth="2.5" />
              </g>
            </svg>
            設定
          </button>
        </div>
      </section>

      <section className={styles.players} aria-label="玩家">
        <div className={styles.joinedRow}>
          <h1 className={styles.joined} data-testid="joined-count">已加入 <b>{players.length}</b> 人</h1>
          <p className={styles.joinedCap}>最多 {MAX_PLAYERS} 人</p>
        </div>
        <ul className={many ? `${styles.grid} ${styles.many}` : styles.grid}>
          {players.map((p) => {
            const offline = !online[p.id];
            return (
              <li
                key={p.id}
                className={offline ? `${styles.player} ${styles.offline}` : styles.player}
                data-testid={`player-${p.id}`}
                data-offline={String(offline)}
                data-light-ui
              >
                {offline && <span className={styles.offlineTag}>離線</span>}
                <Avatar id={p.avatar} size={many ? 48 : 60} offline={offline} />
                <span className={styles.name}>{p.nickname}</span>
                <button data-press="shrink" className={styles.kick} type="button" aria-label={`移出 ${p.nickname}`} onClick={() => setKicking(p)}>
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className={styles.actions}>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>

      {settingsOpen && <SettingsModal code={state.code} hostKey={hostKey} onClose={() => setSettingsOpen(false)} />}
      {kicking && (
        <KickConfirm
          player={kicking}
          onCancel={() => setKicking(null)}
          onConfirm={() => {
            onKick(kicking.id);
            setKicking(null);
          }}
        />
      )}
    </div>
  );
}

// lobby-host.html ?v=kick
function KickConfirm({ player, onCancel, onConfirm }: { player: Player; onCancel: () => void; onConfirm: () => void }) {
  const noteId = useId();
  const question = `確定要把 ${player.nickname} 移出房間嗎？`;
  return (
    <Modal title={question} onClose={onCancel} headless alert describedBy={noteId} className={styles.confirm}>
      <Avatar id={player.avatar} size={84} />
      <h2 className={styles.question}>{question}</h2>
      <p className={styles.note} id={noteId}>他可以重新掃碼加入。</p>
      <div className={styles.confirmActions}>
        <button data-press="sink" className={styles.btnDialog} type="button" onClick={onCancel}>取消</button>
        <button data-press="sink" className={`${styles.btnDialog} ${styles.btnPrimary}`} type="button" onClick={onConfirm}>確定</button>
      </div>
    </Modal>
  );
}
