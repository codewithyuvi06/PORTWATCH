import { ProcessNotFoundError } from '../errors/system.error.js';
import type { PortDiscoveryOptions } from '../interfaces/port-provider.interface.js';
import type {
  PortProcessEntry,
  ProcessInspection,
  ScanDiff,
  ScanResult,
  ScanSummary,
} from '../models/connection.model.js';
import type { PortEndpoint, PortFilter, SortOptions } from '../models/port.model.js';
import type { ProcessInfo } from '../models/process.model.js';
import type { PortService } from './port.service.js';
import type { ProcessService } from './process.service.js';
import { validatePid } from '../../utils/validators.js';

export interface ScanOptions extends PortDiscoveryOptions {
  filter?: PortFilter | undefined;
  sort?: SortOptions | undefined;
}

export class ScanService {
  constructor(
    private readonly portService: PortService,
    private readonly processService: ProcessService,
    private readonly platformName: string,
  ) {}

  public async scan(options?: ScanOptions): Promise<ScanResult> {
    const startedAt = Date.now();
    const discovery = await this.portService.discover({
      includeEstablished: options?.includeEstablished,
      includeUdp: options?.includeUdp ?? true,
    });

    const pids = discovery.endpoints
      .map((endpoint) => endpoint.pid)
      .filter((pid): pid is number => pid !== null);

    const processMap = await this.processService.lookupBatch(pids);
    const warnings = [...discovery.warnings];

    const entries = this.mapEndpointsToProcesses(discovery.endpoints, processMap);
    const filtered = options?.filter
      ? this.portService.filterEntries(entries, options.filter)
      : entries;
    const sorted = this.portService.sortEntries(
      filtered,
      options?.sort ?? { field: 'port', direction: 'asc' },
    );

    const summary = this.computeSummary(sorted);

    return {
      entries: sorted,
      summary,
      scannedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      platform: this.platformName,
      warnings,
    };
  }

  public async inspectProcess(pid: number): Promise<ProcessInspection> {
    const validPid = validatePid(pid, true);
    const [processInfo, discovery] = await Promise.all([
      this.processService.lookupByPid(validPid, {
        includeOwner: true,
        includeCommandLine: true,
      }),
      this.portService.discover({ includeEstablished: true, includeUdp: true }),
    ]);

    if (!processInfo) {
      throw new ProcessNotFoundError(validPid);
    }

    const associatedEndpoints = discovery.endpoints
      .filter((endpoint) => endpoint.pid === validPid)
      .sort((a, b) => a.localPort - b.localPort || a.protocol.localeCompare(b.protocol));

    let parentProcess: ProcessInfo | null = null;
    if (processInfo.parentPid !== null && processInfo.parentPid !== validPid) {
      parentProcess = await this.processService
        .lookupByPid(processInfo.parentPid)
        .catch(() => null);
    }

    const resolvedProcess: ProcessInfo = {
      ...processInfo,
      parentName: parentProcess?.name ?? processInfo.parentName,
    };

    const safety = this.processService.assessSafety(validPid, resolvedProcess);

    return {
      process: resolvedProcess,
      endpoints: associatedEndpoints,
      parentProcess,
      isProtected: safety.isProtected,
      protectionReason: safety.reason,
      inspectedAt: new Date().toISOString(),
    };
  }

  public computeDiff(
    previous: readonly PortProcessEntry[],
    current: readonly PortProcessEntry[],
  ): ScanDiff {
    const previousMap = new Map<string, PortProcessEntry>();
    for (const entry of previous) {
      previousMap.set(entry.endpoint.id, entry);
    }

    const currentMap = new Map<string, PortProcessEntry>();
    for (const entry of current) {
      currentMap.set(entry.endpoint.id, entry);
    }

    const added: PortProcessEntry[] = [];
    const removed: PortProcessEntry[] = [];
    const changed: Array<{ previous: PortProcessEntry; current: PortProcessEntry }> = [];

    for (const [id, curr] of currentMap) {
      const prev = previousMap.get(id);
      if (!prev) {
        added.push(curr);
        continue;
      }

      if (
        prev.endpoint.pid !== curr.endpoint.pid ||
        prev.endpoint.state !== curr.endpoint.state ||
        prev.processName !== curr.processName
      ) {
        changed.push({ previous: prev, current: curr });
      }
    }

    for (const [id, prev] of previousMap) {
      if (!currentMap.has(id)) {
        removed.push(prev);
      }
    }

    return {
      added,
      removed,
      changed,
      hasChanges: added.length > 0 || removed.length > 0 || changed.length > 0,
    };
  }

  private mapEndpointsToProcesses(
    endpoints: readonly PortEndpoint[],
    processMap: Map<number, ProcessInfo>,
  ): PortProcessEntry[] {
    return endpoints.map((endpoint) => {
      if (endpoint.pid === null) {
        return {
          endpoint,
          process: null,
          processName: 'Unavailable',
          accessStatus: 'unknown',
        };
      }

      const processInfo = processMap.get(endpoint.pid) ?? null;
      if (!processInfo) {
        if (endpoint.pid === 0) {
          return {
            endpoint,
            process: null,
            processName: 'System Idle Process',
            accessStatus: 'system',
          };
        }
        if (endpoint.pid === 4) {
          return {
            endpoint,
            process: null,
            processName: 'System',
            accessStatus: 'system',
          };
        }
        return {
          endpoint,
          process: null,
          processName: `PID ${endpoint.pid} (inaccessible)`,
          accessStatus: 'exited',
        };
      }

      return {
        endpoint,
        process: processInfo,
        processName: processInfo.name,
        accessStatus: processInfo.accessStatus,
      };
    });
  }

  private computeSummary(entries: readonly PortProcessEntry[]): ScanSummary {
    let listeningTcpCount = 0;
    let establishedTcpCount = 0;
    let udpEndpointCount = 0;
    let unidentifiedPidCount = 0;
    const uniquePids = new Set<number>();

    for (const entry of entries) {
      const { endpoint } = entry;
      if (endpoint.protocol === 'TCP') {
        if (endpoint.state === 'LISTEN') {
          listeningTcpCount += 1;
        } else if (endpoint.state === 'ESTABLISHED') {
          establishedTcpCount += 1;
        }
      } else if (endpoint.protocol === 'UDP') {
        udpEndpointCount += 1;
      }

      if (endpoint.pid === null) {
        unidentifiedPidCount += 1;
      } else {
        uniquePids.add(endpoint.pid);
      }
    }

    return {
      totalEndpoints: entries.length,
      listeningTcpCount,
      establishedTcpCount,
      udpEndpointCount,
      uniqueProcessCount: uniquePids.size,
      unidentifiedPidCount,
    };
  }
}
