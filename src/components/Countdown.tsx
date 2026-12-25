import styles from './Countdown.module.css';

// The countdown ring (bidding-host.html .timer, bidding-phone.html .timer): the green arc is the share of the
// 15 seconds left, the number sits in the middle. host is 200 across, phone 108.
const RING = {
  host: { view: 200, r: 80 },
  phone: { view: 96, r: 38 },
} as const;
const FULL_MS = 15;

export function Countdown({ seconds, size }: { seconds: number; size: 'host' | 'phone' }) {
  const { view, r } = RING[size];
  const c = view / 2;
  const full = 2 * Math.PI * r;
  return (
    <div className={`${styles.timer} ${styles[size]}`} role="timer" aria-label={`倒數 ${seconds} 秒`} data-testid="countdown" data-seconds={seconds}>
      <svg viewBox={`0 0 ${view} ${view}`} aria-hidden="true">
        <circle className={styles.face} cx={c} cy={c} r={size === 'host' ? 96 : 45} />
        <circle className={styles.track} cx={c} cy={c} r={r} />
        {seconds > 0 && ( // a round-capped dash of length 0 would still draw a dot
          <circle
            className={styles.left}
            cx={c}
            cy={c}
            r={r}
            strokeDasharray={`${((full * seconds) / FULL_MS).toFixed(2)} ${full.toFixed(2)}`}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
      </svg>
      <span className={styles.sec}>{seconds}</span>
    </div>
  );
}
