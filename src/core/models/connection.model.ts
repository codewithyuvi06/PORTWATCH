import type { PortEndpoint } from './port.model.js';
import type { ProcessInfo } from './process.model.js';

export interface PortProcessEntry {
  endpoint: PortEndpoint;
  process: ProcessInfo | null;
  processName: string;
  accessStatus: 'full' | 'partial' | 'denied' | 'exited' | 'system' | 'unknown';
}

export interface ScanSummary {
  totalEndpoints: number;
  listeningTcpCount: number;
  establishedTcpCount: number;
  udpEndpointCount: number;
  uniqueProcessCount: number;
  unidentifiedPidCount: number;
}

export interface ScanResult {
  entries: PortProcessEntry[];
  summary: ScanSummary;
  scannedAt: string;
  durationMs: number;
  platform: string;
  warnings: string[];
}

export interface ProcessInspection {
  process: ProcessInfo;
  endpoints: PortEndpoint[];
  parentProcess: ProcessInfo | null;
  isProtected: boolean;
  protectionReason: string | null;
  inspectedAt: string;
}

export interface ScanDiff {
  added: PortProcessEntry[];
  removed: PortProcessEntry[];
  changed: Array<{
    previous: PortProcessEntry;
    current: PortProcessEntry;
  }>;
  hasChanges: boolean;
}
