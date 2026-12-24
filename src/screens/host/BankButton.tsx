import { TipButton } from '../../components/TipButton';
import type { bankState } from '../../game/reduceLobby';
import styles from './HostLobby.module.css';

type BankState = ReturnType<typeof bankState>;

interface BankButtonProps {
  state: BankState;
  pressed: boolean; // the coins are flying: pressed down, still reading 銀行
  onBank: () => void;
}

// lobby-host.html .btn-bank: the lobby's main button, coin yellow, left of ‹ ›. It stays after the
// bank as a grey 「已發錢」; its reason, when blocked, is a tooltip like › has.
export function BankButton({ state, pressed, onBank }: BankButtonProps) {
  const done = state === 'done' && !pressed;
  const tip = pressed ? null : state === 'too-few' ? '至少 3 人才能發錢' : state === 'done' ? '要重發的話，先按 ‹ 收回' : null;
  return (
    <TipButton
      variant="tool"
      className={pressed ? `${styles.btnBank} ${styles.bankPressed}` : styles.btnBank}
      blocked={state !== 'ready' || pressed}
      tip={tip}
      onPress={onBank}
      label={
        <>
          <span className={styles.bankIcon} data-bank-icon aria-hidden="true">🏦</span>{' '}
          {done ? '已發錢' : '銀行'}
        </>
      }
    />
  );
}
