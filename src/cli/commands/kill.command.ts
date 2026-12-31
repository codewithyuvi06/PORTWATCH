import readline from 'node:readline/promises';
import { ProcessNotFoundError, ProtectedProcessError } from '../../core/errors/system.error.js';
import type { AppServices } from '../../platform/platform.factory.js';
import { parseKillCliOptions } from '../options/cli.options.js';

async function promptConfirmation(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) {
    return false;
  }
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const answer = await rl.question(question);
    const normalized = answer.trim().toLowerCase();
    return normalized === 'y' || normalized === 'yes';
  } finally {
    rl.close();
  }
}

export async function runKillCommand(
  services: AppServices,
  rawOptions: Record<string, unknown>,
): Promise<number> {
  const options = parseKillCliOptions(rawOptions);

  // Immediately reject unconditionally protected PIDs (e.g. PID 0, 4, self) before querying the OS.
  const preCheck = services.processService.assessSafety(options.pid);
  if (!preCheck.allowed) {
    throw new ProtectedProcessError(
      options.pid,
      options.pid === 4 ? 'System' : 'Protected Process',
      preCheck.reason ?? 'Process is protected from termination.',
    );
  }

  const inspection = await services.scanService.inspectProcess(options.pid).catch((error) => {
    if (error instanceof ProcessNotFoundError) {
      throw error;
    }
    return null;
  });

  if (!inspection) {
    throw new ProcessNotFoundError(options.pid);
  }

  const safety = services.processService.assessSafety(options.pid, inspection.process);
  if (!safety.allowed) {
    throw new ProtectedProcessError(
      options.pid,
      inspection.process.name,
      safety.reason ?? 'Process is protected from termination.',
    );
  }

  const portList =
    inspection.endpoints.length > 0
      ? inspection.endpoints.map((ep) => `${ep.protocol}:${ep.localPort}`).join(', ')
      : 'None discovered';

  process.stdout.write(`Target Process: ${inspection.process.name}\n`);
  process.stdout.write(`Target PID:     ${options.pid}\n`);
  process.stdout.write(`Ports:          ${portList}\n`);
  process.stdout.write(`Mode:           ${options.force ? 'Force (/F)' : 'Graceful'}\n`);
  process.stdout.write(`Process Tree:   ${options.tree ? 'YES (/T)' : 'No (single process)'}\n`);

  if (safety.requiresElevation) {
    process.stdout.write(
      'Warning:        This process may require elevated (Administrator) privileges.\n',
    );
  }

  if (!options.yes) {
    if (!process.stdin.isTTY) {
      process.stderr.write(
        'Refusing to terminate without confirmation in non-interactive mode. Pass --yes explicitly to confirm.\n',
      );
      return 2;
    }
    const confirmed = await promptConfirmation(
      `\nTerminate "${inspection.process.name}" (PID ${options.pid})? [y/N]: `,
    );
    if (!confirmed) {
      process.stdout.write('Termination cancelled.\n');
      return 0;
    }
  }

  if (options.tree && !options.confirmTree) {
    if (!process.stdin.isTTY) {
      process.stderr.write(
        'Process tree termination requires separate confirmation. Pass --confirm-tree explicitly.\n',
      );
      return 2;
    }
    const treeConfirmed = await promptConfirmation(
      `CONFIRM TREE TERMINATION: Also terminate all child processes of PID ${options.pid}? [y/N]: `,
    );
    if (!treeConfirmed) {
      process.stdout.write('Tree termination cancelled.\n');
      return 0;
    }
  }

  const result = await services.processService.terminate({
    pid: options.pid,
    processName: inspection.process.name,
    force: options.force,
    tree: options.tree,
  });

  if (result.success) {
    process.stdout.write(`${result.message}\n`);
    return 0;
  }

  process.stderr.write(`${result.message}\n`);
  return 1;
}
