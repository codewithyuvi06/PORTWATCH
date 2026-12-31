import { z } from 'zod';
import { APP_CONFIG } from '../config/app.config.js';
import { ValidationError } from '../core/errors/portwatch.error.js';
import type { ConnectionState, Protocol } from '../core/models/port.model.js';

const strictIntegerStringSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, 'Must be a non-negative integer');

export const portSchema = z
  .number()
  .int('Port must be an integer')
  .min(
    APP_CONFIG.limits.minPort,
    `Port must be between ${APP_CONFIG.limits.minPort} and ${APP_CONFIG.limits.maxPort}`,
  )
  .max(
    APP_CONFIG.limits.maxPort,
    `Port must be between ${APP_CONFIG.limits.minPort} and ${APP_CONFIG.limits.maxPort}`,
  );

export const pidSchema = z
  .number()
  .int('PID must be an integer')
  .min(APP_CONFIG.limits.minPid, 'PID cannot be negative')
  .max(
    APP_CONFIG.limits.maxTerminatablePid,
    `PID cannot exceed ${APP_CONFIG.limits.maxTerminatablePid}`,
  );

export const terminatablePidSchema = z
  .number()
  .int('PID must be an integer')
  .min(1, 'PID must be a positive integer greater than 0')
  .max(
    APP_CONFIG.limits.maxTerminatablePid,
    `PID cannot exceed ${APP_CONFIG.limits.maxTerminatablePid}`,
  );

export const protocolSchema = z.enum(['TCP', 'UDP']);

export const connectionStateSchema = z.enum([
  'LISTEN',
  'ESTABLISHED',
  'BOUND',
  'SYN_SENT',
  'SYN_RECEIVED',
  'FIN_WAIT_1',
  'FIN_WAIT_2',
  'CLOSE_WAIT',
  'CLOSING',
  'LAST_ACK',
  'TIME_WAIT',
  'CLOSED',
  'DELETE_TCB',
  'UNKNOWN',
]);

export const monitorIntervalSchema = z
  .number()
  .int('Interval must be an integer in milliseconds')
  .min(
    APP_CONFIG.monitoring.minIntervalMs,
    `Interval must be at least ${APP_CONFIG.monitoring.minIntervalMs}ms`,
  )
  .max(
    APP_CONFIG.monitoring.maxIntervalMs,
    `Interval must not exceed ${APP_CONFIG.monitoring.maxIntervalMs}ms`,
  );

export function validatePort(value: number | string): number {
  const num = typeof value === 'string' ? parseStrictInt(value, 'port') : value;
  const result = portSchema.safeParse(num);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? `Invalid port: ${String(value)}`, {
      value,
    });
  }
  return result.data;
}

export function validatePid(value: number | string, allowZero = false): number {
  const num = typeof value === 'string' ? parseStrictInt(value, 'PID') : value;
  const schema = allowZero ? pidSchema : terminatablePidSchema;
  const result = schema.safeParse(num);
  if (!result.success) {
    throw new ValidationError(result.error.issues[0]?.message ?? `Invalid PID: ${String(value)}`, {
      value,
    });
  }
  return result.data;
}

export function validateProtocol(value: string): Protocol {
  const normalized = value.trim().toUpperCase();
  const result = protocolSchema.safeParse(normalized);
  if (!result.success) {
    throw new ValidationError(`Invalid protocol "${value}". Expected "tcp" or "udp".`, {
      value,
    });
  }
  return result.data;
}

export function validateConnectionState(value: string): ConnectionState {
  const normalized = value.trim().toUpperCase().replace(/-/g, '_');
  const result = connectionStateSchema.safeParse(normalized);
  if (!result.success) {
    throw new ValidationError(`Invalid connection state "${value}".`, { value });
  }
  return result.data;
}

export function validateMonitorInterval(value: number | string): number {
  const num = typeof value === 'string' ? parseStrictInt(value, 'interval') : value;
  const result = monitorIntervalSchema.safeParse(num);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues[0]?.message ?? `Invalid interval: ${String(value)}`,
      { value },
    );
  }
  return result.data;
}

function parseStrictInt(raw: string, label: string): number {
  const parsed = strictIntegerStringSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ValidationError(`Invalid ${label} "${raw}". Must be a non-negative integer.`, {
      label,
      value: raw,
    });
  }
  const num = Number.parseInt(parsed.data, 10);
  if (!Number.isSafeInteger(num)) {
    throw new ValidationError(`Invalid ${label} "${raw}". Number is out of safe integer range.`);
  }
  return num;
}
