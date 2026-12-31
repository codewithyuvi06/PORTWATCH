import { execFile } from 'node:child_process';
import { APP_CONFIG } from '../config/app.config.js';
import { CommandTimeoutError, SystemError } from '../core/errors/system.error.js';

export interface CommandExecutionOptions {
  timeoutMs?: number | undefined;
  maxBufferBytes?: number | undefined;
  signal?: AbortSignal | undefined;
  env?: NodeJS.ProcessEnv | undefined;
  windowsHide?: boolean | undefined;
}

export interface CommandExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface ICommandExecutor {
  execute(
    file: string,
    args: readonly string[],
    options?: CommandExecutionOptions,
  ): Promise<CommandExecutionResult>;
}

interface ExecFileError extends NodeJS.ErrnoException {
  killed?: boolean;
  signal?: NodeJS.Signals | null;
  code?: string;
  stdout?: string;
  stderr?: string;
}

export class SafeCommandExecutor implements ICommandExecutor {
  public async execute(
    file: string,
    args: readonly string[],
    options?: CommandExecutionOptions,
  ): Promise<CommandExecutionResult> {
    const timeoutMs = options?.timeoutMs ?? APP_CONFIG.commands.defaultTimeoutMs;
    const maxBuffer = options?.maxBufferBytes ?? APP_CONFIG.commands.maxBufferBytes;

    return new Promise<CommandExecutionResult>((resolve, reject) => {
      execFile(
        file,
        [...args],
        {
          timeout: timeoutMs,
          maxBuffer,
          windowsHide: options?.windowsHide ?? true,
          shell: false,
          encoding: 'utf8',
          ...(options?.signal !== undefined ? { signal: options.signal } : {}),
          ...(options?.env !== undefined ? { env: options.env } : {}),
        },
        (error, stdout, stderr) => {
          if (error) {
            const execError = error as ExecFileError;

            if (execError.killed || execError.name === 'AbortError') {
              reject(new CommandTimeoutError(file, timeoutMs));
              return;
            }

            if (typeof execError.code === 'number') {
              resolve({
                stdout: stdout ?? '',
                stderr: stderr ?? '',
                exitCode: execError.code,
              });
              return;
            }

            const detail =
              stderr?.trim() || execError.message || `Failed to execute system command "${file}".`;
            reject(
              new SystemError(detail, 'COMMAND_FAILED', {
                cause: error,
                context: { command: file, code: execError.code },
              }),
            );
            return;
          }

          resolve({
            stdout: stdout ?? '',
            stderr: stderr ?? '',
            exitCode: 0,
          });
        },
      );
    });
  }
}

export const defaultCommandExecutor = new SafeCommandExecutor();
