import { useLayoutEffect, useRef, useState } from 'react';
import { Modal } from '../../components/Modal';
import { AMOUNTS } from '../../game/constants';
import type { Amount } from '../../game/types';
import { takeoverUrl } from '../../net/urls';
import dialog from '../../components/dialogButtons.module.css';
import styles from './HostLobby.module.css';

interface SettingsModalProps {
  code: string;
  hostKey: string;
  amount: Amount; // each player's money
  locked: boolean; // after the bank the amount cannot change
  onSetAmount: (amount: Amount) => void;
  onClose: () => void;
}

const MASK = '••••';

// lobby-host.html ?v=settings / ?v=settings-locked / ?v=copy-failed. 「每人金額」 (500 / 1,000 / 2,000;
// locked once the bank has paid) above the host URL, which opens this
// room's host screen in another window or on another computer. The dialog is on the projector, so
// the key is masked; 「複製」 copies the whole URL. Where the clipboard is unavailable or refuses (a LAN
// http page is not a secure context), the whole URL is shown and selected for the host to copy.
export function SettingsModal({ code, hostKey, amount, locked, onSetAmount, onClose }: SettingsModalProps) {
  const url = takeoverUrl(code, hostKey, window.location, import.meta.env.BASE_URL);
  const masked = takeoverUrl(code, MASK, window.location, import.meta.env.BASE_URL);
  const [failures, setFailures] = useState(0); // each failed copy selects the URL again
  const [copied, setCopied] = useState(false); // the last copy worked (adopted 2026-12-21)
  const urlBox = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const box = urlBox.current;
    const selection = window.getSelection();
    if (failures === 0 || !box || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(box);
    selection.removeAllRanges();
    selection.addRange(range);
  }, [failures]);

  const copy = async () => {
    try {
      // undefined outside a secure context, whatever the types say
      const clipboard = navigator.clipboard as Clipboard | undefined;
      if (!clipboard) throw new Error('no clipboard');
      await clipboard.writeText(url);
      setCopied(true);
      setFailures(0); // the URL is masked again
    } catch {
      setCopied(false);
      setFailures((n) => n + 1);
    }
  };

  return (
    <Modal title="設定" onClose={onClose}>
      <div className={styles.field}>
        <p className={styles.fieldLabel} id="amount-label">每人金額</p>
        <div className={styles.amountRow} role="radiogroup" aria-labelledby="amount-label">
          {AMOUNTS.map((a) => (
            <button
              key={a}
              data-press="sink"
              className={styles.amountOpt}
              type="button"
              role="radio"
              aria-checked={a === amount}
              aria-describedby={locked ? 'amount-lock' : undefined}
              disabled={locked}
              onClick={() => onSetAmount(a)}
            >
              <b>{a.toLocaleString('en-US')}</b>元
            </button>
          ))}
        </div>
        {locked && <p className={styles.amountLock} id="amount-lock">已經發錢了。要改的話，先按 ‹ 收回</p>}
      </div>
      <div className={styles.field}>
        <p className={styles.fieldLabel}>主持人網址</p>
        <div className={styles.urlRow}>
          <p ref={urlBox} className={styles.url} data-testid="takeover-url" data-url={url}>
            {failures > 0 ? url : masked}
          </p>
          <button data-press="sink" className={`${dialog.btn} ${dialog.btnPrimary}`} type="button" onClick={() => void copy()}>
            複製
          </button>
        </div>
        {/* always there, so that a screen reader hears the line arrive */}
        <div role="status">
          {copied && (
            <p className={`${styles.copyHint} ${styles.copyDone}`}>
              <span className={`${styles.mark} ${styles.markDone}`} aria-hidden="true">✓</span>已複製。在另一台電腦的瀏覽器貼上，就能在那裡接手主畫面。
            </p>
          )}
        </div>
        {!copied && failures > 0 && (
          <p className={styles.copyHint} role="alert">
            <span className={styles.mark} aria-hidden="true">!</span>請手動複製
          </p>
        )}
      </div>
    </Modal>
  );
}
