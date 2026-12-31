import { ProtectedProcessError } from '../errors/system.error.js';
import type {
  IProcessManager,
  IProcessProvider,
  ProcessLookupOptions,
} from '../interfaces/process-provider.interface.js';
import type {
  ProcessInfo,
  TerminationRequest,
  TerminationResult,
  TerminationSafetyAssessment,
} from '../models/process.model.js';
import { validatePid } from '../../utils/validators.js';

export class ProcessService {
  constructor(
    private readonly processProvider: IProcessProvider,
    private readonly processManager: IProcessManager,
  ) {}

  public async lookupBatch(
    pids: readonly number[],
    options?: ProcessLookupOptions,
  ): Promise<Map<number, ProcessInfo>> {
    const uniquePids = Array.from(new Set(pids.filter((pid) => Number.isInteger(pid) && pid >= 0)));

    if (uniquePids.length === 0) {
      return new Map<number, ProcessInfo>();
    }

    return this.processProvider.getProcessesByPids(uniquePids, options);
  }

  public async lookupByPid(
    pid: number,
    options?: ProcessLookupOptions,
  ): Promise<ProcessInfo | null> {
    const validPid = validatePid(pid, true);
    return this.processProvider.getProcessByPid(validPid, options);
  }

  public assessSafety(pid: number, processInfo?: ProcessInfo | null): TerminationSafetyAssessment {
    return this.processManager.assessTerminationSafety(pid, processInfo);
  }

  public async terminate(request: TerminationRequest): Promise<TerminationResult> {
    const validPid = validatePid(request.pid, false);
    const currentProcess = await this.processProvider.getProcessByPid(validPid).catch(() => null);

    const assessment = this.processManager.assessTerminationSafety(validPid, currentProcess);
    if (!assessment.allowed) {
      throw new ProtectedProcessError(
        validPid,
        currentProcess?.name ?? request.processName ?? 'Unknown',
        assessment.reason ?? 'Process is protected from termination.',
      );
    }

    return this.processManager.terminateProcess({
      ...request,
      pid: validPid,
      processName: currentProcess?.name ?? request.processName,
    });
  }
}
