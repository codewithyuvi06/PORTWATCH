import type {
  PortDiscoveryOptions,
  PortDiscoveryResult,
  IPortProvider,
} from '../interfaces/port-provider.interface.js';
import type { PortProcessEntry } from '../models/connection.model.js';
import type { PortFilter, SortOptions } from '../models/port.model.js';

export class PortService {
  constructor(private readonly portProvider: IPortProvider) {}

  public async discover(options?: PortDiscoveryOptions): Promise<PortDiscoveryResult> {
    return this.portProvider.discoverPorts(options);
  }

  public filterEntries(
    entries: readonly PortProcessEntry[],
    filter: PortFilter,
  ): PortProcessEntry[] {
    const normalizedSearch = filter.search?.trim().toLowerCase();
    const normalizedProcessName = filter.processName?.trim().toLowerCase();
    const normalizedLocalAddress = filter.localAddress?.trim().toLowerCase();

    return entries.filter((entry) => {
      const { endpoint } = entry;

      if (filter.listeningOnly && !endpoint.isListening) {
        return false;
      }

      if (filter.protocol && filter.protocol !== 'ALL' && endpoint.protocol !== filter.protocol) {
        return false;
      }

      if (filter.state && filter.state !== 'ALL' && endpoint.state !== filter.state) {
        return false;
      }

      if (filter.port !== undefined && endpoint.localPort !== filter.port) {
        return false;
      }

      if (filter.pid !== undefined && endpoint.pid !== filter.pid) {
        return false;
      }

      if (
        normalizedProcessName &&
        !entry.processName.toLowerCase().includes(normalizedProcessName)
      ) {
        return false;
      }

      if (
        normalizedLocalAddress &&
        !endpoint.localAddress.toLowerCase().includes(normalizedLocalAddress)
      ) {
        return false;
      }

      if (normalizedSearch) {
        const portMatch = String(endpoint.localPort).includes(normalizedSearch);
        const pidMatch = endpoint.pid !== null && String(endpoint.pid).includes(normalizedSearch);
        const processMatch = entry.processName.toLowerCase().includes(normalizedSearch);
        const addressMatch = endpoint.localAddress.toLowerCase().includes(normalizedSearch);
        const protocolMatch = endpoint.protocol.toLowerCase().includes(normalizedSearch);
        const stateMatch = endpoint.state.toLowerCase().includes(normalizedSearch);

        if (
          !portMatch &&
          !pidMatch &&
          !processMatch &&
          !addressMatch &&
          !protocolMatch &&
          !stateMatch
        ) {
          return false;
        }
      }

      return true;
    });
  }

  public sortEntries(
    entries: readonly PortProcessEntry[],
    sort: SortOptions = { field: 'port', direction: 'asc' },
  ): PortProcessEntry[] {
    const multiplier = sort.direction === 'asc' ? 1 : -1;

    return [...entries].sort((a, b) => {
      let comparison = 0;

      switch (sort.field) {
        case 'port':
          comparison = a.endpoint.localPort - b.endpoint.localPort;
          break;
        case 'protocol':
          comparison = a.endpoint.protocol.localeCompare(b.endpoint.protocol);
          break;
        case 'localAddress':
          comparison = a.endpoint.localAddress.localeCompare(b.endpoint.localAddress);
          break;
        case 'pid':
          comparison =
            (a.endpoint.pid ?? Number.MAX_SAFE_INTEGER) -
            (b.endpoint.pid ?? Number.MAX_SAFE_INTEGER);
          break;
        case 'processName':
          comparison = a.processName.localeCompare(b.processName, undefined, {
            sensitivity: 'base',
          });
          break;
        case 'state':
          comparison = a.endpoint.state.localeCompare(b.endpoint.state);
          break;
      }

      if (comparison === 0) {
        comparison =
          a.endpoint.localPort - b.endpoint.localPort ||
          a.endpoint.protocol.localeCompare(b.endpoint.protocol) ||
          a.endpoint.localAddress.localeCompare(b.endpoint.localAddress);
      }

      return comparison * multiplier;
    });
  }
}
