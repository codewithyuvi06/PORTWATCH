import type { SortField, SortOptions } from '../../core/models/port.model.js';

export type ScreenName = 'dashboard' | 'ports' | 'process' | 'help';

export interface NavigationState {
  currentScreen: ScreenName;
  previousScreen: ScreenName;
  selectedIndex: number;
  scrollOffset: number;
  inspectedPid: number | null;
}

export const INITIAL_NAVIGATION_STATE: NavigationState = {
  currentScreen: 'dashboard',
  previousScreen: 'dashboard',
  selectedIndex: 0,
  scrollOffset: 0,
  inspectedPid: null,
};

export function navigateToScreen(state: NavigationState, target: ScreenName): NavigationState {
  if (state.currentScreen === target) {
    return state;
  }
  return {
    ...state,
    previousScreen: state.currentScreen,
    currentScreen: target,
  };
}

export function navigateBack(state: NavigationState): NavigationState {
  const target: ScreenName =
    state.previousScreen === state.currentScreen ? 'dashboard' : state.previousScreen;
  return {
    ...state,
    currentScreen: target,
    previousScreen: 'dashboard',
    inspectedPid: target === 'process' ? state.inspectedPid : null,
  };
}

export function moveSelection(
  state: NavigationState,
  delta: number,
  totalItems: number,
  visibleRows: number,
): NavigationState {
  if (totalItems <= 0) {
    return { ...state, selectedIndex: 0, scrollOffset: 0 };
  }

  const maxIndex = totalItems - 1;
  const nextIndex = Math.max(0, Math.min(maxIndex, state.selectedIndex + delta));
  const safeVisibleRows = Math.max(1, visibleRows);

  let nextOffset = state.scrollOffset;
  if (nextIndex < nextOffset) {
    nextOffset = nextIndex;
  } else if (nextIndex >= nextOffset + safeVisibleRows) {
    nextOffset = nextIndex - safeVisibleRows + 1;
  }

  const maxOffset = Math.max(0, totalItems - safeVisibleRows);
  nextOffset = Math.max(0, Math.min(maxOffset, nextOffset));

  return {
    ...state,
    selectedIndex: nextIndex,
    scrollOffset: nextOffset,
  };
}

export function clampSelection(
  state: NavigationState,
  totalItems: number,
  visibleRows: number,
): NavigationState {
  if (totalItems <= 0) {
    if (state.selectedIndex === 0 && state.scrollOffset === 0) {
      return state;
    }
    return { ...state, selectedIndex: 0, scrollOffset: 0 };
  }

  const safeVisibleRows = Math.max(1, visibleRows);
  const nextIndex = Math.min(state.selectedIndex, totalItems - 1);
  const maxOffset = Math.max(0, totalItems - safeVisibleRows);
  let nextOffset = Math.min(state.scrollOffset, maxOffset);
  if (nextIndex < nextOffset) {
    nextOffset = nextIndex;
  } else if (nextIndex >= nextOffset + safeVisibleRows) {
    nextOffset = nextIndex - safeVisibleRows + 1;
  }

  if (nextIndex === state.selectedIndex && nextOffset === state.scrollOffset) {
    return state;
  }

  return { ...state, selectedIndex: nextIndex, scrollOffset: nextOffset };
}

const SORT_FIELD_ORDER: readonly SortField[] = [
  'port',
  'protocol',
  'localAddress',
  'pid',
  'processName',
  'state',
];

export function cycleSortField(current: SortOptions): SortOptions {
  const index = SORT_FIELD_ORDER.indexOf(current.field);
  const nextField = SORT_FIELD_ORDER[(index + 1) % SORT_FIELD_ORDER.length] ?? 'port';
  return { field: nextField, direction: current.direction };
}

export function toggleSortDirection(current: SortOptions): SortOptions {
  return {
    field: current.field,
    direction: current.direction === 'asc' ? 'desc' : 'asc',
  };
}
