import { PlatformNotSupportedError } from '../../core/errors/portwatch.error.js';
import type {
  IProcessProvider,
  ProcessLookupOptions,
} from '../../core/interfaces/process-provider.interface.js';
import type { ProcessInfo } from '../../core/models/process.model.js';

/**
 * Planned Linux implementation using `/proc/<pid>/{comm,exe,stat,status,cmdline}`.
 * Not implemented in v1.0.0.
 */
export class LinuxProcessProvider implements IProcessProvider {
  public readonly platformName = 'linux';

  public getProcessesByPids(
    _pids: readonly number[],
    _options?: ProcessLookupOptions,
  ): Promise<Map<number, ProcessInfo>> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'linux',
        'Linux process inspection is not implemented yet. Planned implementation: /proc filesystem.',
      ),
    );
  }

  public getProcessByPid(
    _pid: number,
    _options?: ProcessLookupOptions,
  ): Promise<ProcessInfo | null> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'linux',
        'Linux process inspection is not implemented yet. Planned implementation: /proc filesystem.',
      ),
    );
  }
}
