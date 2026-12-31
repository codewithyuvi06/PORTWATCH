import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, useApp, useInput, useStdout } from 'ink';
import type {
  PortProcessEntry,
  ProcessInspection,
  ScanDiff,
  ScanResult,
} from '../core/models/connection.model.js';
import type { PortEndpoint, Protocol, SortOptions } from '../core/models/port.model.js';
import type { TerminationSafetyAssessment } from '../core/models/process.model.js';
import type { AppServices } from '../platform/platform.factory.js';
import { ConfirmationDialog } from './components/confirmation-dialog.component.js';
import { Header } from './components/header.component.js';
import { StatusBar, type StatusMessageTone } from './components/status-bar.component.js';
import {
  clampSelection,
  cycleSortField,
  INITIAL_NAVIGATION_STATE,
  moveSelection,
  navigateBack,
  navigateToScreen,
  toggleSortDirection,
  type NavigationState,
} from './navigation/navigation.controller.js';
import { DashboardScreen } from './screens/dashboard.screen.js';
import { HelpScreen } from './screens/help.screen.js';
import { PortsScreen } from './screens/ports.screen.js';
import { ProcessScreen } from './screens/process.screen.js';

export interface AppProps {
  services: AppServices;
  initialMonitor?: boolean | undefined;
  initialProtocol?: Protocol | 'ALL' | undefined;
  initialPort?: number | undefined;
  initialSearch?: string | undefined;
  initialIncludeEstablished?: boolean | undefined;
}

interface PendingKill {
  pid: number;
  processName: string;
  endpoints: PortEndpoint[];
  safety: TerminationSafetyAssessment;
  force: boolean;
  includeTree: boolean;
  treeConfirmed: boolean;
  isProcessing: boolean;
}

export function App({
  services,
  initialMonitor = true,
  initialProtocol = 'ALL',
  initialPort,
  initialSearch = '',
  initialIncludeEstablished = false,
}: AppProps): React.ReactElement {
  const { exit } = useApp();
  const { stdout } = useStdout();

  const [dimensions, setDimensions] = useState({
    width: stdout.columns || 100,
    height: stdout.rows || 28,
  });

  useEffect(() => {
    const onResize = (): void => {
      setDimensions({
        width: stdout.columns || 100,
        height: stdout.rows || 28,
      });
    };
    stdout.on('resize', onResize);
    return () => {
      stdout.off('resize', onResize);
    };
  }, [stdout]);

  const [nav, setNav] = useState<NavigationState>(INITIAL_NAVIGATION_STATE);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [lastDiff, setLastDiff] = useState<ScanDiff | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isMonitoring, setIsMonitoring] = useState(initialMonitor);
  const [isPaused, setIsPaused] = useState(!initialMonitor);

  const [searchQuery, setSearchQuery] = useState(
    initialPort !== undefined ? String(initialPort) : initialSearch,
  );
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [protocolFilter, setProtocolFilter] = useState<Protocol | 'ALL'>(initialProtocol);
  const [includeEstablished, setIncludeEstablished] = useState(initialIncludeEstablished);
  const [sort, setSort] = useState<SortOptions>({ field: 'port', direction: 'asc' });

  const [inspection, setInspection] = useState<ProcessInspection | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const [pendingKill, setPendingKill] = useState<PendingKill | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    tone: StatusMessageTone;
  } | null>(null);

  const includeEstablishedRef = useRef(includeEstablished);
  includeEstablishedRef.current = includeEstablished;

  const visibleRows = Math.max(5, dimensions.height - 12);

  const showToast = useCallback((text: string, tone: StatusMessageTone = 'info'): void => {
    setStatusMessage({ text, tone });
  }, []);

  // Filter and sort discovered entries reactively on the latest real scan.
  const displayedEntries: PortProcessEntry[] = useMemo(() => {
    const rawEntries = scanResult?.entries ?? [];
    const filtered = services.portService.filterEntries(rawEntries, {
      search: searchQuery || undefined,
      protocol: protocolFilter,
    });
    return services.portService.sortEntries(filtered, sort);
  }, [scanResult, searchQuery, protocolFilter, sort, services.portService]);

  const recentAddedIds = useMemo(() => {
    const set = new Set<string>();
    if (lastDiff) {
      for (const entry of lastDiff.added) {
        set.add(entry.endpoint.id);
      }
    }
    return set;
  }, [lastDiff]);

  useEffect(() => {
    setNav((prev) => clampSelection(prev, displayedEntries.length, visibleRows));
  }, [displayedEntries.length, visibleRows]);

  // Start and cleanly tear down live monitoring.
  useEffect(() => {
    const { monitorService } = services;
    setIsScanning(true);

    monitorService.start(
      {
        onUpdate: ({ scan, diff, isInitial }) => {
          setScanResult(scan);
          setIsScanning(false);
          if (!isInitial) {
            setLastDiff(diff);
          }
        },
        onError: (error) => {
          setIsScanning(false);
          showToast(error instanceof Error ? error.message : 'Scan failed unexpectedly.', 'error');
        },
      },
      { includeEstablished: includeEstablishedRef.current, includeUdp: true },
    );

    if (!initialMonitor) {
      monitorService.pause();
      setIsPaused(true);
    } else {
      setIsMonitoring(true);
      setIsPaused(false);
    }

    return () => {
      monitorService.stop();
    };
  }, [services, initialMonitor, showToast]);

  const triggerManualRefresh = useCallback(async (): Promise<void> => {
    setIsScanning(true);
    const result = await services.monitorService.triggerRefresh({
      includeEstablished: includeEstablishedRef.current,
      includeUdp: true,
    });
    setIsScanning(false);
    if (result) {
      showToast(
        `Scanned ${result.summary.totalEndpoints} endpoints in ${result.durationMs}ms.`,
        'info',
      );
    }
  }, [services.monitorService, showToast]);

  const openProcessInspection = useCallback(
    async (pid: number): Promise<void> => {
      setNav((prev) => ({
        ...navigateToScreen(prev, 'process'),
        inspectedPid: pid,
      }));
      setInspection(null);
      setInspectError(null);
      setIsInspecting(true);

      try {
        const result = await services.scanService.inspectProcess(pid);
        setInspection(result);
      } catch (error) {
        setInspectError(error instanceof Error ? error.message : `Could not inspect PID ${pid}.`);
      } finally {
        setIsInspecting(false);
      }
    },
    [services.scanService],
  );

  const requestKillForSelected = useCallback((): void => {
    const target = (() => {
      if (nav.currentScreen === 'process' && inspection) {
        return {
          pid: inspection.process.pid,
          name: inspection.process.name,
          process: inspection.process,
        };
      }

      const selected = displayedEntries[nav.selectedIndex];

      if (!selected || selected.endpoint.pid === null) {
        showToast('No identifiable PID for the selected endpoint.', 'warning');
        return null;
      }

      return {
        pid: selected.endpoint.pid,
        name: selected.processName,
        process: selected.process,
      };
    })();

    if (!target) {
      return;
    }

    const { pid, name, process } = target;

    const endpoints = (scanResult?.entries ?? [])
      .filter((entry) => entry.endpoint.pid === pid)
      .map((entry) => entry.endpoint);

    const safety = services.processService.assessSafety(pid, process);

    setPendingKill({
      pid,
      processName: name,
      endpoints,
      safety,
      force: false,
      includeTree: false,
      treeConfirmed: false,
      isProcessing: false,
    });
  }, [
    nav.currentScreen,
    nav.selectedIndex,
    inspection,
    displayedEntries,
    scanResult,
    services.processService,
    showToast,
  ]);

  const executePendingKill = useCallback(async (): Promise<void> => {
    if (!pendingKill || !pendingKill.safety.allowed || pendingKill.isProcessing) {
      return;
    }

    if (pendingKill.includeTree && !pendingKill.treeConfirmed) {
      showToast('Press T again to separately confirm process tree termination.', 'warning');
      return;
    }

    setPendingKill((prev) => (prev ? { ...prev, isProcessing: true } : null));
    try {
      const result = await services.processService.terminate({
        pid: pendingKill.pid,
        processName: pendingKill.processName,
        force: pendingKill.force,
        tree: pendingKill.includeTree && pendingKill.treeConfirmed,
      });

      setPendingKill(null);
      if (result.success) {
        showToast(result.message, 'success');
        if (nav.currentScreen === 'process') {
          setNav((prev) => navigateBack(prev));
        }
        void triggerManualRefresh();
      } else {
        showToast(result.message, 'warning');
      }
    } catch (error) {
      setPendingKill(null);
      showToast(error instanceof Error ? error.message : 'Process termination failed.', 'error');
    }
  }, [pendingKill, services.processService, nav.currentScreen, showToast, triggerManualRefresh]);

  useInput((input, key) => {
    // Ctrl+C always exits cleanly.
    if (key.ctrl && input.toLowerCase() === 'c') {
      services.monitorService.stop();
      exit();
      return;
    }

    // 1. Confirmation dialog takes exclusive input focus.
    if (pendingKill) {
      if (pendingKill.isProcessing) {
        return;
      }
      if (key.escape || input.toLowerCase() === 'n') {
        setPendingKill(null);
        showToast('Termination cancelled.', 'info');
        return;
      }
      if (!pendingKill.safety.allowed) {
        return;
      }
      if (input.toLowerCase() === 'f') {
        setPendingKill((prev) => (prev ? { ...prev, force: !prev.force } : null));
        return;
      }
      if (input.toLowerCase() === 't') {
        setPendingKill((prev) => {
          if (!prev) return null;
          if (!prev.includeTree) {
            return { ...prev, includeTree: true, treeConfirmed: false };
          }
          if (!prev.treeConfirmed) {
            return { ...prev, treeConfirmed: true };
          }
          return { ...prev, includeTree: false, treeConfirmed: false };
        });
        return;
      }
      if (input === 'y' || input === 'Y') {
        void executePendingKill();
      }
      return;
    }

    // 2. Active search input mode swallows printable keys so shortcuts never misfire.
    if (isSearchActive) {
      if (key.escape) {
        setSearchQuery('');
        setIsSearchActive(false);
        return;
      }
      if (key.return) {
        setIsSearchActive(false);
        return;
      }
      if (key.backspace || key.delete) {
        setSearchQuery((prev) => prev.slice(0, -1));
        return;
      }
      if (input && !key.ctrl && !key.meta) {
        setSearchQuery((prev) => prev + input);
      }
      return;
    }

    const lower = input.toLowerCase();

    // 3. Global quit / help shortcuts.
    if (lower === 'q') {
      if (nav.currentScreen === 'help') {
        setNav((prev) => navigateBack(prev));
        return;
      }
      services.monitorService.stop();
      exit();
      return;
    }

    if (input === '?') {
      setNav((prev) =>
        prev.currentScreen === 'help' ? navigateBack(prev) : navigateToScreen(prev, 'help'),
      );
      return;
    }

    if (key.escape || (key.backspace && nav.currentScreen !== 'dashboard')) {
      if (nav.currentScreen === 'process' || nav.currentScreen === 'help') {
        setNav((prev) => navigateBack(prev));
      } else if (searchQuery) {
        setSearchQuery('');
        showToast('Search filter cleared.', 'info');
      }
      return;
    }

    // 4. Refresh & monitoring controls.
    if (lower === 'r') {
      void triggerManualRefresh();
      return;
    }

    if (lower === 'm') {
      const paused = services.monitorService.togglePause();
      setIsMonitoring(true);
      setIsPaused(paused);
      showToast(paused ? 'Live monitoring paused.' : 'Live monitoring resumed.', 'info');
      return;
    }

    // 5. Termination shortcut (always opens confirmation dialog, never kills directly).
    if (
      lower === 'k' &&
      (nav.currentScreen === 'dashboard' ||
        nav.currentScreen === 'ports' ||
        nav.currentScreen === 'process')
    ) {
      requestKillForSelected();
      return;
    }

    // On help/process screens, table navigation shortcuts don't apply.
    if (nav.currentScreen === 'help' || nav.currentScreen === 'process') {
      return;
    }

    // 6. Table view shortcuts (dashboard & ports screens).
    if (key.tab) {
      setNav((prev) =>
        navigateToScreen(prev, prev.currentScreen === 'dashboard' ? 'ports' : 'dashboard'),
      );
      return;
    }

    if (lower === 'f' || input === '/') {
      setIsSearchActive(true);
      return;
    }

    if (lower === 'p') {
      setProtocolFilter((prev) => (prev === 'ALL' ? 'TCP' : prev === 'TCP' ? 'UDP' : 'ALL'));
      return;
    }

    if (lower === 'e') {
      const next = !includeEstablished;
      setIncludeEstablished(next);
      includeEstablishedRef.current = next;
      showToast(
        next ? 'Showing established TCP connections.' : 'Hiding established TCP connections.',
        'info',
      );
      void triggerManualRefresh();
      return;
    }

    if (lower === 's') {
      setSort((prev) => cycleSortField(prev));
      return;
    }

    if (lower === 'o') {
      setSort((prev) => toggleSortDirection(prev));
      return;
    }

    if (key.upArrow) {
      setNav((prev) => moveSelection(prev, -1, displayedEntries.length, visibleRows));
      return;
    }

    if (key.downArrow) {
      setNav((prev) => moveSelection(prev, 1, displayedEntries.length, visibleRows));
      return;
    }

    if (key.pageUp) {
      setNav((prev) => moveSelection(prev, -visibleRows, displayedEntries.length, visibleRows));
      return;
    }

    if (key.pageDown) {
      setNav((prev) => moveSelection(prev, visibleRows, displayedEntries.length, visibleRows));
      return;
    }

    if (key.return) {
      const selected = displayedEntries[nav.selectedIndex];
      if (!selected || selected.endpoint.pid === null) {
        showToast('No identifiable process associated with this endpoint.', 'warning');
        return;
      }
      void openProcessInspection(selected.endpoint.pid);
    }
  });

  const activeFilters: string[] = [];
  if (protocolFilter !== 'ALL') activeFilters.push(`proto:${protocolFilter}`);
  if (includeEstablished) activeFilters.push('established:on');
  if (searchQuery) activeFilters.push(`search:"${searchQuery}"`);

  const shortcuts =
    nav.currentScreen === 'process'
      ? 'K:Terminate  R:Refresh  Esc:Back  ?:Help  Q:Quit'
      : nav.currentScreen === 'help'
        ? 'Esc / ?:Back  Q:Quit'
        : '↑/↓:Move  Enter:Inspect  F:Filter  P:Proto  E:Estab  S/O:Sort  M:Monitor  R:Refresh  K:Kill  ?:Help  Q:Quit';

  return (
    <Box flexDirection="column" width={dimensions.width}>
      <Header
        platformName={services.platform.info.displayName}
        isMonitoring={isMonitoring}
        isPaused={isPaused}
        isScanning={isScanning}
        intervalMs={services.monitorService.getIntervalMs()}
        summary={scanResult?.summary ?? null}
        lastScannedAt={scanResult?.scannedAt ?? null}
        terminalWidth={dimensions.width}
      />

      {pendingKill ? (
        <ConfirmationDialog
          pid={pendingKill.pid}
          processName={pendingKill.processName}
          endpoints={pendingKill.endpoints}
          safety={pendingKill.safety}
          force={pendingKill.force}
          includeTree={pendingKill.includeTree}
          treeConfirmed={pendingKill.treeConfirmed}
          isProcessing={pendingKill.isProcessing}
        />
      ) : nav.currentScreen === 'dashboard' ? (
        <DashboardScreen
          entries={displayedEntries}
          selectedIndex={nav.selectedIndex}
          scrollOffset={nav.scrollOffset}
          visibleRows={visibleRows}
          sort={sort}
          terminalWidth={dimensions.width}
          searchQuery={searchQuery}
          isSearchActive={isSearchActive}
          lastDiff={lastDiff}
          recentAddedIds={recentAddedIds}
          warnings={scanResult?.warnings ?? []}
        />
      ) : nav.currentScreen === 'ports' ? (
        <PortsScreen
          entries={displayedEntries}
          selectedIndex={nav.selectedIndex}
          scrollOffset={nav.scrollOffset}
          visibleRows={visibleRows}
          sort={sort}
          protocolFilter={protocolFilter}
          includeEstablished={includeEstablished}
          searchQuery={searchQuery}
          isSearchActive={isSearchActive}
          terminalWidth={dimensions.width}
          recentAddedIds={recentAddedIds}
        />
      ) : nav.currentScreen === 'process' ? (
        <ProcessScreen
          pid={nav.inspectedPid}
          inspection={inspection}
          isLoading={isInspecting}
          error={inspectError}
          terminalWidth={dimensions.width}
        />
      ) : (
        <HelpScreen />
      )}

      <StatusBar shortcuts={shortcuts} message={statusMessage} activeFilters={activeFilters} />
    </Box>
  );
}
