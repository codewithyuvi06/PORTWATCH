import React from 'react';
import { render } from 'ink';
import type { AppServices } from '../../platform/platform.factory.js';
import { App } from '../../tui/app.js';
import { formatTimestamp } from '../../utils/formatters.js';
import { parseMonitorCliOptions } from '../options/cli.options.js';

export async function runMonitorCommand(
  services: AppServices,
  rawOptions: Record<string, unknown>,
): Promise<number> {
  const options = parseMonitorCliOptions(rawOptions);
  services.monitorService.setIntervalMs(options.interval);

  if (options.plain || !process.stdout.isTTY) {
    return runPlainMonitor(services, options);
  }

  const instance = render(
    React.createElement(App, {
      services,
      initialMonitor: true,
      initialProtocol: options.protocol ?? 'ALL',
      initialPort: options.port,
      initialSearch: options.search ?? '',
      initialIncludeEstablished: options.established ?? false,
    }),
  );

  await instance.waitUntilExit();
  services.monitorService.stop();
  return 0;
}

function runPlainMonitor(
  services: AppServices,
  options: ReturnType<typeof parseMonitorCliOptions>,
): Promise<number> {
  return new Promise<number>((resolve) => {
    const cleanup = (): void => {
      services.monitorService.stop();
      process.off('SIGINT', cleanup);
      process.off('SIGTERM', cleanup);
      resolve(0);
    };

    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);

    process.stdout.write(
      `PORTWATCH monitoring started (interval: ${options.interval}ms). Press Ctrl+C to stop.\n`,
    );

    services.monitorService.start(
      {
        onUpdate: ({ scan, diff, isInitial }) => {
          const ts = formatTimestamp(scan.scannedAt);
          if (isInitial) {
            process.stdout.write(
              `[${ts}] Initial scan: ${scan.summary.listeningTcpCount} TCP listen, ${scan.summary.udpEndpointCount} UDP, ${scan.summary.uniqueProcessCount} processes\n`,
            );
            return;
          }
          if (!diff.hasChanges) {
            return;
          }
          for (const entry of diff.added) {
            process.stdout.write(
              `[${ts}] + ${entry.endpoint.protocol} ${entry.endpoint.localAddress}:${entry.endpoint.localPort} (${entry.processName}, PID ${entry.endpoint.pid ?? '-'})\n`,
            );
          }
          for (const entry of diff.removed) {
            process.stdout.write(
              `[${ts}] - ${entry.endpoint.protocol} ${entry.endpoint.localAddress}:${entry.endpoint.localPort} (${entry.processName}, PID ${entry.endpoint.pid ?? '-'})\n`,
            );
          }
          for (const change of diff.changed) {
            process.stdout.write(
              `[${ts}] ~ ${change.current.endpoint.protocol} ${change.current.endpoint.localAddress}:${change.current.endpoint.localPort} PID ${change.previous.endpoint.pid ?? '-'} -> ${change.current.endpoint.pid ?? '-'}\n`,
            );
          }
        },
        onError: (error) => {
          process.stderr.write(
            `[error] ${error instanceof Error ? error.message : String(error)}\n`,
          );
        },
      },
      {
        includeEstablished: options.established,
        includeUdp: true,
        filter: {
          port: options.port,
          protocol: options.protocol,
          search: options.search,
        },
      },
    );
  });
}
