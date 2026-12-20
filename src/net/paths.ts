import type { PlayerId } from '../game/types';

const root = (code: string) => `rooms/${code}`;

// activity/{code}: the server time of the host's last game-state write (persistDiff). It sits outside
// rooms because the rules do not let anyone list rooms; the sweep (sweep.ts) queries this node instead.
export const ACTIVITY_ROOT = 'activity';

export const P = {
  room: (code: string) => root(code),
  activity: (code: string) => `${ACTIVITY_ROOT}/${code}`,
  meta: (code: string) => `${root(code)}/meta`,
  full: (code: string) => `${root(code)}/full`,
  history: (code: string) => `${root(code)}/history`,
  pub: (code: string) => `${root(code)}/public`,
  priv: (code: string, id: PlayerId) => `${root(code)}/private/${id}`,
  intents: (code: string) => `${root(code)}/intents`,
  presence: (code: string) => `${root(code)}/presence`,
};
