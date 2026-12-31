import { PlatformNotSupportedError } from '../../core/errors/portwatch.error.js';
import type {
  IPortProvider,
  PortDiscoveryOptions,
  PortDiscoveryResult,
} from '../../core/interfaces/port-provider.interface.js';

/**
 * Planned macOS implementation using `lsof -nP -iTCP -iUDP`.
 * Not implemented in v1.0.0.
 */
export class MacOsPortProvider implements IPortProvider {
  public readonly platformName = 'macos';

  public discoverPorts(_options?: PortDiscoveryOptions): Promise<PortDiscoveryResult> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'macos',
        'macOS port discovery is not implemented yet. Planned implementation: lsof -nP -i.',
      ),
    );
  }
}
