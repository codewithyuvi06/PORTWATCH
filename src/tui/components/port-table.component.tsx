import type React from 'react';
import { Box, Text } from 'ink';
import type { PortProcessEntry } from '../../core/models/connection.model.js';
import type { ConnectionState, SortField, SortOptions } from '../../core/models/port.model.js';
import { padLeft, padRight } from '../../utils/formatters.js';
import { theme } from '../theme/theme.js';

export interface PortTableProps {
  entries: readonly PortProcessEntry[];
  selectedIndex: number;
  scrollOffset: number;
  visibleRows: number;
  sort: SortOptions;
  terminalWidth: number;
  recentAddedIds?: ReadonlySet<string> | undefined;
  emptyMessage?: string | undefined;
}

function getStateColor(state: ConnectionState): string {
  switch (state) {
    case 'LISTEN':
      return theme.colors.listening;
    case 'BOUND':
      return theme.colors.udp;
    case 'ESTABLISHED':
      return theme.colors.established;
    case 'UNKNOWN':
      return theme.colors.muted;
    default:
      return theme.colors.text;
  }
}

function computeColumnWidths(terminalWidth: number): {
  port: number;
  protocol: number;
  address: number;
  pid: number;
  process: number;
  state: number;
} {
  // Reserve space for borders, padding, marker, and column separators.
  const usable = Math.max(52, terminalWidth - 6);
  const port = 6;
  const protocol = 5;
  const pid = 7;
  const state = usable >= 90 ? 11 : 9;
  const gaps = 10 + 2; // 5 gaps of 2 + selection marker
  const remaining = Math.max(20, usable - port - protocol - pid - state - gaps);
  const address = Math.max(12, Math.min(26, Math.floor(remaining * 0.44)));
  const process = Math.max(12, remaining - address);

  return { port, protocol, address, pid, process, state };
}

function formatHeaderLabel(label: string, field: SortField, sort: SortOptions): string {
  if (sort.field !== field) {
    return label;
  }
  const arrow = sort.direction === 'asc' ? theme.glyphs.sortAsc : theme.glyphs.sortDesc;
  return `${label}${arrow}`;
}

export function PortTable({
  entries,
  selectedIndex,
  scrollOffset,
  visibleRows,
  sort,
  terminalWidth,
  recentAddedIds,
  emptyMessage = 'No matching ports discovered.',
}: PortTableProps): React.ReactElement {
  const cols = computeColumnWidths(terminalWidth);
  const safeVisibleRows = Math.max(1, visibleRows);
  const visibleSlice = entries.slice(scrollOffset, scrollOffset + safeVisibleRows);
  const showScrollInfo = entries.length > safeVisibleRows;

  return (
    <Box flexDirection="column" borderStyle="single" borderColor={theme.colors.border} paddingX={1}>
      <Box justifyContent="space-between">
        <Text bold color={theme.colors.brand}>
          {'  '}
          {padLeft(formatHeaderLabel('PORT', 'port', sort), cols.port)}
          {'  '}
          {padRight(formatHeaderLabel('PROTO', 'protocol', sort), cols.protocol)}
          {'  '}
          {padRight(formatHeaderLabel('LOCAL ADDRESS', 'localAddress', sort), cols.address)}
          {'  '}
          {padLeft(formatHeaderLabel('PID', 'pid', sort), cols.pid)}
          {'  '}
          {padRight(formatHeaderLabel('PROCESS', 'processName', sort), cols.process)}
          {'  '}
          {padRight(formatHeaderLabel('STATE', 'state', sort), cols.state)}
        </Text>
      </Box>

      {entries.length === 0 ? (
        <Box paddingY={1}>
          <Text color={theme.colors.muted}>{emptyMessage}</Text>
        </Box>
      ) : (
        visibleSlice.map((entry, idx) => {
          const actualIndex = scrollOffset + idx;
          const isSelected = actualIndex === selectedIndex;
          const isNew = recentAddedIds?.has(entry.endpoint.id) ?? false;
          const marker = isSelected ? theme.glyphs.selected : isNew ? theme.glyphs.added : ' ';
          const pidText = entry.endpoint.pid !== null ? String(entry.endpoint.pid) : '-';

          if (isSelected) {
            return (
              <Box key={`${entry.endpoint.id}-${entry.endpoint.pid ?? 'none'}`}>
                <Text
                  bold
                  color={theme.colors.selectedFg}
                  backgroundColor={theme.colors.selectedBg}
                >
                  {marker} {padLeft(String(entry.endpoint.localPort), cols.port)}
                  {'  '}
                  {padRight(entry.endpoint.protocol, cols.protocol)}
                  {'  '}
                  {padRight(entry.endpoint.localAddress, cols.address)}
                  {'  '}
                  {padLeft(pidText, cols.pid)}
                  {'  '}
                  {padRight(entry.processName, cols.process)}
                  {'  '}
                  {padRight(entry.endpoint.state, cols.state)}
                </Text>
              </Box>
            );
          }

          return (
            <Box key={`${entry.endpoint.id}-${entry.endpoint.pid ?? 'none'}`}>
              <Text color={isNew ? theme.colors.added : theme.colors.muted}>{marker} </Text>
              <Text color={theme.colors.text} bold={isNew}>
                {padLeft(String(entry.endpoint.localPort), cols.port)}
              </Text>
              <Text>{'  '}</Text>
              <Text
                color={
                  entry.endpoint.protocol === 'TCP' ? theme.colors.listening : theme.colors.udp
                }
              >
                {padRight(entry.endpoint.protocol, cols.protocol)}
              </Text>
              <Text>{'  '}</Text>
              <Text color={theme.colors.text}>
                {padRight(entry.endpoint.localAddress, cols.address)}
              </Text>
              <Text>{'  '}</Text>
              <Text color={entry.endpoint.pid !== null ? theme.colors.text : theme.colors.muted}>
                {padLeft(pidText, cols.pid)}
              </Text>
              <Text>{'  '}</Text>
              <Text
                color={
                  entry.accessStatus === 'system'
                    ? theme.colors.muted
                    : entry.accessStatus === 'denied' || entry.accessStatus === 'exited'
                      ? theme.colors.warning
                      : theme.colors.text
                }
              >
                {padRight(entry.processName, cols.process)}
              </Text>
              <Text>{'  '}</Text>
              <Text color={getStateColor(entry.endpoint.state)}>
                {padRight(entry.endpoint.state, cols.state)}
              </Text>
            </Box>
          );
        })
      )}

      {showScrollInfo && (
        <Box justifyContent="space-between" marginTop={0}>
          <Text color={theme.colors.muted}>
            Showing {scrollOffset + 1}–{Math.min(entries.length, scrollOffset + safeVisibleRows)} of{' '}
            {entries.length}
          </Text>
          <Text color={theme.colors.muted}>↑/↓ PgUp/PgDn to scroll</Text>
        </Box>
      )}
    </Box>
  );
}
