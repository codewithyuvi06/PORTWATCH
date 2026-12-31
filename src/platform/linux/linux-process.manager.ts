import { PlatformNotSupportedError } from '../../core/errors/portwatch.error.js';
import type { IProcessManager } from '../../core/interfaces/process-provider.interface.js';
import type {
  ProcessInfo,
  TerminationRequest,
  TerminationResult,
  TerminationSafetyAssessment,
} from '../../core/models/process.model.js';

/**
 * Planned Linux implementation using `process.kill` (SIGTERM / SIGKILL) with critical-PID guards.
 * Not implemented in v1.0.0.
 */
export class LinuxProcessManager implements IProcessManager {
  public readonly platformName = 'linux';

  public assessTerminationSafety(
    _pid: number,
    _processInfo?: ProcessInfo | null,
  ): TerminationSafetyAssessment {
    throw new PlatformNotSupportedError(
      'linux',
      'Linux process management is not implemented yet.',
    );
  }

  public terminateProcess(_request: TerminationRequest): Promise<TerminationResult> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'linux',
        'Linux process management is not implemented yet. Planned implementation: SIGTERM/SIGKILL via process.kill.',
      ),
    );
  }
}
