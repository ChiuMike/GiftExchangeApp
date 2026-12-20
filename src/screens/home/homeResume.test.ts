import { describe, expect, it } from 'vitest';
import type { Player } from '../../game/types';
import type { PublicState } from '../../game/projections';
import { homeResume } from './homeResume';

const player = (id: string): Player => ({ id, nickname: id, avatar: 'a01', order: 0 });
const room = (...ids: string[]) => ({
  status: 'ready' as const,
  data: { code: 'K7PQ', phase: 'lobby', joinOpen: true, players: Object.fromEntries(ids.map((id) => [id, player(id)])) } as PublicState,
});
const session = { room: 'K7PQ', playerId: 'p1' };

describe('homeResume', () => {
  it('goes back into the room when the room lists the saved player', () => {
    expect(homeResume(session, room('p0', 'p1'))).toBe('resume');
  });

  it('forgets a player the room does not list: a join never answered or refused, or a kicked player', () => {
    expect(homeResume(session, room())).toBe('forget');
    expect(homeResume(session, room('p0', 'p2'))).toBe('forget');
  });

  it('forgets the session when the room is gone', () => {
    expect(homeResume(session, { status: 'missing' })).toBe('forget');
  });
});
