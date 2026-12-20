import { createContext, useContext } from 'react';

// HostStage's overlay slot: an element over the whole window, after the stage, for modals that dim
// the garland and scene too. It inherits the root's --stage-* vars, so its content can follow the stage.
//   undefined: not inside a HostStage (phones).
//   null: inside one, before the slot has mounted.
export const StageOverlayContext = createContext<HTMLElement | null | undefined>(undefined);

export const useStageOverlay = (): HTMLElement | null | undefined => useContext(StageOverlayContext);
