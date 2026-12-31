import { PortwatchError, type ErrorCode } from './portwatch.error.js';

export class SystemError extends PortwatchError {
  constructor(
    message: string,
    code: ErrorCode = 'COMMAND_FAILED',
    options?: {
      cause?: unknown;
      context?: Record<string, unknown> | undefined;
    },
  ) {
    super(message, code, options);
    this.name = 'SystemError';
  }
}

export class CommandTimeoutError extends SystemError {
  public readonly timeoutMs: number;

  constructor(command: string, timeoutMs: number) {
    super(`System command "${command}" timed out after ${timeoutMs}ms.`, 'COMMAND_TIMEOUT', {
      context: { command, timeoutMs },
    });
    this.name = 'CommandTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

export class PermissionDeniedError extends SystemError {
  constructor(message: string, cause?: unknown, context?: Record<string, unknown>) {
    super(message, 'PERMISSION_DENIED', { cause, context });
    this.name = 'PermissionDeniedError';
  }
}

export class ProcessNotFoundError extends SystemError {
  public readonly pid: number;

  constructor(pid: number, cause?: unknown) {
    super(`Process with PID ${pid} was not found or has already exited.`, 'PROCESS_NOT_FOUND', {
      cause,
      context: { pid },
    });
    this.name = 'ProcessNotFoundError';
    this.pid = pid;
  }
}

export class ProtectedProcessError extends SystemError {
  public readonly pid: number;
  public readonly processName: string;

  constructor(pid: number, processName: string, reason: string) {
    super(
      `Refusing to terminate protected process "${processName}" (PID ${pid}): ${reason}`,
      'PROTECTED_PROCESS',
      { context: { pid, processName, reason } },
    );
    this.name = 'ProtectedProcessError';
    this.pid = pid;
    this.processName = processName;
  }
}
