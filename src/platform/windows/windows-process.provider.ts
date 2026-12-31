import { z } from 'zod';
import { CRITICAL_WINDOWS_PIDS, CRITICAL_WINDOWS_PROCESS_NAMES } from '../../config/app.config.js';
import type {
  IProcessProvider,
  ProcessLookupOptions,
} from '../../core/interfaces/process-provider.interface.js';
import type { ProcessAccessStatus, ProcessInfo } from '../../core/models/process.model.js';
import { defaultCommandExecutor, type ICommandExecutor } from '../../utils/command-executor.js';
import { sanitizeProcessName } from '../../utils/formatters.js';
import { logger } from '../../utils/logger.js';
import { validatePid } from '../../utils/validators.js';

const rawWindowsProcessSchema = z.object({
  ProcessId: z.number().int().min(0),
  Name: z.string().nullable().optional(),
  ExecutablePath: z.string().nullable().optional(),
  ParentProcessId: z.number().int().min(0).nullable().optional(),
  CreationDate: z.union([z.string(), z.number()]).nullable().optional(),
  WorkingSetSize: z.number().nullable().optional(),
  Owner: z.string().nullable().optional(),
  CommandLine: z.string().nullable().optional(),
});

const rawProcessPayloadSchema = z.object({
  source: z.enum(['cim', 'get-process']).optional(),
  processes: z
    .union([z.array(rawWindowsProcessSchema), rawWindowsProcessSchema, z.null()])
    .optional(),
  warning: z.string().nullable().optional(),
});

export type RawWindowsProcessRecord = z.infer<typeof rawWindowsProcessSchema>;

export function parseWindowsDate(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  // Handle PowerShell JSON /Date(1700000000000)/ serialization
  const msDateMatch = /^\/Date\((-?\d+)(?:[+-]\d+)?\)\/$/.exec(trimmed);
  if (msDateMatch?.[1]) {
    const timestamp = Number.parseInt(msDateMatch[1], 10);
    if (!Number.isNaN(timestamp)) {
      const date = new Date(timestamp);
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    }
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function resolveAccessStatus(record: RawWindowsProcessRecord): ProcessAccessStatus {
  const name = record.Name ?? '';
  const sanitized = sanitizeProcessName(name);
  if (
    CRITICAL_WINDOWS_PIDS.has(record.ProcessId) ||
    CRITICAL_WINDOWS_PROCESS_NAMES.has(sanitized)
  ) {
    return 'system';
  }
  if (!record.ExecutablePath) {
    return 'partial';
  }
  return 'full';
}

export function normalizeWindowsProcess(record: RawWindowsProcessRecord): ProcessInfo {
  const rawName = record.Name?.trim() || `PID ${record.ProcessId}`;
  const accessStatus = resolveAccessStatus(record);
  const warning =
    accessStatus === 'partial'
      ? 'Executable path or metadata unavailable (may require elevated privileges).'
      : null;

  return {
    pid: record.ProcessId,
    name: rawName,
    executablePath: record.ExecutablePath?.trim() || null,
    parentPid:
      record.ParentProcessId !== null && record.ParentProcessId !== undefined
        ? record.ParentProcessId
        : null,
    parentName: null,
    startTime: parseWindowsDate(record.CreationDate),
    owner: record.Owner?.trim() || null,
    commandLine: record.CommandLine?.trim() || null,
    accessStatus,
    memoryBytes:
      record.WorkingSetSize !== null &&
      record.WorkingSetSize !== undefined &&
      record.WorkingSetSize >= 0
        ? record.WorkingSetSize
        : null,
    warning,
  };
}

export function parseWindowsProcessPayload(jsonText: string): Map<number, ProcessInfo> {
  const result = new Map<number, ProcessInfo>();
  const trimmed = jsonText.trim();
  if (!trimmed) {
    return result;
  }

  const parsed: unknown = JSON.parse(trimmed);
  const validated = rawProcessPayloadSchema.safeParse(parsed);
  if (!validated.success) {
    logger.warn('Unexpected Windows process payload format.', {
      issue: validated.error.issues[0]?.message,
    });
    return result;
  }

  const rawProcesses = validated.data.processes;
  if (!rawProcesses) {
    return result;
  }

  const list = Array.isArray(rawProcesses) ? rawProcesses : [rawProcesses];
  for (const record of list) {
    const info = normalizeWindowsProcess(record);
    result.set(info.pid, info);
  }

  // Enrich parent process names when parent is also present in the same batch.
  for (const [pid, info] of result) {
    if (info.parentPid !== null && info.parentPid !== pid) {
      const parent = result.get(info.parentPid);
      if (parent) {
        result.set(pid, { ...info, parentName: parent.name });
      }
    }
  }

  return result;
}

function buildBatchProcessScript(pids: readonly number[]): string {
  // All PIDs are pre-validated as safe non-negative integers.
  const pidList = pids.join(',');
  return `
$ErrorActionPreference = 'Stop'
$targetPids = @(${pidList})
$targetSet = @{}
foreach ($p in $targetPids) { $targetSet[$p] = $true }
$items = @()
$source = 'cim'
$warning = $null
try {
  $cimProcs = Get-CimInstance -ClassName Win32_Process -ErrorAction Stop | Where-Object { $targetSet.ContainsKey([int]$_.ProcessId) }
  foreach ($p in $cimProcs) {
    $created = $null
    if ($null -ne $p.CreationDate) {
      try { $created = ([DateTime]$p.CreationDate).ToUniversalTime().ToString('o') } catch { $created = $null }
    }
    $items += [PSCustomObject]@{
      ProcessId = [int]$p.ProcessId
      Name = [string]$p.Name
      ExecutablePath = if ($p.ExecutablePath) { [string]$p.ExecutablePath } else { $null }
      ParentProcessId = if ($null -ne $p.ParentProcessId) { [int]$p.ParentProcessId } else { $null }
      CreationDate = $created
      WorkingSetSize = if ($null -ne $p.WorkingSetSize) { [double]$p.WorkingSetSize } else { $null }
      Owner = $null
      CommandLine = $null
    }
  }
} catch {
  $source = 'get-process'
  $warning = $_.Exception.Message
  $procs = Get-Process -ErrorAction SilentlyContinue | Where-Object { $targetSet.ContainsKey([int]$_.Id) }
  foreach ($p in $procs) {
    $path = $null
    $created = $null
    try { $path = [string]$p.Path } catch { $path = $null }
    try { if ($null -ne $p.StartTime) { $created = ([DateTime]$p.StartTime).ToUniversalTime().ToString('o') } } catch { $created = $null }
    $items += [PSCustomObject]@{
      ProcessId = [int]$p.Id
      Name = [string]$p.ProcessName
      ExecutablePath = if ($path) { $path } else { $null }
      ParentProcessId = $null
      CreationDate = $created
      WorkingSetSize = if ($null -ne $p.WorkingSet64) { [double]$p.WorkingSet64 } else { $null }
      Owner = $null
      CommandLine = $null
    }
  }
}
[PSCustomObject]@{
  source = $source
  processes = $items
  warning = $warning
} | ConvertTo-Json -Compress -Depth 4
`.trim();
}

function buildSingleProcessScript(
  pid: number,
  includeOwner: boolean,
  includeCommandLine: boolean,
): string {
  const ownerSnippet = includeOwner
    ? `try {
      $ownerResult = Invoke-CimMethod -InputObject $p -MethodName GetOwner -ErrorAction Stop
      if ($ownerResult.ReturnValue -eq 0 -and $ownerResult.User) {
        $owner = if ($ownerResult.Domain) { "$($ownerResult.Domain)\\$($ownerResult.User)" } else { [string]$ownerResult.User }
      }
    } catch { $owner = $null }`
    : '$owner = $null';

  const cmdLineExpr = includeCommandLine
    ? 'if ($p.CommandLine) { [string]$p.CommandLine } else { $null }'
    : '$null';

  return `
$ErrorActionPreference = 'Stop'
$targetPid = ${pid}
$items = @()
$source = 'cim'
$warning = $null
try {
  $p = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId = $targetPid" -ErrorAction Stop
  if ($null -ne $p) {
    $created = $null
    if ($null -ne $p.CreationDate) {
      try { $created = ([DateTime]$p.CreationDate).ToUniversalTime().ToString('o') } catch { $created = $null }
    }
    $owner = $null
    ${ownerSnippet}
    $items += [PSCustomObject]@{
      ProcessId = [int]$p.ProcessId
      Name = [string]$p.Name
      ExecutablePath = if ($p.ExecutablePath) { [string]$p.ExecutablePath } else { $null }
      ParentProcessId = if ($null -ne $p.ParentProcessId) { [int]$p.ParentProcessId } else { $null }
      CreationDate = $created
      WorkingSetSize = if ($null -ne $p.WorkingSetSize) { [double]$p.WorkingSetSize } else { $null }
      Owner = $owner
      CommandLine = ${cmdLineExpr}
    }
  }
} catch {
  $source = 'get-process'
  $warning = $_.Exception.Message
  $p = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
  if ($null -ne $p) {
    $path = $null
    $created = $null
    try { $path = [string]$p.Path } catch { $path = $null }
    try { if ($null -ne $p.StartTime) { $created = ([DateTime]$p.StartTime).ToUniversalTime().ToString('o') } } catch { $created = $null }
    $items += [PSCustomObject]@{
      ProcessId = [int]$p.Id
      Name = [string]$p.ProcessName
      ExecutablePath = if ($path) { $path } else { $null }
      ParentProcessId = $null
      CreationDate = $created
      WorkingSetSize = if ($null -ne $p.WorkingSet64) { [double]$p.WorkingSet64 } else { $null }
      Owner = $null
      CommandLine = $null
    }
  }
}
[PSCustomObject]@{
  source = $source
  processes = $items
  warning = $warning
} | ConvertTo-Json -Compress -Depth 4
`.trim();
}

export class WindowsProcessProvider implements IProcessProvider {
  public readonly platformName = 'windows';

  constructor(private readonly executor: ICommandExecutor = defaultCommandExecutor) {}

  public async getProcessesByPids(
    pids: readonly number[],
    _options?: ProcessLookupOptions,
  ): Promise<Map<number, ProcessInfo>> {
    const validPids = Array.from(
      new Set(
        pids
          .filter((pid) => Number.isInteger(pid) && pid >= 0)
          .map((pid) => validatePid(pid, true)),
      ),
    );

    if (validPids.length === 0) {
      return new Map<number, ProcessInfo>();
    }

    const script = buildBatchProcessScript(validPids);
    try {
      const result = await this.executor.execute(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
        { timeoutMs: 12000 },
      );

      if (result.exitCode !== 0) {
        logger.warn('Windows batch process lookup exited with non-zero code.', {
          exitCode: result.exitCode,
        });
        return new Map<number, ProcessInfo>();
      }

      return parseWindowsProcessPayload(result.stdout);
    } catch (error) {
      logger.warn('Windows batch process lookup failed.', {
        reason: error instanceof Error ? error.message : String(error),
      });
      return new Map<number, ProcessInfo>();
    }
  }

  public async getProcessByPid(
    pid: number,
    options?: ProcessLookupOptions,
  ): Promise<ProcessInfo | null> {
    const validPid = validatePid(pid, true);
    const script = buildSingleProcessScript(
      validPid,
      options?.includeOwner ?? false,
      options?.includeCommandLine ?? false,
    );

    try {
      const result = await this.executor.execute(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
        { timeoutMs: 10000 },
      );

      if (result.exitCode !== 0) {
        return null;
      }

      const map = parseWindowsProcessPayload(result.stdout);
      return map.get(validPid) ?? null;
    } catch (error) {
      logger.warn('Windows single process lookup failed.', {
        pid: validPid,
        reason: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }
}
