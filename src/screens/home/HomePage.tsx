import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { get, ref } from 'firebase/database';
import { navigate } from '../../app/route';
import { isRoomCode } from '../../game/roomCode';
import { withDeadline } from '../../net/deadline';
import { getFirebase } from '../../net/firebase';
import { normalizePublic } from '../../net/hooks';
import { P } from '../../net/paths';
import { createRoom } from '../../net/room';
import { serverNow, sweepStaleRooms } from '../../net/sweep';
import { clearPlayerSession, loadPlayerSession, saveHostKey } from '../../session/storage';
import { homeResume } from './homeResume';
import styles from './HomePage.module.css';

// The home screen's content only: App supplies the backdrop. Same markup for the host (>639px)
// and phone (<=639px) layouts; the CSS switches the sizes, and on the phone hides 建立房間 and
// shows the host hint instead (the host screen is a 1280×720 stage for a projector).
export function HomePage() {
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [createFailed, setCreateFailed] = useState(false); // the last 建立房間 failed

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
    setCreateFailed(false);
    try {
      const { db } = getFirebase();
      const { code: room, hostKey } = await withDeadline(createRoom(db));
      saveHostKey(room, hostKey);
      // Spec §9: creating a room also deletes rooms idle for more than a day. In the background: a failed
      // sweep never holds up the new room, and the new room's fresh activity keeps it out of the sweep.
      void serverNow(db)
        .then((now) => sweepStaleRooms(db, now))
        .catch((e: unknown) => console.error('home: could not sweep old rooms', e));
      navigate('?room=' + room + '&role=host');
    } catch (e) {
      // the database refused (as with rules never deployed) or could not be reached
      console.error('home: could not create a room', e);
      setCreateFailed(true);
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
        <button data-press="sink" className={styles.create} type="button" onClick={create} disabled={busy}>建立房間</button>
        {createFailed && (
          <p className={`${styles.error} ${styles.createError}`} role="alert" data-light-ui>
            <span className={styles.mark} aria-hidden="true">!</span>連不上伺服器，請檢查網路後重新整理
          </p>
        )}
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
            <button data-press="sink" className={styles.joinBtn} type="submit">加入</button>
          </div>
          {invalid && (
            <p className={styles.error} role="alert" data-light-ui>
              <span className={styles.mark} aria-hidden="true">!</span>請輸入大螢幕上的 4 碼房間代碼
            </p>
          )}
        </form>
        <div className={styles.hostHint}>
          <p className={styles.hostHintTitle}>要當主持人嗎？</p>
          <p className={styles.hostHintText}>
            請用電腦或平板打開這個網址，按<span className={styles.nowrap}>「建立房間」</span>，接投影當主畫面。想一起玩的話，再用手機掃碼加入。
          </p>
        </div>
      </section>
    </div>
  );
}
