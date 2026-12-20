import type { CSSProperties } from 'react';

// Inline styles that also set CSS custom properties, e.g. { '--fall': '12.3s' }.
export type CSSVars = CSSProperties & { [name: `--${string}`]: string | number };
