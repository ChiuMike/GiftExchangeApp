import { useSyncExternalStore, type CSSProperties } from 'react';
import { HostStage } from './components/HostStage';
import { PhoneBackdrop } from './components/PhoneBackdrop';

// Temporary demo of the backdrops (Task 9 replaces this with the real home page): the title and a
// white card about where the home mockup has them. Up to 639px wide it is the phone layout.

const PHONE_QUERY = '(max-width: 639px)';
const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const isPhone = () => window.matchMedia(PHONE_QUERY).matches;

const card: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--color-card)',
  border: 'var(--stroke-md) solid var(--color-outline)',
  borderRadius: 'var(--radius-lg)',
  boxShadow: 'var(--shadow-md)',
};
const button: CSSProperties = {
  fontWeight: 900,
  background: 'var(--color-primary)',
  border: 'var(--stroke-lg) solid var(--color-outline)',
};

export default function App() {
  const phone = useSyncExternalStore(subscribe, isPhone);
  if (phone) {
    return (
      <PhoneBackdrop>
        <div style={{ margin: 'auto 0', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, lineHeight: 1.3, textAlign: 'center' }}>交換禮物拍賣會</h1>
          <section data-light-ui style={{ ...card, height: 233, padding: 'var(--space-5)' }}>
            <button type="button" style={{ ...button, height: 64, fontSize: 24, borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)' }}>
              建立房間
            </button>
          </section>
        </div>
      </PhoneBackdrop>
    );
  }
  return (
    <HostStage>
      <div
        style={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--space-6)',
          padding: 'calc(40px + var(--space-4)) var(--space-7) 200px',
        }}
      >
        <h1 style={{ margin: 0, fontSize: 52, fontWeight: 900, lineHeight: 1.3 }}>交換禮物拍賣會</h1>
        <section data-light-ui style={{ ...card, width: 600, height: 307, padding: 'var(--space-6) var(--space-7) var(--space-7)' }}>
          <button type="button" style={{ ...button, height: 84, fontSize: 36, borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)' }}>
            建立房間
          </button>
        </section>
      </div>
    </HostStage>
  );
}
