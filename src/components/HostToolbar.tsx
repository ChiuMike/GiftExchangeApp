import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import styles from './HostToolbar.module.css';

// The top-right toolbar on every host screen in control of a room (spec §7, style guide §5): icon-only
// buttons, each named below it on hover or keyboard focus. For now only 結束派對, which asks first.
// A group, not role="toolbar": that role promises arrow-key movement, and the arrows drive ‹ ›.
export function HostToolbar({ onEndParty }: { onEndParty: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const endButton = useRef<HTMLButtonElement>(null);
  // Closing the dialog hands focus back to the button (Modal), and after Escape that counts as keyboard
  // focus: its name would stay on the projector until the host clicked elsewhere. Modal's cleanup runs
  // first, so this takes the focus back off. On mount the button has no focus and blur does nothing.
  useEffect(() => {
    if (!confirming) endButton.current?.blur();
  }, [confirming]);
  return (
    <>
      <div className={styles.toolbar} role="group" aria-label="主持人工具">
        <button ref={endButton} data-press="sink" className={styles.btn} type="button" aria-label="結束派對" onClick={() => setConfirming(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
              <path d="M10 12h10M16 8l4 4-4 4" />
            </g>
          </svg>
          <span className={styles.tip} aria-hidden="true">結束派對</span>
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          question="結束派對並刪除房間？"
          note={<>房間和所有資料都會立刻刪除，無法復原。<br />大家的手機會顯示「派對結束了」。</>}
          art={<span className={styles.mark} aria-hidden="true">!</span>}
          confirmLabel="結束並刪除"
          onCancel={() => setConfirming(false)}
          onConfirm={onEndParty}
        />
      )}
    </>
  );
}
