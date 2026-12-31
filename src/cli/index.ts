import React from 'react';
import { Command } from 'commander';
import { render } from 'ink';
import { APP_CONFIG } from '../config/app.config.js';
import { PlatformNotSupportedError, PortwatchError } from '../core/errors/portwatch.error.js';
import { createAppServices, type AppServices } from '../platform/platform.factory.js';
import { App } from '../tui/app.js';
import { runInspectCommand } from './commands/inspect.command.js';
import { runKillCommand } from './commands/kill.command.js';
import { runMonitorCommand } from './commands/monitor.command.js';
import { runScanCommand } from './commands/scan.command.js';

function formatCliError(error: unknown): { message: string; exitCode: number } {
  if (error instanceof PlatformNotSupportedError) {
    return { message: error.message, exitCode: 3 };
  }
  if (error instanceof PortwatchError) {
    return { message: `[${error.code}] ${error.message}`, exitCode: 1 };
  }
  if (error instanceof Error) {
    return { message: error.message, exitCode: 1 };
  }
  return { message: String(error), exitCode: 1 };
}

export async function runCli(
  argv: readonly string[] = process.argv,
  injectedServices?: AppServices,
): Promise<number> {
  const services = injectedServices ?? createAppServices();
  let exitCode = 0;

  const program = new Command();
  program
    .name(APP_CONFIG.cliName)
    .description(`${APP_CONFIG.name} — ${APP_CONFIG.tagline}`)
    .version(APP_CONFIG.version, '-v, --version', 'Display the current PORTWATCH version')
    .exitOverride()
    .configureOutput({
      writeErr: (str) => process.stderr.write(str),
      writeOut: (str) => process.stdout.write(str),
    });

  // Default action: launch interactive TUI.
  program.action(async () => {
    if (!process.stdout.isTTY) {
      process.stderr.write(
        'Interactive TUI requires a TTY terminal. Use "portwatch scan" for non-interactive output.\n',
      );
      exitCode = 1;
      return;
    }
    const instance = render(
      React.createElement(App, {
        services,
        initialMonitor: true,
      }),
    );
    await instance.waitUntilExit();
    services.monitorService.stop();
  });

  program
    .command('scan')
    .description('Discover active listening TCP ports and UDP endpoints')
    .option('-p, --port <port>', 'Filter by local port number')
    .option('--pid <pid>', 'Filter by owning process ID')
    .option('--process <name>', 'Filter by process name (substring match)')
    .option('--protocol <protocol>', 'Filter by protocol (tcp or udp)')
    .option('--state <state>', 'Filter by connection state (e.g. LISTEN, ESTABLISHED, BOUND)')
    .option('--address <address>', 'Filter by local address (substring match)')
    .option('-s, --search <query>', 'Search across port, PID, process, and address')
    .option('-e, --established', 'Include established TCP connections')
    .option('--no-udp', 'Exclude UDP endpoints from discovery')
    .option('--json', 'Output scan results as formatted JSON')
    .action(async (opts: Record<string, unknown>) => {
      exitCode = await runScanCommand(services, opts);
    });

  program
    .command('inspect')
    .description('Inspect detailed information for a specific process')
    .requiredOption('--pid <pid>', 'Process ID to inspect')
    .option('--json', 'Output inspection details as formatted JSON')
    .action(async (opts: Record<string, unknown>) => {
      exitCode = await runInspectCommand(services, opts);
    });

  program
    .command('kill')
    .description('Safely terminate a process with explicit confirmation and system guards')
    .requiredOption('--pid <pid>', 'Process ID to terminate')
    .option('-f, --force', 'Forcefully terminate the process (/F on Windows)')
    .option(
      '-t, --tree',
      'Terminate the process and its child processes (requires separate confirmation)',
    )
    .option('-y, --yes', 'Confirm single-process termination non-interactively')
    .option('--confirm-tree', 'Separately confirm process tree termination non-interactively')
    .action(async (opts: Record<string, unknown>) => {
      exitCode = await runKillCommand(services, opts);
    });

  program
    .command('monitor')
    .description('Continuously monitor ports and processes for changes')
    .option('-i, --interval <ms>', 'Refresh interval in milliseconds (default: 2000)')
    .option('-p, --port <port>', 'Filter by local port number')
    .option('--protocol <protocol>', 'Filter by protocol (tcp or udp)')
    .option('-s, --search <query>', 'Search across port, PID, process, and address')
    .option('-e, --established', 'Include established TCP connections')
    .option('--plain', 'Stream plain-text change events instead of launching the TUI')
    .action(async (opts: Record<string, unknown>) => {
      exitCode = await runMonitorCommand(services, opts);
    });

  try {
    await program.parseAsync([...argv]);
    return exitCode;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) {
      const commanderCode = (error as { code: string }).code;
      if (commanderCode === 'commander.helpDisplayed' || commanderCode === 'commander.version') {
        return 0;
      }
      if (commanderCode.startsWith('commander.')) {
        return 2;
      }
    }
    const formatted = formatCliError(error);
    process.stderr.write(`Error: ${formatted.message}\n`);
    return formatted.exitCode;
  }
}
