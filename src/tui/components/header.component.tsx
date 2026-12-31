import type React from 'react';
import { Box, Text } from 'ink';
import { APP_CONFIG } from '../../config/app.config.js';
import type { ScanSummary } from '../../core/models/connection.model.js';
import { formatTimestamp } from '../../utils/formatters.js';
import { theme } from '../theme/theme.js';

export interface HeaderProps {
  platformName: string;
  isMonitoring: boolean;
  isPaused: boolean;
  isScanning: boolean;
  intervalMs: number;
  summary: ScanSummary | null;
  lastScannedAt: string | null;
  terminalWidth: number;
}

export function Header({
  platformName,
  isMonitoring,
  isPaused,
  isScanning,
  intervalMs,
  summary,
  lastScannedAt,
  terminalWidth,
}: HeaderProps): React.ReactElement {
  const compact = terminalWidth < 86;

  let statusLabel = 'IDLE';
  let statusColor: string = theme.colors.muted;
  let statusGlyph: string = theme.glyphs.paused;

  if (isScanning) {
    statusLabel = 'SCANNING';
    statusColor = theme.colors.info;
    statusGlyph = theme.glyphs.live;
  } else if (isMonitoring && !isPaused) {
    statusLabel = `LIVE ${(intervalMs / 1000).toFixed(1)}s`;
    statusColor = theme.colors.listening;
    statusGlyph = theme.glyphs.live;
  } else if (isMonitoring && isPaused) {
    statusLabel = 'PAUSED';
    statusColor = theme.colors.warning;
    statusGlyph = theme.glyphs.paused;
  }

  return (
    <Box flexDirection="column" borderStyle="round" borderColor={theme.colors.border} paddingX={1}>
      <Box justifyContent="space-between" width="100%">
        <Box gap={1}>
          <Text bold color={theme.colors.brand}>
            {theme.glyphs.brand} {APP_CONFIG.name}
          </Text>
          {!compact && <Text color={theme.colors.muted}>v{APP_CONFIG.version}</Text>}
          <Text color={theme.colors.muted}>{theme.glyphs.separator}</Text>
          <Text color={theme.colors.text}>{platformName}</Text>
        </Box>
        <Box gap={1}>
          <Text bold color={statusColor}>
            {statusGlyph} {statusLabel}
          </Text>
        </Box>
      </Box>

      <Box justifyContent="space-between" marginTop={0} flexWrap="wrap">
        <Box gap={compact ? 1 : 2}>
          <Text>
            <Text color={theme.colors.muted}>TCP Listen </Text>
            <Text bold color={theme.colors.listening}>
              {summary?.listeningTcpCount ?? 0}
            </Text>
          </Text>
          <Text>
            <Text color={theme.colors.muted}>UDP </Text>
            <Text bold color={theme.colors.udp}>
              {summary?.udpEndpointCount ?? 0}
            </Text>
          </Text>
          <Text>
            <Text color={theme.colors.muted}>Processes </Text>
            <Text bold color={theme.colors.text}>
              {summary?.uniqueProcessCount ?? 0}
            </Text>
          </Text>
          {summary && summary.establishedTcpCount > 0 && (
            <Text>
              <Text color={theme.colors.muted}>Estab </Text>
              <Text bold color={theme.colors.established}>
                {summary.establishedTcpCount}
              </Text>
            </Text>
          )}
        </Box>
        <Text color={theme.colors.muted}>
          {lastScannedAt
            ? `Last scan ${formatTimestamp(lastScannedAt)}`
            : 'Waiting for first scan…'}
        </Text>
      </Box>
    </Box>
  );
}
