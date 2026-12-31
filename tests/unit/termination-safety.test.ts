import { describe, expect, it, vi } from 'vitest';
import {
  PermissionDeniedError,
  ProcessNotFoundError,
  ProtectedProcessError,
} from '../../src/core/errors/system.error.js';
import {
  assessWindowsTerminationSafety,
  WindowsProcessManager,
} from '../../src/platform/windows/windows-process.manager.js';
import type { ICommandExecutor } from '../../src/utils/command-executor.js';
import type { ProcessInfo } from '../../src/core/models/process.model.js';

function makeProcess(overrides: Partial<ProcessInfo>): ProcessInfo {
  return {
    pid: 12345,
    name: 'node.exe',
    executablePath: 'C:\\Program Files\\nodejs\\node.exe',
    parentPid: 1000,
    parentName: 'cmd.exe',
    startTime: null,
    owner: 'DESKTOP\\dev',
    commandLine: null,
    accessStatus: 'full',
    memoryBytes: null,
    warning: null,
    ...overrides,
  };
}

describe('Process termination safety checks', () => {
  it('blocks PID 0, PID 4, self PID, and critical Windows system processes', () => {
    expect(assessWindowsTerminationSafety(0).allowed).toBe(false);
    expect(assessWindowsTerminationSafety(4).allowed).toBe(false);
    expect(assessWindowsTerminationSafety(process.pid).isSelf).toBe(true);
    expect(assessWindowsTerminationSafety(process.pid).allowed).toBe(false);

    for (const critical of ['lsass.exe', 'csrss.exe', 'services.exe', 'svchost.exe', 'winlogon']) {
      const assessment = assessWindowsTerminationSafety(
        500,
        makeProcess({ pid: 500, name: critical }),
      );
      expect(assessment.allowed).toBe(false);
      expect(assessment.isProtected).toBe(true);
    }
  });

  it('allows normal user processes and flags elevation when owner is SYSTEM', () => {
    const userProc = assessWindowsTerminationSafety(12345, makeProcess({}));
    expect(userProc.allowed).toBe(true);
    expect(userProc.requiresElevation).toBe(false);

    const elevatedProc = assessWindowsTerminationSafety(
      12346,
      makeProcess({ pid: 12346, name: 'nginx.exe', owner: 'NT AUTHORITY\\SYSTEM' }),
    );
    expect(elevatedProc.allowed).toBe(true);
    expect(elevatedProc.requiresElevation).toBe(true);
  });

  it('invokes taskkill safely with argument array and handles error responses', async () => {
    const execute = vi.fn<ICommandExecutor['execute']>();
    const manager = new WindowsProcessManager({ execute });

    // Refuses protected process without executing taskkill.
    await expect(manager.terminateProcess({ pid: 888, processName: 'lsass.exe' })).rejects.toThrow(
      ProtectedProcessError,
    );
    expect(execute).not.toHaveBeenCalled();

    // Normal graceful termination uses ['/PID', '12345'] (no /F or /T by default).
    execute.mockResolvedValueOnce({
      stdout: 'SUCCESS: Sent termination signal',
      stderr: '',
      exitCode: 0,
    });
    const ok = await manager.terminateProcess({ pid: 12345, processName: 'node.exe' });
    expect(ok.success).toBe(true);
    expect(execute).toHaveBeenCalledWith('taskkill.exe', ['/PID', '12345'], { timeoutMs: 10000 });

    // Process already exited -> ProcessNotFoundError.
    execute.mockResolvedValueOnce({
      stdout: '',
      stderr: 'ERROR: The process "12345" not found.',
      exitCode: 128,
    });
    await expect(manager.terminateProcess({ pid: 12345 })).rejects.toThrow(ProcessNotFoundError);

    // Permission denied -> PermissionDeniedError.
    execute.mockResolvedValueOnce({ stdout: '', stderr: 'ERROR: Access is denied.', exitCode: 1 });
    await expect(manager.terminateProcess({ pid: 12345 })).rejects.toThrow(PermissionDeniedError);

    // Force required -> returns structured failure rather than auto-forcing.
    execute.mockResolvedValueOnce({
      stdout: '',
      stderr: 'ERROR: This process can only be terminated forcefully (with /F option).',
      exitCode: 1,
    });
    const refusal = await manager.terminateProcess({ pid: 12345, force: false });
    expect(refusal.success).toBe(false);
    expect(refusal.message).toContain('--force');
  });
});
