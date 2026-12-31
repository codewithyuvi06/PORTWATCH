import type React from 'react';
import { Box, Text } from 'ink';
import type { ProcessInspection } from '../../core/models/connection.model.js';
import { ProcessPanel } from '../components/process-panel.component.js';
import { theme } from '../theme/theme.js';

export interface ProcessScreenProps {
  pid: number | null;
  inspection: ProcessInspection | null;
  isLoading: boolean;
  error: string | null;
  terminalWidth: number;
}

export function ProcessScreen({
  pid,
  inspection,
  isLoading,
  error,
  terminalWidth,
}: ProcessScreenProps): React.ReactElement {
  if (isLoading) {
    return (
      <Box borderStyle="round" borderColor={theme.colors.border} paddingX={2} paddingY={1}>
        <Text color={theme.colors.info}>Inspecting process PID {pid ?? 'unknown'}…</Text>
      </Box>
    );
  }

  if (error) {
    return (
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor={theme.colors.error}
        paddingX={2}
        paddingY={1}
      >
        <Text bold color={theme.colors.error}>
          Unable to inspect PID {pid ?? 'unknown'}
        </Text>
        <Text color={theme.colors.text}>{error}</Text>
        <Text color={theme.colors.muted}>Press Esc or Backspace to return.</Text>
      </Box>
    );
  }

  if (!inspection) {
    return (
      <Box borderStyle="round" borderColor={theme.colors.border} paddingX={2} paddingY={1}>
        <Text color={theme.colors.muted}>No process selected.</Text>
      </Box>
    );
  }

  return <ProcessPanel inspection={inspection} terminalWidth={terminalWidth} />;
}
