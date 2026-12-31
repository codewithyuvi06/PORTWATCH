export const APP_CONFIG = {
  name: 'PORTWATCH',
  cliName: 'portwatch',
  version: '1.0.0',
  tagline: "Know what's listening. Know what's running. Take control.",
  monitoring: {
    defaultIntervalMs: 2000,
    minIntervalMs: 500,
    maxIntervalMs: 60000,
  },
  commands: {
    defaultTimeoutMs: 10000,
    maxBufferBytes: 16 * 1024 * 1024,
  },
  limits: {
    minPort: 1,
    maxPort: 65535,
    minPid: 0,
    maxTerminatablePid: 4194304,
  },
} as const;

export const CRITICAL_WINDOWS_PROCESS_NAMES: ReadonlySet<string> = new Set([
  'system',
  'system idle process',
  'secure system',
  'memory compression',
  'registry',
  'smss',
  'csrss',
  'wininit',
  'winlogon',
  'services',
  'lsass',
  'lsaiso',
  'svchost',
  'dwm',
  'fontdrvhost',
  'ntoskrnl',
  'wudfhost',
  'sppsvc',
  'sihost',
  'conhost',
]);

export const CRITICAL_WINDOWS_PIDS: ReadonlySet<number> = new Set([0, 4]);
