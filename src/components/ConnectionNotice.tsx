import { useEffect, useState } from 'react';
import { watchConnected } from '../net/connection';
import { getFirebase } from '../net/firebase';
import styles from './ConnectionNotice.module.css';

// A blip shorter than this goes unmentioned.
const SHOW_AFTER_MS = 2000;

// A pill under the host toolbar while the connection is down: what the screen shows may be behind, and
// the host's buttons do not reach anyone until it is back.
export function ConnectionNotice() {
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
  return <p className={styles.pill} role="status" data-light-ui>連線中斷，重新連線中…</p>;
}
