import { PlatformNotSupportedError } from '../core/errors/portwatch.error.js';
import type { IPlatformBundle, PlatformInfo } from '../core/interfaces/platform.interface.js';
import { MonitorService } from '../core/services/monitor.service.js';
import { PortService } from '../core/services/port.service.js';
import { ProcessService } from '../core/services/process.service.js';
import { ScanService } from '../core/services/scan.service.js';
import { defaultCommandExecutor, type ICommandExecutor } from '../utils/command-executor.js';
import { detectPlatform } from '../utils/platform-detector.js';
import { LinuxPortProvider } from './linux/linux-port.provider.js';
import { LinuxProcessManager } from './linux/linux-process.manager.js';
import { LinuxProcessProvider } from './linux/linux-process.provider.js';
import { MacOsPortProvider } from './macos/macos-port.provider.js';
import { MacOsProcessManager } from './macos/macos-process.manager.js';
import { MacOsProcessProvider } from './macos/macos-process.provider.js';
import { WindowsPortProvider } from './windows/windows-port.provider.js';
import { WindowsProcessManager } from './windows/windows-process.manager.js';
import { WindowsProcessProvider } from './windows/windows-process.provider.js';

export interface AppServices {
  platform: IPlatformBundle;
  portService: PortService;
  processService: ProcessService;
  scanService: ScanService;
  monitorService: MonitorService;
}

export function createPlatformBundle(
  info: PlatformInfo = detectPlatform(),
  executor: ICommandExecutor = defaultCommandExecutor,
): IPlatformBundle {
  switch (info.platform) {
    case 'windows':
      return {
        info,
        portProvider: new WindowsPortProvider(executor),
        processProvider: new WindowsProcessProvider(executor),
        processManager: new WindowsProcessManager(executor),
      };
    case 'linux':
      return {
        info,
        portProvider: new LinuxPortProvider(),
        processProvider: new LinuxProcessProvider(),
        processManager: new LinuxProcessManager(),
      };
    case 'macos':
      return {
        info,
        portProvider: new MacOsPortProvider(),
        processProvider: new MacOsProcessProvider(),
        processManager: new MacOsProcessManager(),
      };
    default:
      throw new PlatformNotSupportedError(info.nodePlatform);
  }
}

export function createAppServices(
  bundle: IPlatformBundle = createPlatformBundle(),
  monitorIntervalMs?: number,
): AppServices {
  const portService = new PortService(bundle.portProvider);
  const processService = new ProcessService(bundle.processProvider, bundle.processManager);
  const scanService = new ScanService(portService, processService, bundle.info.displayName);
  const monitorService = new MonitorService(scanService, monitorIntervalMs);

  return {
    platform: bundle,
    portService,
    processService,
    scanService,
    monitorService,
  };
}
