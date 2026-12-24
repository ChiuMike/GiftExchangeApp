// What RTDB gives back for a written value: undefined, null, {} and [] are gone, recursively.
export function rtdbRoundTrip<T>(v: T): unknown {
  const walk = (x: unknown): unknown => {
    if (Array.isArray(x)) {
      const a = x.map(walk).filter((y) => y !== undefined);
      return a.length === 0 ? undefined : a;
    }
    if (x !== null && typeof x === 'object') {
      const o: Record<string, unknown> = {};
      for (const [k, y] of Object.entries(x)) {
        const w = walk(y);
        if (w !== undefined) o[k] = w;
      }
      return Object.keys(o).length === 0 ? undefined : o;
    }
    return x === null ? undefined : x;
  };
  return walk(v);
}
