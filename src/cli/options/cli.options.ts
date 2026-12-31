import type { ConnectionState, Protocol } from '../../core/models/port.model.js';
import {
  validateConnectionState,
  validateMonitorInterval,
  validatePid,
  validatePort,
  validateProtocol,
} from '../../utils/validators.js';

export interface ScanCliOptions {
  port?: number | undefined;
  pid?: number | undefined;
  process?: string | undefined;
  protocol?: Protocol | undefined;
  state?: ConnectionState | undefined;
  address?: string | undefined;
  search?: string | undefined;
  established?: boolean | undefined;
  noUdp?: boolean | undefined;
  json?: boolean | undefined;
}

export interface InspectCliOptions {
  pid: number;
  json?: boolean | undefined;
}

export interface KillCliOptions {
  pid: number;
  force?: boolean | undefined;
  tree?: boolean | undefined;
  yes?: boolean | undefined;
  confirmTree?: boolean | undefined;
}

export interface MonitorCliOptions {
  interval: number;
  port?: number | undefined;
  protocol?: Protocol | undefined;
  search?: string | undefined;
  established?: boolean | undefined;
  plain?: boolean | undefined;
}

export function parseScanCliOptions(raw: Record<string, unknown>): ScanCliOptions {
  return {
    port: typeof raw['port'] === 'string' ? validatePort(raw['port']) : undefined,
    pid: typeof raw['pid'] === 'string' ? validatePid(raw['pid'], true) : undefined,
    process: typeof raw['process'] === 'string' ? raw['process'].trim() : undefined,
    protocol: typeof raw['protocol'] === 'string' ? validateProtocol(raw['protocol']) : undefined,
    state: typeof raw['state'] === 'string' ? validateConnectionState(raw['state']) : undefined,
    address: typeof raw['address'] === 'string' ? raw['address'].trim() : undefined,
    search: typeof raw['search'] === 'string' ? raw['search'].trim() : undefined,
    established: raw['established'] === true,
    noUdp: raw['udp'] === false,
    json: raw['json'] === true,
  };
}

export function parseInspectCliOptions(raw: Record<string, unknown>): InspectCliOptions {
  const rawPid = raw['pid'];
  if (typeof rawPid !== 'string') {
    throw new Error('Option --pid <pid> is required.');
  }
  return {
    pid: validatePid(rawPid, true),
    json: raw['json'] === true,
  };
}

export function parseKillCliOptions(raw: Record<string, unknown>): KillCliOptions {
  const rawPid = raw['pid'];
  if (typeof rawPid !== 'string') {
    throw new Error('Option --pid <pid> is required.');
  }
  return {
    pid: validatePid(rawPid, false),
    force: raw['force'] === true,
    tree: raw['tree'] === true,
    yes: raw['yes'] === true,
    confirmTree: raw['confirmTree'] === true,
  };
}

export function parseMonitorCliOptions(raw: Record<string, unknown>): MonitorCliOptions {
  const interval =
    typeof raw['interval'] === 'string' ? validateMonitorInterval(raw['interval']) : 2000;
  return {
    interval,
    port: typeof raw['port'] === 'string' ? validatePort(raw['port']) : undefined,
    protocol: typeof raw['protocol'] === 'string' ? validateProtocol(raw['protocol']) : undefined,
    search: typeof raw['search'] === 'string' ? raw['search'].trim() : undefined,
    established: raw['established'] === true,
    plain: raw['plain'] === true,
  };
}
