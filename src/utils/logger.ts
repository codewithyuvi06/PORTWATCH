export type LogLevel = 'silent' | 'error' | 'warn' | 'info' | 'debug';

const LOG_LEVEL_WEIGHT: Record<LogLevel, number> = {
  silent: 0,
  error: 1,
  warn: 2,
  info: 3,
  debug: 4,
};

const WINDOWS_USER_PATH_PATTERN = /([A-Za-z]:\\Users\\)([^\\/:*?"<>|]+)/gi;
const POSIX_USER_PATH_PATTERN = /(\/(?:home|Users)\/)([^/\s]+)/g;

export function redactSensitivePaths(text: string): string {
  return text
    .replace(WINDOWS_USER_PATH_PATTERN, '$1<user>')
    .replace(POSIX_USER_PATH_PATTERN, '$1<user>');
}

export class Logger {
  private level: LogLevel;

  constructor(level: LogLevel = 'warn') {
    this.level = level;
  }

  public setLevel(level: LogLevel): void {
    this.level = level;
  }

  public getLevel(): LogLevel {
    return this.level;
  }

  public debug(message: string, meta?: Record<string, unknown>): void {
    this.log('debug', message, meta);
  }

  public info(message: string, meta?: Record<string, unknown>): void {
    this.log('info', message, meta);
  }

  public warn(message: string, meta?: Record<string, unknown>): void {
    this.log('warn', message, meta);
  }

  public error(message: string, meta?: Record<string, unknown>): void {
    this.log('error', message, meta);
  }

  private log(
    level: Exclude<LogLevel, 'silent'>,
    message: string,
    meta?: Record<string, unknown>,
  ): void {
    if (LOG_LEVEL_WEIGHT[level] > LOG_LEVEL_WEIGHT[this.level]) {
      return;
    }

    const sanitizedMessage = redactSensitivePaths(message);
    const prefix = `[portwatch:${level}]`;

    if (meta && Object.keys(meta).length > 0) {
      const serialized = redactSensitivePaths(JSON.stringify(meta));
      process.stderr.write(`${prefix} ${sanitizedMessage} ${serialized}\n`);
      return;
    }

    process.stderr.write(`${prefix} ${sanitizedMessage}\n`);
  }
}

export const logger = new Logger(process.env['PORTWATCH_DEBUG'] === '1' ? 'debug' : 'silent');
