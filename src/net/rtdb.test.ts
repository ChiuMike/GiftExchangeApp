import { describe, it, expect } from 'vitest';
import { stripUndefined, hydrateState } from './rtdb';
import { createInitialState } from '../game/reducer';
import { emptyProgress } from '../game/hydrate';
import { rtdbRoundTrip } from '../game/testing';
import type { GameState, Progress } from '../game/types';

describe('stripUndefined', () => {
  it('removes undefined but keeps null', () => {
    expect(stripUndefined({ a: 1, b: undefined, c: { d: undefined, e: null } })).toEqual({ a: 1, c: { e: null } });
  });
});

describe('hydrateState', () => {
  const base = { code: 'K7PQ', nextOrder: 0, progress: { phase: 'lobby' } };
  it('restores missing players, kicked and joinErrors to empty objects', () => {
    const s = hydrateState(base, null);
    expect(s.players).toEqual({});
    expect(s.kicked).toEqual({});
    expect(s.joinErrors).toEqual({});
    expect(s.history).toEqual([]);
  });
  it('restores the Phase 2 defaults', () => {
    const s = hydrateState(base, null);
    expect(s.settings).toEqual({ amount: 1000 });
    expect(s.giftNo).toEqual({});
    expect(s.order).toBeNull();
    expect(s.bidSeq).toBe(0);
    expect(s.progress).toEqual(emptyProgress());
  });
  it("leaves out full's writer (persistDiff's write fence)", () => {
    const s = hydrateState({ ...base, writer: 'host-session' }, null);
    expect(s).not.toHaveProperty('writer');
    expect(s).toEqual(hydrateState(base, null));
  });
  it('converts a history object with numeric keys to an array', () => {
    const a = emptyProgress();
    const b: Progress = { ...emptyProgress(), phase: 'numbers' };
    expect(hydrateState(base, { '1': b, '0': a }).history).toEqual([a, b]);
    expect(hydrateState(base, [a, b]).history).toEqual([a, b]);
  });
  it('round-trips a full state, history snapshots with empty money included', () => {
    const state: GameState = {
      ...createInitialState('K7PQ'),
      players: { 'player-0001': { id: 'player-0001', nickname: '阿明', avatar: 'a01', order: 0 } },
      nextOrder: 1,
      giftNo: { 'player-0001': 1 },
      order: [2, 1, 3],
      bidSeq: 2,
      progress: { ...emptyProgress(), phase: 'numbers' },
      history: [emptyProgress(), emptyProgress()],
    };
    const { history, ...full } = state;
    expect(hydrateState(rtdbRoundTrip(full), rtdbRoundTrip(history))).toEqual(state);
  });
});
