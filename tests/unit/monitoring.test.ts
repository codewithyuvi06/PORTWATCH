import { describe, expect, it, vi } from 'vitest';
import {
  MonitorService,
  type MonitorUpdateEvent,
} from '../../src/core/services/monitor.service.js';
import { PortService } from '../../src/core/services/port.service.js';
import { ProcessService } from '../../src/core/services/process.service.js';
import { ScanService } from '../../src/core/services/scan.service.js';
import type { IPortProvider } from '../../src/core/interfaces/port-provider.interface.js';
import type {
  IProcessManager,
  IProcessProvider,
} from '../../src/core/interfaces/process-provider.interface.js';
import type { PortEndpoint } from '../../src/core/models/port.model.js';
import type { ProcessInfo } from '../../src/core/models/process.model.js';

describe('Monitoring change detection and overlap guard', () => {
  it('detects added, removed, and changed port/process entries', async () => {
    const baseEndpoint: PortEndpoint = {
      id: 'TCP|0.0.0.0|4000|LISTEN',
      protocol: 'TCP',
      localAddress: '0.0.0.0',
      localPort: 4000,
      remoteAddress: null,
      remotePort: null,
      addressFamily: 'IPv4',
      state: 'LISTEN',
      pid: 100,
      isListening: true,
    };

    const removedEndpoint: PortEndpoint = {
      id: 'TCP|0.0.0.0|5000|LISTEN',
      protocol: 'TCP',
      localAddress: '0.0.0.0',
      localPort: 5000,
      remoteAddress: null,
      remotePort: null,
      addressFamily: 'IPv4',
      state: 'LISTEN',
      pid: 200,
      isListening: true,
    };

    const addedEndpoint: PortEndpoint = {
      id: 'TCP|0.0.0.0|6000|LISTEN',
      protocol: 'TCP',
      localAddress: '0.0.0.0',
      localPort: 6000,
      remoteAddress: null,
      remotePort: null,
      addressFamily: 'IPv4',
      state: 'LISTEN',
      pid: 300,
      isListening: true,
    };

    let callCount = 0;
    const portProvider: IPortProvider = {
      platformName: 'mock',
      discoverPorts: () => {
        callCount += 1;
        if (callCount === 1) {
          return Promise.resolve({ endpoints: [baseEndpoint, removedEndpoint], warnings: [] });
        }
        return Promise.resolve({
          endpoints: [{ ...baseEndpoint, pid: 101 }, addedEndpoint],
          warnings: [],
        });
      },
    };

    const procMap = new Map<number, ProcessInfo>([
      [
        100,
        {
          pid: 100,
          name: 'old-node.exe',
          executablePath: null,
          parentPid: null,
          parentName: null,
          startTime: null,
          owner: null,
          commandLine: null,
          accessStatus: 'full',
          memoryBytes: null,
          warning: null,
        },
      ],
      [
        101,
        {
          pid: 101,
          name: 'new-node.exe',
          executablePath: null,
          parentPid: null,
          parentName: null,
          startTime: null,
          owner: null,
          commandLine: null,
          accessStatus: 'full',
          memoryBytes: null,
          warning: null,
        },
      ],
      [
        200,
        {
          pid: 200,
          name: 'old-api.exe',
          executablePath: null,
          parentPid: null,
          parentName: null,
          startTime: null,
          owner: null,
          commandLine: null,
          accessStatus: 'full',
          memoryBytes: null,
          warning: null,
        },
      ],
      [
        300,
        {
          pid: 300,
          name: 'vite.exe',
          executablePath: null,
          parentPid: null,
          parentName: null,
          startTime: null,
          owner: null,
          commandLine: null,
          accessStatus: 'full',
          memoryBytes: null,
          warning: null,
        },
      ],
    ]);

    const processProvider: IProcessProvider = {
      platformName: 'mock',
      getProcessesByPids: () => Promise.resolve(procMap),
      getProcessByPid: (pid) => Promise.resolve(procMap.get(pid) ?? null),
    };

    const processManager: IProcessManager = {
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
          pid: 100,
          processName: null,
          treeTerminated: false,
          forced: false,
          message: 'ok',
        }),
    };

    const scanService = new ScanService(
      new PortService(portProvider),
      new ProcessService(processProvider, processManager),
      'Mock OS',
    );
    const monitor = new MonitorService(scanService, 2000);
    const onUpdate = vi.fn<(event: MonitorUpdateEvent) => void>();

    monitor.start({ onUpdate });
    monitor.pause();

    await new Promise((resolve) => setTimeout(resolve, 25));
    await monitor.triggerRefresh();
    monitor.stop();

    expect(onUpdate).toHaveBeenCalledTimes(2);
    const secondEvent = onUpdate.mock.calls[1]?.[0];
    expect(secondEvent).toBeDefined();
    expect(secondEvent?.isInitial).toBe(false);
    expect(secondEvent?.diff.added).toHaveLength(1);
    expect(secondEvent?.diff.added[0]?.endpoint.localPort).toBe(6000);
    expect(secondEvent?.diff.removed).toHaveLength(1);
    expect(secondEvent?.diff.removed[0]?.endpoint.localPort).toBe(5000);
    expect(secondEvent?.diff.changed).toHaveLength(1);
    expect(secondEvent?.diff.changed[0]?.current.processName).toBe('new-node.exe');
  });

  it('prevents overlapping scans when a refresh is already running', async () => {
    let discoverCount = 0;
    const portProvider: IPortProvider = {
      platformName: 'mock',
      discoverPorts: async () => {
        discoverCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 60));
        return { endpoints: [], warnings: [] };
      },
    };
    const processProvider: IProcessProvider = {
      platformName: 'mock',
      getProcessesByPids: () => Promise.resolve(new Map()),
      getProcessByPid: () => Promise.resolve(null),
    };
    const processManager: IProcessManager = {
      platformName: 'mock',
      assessTerminationSafety: () => ({
        allowed: false,
        isProtected: true,
        isSelf: false,
        isSystemProcess: false,
        requiresElevation: false,
        reason: 'mock',
      }),
      terminateProcess: () =>
        Promise.resolve({
          success: false,
          pid: 1,
          processName: null,
          treeTerminated: false,
          forced: false,
          message: 'mock',
        }),
    };

    const monitor = new MonitorService(
      new ScanService(
        new PortService(portProvider),
        new ProcessService(processProvider, processManager),
        'Mock OS',
      ),
      2000,
    );

    const [first, second] = await Promise.all([monitor.triggerRefresh(), monitor.triggerRefresh()]);

    expect(discoverCount).toBe(1);
    expect(first).not.toBeNull();
    expect(second).toBeNull();
  });
});
