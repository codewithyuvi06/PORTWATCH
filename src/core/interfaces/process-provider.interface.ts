import type {
  ProcessInfo,
  TerminationRequest,
  TerminationResult,
  TerminationSafetyAssessment,
} from '../models/process.model.js';

export interface ProcessLookupOptions {
  includeOwner?: boolean | undefined;
  includeCommandLine?: boolean | undefined;
}

export interface IProcessProvider {
  readonly platformName: string;
  getProcessesByPids(
    pids: readonly number[],
    options?: ProcessLookupOptions,
  ): Promise<Map<number, ProcessInfo>>;
  getProcessByPid(pid: number, options?: ProcessLookupOptions): Promise<ProcessInfo | null>;
}

export interface IProcessManager {
  readonly platformName: string;
  assessTerminationSafety(
    pid: number,
    processInfo?: ProcessInfo | null,
  ): TerminationSafetyAssessment;
  terminateProcess(request: TerminationRequest): Promise<TerminationResult>;
}
