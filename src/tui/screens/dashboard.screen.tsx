import type React from 'react';
import { Box, Text } from 'ink';
import type { PortProcessEntry, ScanDiff } from '../../core/models/connection.model.js';
import type { SortOptions } from '../../core/models/port.model.js';
import { PortTable } from '../components/port-table.component.js';
import { theme } from '../theme/theme.js';

export interface DashboardScreenProps {
  entries: readonly PortProcessEntry[];
  selectedIndex: number;
  scrollOffset: number;
  visibleRows: number;
  sort: SortOptions;
  terminalWidth: number;
  searchQuery: string;
  isSearchActive: boolean;
  lastDiff: ScanDiff | null;
  recentAddedIds: ReadonlySet<string>;
  warnings: readonly string[];
}

export function DashboardScreen({
  entries,
  selectedIndex,
  scrollOffset,
  visibleRows,
  sort,
  terminalWidth,
  searchQuery,
  isSearchActive,
  lastDiff,
  recentAddedIds,
  warnings,
}: DashboardScreenProps): React.ReactElement {
  const showSearchRow = isSearchActive || searchQuery.length > 0;
  const showDiffStrip = lastDiff !== null && lastDiff.hasChanges;

  return (
    <Box flexDirection="column">
      {showSearchRow && (
        <Box
          borderStyle="single"
          borderColor={isSearchActive ? theme.colors.accent : theme.colors.border}
          paddingX={1}
        >
          <Text color={theme.colors.accent}>Search / Filter: </Text>
          <Text color={theme.colors.text}>{searchQuery}</Text>
          {isSearchActive && <Text color={theme.colors.accent}>_</Text>}
          {isSearchActive && <Text color={theme.colors.muted}> (Enter: apply · Esc: clear)</Text>}
        </Box>
      )}

      {showDiffStrip && (
        <Box paddingX={1} gap={2}>
          <Text color={theme.colors.muted}>Changes:</Text>
          {lastDiff.added.length > 0 && (
            <Text color={theme.colors.added}>
              {theme.glyphs.added}
              {lastDiff.added.length} new
            </Text>
          )}
          {lastDiff.removed.length > 0 && (
            <Text color={theme.colors.removed}>
              {theme.glyphs.removed}
              {lastDiff.removed.length} closed
            </Text>
          )}
          {lastDiff.changed.length > 0 && (
            <Text color={theme.colors.warning}>
              {theme.glyphs.changed}
              {lastDiff.changed.length} updated
            </Text>
          )}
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
        emptyMessage={
          searchQuery
            ? `No ports match "${searchQuery}". Press Esc or F to clear.`
            : 'No listening ports or UDP endpoints discovered.'
        }
      />

      {warnings.length > 0 && (
        <Box paddingX={1}>
          <Text color={theme.colors.warning}>⚠ {warnings[0]}</Text>
        </Box>
      )}
    </Box>
  );
}
