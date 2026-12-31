export type Protocol = 'TCP' | 'UDP';

export type AddressFamily = 'IPv4' | 'IPv6' | 'unknown';

export type ConnectionState =
  | 'LISTEN'
  | 'ESTABLISHED'
  | 'BOUND'
  | 'SYN_SENT'
  | 'SYN_RECEIVED'
  | 'FIN_WAIT_1'
  | 'FIN_WAIT_2'
  | 'CLOSE_WAIT'
  | 'CLOSING'
  | 'LAST_ACK'
  | 'TIME_WAIT'
  | 'CLOSED'
  | 'DELETE_TCB'
  | 'UNKNOWN';

export interface PortEndpoint {
  id: string;
  protocol: Protocol;
  localAddress: string;
  localPort: number;
  remoteAddress: string | null;
  remotePort: number | null;
  addressFamily: AddressFamily;
  state: ConnectionState;
  pid: number | null;
  isListening: boolean;
}

export interface PortFilter {
  search?: string | undefined;
  port?: number | undefined;
  pid?: number | undefined;
  processName?: string | undefined;
  protocol?: Protocol | 'ALL' | undefined;
  state?: ConnectionState | 'ALL' | undefined;
  localAddress?: string | undefined;
  listeningOnly?: boolean | undefined;
}

export type SortField = 'port' | 'protocol' | 'localAddress' | 'pid' | 'processName' | 'state';

export type SortDirection = 'asc' | 'desc';

export interface SortOptions {
  field: SortField;
  direction: SortDirection;
}
