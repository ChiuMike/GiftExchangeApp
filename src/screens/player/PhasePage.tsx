import type { ReactNode } from 'react';
import { PhoneShell } from '../../components/PhoneShell';
import type { Phase } from '../../game/types';

// Temporary: the phone shows the phase name. Tasks 10-15 replace it.
export function PhasePage({ phase, money, banner }: { phase: Phase; money: number; banner?: ReactNode }) {
  return (
    <PhoneShell wallet={money} testId="screen-started">
      {banner}
      <p>{phase}</p>
    </PhoneShell>
  );
}
