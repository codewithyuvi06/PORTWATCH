#!/usr/bin/env node
import { runCli } from './cli/index.js';

export { runCli } from './cli/index.js';
export { createAppServices, createPlatformBundle } from './platform/platform.factory.js';
export { PortService } from './core/services/port.service.js';
export { ProcessService } from './core/services/process.service.js';
export { ScanService } from './core/services/scan.service.js';
export { MonitorService } from './core/services/monitor.service.js';

runCli(process.argv)
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    process.stderr.write(
      `Fatal error: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  });
