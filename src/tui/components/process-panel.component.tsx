import type React from 'react';
import { Box, Text } from 'ink';
import type { ProcessInspection } from '../../core/models/connection.model.js';
import {
  formatBytes,
  formatDateTime,
  padLeft,
  padRight,
  truncateText,
} from '../../utils/formatters.js';
import { theme } from '../theme/theme.js';

export interface ProcessPanelProps {
  inspection: ProcessInspection;
  terminalWidth: number;
}

function DetailRow({
  label,
  value,
  valueColor = theme.colors.text,
}: {
  label: string;
  value: string;
  valueColor?: string;
}): React.ReactElement {
  return (
    <Box>
      <Text color={theme.colors.muted}>{padRight(label, 18)}</Text>
      <Text color={valueColor}>{value}</Text>
    </Box>
  );
}

export function ProcessPanel({ inspection, terminalWidth }: ProcessPanelProps): React.ReactElement {
  const { process: proc, endpoints, parentProcess, isProtected, protectionReason } = inspection;
  const maxValueWidth = Math.max(24, terminalWidth - 26);
  const parentLabel =
    proc.parentPid !== null
      ? `${proc.parentPid}${parentProcess?.name ? ` (${parentProcess.name})` : proc.parentName ? ` (${proc.parentName})` : ''}`
      : 'Unavailable';

  return (
    <Box flexDirection="column" gap={1}>
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor={isProtected ? theme.colors.warning : theme.colors.brand}
        paddingX={1}
      >
        <Box justifyContent="space-between">
          <Text bold color={theme.colors.brand}>
            Process Details: {proc.name} (PID {proc.pid})
          </Text>
          {isProtected ? (
            <Text bold color={theme.colors.warning}>
              PROTECTED
            </Text>
          ) : (
            <Text color={theme.colors.muted}>Access: {proc.accessStatus.toUpperCase()}</Text>
          )}
        </Box>

        <DetailRow label="PID" value={String(proc.pid)} />
        <DetailRow label="Process Name" value={proc.name} />
        <DetailRow
          label="Executable Path"
          value={
            proc.executablePath
              ? truncateText(proc.executablePath, maxValueWidth)
              : 'Unavailable (may require Administrator)'
          }
          valueColor={proc.executablePath ? theme.colors.text : theme.colors.muted}
        />
        <DetailRow label="Parent Process" value={parentLabel} />
        <DetailRow label="Start Time" value={formatDateTime(proc.startTime)} />
        <DetailRow
          label="Owner"
          value={proc.owner ?? 'Unavailable'}
          valueColor={proc.owner ? theme.colors.text : theme.colors.muted}
        />
        <DetailRow label="Memory (RSS)" value={formatBytes(proc.memoryBytes)} />
        {proc.commandLine && (
          <DetailRow label="Command Line" value={truncateText(proc.commandLine, maxValueWidth)} />
        )}

        {isProtected && protectionReason && (
          <Box marginTop={1}>
            <Text color={theme.colors.warning}>Safety Guard: {protectionReason}</Text>
          </Box>
        )}

        {proc.warning && (
          <Box marginTop={0}>
            <Text color={theme.colors.muted}>Note: {proc.warning}</Text>
          </Box>
        )}
      </Box>

      <Box
        flexDirection="column"
        borderStyle="single"
        borderColor={theme.colors.border}
        paddingX={1}
      >
        <Text bold color={theme.colors.brand}>
          Associated Network Endpoints ({endpoints.length})
        </Text>
        {endpoints.length === 0 ? (
          <Text color={theme.colors.muted}>
            No active network endpoints associated with this PID.
          </Text>
        ) : (
          <>
            <Text bold color={theme.colors.muted}>
              {padLeft('PORT', 6)} {padRight('PROTO', 5)} {padRight('LOCAL ADDRESS', 24)}{' '}
              {padRight('FAMILY', 6)} {padRight('STATE', 12)}
            </Text>
            {endpoints.slice(0, 12).map((ep) => (
              <Text key={ep.id}>
                {padLeft(String(ep.localPort), 6)} {padRight(ep.protocol, 5)}{' '}
                {padRight(ep.localAddress, 24)} {padRight(ep.addressFamily, 6)}{' '}
                {padRight(ep.state, 12)}
              </Text>
            ))}
            {endpoints.length > 12 && (
              <Text color={theme.colors.muted}>…and {endpoints.length - 12} more endpoints</Text>
            )}
          </>
        )}
      </Box>
    </Box>
  );
}
