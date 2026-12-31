import { describe, expect, it } from 'vitest';
import {
  clampSelection,
  cycleSortField,
  INITIAL_NAVIGATION_STATE,
  moveSelection,
  navigateBack,
  navigateToScreen,
  toggleSortDirection,
} from '../../src/tui/navigation/navigation.controller.js';

describe('TUI navigation controller', () => {
  it('transitions screens and navigates back cleanly', () => {
    const toPorts = navigateToScreen(INITIAL_NAVIGATION_STATE, 'ports');
    expect(toPorts.currentScreen).toBe('ports');
    expect(toPorts.previousScreen).toBe('dashboard');

    const toProcess = navigateToScreen(toPorts, 'process');
    expect(toProcess.currentScreen).toBe('process');
    expect(toProcess.previousScreen).toBe('ports');

    const back = navigateBack(toProcess);
    expect(back.currentScreen).toBe('ports');
    expect(back.inspectedPid).toBeNull();
  });

  it('moves selection and updates scroll offset within bounds', () => {
    let state = moveSelection(INITIAL_NAVIGATION_STATE, 5, 10, 4);
    expect(state.selectedIndex).toBe(5);
    expect(state.scrollOffset).toBe(2);

    state = moveSelection(state, 100, 10, 4);
    expect(state.selectedIndex).toBe(9);
    expect(state.scrollOffset).toBe(6);

    state = moveSelection(state, -100, 10, 4);
    expect(state.selectedIndex).toBe(0);
    expect(state.scrollOffset).toBe(0);

    const clamped = clampSelection(
      { ...INITIAL_NAVIGATION_STATE, selectedIndex: 8, scrollOffset: 5 },
      3,
      4,
    );
    expect(clamped.selectedIndex).toBe(2);
    expect(clamped.scrollOffset).toBe(0);
  });

  it('cycles sort fields and toggles direction', () => {
    const next = cycleSortField({ field: 'port', direction: 'asc' });
    expect(next.field).toBe('protocol');
    expect(toggleSortDirection(next)).toEqual({ field: 'protocol', direction: 'desc' });
  });
});
