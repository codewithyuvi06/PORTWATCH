import os from 'node:os';
import type { PlatformInfo, SupportedPlatform } from '../core/interfaces/platform.interface.js';

export function mapNodePlatform(nodePlatform: NodeJS.Platform): SupportedPlatform {
  switch (nodePlatform) {
    case 'win32':
      return 'windows';
    case 'linux':
      return 'linux';
    case 'darwin':
      return 'macos';
    default:
      return 'unsupported';
  }
}

export function getPlatformDisplayName(platform: SupportedPlatform): string {
  switch (platform) {
    case 'windows':
      return 'Windows';
    case 'linux':
      return 'Linux';
    case 'macos':
      return 'macOS';
    default:
      return 'Unsupported OS';
  }
}

export function detectPlatform(
  nodePlatform: NodeJS.Platform = process.platform,
  arch: string = os.arch(),
  release: string = os.release(),
): PlatformInfo {
  const platform = mapNodePlatform(nodePlatform);
  return {
    platform,
    nodePlatform,
    displayName: `${getPlatformDisplayName(platform)} (${arch})`,
    arch,
    release,
    isSupported: platform === 'windows',
  };
}
