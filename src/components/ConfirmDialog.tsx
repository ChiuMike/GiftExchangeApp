import { useId, type ReactNode } from 'react';
import { Modal } from './Modal';
import styles from './ConfirmDialog.module.css';
import dialog from './dialogButtons.module.css';

interface ConfirmDialogProps {
  question: string; // the heading, and the dialog's name
  note: ReactNode; // under the question; describes the dialog
  art: ReactNode; // above the question: an avatar, a mark
  confirmLabel: string;
  cancelLabel?: string; // default 取消; the back and early-close confirms say 先不要
  wide?: boolean; // 680 instead of 600: the lot screens' longest note
  onCancel: () => void; // the cancel button, and Escape
  onConfirm: () => void;
}

// A host question that needs an answer (lobby-host.html ?v=kick, ?v=end-party): an alertdialog with
// the art, the question, a note, then 取消 and the confirm button.
export function ConfirmDialog({ question, note, art, confirmLabel, cancelLabel = '取消', wide = false, onCancel, onConfirm }: ConfirmDialogProps) {
  const noteId = useId();
  return (
    <Modal title={question} onClose={onCancel} headless alert describedBy={noteId}
      className={wide ? `${styles.confirm} ${styles.wide}` : styles.confirm}>
      {art}
      <h2 className={styles.question}>{question}</h2>
      <p className={styles.note} id={noteId}>{note}</p>
      <div className={styles.actions}>
        <button data-press="sink" className={dialog.btn} type="button" onClick={onCancel}>{cancelLabel}</button>
        <button data-press="sink" className={`${dialog.btn} ${dialog.btnPrimary}`} type="button" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}
