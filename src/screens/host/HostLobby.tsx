import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSVars } from '../../components/decor/cssVars';
import { Avatar } from '../../components/Avatar';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { HostControls } from '../../components/HostControls';
import { QrCode } from '../../components/QrCode';
import { MAX_PLAYERS } from '../../game/constants';
import type { NavLabels } from '../../game/nav';
import { bankState } from '../../game/reduceLobby';
import type { Amount, GameState, Player, PlayerId } from '../../game/types';
import { joinUrl } from '../../net/urls';
import { isOffline, type Presence } from '../../net/hooks';
import { BankButton } from './BankButton';
import { SettingsModal } from './SettingsModal';
import styles from './HostLobby.module.css';

interface HostLobbyProps {
  state: GameState;
  online: Presence;
  hostKey: string;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
  onKick: (playerId: PlayerId) => void;
  onBank: () => void;
  onSetAmount: (amount: Amount) => void;
}

const GRID_CELLS = 16; // the 4×4 grid in the mockup; more players get a fifth row

// The bank animation (lobby-host.html bankAnimation): a coin leaves 🏦 every STAGGER ms, in joining
// order, and flies FLY ms to its avatar; then 「+1,000」 shows HOLD ms after the last one lands.
const START = 300;
const STAGGER = 140;
const FLY = 1000;
const HOLD = 900;
const playbackMs = (count: number) => START + (count - 1) * STAGGER + FLY + HOLD;

const delayVars = (ms: number): CSSVars => ({ '--delay': `${ms}ms` });

interface Coin { id: PlayerId; vars: CSSVars }

// Where each coin starts and goes, in stage coordinates (the stage is scaled, so rects are divided
// by the scale). Runs before paint, so the coins never show at the wrong place.
function measureCoins(lobby: HTMLElement, players: Player[]): Coin[] {
  const box = lobby.getBoundingClientRect();
  const k = box.width / lobby.offsetWidth;
  const rect = (el: Element) => el.getBoundingClientRect();
  const centre = (el: Element): [number, number] => {
    const r = rect(el);
    return [(r.left + r.width / 2 - box.left) / k, (r.top + r.height / 2 - box.top) / k];
  };
  const icon = lobby.querySelector('[data-bank-icon]');
  const grid = lobby.querySelector('[data-player-grid]');
  const actions = lobby.querySelector('[data-actions]');
  if (!icon || !grid || !actions) return [];
  const [bx, by] = centre(icon);
  // the middle of the green gap between the list and the bottom row: coins slide along it
  const lift = ((rect(grid).bottom + rect(actions).top) / 2 - box.top) / k - by;
  const coins: Coin[] = [];
  players.forEach((p, i) => {
    const avatar = lobby.querySelector(`[data-testid="player-${p.id}"] img`);
    if (!avatar) return;
    const [ax, ay] = centre(avatar);
    const vars: CSSVars = {
      '--x0': `${bx.toFixed(1)}px`, '--y0': `${by.toFixed(1)}px`,
      '--dx': `${(ax - bx).toFixed(1)}px`, '--dy': `${(ay - by).toFixed(1)}px`,
      '--lift': `${lift.toFixed(1)}px`, '--fly': `${FLY}ms`, '--delay': `${START + i * STAGGER}ms`,
    };
    coins.push({ id: p.id, vars });
  });
  return coins;
}

// lobby-host.html: room code and QR code on the left, the players who joined on the right, › below.
export function HostLobby({ state, online, hostKey, labels, onBack, onNext, onKick, onBank, onSetAmount }: HostLobbyProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kicking, setKicking] = useState<Player | null>(null);
  const lobby = useRef<HTMLDivElement>(null);
  const players = Object.values(state.players).sort((a, b) => a.order - b.order);
  const { amount } = state.settings;
  const banked = state.progress.banked;
  // The coins fly when `banked` turns true while this screen is up: not for a lobby that was already
  // banked when it appeared (a reload), and not again after they have landed.
  const [wasBanked, setWasBanked] = useState(banked);
  const [playing, setPlaying] = useState(false);
  const [coins, setCoins] = useState<Coin[]>([]);
  if (banked !== wasBanked) {
    setWasBanked(banked);
    setPlaying(banked);
  }
  useLayoutEffect(() => {
    if (playing && lobby.current) setCoins(measureCoins(lobby.current, players));
    // measured once, when the animation starts
  }, [playing]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setPlaying(false), playbackMs(players.length));
    return () => window.clearTimeout(timer);
    // the length is taken when the animation starts
  }, [playing]);
  const many = players.length > GRID_CELLS;
  const offlineCount = players.filter((p) => isOffline(online, p.id)).length;
  // the page's own origin, so phones on the LAN reach this same server (never localhost)
  const join = joinUrl(state.code, window.location, import.meta.env.BASE_URL);

  return (
    <div ref={lobby} className={styles.lobby}>
      <section className={styles.room} aria-label="房間" data-light-ui>
        {/* centred above the settings row */}
        <div className={styles.roomMain} data-testid="room-main">
          <p className={styles.roomLabel}>房間代碼</p>
          <p className={styles.roomCode} data-testid="room-code">{state.code}</p>
          <div className={styles.qr}>
            <QrCode text={join} size={260} label="加入房間的 QR code" />
          </div>
          <p className={styles.qrHint}>手機掃碼加入</p>
        </div>
        <div className={styles.settings}>
          <span className={styles.settingChip} data-testid="settings-summary">每人 {amount.toLocaleString('en-US')} 元</span>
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
          {offlineCount > 0 && <p className={styles.offlineCount} data-light-ui>{offlineCount} 人離線</p>}
        </div>
        <ul className={many ? `${styles.grid} ${styles.many}` : styles.grid} data-player-grid>
          {players.map((p, i) => {
            const offline = isOffline(online, p.id);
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
                {playing && (
                  <span className={styles.gain} style={delayVars(START + i * STAGGER + FLY * 0.9)}>
                    +{amount.toLocaleString('en-US')}
                  </span>
                )}
                <button data-press="shrink" className={styles.kick} type="button" aria-label={`移出 ${p.nickname}`} onClick={() => setKicking(p)}>
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className={styles.actions} data-actions>
        <HostControls labels={labels} onBack={onBack} onNext={onNext}>
          <BankButton state={bankState(state)} pressed={playing} onBank={onBank} />
        </HostControls>
      </div>

      {playing && (
        <div className={styles.coins} aria-hidden="true">
          {coins.map((c) => (
            <div key={c.id} className={styles.coin} style={c.vars} data-testid="bank-coin">
              <div className={styles.coinArc}><CoinArt /></div>
            </div>
          ))}
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          code={state.code}
          hostKey={hostKey}
          amount={amount}
          locked={banked}
          onSetAmount={onSetAmount}
          onClose={() => setSettingsOpen(false)}
        />
      )}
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

function CoinArt() {
  return (
    <svg viewBox="0 0 40 40">
      <circle className={styles.coinFace} cx="20" cy="20" r="17" />
      <circle className={styles.coinRim} cx="20" cy="20" r="11.5" />
      <path className={styles.coinMark} d="M20 14.5v11" />
      <ellipse className={styles.coinShine} cx="12.5" cy="12" rx="3.4" ry="2.2" transform="rotate(-40 12.5 12)" />
    </svg>
  );
}

// lobby-host.html ?v=kick
function KickConfirm({ player, onCancel, onConfirm }: { player: Player; onCancel: () => void; onConfirm: () => void }) {
  return (
    <ConfirmDialog
      question={`確定要把 ${player.nickname} 移出房間嗎？`}
      note="他可以重新掃碼加入。"
      art={<Avatar id={player.avatar} size={84} />}
      confirmLabel="確定"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
