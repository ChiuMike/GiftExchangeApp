/// <reference types="vite/client" />

// Dev only: which emulators this dev server talks to (see emulatorPorts). Never set for a build.
interface ImportMetaEnv {
  readonly VITE_EMULATOR_DB_PORT?: string;
  readonly VITE_EMULATOR_AUTH_PORT?: string;
}
