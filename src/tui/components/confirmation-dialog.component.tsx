import type React from 'react';
import { Box, Text } from 'ink';
import type { PortEndpoint } from '../../core/models/port.model.js';
import type { TerminationSafetyAssessment } from '../../core/models/process.model.js';
import { theme } from '../theme/theme.js';

export interface ConfirmationDialogProps {
  pid: number;
  processName: string;
  endpoints: readonly PortEndpoint[];
  safety: TerminationSafetyAssessment;
  force: boolean;
  includeTree: boolean;
  treeConfirmed: boolean;
  isProcessing: boolean;
}

export function ConfirmationDialog({
  pid,
  processName,
  endpoints,
  safety,
  force,
  includeTree,
  treeConfirmed,
  isProcessing,
}: ConfirmationDialogProps): React.ReactElement {
  const portSummary =
    endpoints.length > 0
      ? endpoints
          .map((ep) => `${ep.protocol}:${ep.localPort}`)
          .slice(0, 8)
          .join(', ') + (endpoints.length > 8 ? ` (+${endpoints.length - 8} more)` : '')
      : 'None discovered';

  return (
    <Box
      flexDirection="column"
      borderStyle="double"
      borderColor={safety.allowed ? theme.colors.error : theme.colors.warning}
      paddingX={2}
      paddingY={1}
    >
      <Text bold color={safety.allowed ? theme.colors.error : theme.colors.warning}>
        {safety.allowed ? 'CONFIRM PROCESS TERMINATION' : 'TERMINATION BLOCKED'}
      </Text>

      <Box flexDirection="column" marginTop={1}>
        <Text>
          <Text color={theme.colors.muted}>Process: </Text>
          <Text bold color={theme.colors.text}>
            {processName}
          </Text>
        </Text>
        <Text>
          <Text color={theme.colors.muted}>PID: </Text>
          <Text bold color={theme.colors.text}>
            {pid}
          </Text>
        </Text>
        <Text>
          <Text color={theme.colors.muted}>Ports: </Text>
          <Text color={theme.colors.text}>{portSummary}</Text>
        </Text>
      </Box>

      {!safety.allowed ? (
        <Box flexDirection="column" marginTop={1}>
          <Text color={theme.colors.warning}>{safety.reason ?? 'Process is protected.'}</Text>
          <Text color={theme.colors.muted} dimColor>
            Press Esc or N to return.
          </Text>
        </Box>
      ) : (
        <Box flexDirection="column" marginTop={1}>
          {safety.requiresElevation && (
            <Text color={theme.colors.warning}>
              Warning: This process may require Administrator privileges to terminate.
            </Text>
          )}
          <Text>
            <Text color={theme.colors.muted}>Mode: </Text>
            <Text color={force ? theme.colors.warning : theme.colors.text}>
              {force ? 'Force (/F)' : 'Graceful'}
            </Text>
            <Text color={theme.colors.muted}> | Tree (/T): </Text>
            <Text color={includeTree ? theme.colors.error : theme.colors.text}>
              {includeTree
                ? treeConfirmed
                  ? 'ENABLED (CONFIRMED)'
                  : 'REQUESTED (press T again to confirm)'
                : 'Off (single process)'}
            </Text>
          </Text>

          <Box marginTop={1} gap={2}>
            {isProcessing ? (
              <Text color={theme.colors.info}>Sending termination request…</Text>
            ) : (
              <>
                <Text bold color={theme.colors.error}>
                  [Y] Terminate
                </Text>
                <Text color={theme.colors.warning}>[F] Toggle Force</Text>
                <Text color={theme.colors.warning}>[T] Tree</Text>
                <Text color={theme.colors.listening}>[N / Esc] Cancel</Text>
              </>
            )}
          </Box>
        </Box>
      )}
    </Box>
  );
}
