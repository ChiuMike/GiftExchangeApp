import type { ReactNode } from 'react';
import { PhoneShell } from '../../components/PhoneShell';
import type { Phase } from '../../game/types';

// Temporary: the phone shows the phase name. Tasks 10-15 replace it.
export function PhasePage({ phase, banner }: { phase: Phase; banner?: ReactNode }) {
  return (
    <PhoneShell wallet={0} testId="screen-started">
      {banner}
      <p>{phase}</p>
    </PhoneShell>
  );
}
