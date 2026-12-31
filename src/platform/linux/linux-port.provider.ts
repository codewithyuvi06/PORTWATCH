import { PlatformNotSupportedError } from '../../core/errors/portwatch.error.js';
import type {
  IPortProvider,
  PortDiscoveryOptions,
  PortDiscoveryResult,
} from '../../core/interfaces/port-provider.interface.js';

/**
 * Planned Linux implementation using `ss -tulpnH` with `/proc/net/{tcp,tcp6,udp,udp6}` fallback.
 * Not implemented in v1.0.0.
 */
export class LinuxPortProvider implements IPortProvider {
  public readonly platformName = 'linux';

  public discoverPorts(_options?: PortDiscoveryOptions): Promise<PortDiscoveryResult> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'linux',
        'Linux port discovery is not implemented yet. Planned implementation: ss -tulpnH / /proc/net.',
      ),
    );
  }
}
