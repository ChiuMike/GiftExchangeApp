import type { PlayerId } from '../game/types';

const root = (code: string) => `rooms/${code}`;

export const P = {
  meta: (code: string) => `${root(code)}/meta`,
  full: (code: string) => `${root(code)}/full`,
  history: (code: string) => `${root(code)}/history`,
  pub: (code: string) => `${root(code)}/public`,
  priv: (code: string, id: PlayerId) => `${root(code)}/private/${id}`,
  intents: (code: string) => `${root(code)}/intents`,
  presence: (code: string) => `${root(code)}/presence`,
};
