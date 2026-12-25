// A database write settles only when the server answers: while there is no connection, or no token to
// open one with, it waits for ever. A button that waits on a write gives it this long.
export const FIRST_WRITE_MS = 15_000;

// Rejects if `write` has not settled in time. The write is not cancelled: the SDK may still deliver it
// later, so use this only where a late arrival does no harm.
export function withDeadline<T>(write: Promise<T>, ms = FIRST_WRITE_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('no answer from the server')), ms);
  });
  return Promise.race([write, late]).finally(() => clearTimeout(timer));
}
