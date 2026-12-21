import { useLayoutEffect, useRef, useState } from 'react';
import { Modal } from '../../components/Modal';
import { takeoverUrl } from '../../net/urls';
import styles from './HostLobby.module.css';

interface SettingsModalProps {
  code: string;
  hostKey: string;
  onClose: () => void;
}

const MASK = '••••';

// lobby-host.html ?v=settings / ?v=copy-failed. Phase 1 has only the host URL, which opens this
// room's host screen in another window or on another computer. The dialog is on the projector, so
// the key is masked; 「複製」 copies the whole URL. Where the clipboard is unavailable or refuses (a LAN
// http page is not a secure context), the whole URL is shown and selected for the host to copy.
export function SettingsModal({ code, hostKey, onClose }: SettingsModalProps) {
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
    } catch {
      setCopied(false);
      setFailures((n) => n + 1);
    }
  };

  return (
    <Modal title="設定" onClose={onClose}>
      <p className={styles.fieldLabel}>主持人網址</p>
      <div className={styles.urlRow}>
        <p ref={urlBox} className={styles.url} data-testid="takeover-url" data-url={url}>
          {failures > 0 ? url : masked}
        </p>
        <button data-press="sink" className={`${styles.btnDialog} ${styles.btnPrimary}`} type="button" onClick={() => void copy()}>
          複製
        </button>
      </div>
      {copied && (
        <p className={`${styles.copyHint} ${styles.copyDone}`} role="status">
          <span className={`${styles.mark} ${styles.markDone}`} aria-hidden="true">✓</span>已複製。在另一台電腦的瀏覽器貼上，就能在那裡接手主畫面。
        </p>
      )}
      {!copied && failures > 0 && (
        <p className={styles.copyHint} role="alert">
          <span className={styles.mark} aria-hidden="true">!</span>請手動複製
        </p>
      )}
    </Modal>
  );
}
