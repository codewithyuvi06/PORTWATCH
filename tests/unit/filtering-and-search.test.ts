import { describe, expect, it } from 'vitest';
import { PortService } from '../../src/core/services/port.service.js';
import type { IPortProvider } from '../../src/core/interfaces/port-provider.interface.js';
import type { PortProcessEntry } from '../../src/core/models/connection.model.js';
import { SAMPLE_ENDPOINTS, SAMPLE_PROCESSES } from '../fixtures/sample-data.js';

const mockProvider: IPortProvider = {
  platformName: 'mock',
  discoverPorts: () => Promise.resolve({ endpoints: [], warnings: [] }),
};

const entries: PortProcessEntry[] = SAMPLE_ENDPOINTS.map((endpoint) => {
  const process = endpoint.pid !== null ? (SAMPLE_PROCESSES.get(endpoint.pid) ?? null) : null;
  return {
    endpoint,
    process,
    processName: process?.name ?? 'Unavailable',
    accessStatus: process?.accessStatus ?? 'unknown',
  };
});

describe('Port filtering, search, and sorting', () => {
  const service = new PortService(mockProvider);

  it('filters by port, PID, process name, protocol, state, and local address', () => {
    expect(service.filterEntries(entries, { port: 4000 })).toHaveLength(1);
    expect(service.filterEntries(entries, { pid: 12340 })).toHaveLength(2);
    expect(service.filterEntries(entries, { processName: 'post' })).toHaveLength(1);
    expect(service.filterEntries(entries, { protocol: 'UDP' })).toHaveLength(1);
    expect(service.filterEntries(entries, { state: 'ESTABLISHED' })).toHaveLength(1);
    expect(service.filterEntries(entries, { localAddress: '::' })).toHaveLength(1);
    expect(service.filterEntries(entries, { listeningOnly: true })).toHaveLength(4);
  });

  it('supports combined free-text search across port, PID, process, and address', () => {
    expect(service.filterEntries(entries, { search: 'node' })).toHaveLength(2);
    expect(service.filterEntries(entries, { search: '5353' })).toHaveLength(1);
    expect(service.filterEntries(entries, { search: '4512' })).toHaveLength(1);
    expect(service.filterEntries(entries, { search: '127.0.0.1' })).toHaveLength(1);
    expect(service.filterEntries(entries, { search: 'nonexistent-xyz' })).toHaveLength(0);
  });

  it('sorts ascending and descending by port and process name', () => {
    const byPortAsc = service.sortEntries(entries, { field: 'port', direction: 'asc' });
    expect(byPortAsc[0]?.endpoint.localPort).toBe(3000);
    expect(byPortAsc[byPortAsc.length - 1]?.endpoint.localPort).toBe(9999);

    const byPortDesc = service.sortEntries(entries, { field: 'port', direction: 'desc' });
    expect(byPortDesc[0]?.endpoint.localPort).toBe(9999);

    const byProcessAsc = service.sortEntries(entries, { field: 'processName', direction: 'asc' });
    expect(byProcessAsc[0]?.processName).toBe('node.exe');
  });
});
