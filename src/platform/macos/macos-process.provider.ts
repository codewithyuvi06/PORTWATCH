import { PlatformNotSupportedError } from '../../core/errors/portwatch.error.js';
import type {
  IProcessProvider,
  ProcessLookupOptions,
} from '../../core/interfaces/process-provider.interface.js';
import type { ProcessInfo } from '../../core/models/process.model.js';

/**
 * Planned macOS implementation using `ps` and `lsof` metadata.
 * Not implemented in v1.0.0.
 */
export class MacOsProcessProvider implements IProcessProvider {
  public readonly platformName = 'macos';

  public getProcessesByPids(
    _pids: readonly number[],
    _options?: ProcessLookupOptions,
  ): Promise<Map<number, ProcessInfo>> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'macos',
        'macOS process inspection is not implemented yet. Planned implementation: ps / libproc.',
      ),
    );
  }

  public getProcessByPid(
    _pid: number,
    _options?: ProcessLookupOptions,
  ): Promise<ProcessInfo | null> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'macos',
        'macOS process inspection is not implemented yet. Planned implementation: ps / libproc.',
      ),
    );
  }
}
