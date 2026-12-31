import type { PortEndpoint } from '../models/port.model.js';

export interface PortDiscoveryOptions {
  includeEstablished?: boolean | undefined;
  includeUdp?: boolean | undefined;
}

export interface PortDiscoveryResult {
  endpoints: PortEndpoint[];
  warnings: string[];
}

export interface IPortProvider {
  readonly platformName: string;
  discoverPorts(options?: PortDiscoveryOptions): Promise<PortDiscoveryResult>;
}
