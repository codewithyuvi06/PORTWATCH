import type React from 'react';
import { Box, Text } from 'ink';
import type { PortProcessEntry } from '../../core/models/connection.model.js';
import type { Protocol, SortOptions } from '../../core/models/port.model.js';
import { PortTable } from '../components/port-table.component.js';
import { theme } from '../theme/theme.js';

export interface PortsScreenProps {
  entries: readonly PortProcessEntry[];
  selectedIndex: number;
  scrollOffset: number;
  visibleRows: number;
  sort: SortOptions;
  protocolFilter: Protocol | 'ALL';
  includeEstablished: boolean;
  searchQuery: string;
  isSearchActive: boolean;
  terminalWidth: number;
  recentAddedIds: ReadonlySet<string>;
}

export function PortsScreen({
  entries,
  selectedIndex,
  scrollOffset,
  visibleRows,
  sort,
  protocolFilter,
  includeEstablished,
  searchQuery,
  isSearchActive,
  terminalWidth,
  recentAddedIds,
}: PortsScreenProps): React.ReactElement {
  return (
    <Box flexDirection="column">
      <Box paddingX={1} justifyContent="space-between">
        <Text bold color={theme.colors.brand}>
          PORTS EXPLORER ({entries.length})
        </Text>
        <Text color={theme.colors.muted}>
          Protocol: <Text color={theme.colors.text}>{protocolFilter}</Text> · Established:{' '}
          <Text color={theme.colors.text}>{includeEstablished ? 'Shown' : 'Hidden'}</Text> · Sort:{' '}
          <Text color={theme.colors.text}>
            {sort.field} ({sort.direction})
          </Text>
        </Text>
      </Box>

      {(isSearchActive || searchQuery.length > 0) && (
        <Box
          borderStyle="single"
          borderColor={isSearchActive ? theme.colors.accent : theme.colors.border}
          paddingX={1}
        >
          <Text color={theme.colors.accent}>Filter: </Text>
          <Text color={theme.colors.text}>{searchQuery}</Text>
          {isSearchActive && <Text color={theme.colors.accent}>_</Text>}
        </Box>
      )}

      <PortTable
        entries={entries}
        selectedIndex={selectedIndex}
        scrollOffset={scrollOffset}
        visibleRows={visibleRows}
        sort={sort}
        terminalWidth={terminalWidth}
        recentAddedIds={recentAddedIds}
      />
    </Box>
  );
}
