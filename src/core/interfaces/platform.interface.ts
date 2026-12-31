import type { IPortProvider } from './port-provider.interface.js';
import type { IProcessManager, IProcessProvider } from './process-provider.interface.js';

export type SupportedPlatform = 'windows' | 'linux' | 'macos' | 'unsupported';

export interface PlatformInfo {
  platform: SupportedPlatform;
  nodePlatform: NodeJS.Platform;
  displayName: string;
  arch: string;
  release: string;
  isSupported: boolean;
}

export interface IPlatformBundle {
  readonly info: PlatformInfo;
  readonly portProvider: IPortProvider;
  readonly processProvider: IProcessProvider;
  readonly processManager: IProcessManager;
}
