import { BULB_COLORS } from './garlandBulbs';

// SVG <defs> for the backdrop, ported from the phase 1 mockups: snowflakes, bulbs, and the scene art.
// Each set is rendered once, inside the SVG that uses it. HostStage and PhoneBackdrop are never on
// a page together, so the IDs are unique.
//
// The scene art is an illustration and keeps the mockups' literal hex (style guide §6.3); the bulbs
// and glows are inline UI and use the tokens.

export const FLAKE_ID = 'decor-flake-'; // + a | b | c
export const BULB_ID = 'decor-bulb';
export const BULB_SHADE_ID = 'decor-bulb-shade';
export const GLOW_ID = 'decor-glow-'; // + index into BULB_COLORS
export const SCENE_ID = 'decor-scene-'; // + SceneArt

// Three six-armed flakes, one path each, so the translucent stroke does not darken where lines cross:
// a: two rows of branches, b: a hexagon centre, c: one row of branches (always used for the smallest).
export function FlakeDefs() {
  return (
    <defs>
      <g id={`${FLAKE_ID}a`}>
        <path d="M0 0L0 -8.6M0 -5L2.8 -7.6M0 -5L-2.8 -7.6M0 -2.6L1.8 -4.2M0 -2.6L-1.8 -4.2M0 0L7.45 -4.3M4.33 -2.5L7.98 -1.38M4.33 -2.5L5.18 -6.22M2.25 -1.3L4.54 -0.54M2.25 -1.3L2.74 -3.66M0 0L7.45 4.3M4.33 2.5L5.18 6.22M4.33 2.5L7.98 1.38M2.25 1.3L2.74 3.66M2.25 1.3L4.54 0.54M0 0L0 8.6M0 5L-2.8 7.6M0 5L2.8 7.6M0 2.6L-1.8 4.2M0 2.6L1.8 4.2M0 0L-7.45 4.3M-4.33 2.5L-7.98 1.38M-4.33 2.5L-5.18 6.22M-2.25 1.3L-4.54 0.54M-2.25 1.3L-2.74 3.66M0 0L-7.45 -4.3M-4.33 -2.5L-5.18 -6.22M-4.33 -2.5L-7.98 -1.38M-2.25 -1.3L-2.74 -3.66M-2.25 -1.3L-4.54 -0.54" />
      </g>
      <g id={`${FLAKE_ID}b`}>
        <path d="M0 -2.4L0 -8.6M0 -6.2L2.4 -8.2M0 -6.2L-2.4 -8.2M2.08 -1.2L7.45 -4.3M5.37 -3.1L8.3 -2.02M5.37 -3.1L5.9 -6.18M2.08 1.2L7.45 4.3M5.37 3.1L5.9 6.18M5.37 3.1L8.3 2.02M0 2.4L0 8.6M0 6.2L-2.4 8.2M0 6.2L2.4 8.2M-2.08 1.2L-7.45 4.3M-5.37 3.1L-8.3 2.02M-5.37 3.1L-5.9 6.18M-2.08 -1.2L-7.45 -4.3M-5.37 -3.1L-5.9 -6.18M-5.37 -3.1L-8.3 -2.02M1.2 -2.08L2.4 0L1.2 2.08L-1.2 2.08L-2.4 0L-1.2 -2.08Z" />
      </g>
      <g id={`${FLAKE_ID}c`}>
        <path d="M0 0L0 -8.4M0 -5.4L2.4 -7.6M0 -5.4L-2.4 -7.6M0 0L7.27 -4.2M4.68 -2.7L7.78 -1.72M4.68 -2.7L5.38 -5.88M0 0L7.27 4.2M4.68 2.7L5.38 5.88M4.68 2.7L7.78 1.72M0 0L0 8.4M0 5.4L-2.4 7.6M0 5.4L2.4 7.6M0 0L-7.27 4.2M-4.68 2.7L-7.78 1.72M-4.68 2.7L-5.38 5.88M0 0L-7.27 -4.2M-4.68 -2.7L-5.38 -5.88M-4.68 -2.7L-7.78 -1.72" />
      </g>
    </defs>
  );
}

// A bulb (cap and glass), the dark shade laid over the glass when it dims (one step smaller, so the
// outline stays), and a glow per bulb colour.
export function BulbDefs() {
  return (
    <defs>
      <g id={BULB_ID}>
        <rect x="-4" y="-1" width="8" height="6" rx="1.5" style={{ fill: 'var(--color-outline)' }} />
        <ellipse cx="0" cy="13" rx="6.5" ry="9" />
      </g>
      <ellipse id={BULB_SHADE_ID} cx="0" cy="13" rx="5.5" ry="8" />
      {BULB_COLORS.map((color, i) => (
        <radialGradient key={color} id={`${GLOW_ID}${i}`}>
          <stop offset="0.45" style={{ stopColor: color, stopOpacity: 0.7 }} />
          <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
        </radialGradient>
      ))}
    </defs>
  );
}

const OUTLINE = '#2D2445';
const LEDGE = {
  fill: '#EEF2F7',
  stroke: OUTLINE,
  strokeWidth: 3.5,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;

// The scene art. Every piece has its origin at the bottom centre (where it stands on the snow), y up is negative.
export function SceneDefs() {
  return (
    <defs>
      {/* pine: trunk and four dark tiers; the snow under each tier is a separate ledge, checked on its own */}
      <g id={`${SCENE_ID}pine`} stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round">
        <rect x="-11" y="-52" width="22" height="58" rx="3" fill="#A86F45" />
        <path d="M-76 -42 L0 -118 L76 -42 Q0 -30 -76 -42 Z" fill="#2F6B4E" />
        <path d="M-62 -84 L0 -150 L62 -84 Q0 -74 -62 -84 Z" fill="#2F6B4E" />
        <path d="M-47 -121 L0 -178 L47 -121 Q0 -112 -47 -121 Z" fill="#2F6B4E" />
        <path d="M-32 -153 L0 -198 L32 -153 Q0 -146 -32 -153 Z" fill="#2F6B4E" />
      </g>
      <path id={`${SCENE_ID}ledge-1`} d="M-67 -51 Q0 -39 67 -51 L79 -41 Q63.2 -29.1 47.4 -37.3 Q31.6 -26 15.8 -35.3 Q0 -25 -15.8 -35.3 Q-31.6 -26 -47.4 -37.3 Q-63.2 -29.1 -79 -41 Z" {...LEDGE} />
      <path id={`${SCENE_ID}ledge-2`} d="M-53.5 -93 Q0 -83 53.5 -93 L65 -83 Q48.8 -71.1 32.5 -79.4 Q16.3 -68.3 0 -78 Q-16.3 -68.3 -32.5 -79.4 Q-48.8 -71.1 -65 -83 Z" {...LEDGE} />
      <path id={`${SCENE_ID}ledge-3`} d="M-39.6 -130 Q0 -121 39.6 -130 L50 -120 Q33.3 -107.8 16.7 -116.1 Q0 -105.5 -16.7 -116.1 Q-33.3 -107.8 -50 -120 Z" {...LEDGE} />
      <path id={`${SCENE_ID}ledge-4`} d="M-25.6 -162 Q0 -155 25.6 -162 L35 -152 Q17.5 -139.5 0 -148.5 Q-17.5 -139.5 -35 -152 Z" {...LEDGE} />
      {/* far tree: a mid green, thinner outline */}
      <g id={`${SCENE_ID}far`} stroke={OUTLINE} strokeWidth={2.5} strokeLinejoin="round">
        <rect x="-4" y="-14" width="8" height="18" fill="#9C7656" />
        <path d="M0 -70 L14 -49 L7 -49 L20 -30 L11 -30 L25 -12 L-25 -12 L-11 -30 L-20 -30 L-7 -49 L-14 -49 Z" fill="#8DB88B" />
      </g>
      {/* snowman: red hat, striped scarf, carrot nose, twig arms */}
      <g id={`${SCENE_ID}snowman`} stroke={OUTLINE} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="0" cy="1" rx="36" ry="5" fill={OUTLINE} fillOpacity={0.14} stroke="none" />
        <path d="M-22 -46 L-46 -66 M-37 -58 L-40 -72 M22 -46 L46 -66 M37 -58 L49 -60" fill="none" strokeWidth={8} />
        <path d="M-22 -46 L-46 -66 M-37 -58 L-40 -72 M22 -46 L46 -66 M37 -58 L49 -60" fill="none" stroke="#A86F45" strokeWidth={3} />
        <circle cx="0" cy="-31" r="30" fill="#F3F6FA" />
        <circle cx="0" cy="-80" r="22" fill="#F3F6FA" />
        <circle cx="0" cy="-36" r="3.2" fill={OUTLINE} stroke="none" />
        <circle cx="0" cy="-22" r="3.2" fill={OUTLINE} stroke="none" />
        <path d="M7 -57 L19 -58 L22 -34 L11 -33 Z" fill="#FF5B52" strokeWidth={3} />
        <path d="M8.5 -48 L20 -49 M9.6 -40 L21 -41" fill="none" stroke="#FFFFFF" strokeWidth={2.5} />
        <rect x="-23" y="-64" width="46" height="11" rx="5.5" fill="#FF5B52" strokeWidth={3} />
        <path d="M-12 -62 L-12 -55 M0 -62 L0 -55 M12 -62 L12 -55" fill="none" stroke="#FFFFFF" strokeWidth={2.5} />
        <circle cx="-8" cy="-86" r="2.9" fill={OUTLINE} stroke="none" />
        <circle cx="8" cy="-86" r="2.9" fill={OUTLINE} stroke="none" />
        <ellipse cx="-13.5" cy="-76" rx="4" ry="2.6" fill="#FF8FA8" stroke="none" />
        <ellipse cx="13.5" cy="-76" rx="4" ry="2.6" fill="#FF8FA8" stroke="none" />
        <path d="M-1 -81 L17 -77.5 L-1 -74 Z" fill="#FF9A3C" strokeWidth={2.5} />
        <path d="M-5 -69.5 Q0 -66.5 5 -69.5" fill="none" strokeWidth={2.5} />
        <path d="M-18 -99 Q-13 -130 13 -128 Q27 -126 31 -111 L18 -99 Z" fill="#FF5B52" />
        <rect x="-22" y="-104" width="44" height="11" rx="5.5" fill="#F3F6FA" />
        <circle cx="31" cy="-109" r="6.5" fill="#F3F6FA" />
      </g>
      {/* gifts: drawn like the gift-box asset (box, lid, ribbon cross, bow) */}
      <g id={`${SCENE_ID}gift-a`} stroke={OUTLINE} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="0" cy="1" rx="28" ry="4.5" fill={OUTLINE} fillOpacity={0.14} stroke="none" />
        <rect x="-20" y="-31" width="40" height="31" rx="4" fill="#FF7D92" />
        <g fill="#FFC4CE" stroke="none">
          <circle cx="-13" cy="-22" r="2.6" />
          <circle cx="-11" cy="-9" r="2.6" />
          <circle cx="13" cy="-22" r="2.6" />
          <circle cx="11" cy="-9" r="2.6" />
        </g>
        <rect x="-5" y="-31" width="10" height="31" fill="#FFC93C" />
        <rect x="-23" y="-41" width="46" height="12" rx="4" fill="#FF6680" />
        <rect x="-5" y="-41" width="10" height="12" fill="#FFC93C" />
        <path d="M0 -42 C-6 -56 -21 -56 -19 -47 C-18 -41 -8 -41 0 -42 Z" fill="#FFC93C" />
        <path d="M0 -42 C6 -56 21 -56 19 -47 C18 -41 8 -41 0 -42 Z" fill="#FFC93C" />
        <rect x="-5" y="-47" width="10" height="8" rx="3" fill="#FFC93C" />
      </g>
      <g id={`${SCENE_ID}gift-b`} stroke={OUTLINE} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="0" cy="1" rx="22" ry="4" fill={OUTLINE} fillOpacity={0.14} stroke="none" />
        <rect x="-16" y="-24" width="32" height="24" rx="3.5" fill="#A9D3FF" />
        <rect x="-4" y="-24" width="8" height="24" fill="#FF5B52" />
        <rect x="-18" y="-33" width="36" height="10" rx="3.5" fill="#8EC3FA" />
        <rect x="-4" y="-33" width="8" height="10" fill="#FF5B52" />
        <path d="M0 -34 C-5 -45 -16 -45 -15 -38 C-14 -33 -6 -33 0 -34 Z" fill="#FF5B52" />
        <path d="M0 -34 C5 -45 16 -45 15 -38 C14 -33 6 -33 0 -34 Z" fill="#FF5B52" />
        <rect x="-4" y="-38.5" width="8" height="7" rx="2.5" fill="#FF5B52" />
      </g>
      <g id={`${SCENE_ID}gift-c`} stroke={OUTLINE} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="0" cy="1" rx="20" ry="4" fill={OUTLINE} fillOpacity={0.14} stroke="none" />
        <rect x="-14" y="-36" width="28" height="36" rx="3.5" fill="#FFC93C" />
        <rect x="-3.5" y="-36" width="7" height="36" fill="#FF6F9C" />
        <rect x="-16" y="-45" width="32" height="10" rx="3.5" fill="#F5B52A" />
        <rect x="-3.5" y="-45" width="7" height="10" fill="#FF6F9C" />
        <path d="M0 -46 C-4 -56 -14 -56 -13 -50 C-12 -45 -5 -45 0 -46 Z" fill="#FF6F9C" />
        <path d="M0 -46 C4 -56 14 -56 13 -50 C12 -45 5 -45 0 -46 Z" fill="#FF6F9C" />
        <rect x="-3.5" y="-50" width="7" height="6.5" rx="2.5" fill="#FF6F9C" />
      </g>
      <g id={`${SCENE_ID}gift-d`} stroke={OUTLINE} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        <ellipse cx="0" cy="1" rx="24" ry="4" fill={OUTLINE} fillOpacity={0.14} stroke="none" />
        <rect x="-18" y="-26" width="36" height="26" rx="3.5" fill="#D5C4FF" />
        <rect x="-4" y="-26" width="8" height="26" fill="#FFC93C" />
        <rect x="-20" y="-35" width="40" height="10" rx="3.5" fill="#C2ADFA" />
        <rect x="-4" y="-35" width="8" height="10" fill="#FFC93C" />
        <path d="M0 -36 C-5 -47 -17 -47 -16 -40 C-15 -35 -6 -35 0 -36 Z" fill="#FFC93C" />
        <path d="M0 -36 C5 -47 17 -47 16 -40 C15 -35 6 -35 0 -36 Z" fill="#FFC93C" />
        <rect x="-4" y="-40.5" width="8" height="7" rx="2.5" fill="#FFC93C" />
      </g>
    </defs>
  );
}
