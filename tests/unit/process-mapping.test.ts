import { describe, expect, it } from 'vitest';
import {
  normalizeWindowsProcess,
  parseWindowsDate,
  parseWindowsProcessPayload,
} from '../../src/platform/windows/windows-process.provider.js';
import { ScanService } from '../../src/core/services/scan.service.js';
import { PortService } from '../../src/core/services/port.service.js';
import { ProcessService } from '../../src/core/services/process.service.js';
import type { IPortProvider } from '../../src/core/interfaces/port-provider.interface.js';
import type {
  IProcessManager,
  IProcessProvider,
} from '../../src/core/interfaces/process-provider.interface.js';
import { SAMPLE_ENDPOINTS, SAMPLE_PROCESSES } from '../fixtures/sample-data.js';

describe('Windows process parsing and endpoint mapping', () => {
  it('parses /Date(...)/ and ISO 8601 dates cleanly', () => {
    expect(parseWindowsDate('/Date(1700000000000)/')).toBe('2023-11-14T22:13:20.000Z');
    expect(parseWindowsDate('2026-12-31T02:00:00.000Z')).toBe('2026-12-31T02:00:00.000Z');
    expect(parseWindowsDate(null)).toBeNull();
    expect(parseWindowsDate('not-a-date')).toBeNull();
  });

  it('marks system and partial-access processes accurately', () => {
    const sysProc = normalizeWindowsProcess({
      ProcessId: 4,
      Name: 'System',
      ExecutablePath: null,
    });
    expect(sysProc.accessStatus).toBe('system');

    const partialProc = normalizeWindowsProcess({
      ProcessId: 5050,
      Name: 'service.exe',
      ExecutablePath: null,
    });
    expect(partialProc.accessStatus).toBe('partial');
    expect(partialProc.warning).toBeTruthy();
  });

  it('enriches parent process names within a batch payload', () => {
    const payload = JSON.stringify({
      source: 'cim',
      processes: [
        {
          ProcessId: 100,
          Name: 'explorer.exe',
          ExecutablePath: 'C:\\Windows\\explorer.exe',
          ParentProcessId: 50,
        },
        {
          ProcessId: 200,
          Name: 'node.exe',
          ExecutablePath: 'C:\\Program Files\\nodejs\\node.exe',
          ParentProcessId: 100,
        },
      ],
    });
    const map = parseWindowsProcessPayload(payload);
    expect(map.get(200)?.parentName).toBe('explorer.exe');
    expect(map.get(100)?.parentName).toBeNull();
  });

  it('maps endpoints to processes and handles missing or null PIDs gracefully', async () => {
    const mockPortProvider: IPortProvider = {
      platformName: 'mock',
      discoverPorts: () => Promise.resolve({ endpoints: SAMPLE_ENDPOINTS, warnings: [] }),
    };
    const mockProcessProvider: IProcessProvider = {
      platformName: 'mock',
      getProcessesByPids: () => Promise.resolve(SAMPLE_PROCESSES),
      getProcessByPid: (pid) => Promise.resolve(SAMPLE_PROCESSES.get(pid) ?? null),
    };
    const mockManager: IProcessManager = {
      platformName: 'mock',
      assessTerminationSafety: () => ({
        allowed: true,
        isProtected: false,
        isSelf: false,
        isSystemProcess: false,
        requiresElevation: false,
        reason: null,
      }),
      terminateProcess: () =>
        Promise.resolve({
          success: true,
          pid: 12340,
          processName: 'node.exe',
          treeTerminated: false,
          forced: false,
          message: 'ok',
        }),
    };

    const scanService = new ScanService(
      new PortService(mockPortProvider),
      new ProcessService(mockProcessProvider, mockManager),
      'Mock OS',
    );
    const result = await scanService.scan({ includeEstablished: true, includeUdp: true });

    expect(result.summary.listeningTcpCount).toBe(3);
    expect(result.summary.establishedTcpCount).toBe(1);
    expect(result.summary.udpEndpointCount).toBe(1);
    expect(result.summary.unidentifiedPidCount).toBe(1);
    expect(result.summary.uniqueProcessCount).toBe(3);

    const unknownEntry = result.entries.find((e) => e.endpoint.localPort === 9999);
    expect(unknownEntry?.processName).toBe('Unavailable');
    expect(unknownEntry?.accessStatus).toBe('unknown');

    const nodeEntry = result.entries.find((e) => e.endpoint.localPort === 4000);
    expect(nodeEntry?.processName).toBe('node.exe');
  });
});
