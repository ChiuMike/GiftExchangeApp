import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { get, ref } from 'firebase/database';
import { navigate } from '../../app/route';
import { isRoomCode } from '../../game/roomCode';
import { getFirebase } from '../../net/firebase';
import { normalizePublic } from '../../net/hooks';
import { P } from '../../net/paths';
import { createRoom } from '../../net/room';
import { clearPlayerSession, loadPlayerSession, saveHostKey } from '../../session/storage';
import { homeResume } from './homeResume';
import styles from './HomePage.module.css';

// The home screen's content only: App supplies the backdrop. Same markup for the host (>639px)
// and phone (<=639px) layouts; the CSS switches the sizes.
export function HomePage() {
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);

  // A saved player session: go back into that room if it still lists the player, otherwise forget it.
  useEffect(() => {
    const session = loadPlayerSession();
    if (!session) return;
    let live = true;
    get(ref(getFirebase().db, P.pub(session.room)))
      .then((snap) => {
        if (!live) return;
        if (homeResume(session, normalizePublic(snap.val())) === 'resume') {
          navigate('?room=' + session.room + '&resumed=1', true);
        } else {
          clearPlayerSession();
        }
      })
      .catch(() => { /* offline: stay on the home page */ });
    return () => { live = false; };
  }, []);

  const create = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { code: room, hostKey } = await createRoom(getFirebase().db);
      saveHostKey(room, hostKey);
      navigate('?room=' + room + '&role=host');
    } catch {
      setBusy(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    if (isRoomCode(code)) navigate('?room=' + code);
    else setInvalid(true);
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    setCode(e.target.value.toUpperCase().slice(0, 4));
    setInvalid(false);
  };

  return (
    <div className={styles.home}>
      <h1 className={styles.title}>交換禮物拍賣會</h1>
      <section className={styles.card} aria-label="開始" data-light-ui>
        <button className={styles.create} type="button" onClick={create} disabled={busy}>建立房間</button>
        <form className={styles.join} onSubmit={join} noValidate>
          <label className={styles.label} htmlFor="room-code">房間代碼</label>
          <div className={styles.row}>
            <input
              id="room-code"
              className={styles.input}
              data-light-ui
              type="text"
              maxLength={4}
              placeholder="4 碼"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={code}
              onChange={onChange}
            />
            <button className={styles.joinBtn} type="submit">加入</button>
          </div>
          {invalid && (
            <p className={styles.error} role="alert" data-light-ui>
              <span className={styles.mark} aria-hidden="true">!</span>請輸入大螢幕上的 4 碼房間代碼
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
