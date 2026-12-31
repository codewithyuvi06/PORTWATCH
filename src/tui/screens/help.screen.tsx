import type React from 'react';
import { Box, Text } from 'ink';
import { padRight } from '../../utils/formatters.js';
import { theme } from '../theme/theme.js';

const SHORTCUTS: ReadonlyArray<[string, string]> = [
  ['↑ / ↓', 'Move selection up / down'],
  ['PgUp / PgDn', 'Scroll by page'],
  ['Enter', 'Inspect selected process details'],
  ['R', 'Refresh port and process scan immediately'],
  ['F  or  /', 'Open search / filter bar (port, PID, process, address)'],
  ['P', 'Cycle protocol filter (ALL / TCP / UDP)'],
  ['E', 'Toggle established TCP connections'],
  ['S', 'Cycle sort column'],
  ['O', 'Toggle sort direction (asc / desc)'],
  ['M', 'Pause / resume live monitoring'],
  ['Tab', 'Switch between Dashboard and Ports Explorer'],
  ['K', 'Request safe process termination (with confirmation)'],
  ['?', 'Toggle this help screen'],
  ['Esc / Backspace', 'Go back / clear active search'],
  ['Q  or  Ctrl+C', 'Quit PORTWATCH cleanly'],
];

const CLI_EXAMPLES: ReadonlyArray<[string, string]> = [
  ['portwatch', 'Launch interactive TUI'],
  ['portwatch scan', 'Print listening TCP & UDP endpoints'],
  ['portwatch scan --port 4000', 'Filter scan results by port'],
  ['portwatch scan --protocol tcp', 'Filter scan results by protocol'],
  ['portwatch scan --json', 'Output scan results as JSON'],
  ['portwatch inspect --pid 1234', 'Inspect a specific process'],
  ['portwatch kill --pid 1234', 'Safely terminate with confirmation'],
  ['portwatch monitor --interval 3000', 'Start live monitoring'],
];

export function HelpScreen(): React.ReactElement {
  return (
    <Box flexDirection="column" gap={1}>
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor={theme.colors.brand}
        paddingX={2}
        paddingY={1}
      >
        <Text bold color={theme.colors.brand}>
          KEYBOARD SHORTCUTS
        </Text>
        <Box flexDirection="column" marginTop={1}>
          {SHORTCUTS.map(([key, desc]) => (
            <Box key={key}>
              <Text bold color={theme.colors.accent}>
                {padRight(key, 22)}
              </Text>
              <Text color={theme.colors.text}>{desc}</Text>
            </Box>
          ))}
        </Box>
      </Box>

      <Box
        flexDirection="column"
        borderStyle="single"
        borderColor={theme.colors.border}
        paddingX={2}
      >
        <Text bold color={theme.colors.brand}>
          CLI COMMANDS
        </Text>
        {CLI_EXAMPLES.map(([cmd, desc]) => (
          <Box key={cmd}>
            <Text color={theme.colors.listening}>{padRight(cmd, 34)}</Text>
            <Text color={theme.colors.muted}>{desc}</Text>
          </Box>
        ))}
      </Box>

      <Box paddingX={1}>
        <Text color={theme.colors.muted}>Press Esc, ?, or Q to leave Help.</Text>
      </Box>
    </Box>
  );
}
