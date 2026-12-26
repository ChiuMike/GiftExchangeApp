import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { dropResumed, navigate } from '../../app/route';
import { saleKey, useSaleConfetti } from '../../components/useSaleConfetti';
import type { JoinRequest, PlayerId } from '../../game/types';
import { withDeadline } from '../../net/deadline';
import { getFirebase } from '../../net/firebase';
import { usePresence, usePrivate, usePublic } from '../../net/hooks';
import { sendIntent } from '../../net/intents';
import { trackPresence } from '../../net/presence';
import { newId } from '../../session/newId';
import { clearPlayerSession, loadPlayerSession, savePlayerSession, type PlayerSession } from '../../session/storage';
import { AuctionStartPage } from './AuctionStartPage';
import { BiddingPage } from './BiddingPage';
import { GiftUpPage } from './GiftUpPage';
import { joinStatus } from './joinStatus';
import { JoinPage } from './JoinPage';
import { KickedPage } from './KickedPage';
import { LoadingPage } from './LoadingPage';
import { NumbersPage } from './NumbersPage';
import { playerScreen, type PlayerScreen } from './playerScreen';
import { ResumeBanner } from './ResumeBanner';
import { ResultsPage } from './ResultsPage';
import { SoldPage } from './SoldPage';
import { WaitingPage } from './WaitingPage';

// The saved player, if it is for this room; one for another room counts as none.
function sessionFor(code: string): PlayerSession | null {
  const s = loadPlayerSession();
  return s !== null && s.room === code ? s : null;
}

interface PlayerAppProps {
  code: string;
  resumed: boolean; // the home page brought this phone back (resumed=1)
}

// The phone for ?room=CODE: holds this phone's saved player, marks it online while there is one,
// and follows the room's public state and the player's private state to pick the screen. The phone
// only sends intents; the host answers them.
export function PlayerApp({ code, resumed }: PlayerAppProps) {
  const [session, setSession] = useState(() => sessionFor(code));
  // The last 加入, until a reload. unsent: it could not be sent (or not yet), so it is no longer waited on.
  // edited: the form has changed since, so the join page no longer says so.
  const [lastJoin, setLastJoin] = useState<{ attempt: string; unsent: boolean; edited?: boolean } | null>(null);
  const pendingAttempt = lastJoin !== null && !lastJoin.unsent ? lastJoin.attempt : null;
  const playerId = session?.playerId ?? null;
  const pub = usePublic(code);
  const priv = usePrivate(code, playerId);
  const online = usePresence(code);
  const playConfetti = useSaleConfetti(code, pub.status === 'ready' ? saleKey(pub.data) : undefined);
  // This phone has seen the room alive (even just its join page): if the room then goes missing, the
  // party has ended rather than the code being wrong (spec §7).
  const [seen, setSeen] = useState(false);
  if (pub.status === 'ready' && !seen) setSeen(true);

  const remember = (id: PlayerId) => {
    const s: PlayerSession = { room: code, playerId: id };
    savePlayerSession(s);
    setSession(s);
  };
  const forget = () => {
    if (sessionFor(code) !== null) clearPlayerSession(); // never another room's player
    setSession(null);
    setLastJoin(null);
  };

  const status = joinStatus(pendingAttempt, priv);

  const join = (form: Pick<JoinRequest, 'nickname' | 'avatar'>) => {
    const id = playerId ?? newId();
    const attempt = newId();
    remember(id);
    setLastJoin({ attempt, unsent: false });
    withDeadline(sendIntent(getFirebase().db, code, { type: 'join', attempt, playerId: id, ...form })).catch((e: unknown) => {
      console.error('join: could not send', e);
      setLastJoin((j) => (j?.attempt === attempt ? { attempt, unsent: true } : j)); // let them press 加入 again
    });
  };
  const onEdit = () => {
    if (status.kind === 'failed') setLastJoin(null); // the answer was for the old form
    // kept, not dropped: with no connection it is what holds the join page on screen
    else if (lastJoin?.unsent && !lastJoin.edited) setLastJoin({ ...lastJoin, edited: true });
  };
  const claim = (id: PlayerId) => {
    setLastJoin(null);
    remember(id);
  };
  const leave = () => {
    forget();
    navigate('?room=' + code, true);
  };
  const home = () => {
    forget();
    navigate('');
  };

  // Ended keeps the saved player, so a reload shows 派對結束了 again; 回首頁 forgets it.
  let screen = playerScreen(pub, priv, session !== null || seen);
  // The first 加入 saves a new player id, so its private state loads from scratch for a moment:
  // keep the join page (showing 加入中…) rather than flash 連線中…. With no connection it never loads, so
  // the join page also stays once the send has been given up on.
  if (screen === 'loading' && pub.status === 'ready' && lastJoin !== null) screen = 'join';
  const roomThere = pub.status === 'ready';

  // Online while there is a saved player and the room is there: the rules refuse marks under a deleted
  // room, so none is tried before the room has loaded (a reload after the party ended) or once it is
  // gone. The cleanup takes the mark away on unmount, when the party ends and whenever the player
  // changes (a claim, 不是我／離開房間, 回首頁).
  useEffect(() => {
    if (playerId === null || !roomThere) return;
    return trackPresence(getFirebase().db, code, playerId);
  }, [code, playerId, roomThere]);

  // Kicked: forget the saved player now, so reopening the room URL (a re-scan) starts at the join page
  // with a new player. The React state keeps the kicked screen until 回首頁.
  useEffect(() => {
    if (screen !== 'kicked') return;
    const saved = loadPlayerSession();
    if (saved?.room === code && saved.playerId === playerId) clearPlayerSession();
  }, [screen, code, playerId]);

  // The screen the phone is showing. 連線中… is the gap between two screens, not one of them.
  const page = renderPage();
  const shown = page.type === LoadingPage ? null : screen;
  const lastShown = useRef<PlayerScreen | null>(null);
  // Every screen opens at its top: the phone swaps them inside one document, which keeps its scroll (the keyboard
  // leaves the join page scrolled). Moving to another screen also puts the welcome strip away: the host has moved
  // on. Both before paint, so neither the old position nor the strip shows on the new screen.
  useLayoutEffect(() => {
    if (shown === null || shown === lastShown.current) return;
    const first = lastShown.current === null; // the screen the phone opens on, strip and all
    lastShown.current = shown;
    window.scrollTo(0, 0);
    if (!first && resumed) dropResumed();
  }, [shown, resumed]);
  return page;

  function renderPage(): ReactElement {
    if (screen === 'missing-room' || screen === 'kicked' || screen === 'ended') {
      return <KickedPage reason={screen} onHome={home} />;
    }
    if (screen === 'loading' || pub.status !== 'ready') return <LoadingPage />;
    const { players, joinOpen } = pub.data;
    if (screen === 'join') {
      return (
        <JoinPage
          players={players}
          online={online}
          joinOpen={joinOpen}
          ownId={playerId}
          status={status}
          gaveUp={lastJoin !== null && lastJoin.unsent && !lastJoin.edited}
          onJoin={join}
          onEdit={onEdit}
          onClaim={claim}
        />
      );
    }
    // Joined. The public list and the private state arrive separately; wait for both.
    const me = playerId !== null ? players[playerId] : undefined;
    if (me === undefined) return <LoadingPage />;
    const banner = resumed ? <ResumeBanner nickname={me.nickname} onStay={dropResumed} onLeave={leave} /> : undefined;
    // null until this player's private state has loaded (the waiting page judges nothing before then)
    const money = priv.status === 'ready' ? priv.data.money : null;
    switch (screen) {
      case 'lobby':
        return <WaitingPage me={me} count={Object.keys(players).length} code={code} money={money} banner={banner} />;
      case 'numbers':
        // the number comes in the private state, a moment after the phase in the public one
        return priv.status === 'ready' && priv.data.giftNo !== null
          ? <NumbersPage giftNo={priv.data.giftNo} money={money ?? 0} banner={banner} />
          : <LoadingPage />;
      case 'auctionStart':
        return <AuctionStartPage money={money ?? 0} banner={banner} />;
      case 'giftUp':
        return pub.data.lot !== null
          ? <GiftUpPage lot={pub.data.lot} money={money ?? 0} banner={banner} />
          : <LoadingPage />;
      case 'bidding': {
        const { lot, bid, holders } = pub.data;
        return lot !== null && bid !== null && playerId !== null && priv.status === 'ready'
          // a new bidding is a new page: no question or toast outlives its lot
          ? <BiddingPage key={bid.seq} code={code} playerId={playerId} lot={lot} bid={bid} me={priv.data}
              won={holders[playerId]} banner={banner} />
          : <LoadingPage />;
      }
      case 'sold':
      case 'passed': {
        const { lot, result } = pub.data;
        return lot !== null && result !== null && playerId !== null && priv.status === 'ready'
          ? <SoldPage lot={lot} result={result} players={players} playerId={playerId} money={priv.data.money}
              drawLost={priv.data.drawLost}
              next={pub.data.next ?? '下一件'} playConfetti={playConfetti} banner={banner} />
          : <LoadingPage />;
      }
      case 'results': {
        const { reveal } = pub.data;
        return reveal !== null && playerId !== null && priv.status === 'ready'
          ? <ResultsPage reveal={reveal} players={players} playerId={playerId} money={priv.data.money} banner={banner} />
          : <LoadingPage />;
      }
    }
  }
}
