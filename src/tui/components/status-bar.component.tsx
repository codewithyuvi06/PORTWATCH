import type React from 'react';
import { Box, Text } from 'ink';
import { theme } from '../theme/theme.js';

export type StatusMessageTone = 'info' | 'success' | 'warning' | 'error';

export interface StatusBarProps {
  shortcuts: string;
  message?: { text: string; tone: StatusMessageTone } | null | undefined;
  activeFilters?: string[] | undefined;
}

function getToneColor(tone: StatusMessageTone): string {
  switch (tone) {
    case 'success':
      return theme.colors.listening;
    case 'warning':
      return theme.colors.warning;
    case 'error':
      return theme.colors.error;
    default:
      return theme.colors.info;
  }
}

export function StatusBar({
  shortcuts,
  message,
  activeFilters,
}: StatusBarProps): React.ReactElement {
  return (
    <Box flexDirection="column" paddingX={1}>
      {message && (
        <Box>
          <Text color={getToneColor(message.tone)}>{message.text}</Text>
        </Box>
      )}
      <Box justifyContent="space-between" flexWrap="wrap">
        <Text color={theme.colors.muted}>{shortcuts}</Text>
        {activeFilters && activeFilters.length > 0 && (
          <Text color={theme.colors.accent}>Filters: {activeFilters.join(' · ')}</Text>
        )}
      </Box>
    </Box>
  );
}
