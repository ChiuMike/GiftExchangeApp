import { useEffect, useState } from 'react';
import { watchConnected } from '../net/connection';
import { getFirebase } from '../net/firebase';
import styles from './ConnectionNotice.module.css';

// A blip shorter than this goes unmentioned.
const SHOW_AFTER_MS = 2000;

// A pill under the host toolbar while the connection is down: what the screen shows may be behind, and
// the host's buttons do not reach anyone until it is back. `beside`: left of the toolbar, for a screen
// whose content sits under it.
export function ConnectionNotice({ beside = false }: { beside?: boolean }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    const stop = watchConnected(getFirebase().db, (connected) => {
      window.clearTimeout(timer);
      if (connected) setShown(false);
      else timer = window.setTimeout(() => setShown(true), SHOW_AFTER_MS);
    });
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, []);
  if (!shown) return null;
  return <p className={beside ? `${styles.pill} ${styles.beside}` : styles.pill} role="status" data-light-ui>連線中斷，重新連線中…</p>;
}
