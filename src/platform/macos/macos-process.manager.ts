import { PlatformNotSupportedError } from '../../core/errors/portwatch.error.js';
import type { IProcessManager } from '../../core/interfaces/process-provider.interface.js';
import type {
  ProcessInfo,
  TerminationRequest,
  TerminationResult,
  TerminationSafetyAssessment,
} from '../../core/models/process.model.js';

/**
 * Planned macOS implementation using `process.kill` (SIGTERM / SIGKILL).
 * Not implemented in v1.0.0.
 */
export class MacOsProcessManager implements IProcessManager {
  public readonly platformName = 'macos';

  public assessTerminationSafety(
    _pid: number,
    _processInfo?: ProcessInfo | null,
  ): TerminationSafetyAssessment {
    throw new PlatformNotSupportedError(
      'macos',
      'macOS process management is not implemented yet.',
    );
  }

  public terminateProcess(_request: TerminationRequest): Promise<TerminationResult> {
    return Promise.reject(
      new PlatformNotSupportedError(
        'macos',
        'macOS process management is not implemented yet. Planned implementation: SIGTERM/SIGKILL via process.kill.',
      ),
    );
  }
}
