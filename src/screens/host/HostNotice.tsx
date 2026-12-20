import { useId, type ReactNode } from 'react';
import styles from './HostNotice.module.css';

// One white card centred on the stage: a title, then a button or a line of text.
export function HostNotice({ title, children }: { title: string; children?: ReactNode }) {
  const titleId = useId();
  return (
    <div className={styles.wrap}>
      <section className={styles.notice} aria-labelledby={titleId} data-light-ui>
        <h1 className={styles.title} id={titleId}>{title}</h1>
        {children}
      </section>
    </div>
  );
}
