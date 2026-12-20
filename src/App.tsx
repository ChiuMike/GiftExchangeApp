import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { HostStage } from './components/HostStage';
import { PhoneBackdrop } from './components/PhoneBackdrop';
import { useRoute, type Route } from './app/route';
import { StatusScreen } from './app/StatusScreen';
import { isPhoneWidth, subscribePhoneWidth } from './app/useIsPhone';
import { ensureSignedIn, getFirebase } from './net/firebase';
import { HomePage } from './screens/home/HomePage';
import { HostApp } from './screens/host/HostApp';
import { HostTakeover } from './screens/host/HostTakeover';
import { PlayerApp } from './screens/player/PlayerApp';

type Auth = 'connecting' | 'ready' | 'failed';

// The screen for each route, inside the backdrop App picks for it.
function routeScreen(route: Route): ReactNode {
  switch (route.kind) {
    case 'home': return <HomePage />;
    case 'host': return <HostApp key={route.code} code={route.code} />;
    case 'hostTakeover': return <HostTakeover key={route.code} code={route.code} hostKey={route.hostKey} />;
    case 'player': return <PlayerApp key={route.code} code={route.code} resumed={route.resumed} />;
  }
}

export default function App() {
  const route = useRoute();
  const phoneWidth = useSyncExternalStore(subscribePhoneWidth, isPhoneWidth);
  const [auth, setAuth] = useState<Auth>('connecting');

  useEffect(() => {
    let live = true;
    ensureSignedIn(getFirebase().auth).then(
      () => { if (live) setAuth('ready'); },
      () => { if (live) setAuth('failed'); },
    );
    return () => { live = false; };
  }, []);

  const content = auth === 'ready'
    ? routeScreen(route)
    : <StatusScreen text={auth === 'failed' ? '連不上伺服器，請檢查網路後重新整理' : '連線中…'} />;

  // One backdrop for the whole app, so the snow keeps running when the screen changes.
  const hostBackdrop = route.kind === 'player' ? false : route.kind === 'home' ? !phoneWidth : true;
  return hostBackdrop ? <HostStage>{content}</HostStage> : <PhoneBackdrop>{content}</PhoneBackdrop>;
}
