import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Presence } from '../net/hooks';
import { Roster } from './host/Roster';
import { JoinPage } from './player/JoinPage';

const players = { p1: { id: 'p1', nickname: '阿明', avatar: 'a01', order: 0 } };
const loading: Presence = { status: 'loading' };
const nobody: Presence = { status: 'ready', data: {} };

const roster = (online: Presence) => renderToString(<Roster players={players} online={online} holders={{}} />);
const joinPage = (online: Presence) => renderToString(
  <JoinPage players={players} online={online} joinOpen ownId={null} status={{ kind: 'idle' }} gaveUp={false}
    onJoin={() => {}} onEdit={() => {}} onClaim={() => {}} />,
);

// Before the first presence snapshot nothing is known, so nobody is shown as offline.
describe('presence still loading', () => {
  it('the roster has no 離線 tag', () => {
    expect(roster(nobody)).toContain('離線');
    expect(roster(loading)).not.toContain('離線');
    expect(roster(loading)).toContain('阿明');
  });

  it('the join page has no claim list and no 找回自己 pointer', () => {
    expect(joinPage(nobody)).toContain('已經加入過？');
    expect(joinPage(nobody)).toContain('找回自己');
    expect(joinPage(loading)).not.toContain('已經加入過？');
    expect(joinPage(loading)).not.toContain('找回自己');
  });
});
