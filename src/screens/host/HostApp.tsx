import { useEffect, useRef, useState, type ReactNode } from 'react';
import { navigate } from '../../app/route';
import { StatusScreen } from '../../app/StatusScreen';
import { ConnectionNotice } from '../../components/ConnectionNotice';
import { HostToolbar } from '../../components/HostToolbar';
import { saleKey, useSaleConfetti } from '../../components/useSaleConfetti';
import { navLabels } from '../../game/nav';
import { toPublic } from '../../game/projections';
import type { GameState, HostEvent } from '../../game/types';
import { getFirebase } from '../../net/firebase';
import { claimHostLease, watchHostLease } from '../../net/hostLease';
import { useMeta, usePresence, useServerOffset } from '../../net/hooks';
import { startReferee, type Referee } from '../../net/referee';
import { deleteRoom, loadRoom } from '../../net/room';
import { newId } from '../../session/newId';
import { clearHostKey, loadHostKey } from '../../session/storage';
import { HostAuctionStart } from './HostAuctionStart';
import { HostBidding } from './HostBidding';
import { HostElsewhere } from './HostElsewhere';
import { HostGiftUp } from './HostGiftUp';
import { HostLobby } from './HostLobby';
import { HostNumbers } from './HostNumbers';
import { HostResults } from './HostResults';
import { HostSold } from './HostSold';
import { randomSeed, useLotExpiry } from './useLotExpiry';
import { MissingRoom } from './MissingRoom';
import { NoHostKey } from './NoHostKey';

// After the lease is ours, wait this long before loading the room, so a window that just lost the
// lease has stopped its referee. Any write it still sends is rejected by the rules (see persistDiff).
const LEASE_SETTLE_MS = 1000;

// What a screen may dispatch: next and closeLot carry no seed or clock.
type ScreenEvent = Exclude<HostEvent, { type: 'next' | 'closeLot' | 'expire' }> | { type: 'next' } | { type: 'closeLot' };

type Session =
  | { kind: 'connecting' } // claiming the lease, waiting, loading the room
  | { kind: 'running'; state: GameState }
  | { kind: 'elsewhere' } // another window took the lease
  | { kind: 'missing' } // the room has meta but no state
  | { kind: 'failed' };

// The host screen for ?room=CODE&role=host: checks the host key, holds the host lease and runs the
// referee, then shows the screen for the game's phase. Only a window holding the lease runs a referee.
export function HostApp({ code }: { code: string }) {
  const meta = useMeta(code);
  const online = usePresence(code);
  const [hostKey] = useState(() => loadHostKey(code));
  const [attempt, setAttempt] = useState(0); // bumped by 「改在這裡控制」 to claim the lease again
  const [session, setSession] = useState<Session>({ kind: 'connecting' });
  const referee = useRef<Referee | null>(null);
  const offset = useServerOffset();

  const authorized = meta.status === 'ready' && hostKey !== null && meta.data.hostKey === hostKey;

  useEffect(() => {
    if (!authorized) return;
    const { db } = getFirebase();
    let live = true; // false once this effect is cleaned up
    let active = false; // the lease is ours
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unwatch: (() => void) | undefined;

    const stopReferee = () => {
      referee.current?.stop();
      referee.current = null;
    };
    const fail = (e: unknown) => {
      console.error('host: could not start', e);
      if (live) setSession({ kind: 'failed' });
    };
    // This window's lease session. The referee's writes carry it; the rules reject them once another
    // window has claimed the lease, even an update this one queued while offline.
    const sessionId = newId();

    // 5–6: load the room and start refereeing, unless the lease was lost meanwhile.
    const begin = async () => {
      const room = await loadRoom(db, code);
      if (!live || !active) return;
      if (room === null) {
        setSession({ kind: 'missing' });
        return;
      }
      const started = startReferee(db, code, sessionId, room.state, (state) => {
        // a write already in flight when the referee stopped still reports; it isn't ours to show
        if (live && referee.current === started) setSession({ kind: 'running', state });
      });
      referee.current = started;
      setSession({ kind: 'running', state: room.state });
      // without the waiting intents the host events all fail: say so instead of looking fine
      started.settled.catch((e: unknown) => {
        if (referee.current !== started) return; // stopped since
        stopReferee();
        fail(e);
      });
    };

    // 1–2: the new session id claims the lease.
    claimHostLease(db, code, sessionId).then(() => {
      if (!live) return;
      // 3: wait for the lease to read back as ours.
      unwatch = watchHostLease(db, code, sessionId, (isActive) => {
        if (!live) return;
        if (!isActive) {
          // Lost (or taken before it was ever ours): stop handling intents before anything else.
          active = false;
          stopReferee();
          clearTimeout(timer);
          setSession({ kind: 'elsewhere' });
          return;
        }
        if (active) return;
        active = true;
        // 4: give the window that lost the lease a moment to stop.
        timer = setTimeout(() => begin().catch(fail), LEASE_SETTLE_MS);
      });
    }).catch(fail); // a failed claim, or a throw while starting the watch

    return () => {
      live = false;
      active = false;
      clearTimeout(timer);
      unwatch?.();
      stopReferee();
    };
  }, [code, authorized, attempt]);

  const retake = () => {
    setSession({ kind: 'connecting' });
    setAttempt((n) => n + 1);
  };
  // The screens send events without a seed or a clock; the draws' seed and server time are filled in here.
  const dispatch = (input: ScreenEvent | HostEvent) => {
    const event: HostEvent = input.type === 'next' || input.type === 'expire'
      ? { ...input, seed: randomSeed(), now: Date.now() + offset }
      : input.type === 'closeLot'
        ? { type: 'closeLot', seed: randomSeed() }
        : input;
    referee.current?.dispatchHost(event).catch((e: unknown) => console.error(`host: ${event.type} failed`, e));
  };
  useLotExpiry(session.kind === 'running' ? session.state : null, offset, dispatch);
  // From the numbers screen on, a screen gets what everyone may see (PublicState), never GameState:
  // nothing there can tell who brought which gift.
  const pub = session.kind === 'running' ? toPublic(session.state) : null;
  const playConfetti = useSaleConfetti(code, pub === null ? undefined : saleKey(pub));
  // 結束並刪除 (spec §7), all inside the click: React renders the route change together with the local
  // delete's events (meta missing, lease lost), so this screen goes straight home and never shows
  // 找不到這個房間 or 主畫面已經在其他視窗開啟. replace: Back does not lead to the deleted room. Offline,
  // the delete waits in the queue while the page stays open; otherwise the sweep removes the room later.
  const endParty = () => {
    referee.current?.stop();
    referee.current = null;
    clearHostKey(code);
    navigate('', true);
    deleteRoom(getFirebase().db, code).catch((e: unknown) => console.error('host: could not delete the room', e));
  };

  if (meta.status === 'loading') return <StatusScreen text="連線中…" />;
  if (meta.status === 'missing') return <MissingRoom />;
  if (!authorized || hostKey === null) return <NoHostKey />;
  switch (session.kind) {
    case 'connecting':
      return <StatusScreen text="連線中…" />;
    case 'failed':
      return <StatusScreen text="連不上伺服器，請檢查網路後重新整理" />;
    case 'missing':
      return <MissingRoom />;
    case 'elsewhere':
      return <HostElsewhere onRetake={retake} />;
    case 'running': {
      const { state } = session;
      if (pub === null) return null; // never while running
      const labels = navLabels(state);
      const onBack = () => dispatch({ type: 'back' });
      const onNext = () => dispatch({ type: 'next' });
      const { phase } = state.progress;
      let screen: ReactNode;
      switch (phase) {
        case 'lobby':
          screen = (
            <HostLobby
              state={state}
              online={online}
              hostKey={hostKey}
              labels={labels}
              onBack={onBack}
              onNext={onNext}
              onKick={(playerId) => dispatch({ type: 'kick', playerId })}
              onBank={() => dispatch({ type: 'bank' })}
              onSetAmount={(amount) => dispatch({ type: 'setAmount', amount })}
            />
          );
          break;
        case 'numbers':
          screen = <HostNumbers pub={pub} online={online} labels={labels} onBack={onBack} onNext={onNext} />;
          break;
        case 'auctionStart':
          screen = <HostAuctionStart pub={pub} online={online} labels={labels} onBack={onBack} onNext={onNext} />;
          break;
        case 'giftUp':
          screen = <HostGiftUp pub={pub} online={online} labels={labels} onBack={onBack} onNext={onNext} />;
          break;
        case 'bidding':
          screen = (
            <HostBidding
              pub={pub}
              online={online}
              offset={offset}
              labels={labels}
              onBack={onBack}
              onNext={onNext}
              onCloseLot={() => dispatch({ type: 'closeLot' })}
            />
          );
          break;
        case 'sold':
        case 'passed':
          screen = (
            <HostSold pub={pub} online={online} labels={labels} playConfetti={playConfetti} onBack={onBack} onNext={onNext} />
          );
          break;
        case 'results':
          screen = <HostResults pub={pub} labels={labels} onBack={onBack} onNext={onNext} />;
          break;
      }
      // Only a window in control of the room shows the toolbar (spec §7).
      return (
        <>
          {screen}
          {/* before the toolbar, so that a button's name is drawn over the notice */}
          <ConnectionNotice beside={phase === 'results'} />
          <HostToolbar onEndParty={endParty} />
        </>
      );
    }
  }
}
