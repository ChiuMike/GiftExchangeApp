import { useEffect } from 'react';
import { navigate } from '../../app/route';
import { StatusScreen } from '../../app/StatusScreen';
import { useMeta } from '../../net/hooks';
import { saveHostKey } from '../../session/storage';
import { MissingRoom } from './MissingRoom';
import { NoHostKey } from './NoHostKey';

// The host URL from the settings (?room=CODE&hostKey=…): a matching key is saved in this browser,
// then the URL is replaced by ?room=CODE&role=host, without the key, and HostApp takes the lease.
export function HostTakeover({ code, hostKey }: { code: string; hostKey: string }) {
  const meta = useMeta(code);
  const valid = meta.status === 'ready' && meta.data.hostKey === hostKey;

  useEffect(() => {
    if (!valid) return;
    saveHostKey(code, hostKey);
    navigate('?room=' + code + '&role=host', true);
  }, [valid, code, hostKey]);

  if (meta.status === 'missing') return <MissingRoom />;
  if (meta.status === 'loading' || valid) return <StatusScreen text="連線中…" />;
  return <NoHostKey />;
}
