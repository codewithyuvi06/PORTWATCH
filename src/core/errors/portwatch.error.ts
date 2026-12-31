export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'PLATFORM_NOT_SUPPORTED'
  | 'COMMAND_FAILED'
  | 'COMMAND_TIMEOUT'
  | 'PARSE_ERROR'
  | 'PERMISSION_DENIED'
  | 'PROCESS_NOT_FOUND'
  | 'PROTECTED_PROCESS'
  | 'TERMINATION_FAILED'
  | 'SCAN_IN_PROGRESS'
  | 'UNKNOWN_ERROR';

export class PortwatchError extends Error {
  public readonly code: ErrorCode;
  public readonly context: Record<string, unknown> | undefined;

  constructor(
    message: string,
    code: ErrorCode = 'UNKNOWN_ERROR',
    options?: {
      cause?: unknown;
      context?: Record<string, unknown> | undefined;
    },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'PortwatchError';
    this.code = code;
    this.context = options?.context;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends PortwatchError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', { context });
    this.name = 'ValidationError';
  }
}

export class PlatformNotSupportedError extends PortwatchError {
  public readonly platform: string;

  constructor(platform: string, detail?: string) {
    super(
      detail ??
        `Platform "${platform}" is not yet supported by PORTWATCH. Windows is currently implemented.`,
      'PLATFORM_NOT_SUPPORTED',
      { context: { platform } },
    );
    this.name = 'PlatformNotSupportedError';
    this.platform = platform;
  }
}
