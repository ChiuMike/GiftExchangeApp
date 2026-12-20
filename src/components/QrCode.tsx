import { useMemo } from 'react';
import { create } from 'qrcode';

interface QrCodeProps {
  text: string;
  size: number; // px, square, quiet zone included
  label?: string; // its accessible name
}

const QUIET = 4; // the quiet zone around the code, in modules (the QR standard asks for 4)

// The code as one SVG path, a rectangle per run of dark modules in a row, in module units.
function modulesPath(text: string): { d: string; n: number } {
  const { modules } = create(text, { errorCorrectionLevel: 'M' });
  const size = modules.size;
  let d = '';
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (!modules.get(r, c)) {
        c++;
        continue;
      }
      const start = c;
      while (c < size && modules.get(r, c)) c++;
      d += `M${start + QUIET} ${r + QUIET}h${c - start}v1h${start - c}z`;
    }
  }
  return { d, n: size + 2 * QUIET };
}

// Black on white with crisp edges, like docs/design/assets/qr-sample.svg: sharp at any stage scale.
export function QrCode({ text, size, label = 'QR code' }: QrCodeProps) {
  const { d, n } = useMemo(() => modulesPath(text), [text]);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label={label} style={{ display: 'block' }}>
      <path fill="#ffffff" d={`M0 0h${n}v${n}H0z`} />
      <path fill="#000000" d={d} />
    </svg>
  );
}
