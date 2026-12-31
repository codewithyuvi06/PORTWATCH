export type ProcessAccessStatus = 'full' | 'partial' | 'denied' | 'exited' | 'system';

export interface ProcessInfo {
  pid: number;
  name: string;
  executablePath: string | null;
  parentPid: number | null;
  parentName: string | null;
  startTime: string | null;
  owner: string | null;
  commandLine: string | null;
  accessStatus: ProcessAccessStatus;
  memoryBytes: number | null;
  warning: string | null;
}

export interface TerminationSafetyAssessment {
  allowed: boolean;
  isProtected: boolean;
  isSelf: boolean;
  isSystemProcess: boolean;
  requiresElevation: boolean;
  reason: string | null;
}

export interface TerminationRequest {
  pid: number;
  processName?: string | undefined;
  force?: boolean | undefined;
  tree?: boolean | undefined;
}

export interface TerminationResult {
  success: boolean;
  pid: number;
  processName: string | null;
  treeTerminated: boolean;
  forced: boolean;
  message: string;
}
