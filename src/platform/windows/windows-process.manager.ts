import { CRITICAL_WINDOWS_PIDS, CRITICAL_WINDOWS_PROCESS_NAMES } from '../../config/app.config.js';
import {
  PermissionDeniedError,
  ProcessNotFoundError,
  ProtectedProcessError,
  SystemError,
} from '../../core/errors/system.error.js';
import type { IProcessManager } from '../../core/interfaces/process-provider.interface.js';
import type {
  ProcessInfo,
  TerminationRequest,
  TerminationResult,
  TerminationSafetyAssessment,
} from '../../core/models/process.model.js';
import { defaultCommandExecutor, type ICommandExecutor } from '../../utils/command-executor.js';
import { sanitizeProcessName } from '../../utils/formatters.js';
import { validatePid } from '../../utils/validators.js';

export function assessWindowsTerminationSafety(
  pid: number,
  processInfo?: ProcessInfo | null,
  currentPid: number = process.pid,
): TerminationSafetyAssessment {
  if (!Number.isInteger(pid) || pid < 0) {
    return {
      allowed: false,
      isProtected: true,
      isSelf: false,
      isSystemProcess: true,
      requiresElevation: false,
      reason: 'Invalid process identifier.',
    };
  }

  if (CRITICAL_WINDOWS_PIDS.has(pid)) {
    return {
      allowed: false,
      isProtected: true,
      isSelf: false,
      isSystemProcess: true,
      requiresElevation: true,
      reason:
        pid === 0
          ? 'System Idle Process cannot be terminated.'
          : 'Windows System kernel process cannot be terminated.',
    };
  }

  if (pid === currentPid) {
    return {
      allowed: false,
      isProtected: true,
      isSelf: true,
      isSystemProcess: false,
      requiresElevation: false,
      reason: 'Refusing to terminate the active PORTWATCH process itself.',
    };
  }

  if (processInfo) {
    const normalizedName = sanitizeProcessName(processInfo.name);
    if (CRITICAL_WINDOWS_PROCESS_NAMES.has(normalizedName)) {
      return {
        allowed: false,
        isProtected: true,
        isSelf: false,
        isSystemProcess: true,
        requiresElevation: true,
        reason: `"${processInfo.name}" is a critical Windows system process.`,
      };
    }

    const ownerUpper = processInfo.owner?.toUpperCase() ?? '';
    const requiresElevation =
      ownerUpper.includes('NT AUTHORITY\\SYSTEM') ||
      ownerUpper.includes('LOCAL SERVICE') ||
      ownerUpper.includes('NETWORK SERVICE') ||
      processInfo.accessStatus === 'partial' ||
      processInfo.accessStatus === 'denied';

    return {
      allowed: true,
      isProtected: false,
      isSelf: false,
      isSystemProcess: false,
      requiresElevation,
      reason: null,
    };
  }

  return {
    allowed: true,
    isProtected: false,
    isSelf: false,
    isSystemProcess: false,
    requiresElevation: false,
    reason: null,
  };
}

export class WindowsProcessManager implements IProcessManager {
  public readonly platformName = 'windows';

  constructor(private readonly executor: ICommandExecutor = defaultCommandExecutor) {}

  public assessTerminationSafety(
    pid: number,
    processInfo?: ProcessInfo | null,
  ): TerminationSafetyAssessment {
    return assessWindowsTerminationSafety(pid, processInfo);
  }

  public async terminateProcess(request: TerminationRequest): Promise<TerminationResult> {
    const validPid = validatePid(request.pid, false);
    const assessment = this.assessTerminationSafety(
      validPid,
      request.processName
        ? {
            pid: validPid,
            name: request.processName,
            executablePath: null,
            parentPid: null,
            parentName: null,
            startTime: null,
            owner: null,
            commandLine: null,
            accessStatus: 'partial',
            memoryBytes: null,
            warning: null,
          }
        : null,
    );

    if (!assessment.allowed) {
      throw new ProtectedProcessError(
        validPid,
        request.processName ?? 'Unknown',
        assessment.reason ?? 'Process is protected from termination.',
      );
    }

    // Build taskkill.exe argument array safely without shell interpolation.
    const args: string[] = ['/PID', String(validPid)];
    if (request.tree) {
      args.push('/T');
    }
    if (request.force) {
      args.push('/F');
    }

    const result = await this.executor.execute('taskkill.exe', args, { timeoutMs: 10000 });
    const combinedOutput = `${result.stdout}\n${result.stderr}`.trim();
    const lowerOutput = combinedOutput.toLowerCase();

    if (result.exitCode === 0) {
      return {
        success: true,
        pid: validPid,
        processName: request.processName ?? null,
        treeTerminated: Boolean(request.tree),
        forced: Boolean(request.force),
        message:
          result.stdout.trim() ||
          `Terminated PID ${validPid}${request.tree ? ' and its child processes' : ''}.`,
      };
    }

    if (
      lowerOutput.includes('not found') ||
      lowerOutput.includes('no running instance') ||
      result.exitCode === 128
    ) {
      throw new ProcessNotFoundError(validPid);
    }

    if (
      lowerOutput.includes('access is denied') ||
      lowerOutput.includes('permission') ||
      lowerOutput.includes('elevation')
    ) {
      throw new PermissionDeniedError(
        `Permission denied when attempting to terminate PID ${validPid}. Try running your terminal as Administrator.`,
        undefined,
        { pid: validPid, exitCode: result.exitCode },
      );
    }

    if (
      !request.force &&
      (lowerOutput.includes('can only be terminated forcefully') ||
        lowerOutput.includes('with /f option'))
    ) {
      return {
        success: false,
        pid: validPid,
        processName: request.processName ?? null,
        treeTerminated: false,
        forced: false,
        message: `PID ${validPid} refused graceful termination. Re-run with explicit force option (--force) if you intend to terminate it forcefully.`,
      };
    }

    throw new SystemError(
      combinedOutput || `taskkill.exe failed with exit code ${result.exitCode}.`,
      'TERMINATION_FAILED',
      { context: { pid: validPid, exitCode: result.exitCode } },
    );
  }
}
