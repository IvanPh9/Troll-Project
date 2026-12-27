import { ref, computed } from 'vue';

// Кольори для console.log (%c). DevTools не розуміє CSS-змінні сторінки,
// тому це єдине місце з hex поза tokens.css — лише для налагодження, не для UI.
const LOG_COLORS = {
  BLUE: '#3b82f6',
  GREEN: '#10b981',
  GREY: '#9ca3af',
  AMBER: '#f59e0b',
  RED: '#ef4444'
}


const MAX_HISTORY = 100;
const MAX_LOGS = 100;

export function useGraphHistory(routeGraph, options = {}) {
  const {
    routePeriods = null,
    selectedPeriodIdx = null,
    isSeparateSchedules = null,
    intervalPeriods = null,
    travelPeriods = null
  } = options || {};
  const undoStack = ref([]);
  const redoStack = ref([]);
  const actionLogs = ref([]);

  function captureExtraState() {
    return {
      periodsSnapshot: routePeriods?.value ? JSON.parse(JSON.stringify(routePeriods.value)) : null,
      periodIdx: selectedPeriodIdx ? selectedPeriodIdx.value : null,
      isSeparateSchedules: isSeparateSchedules ? Boolean(isSeparateSchedules.value) : null,
      intervalPeriodsSnapshot: intervalPeriods?.value ? JSON.parse(JSON.stringify(intervalPeriods.value)) : null,
      travelPeriodsSnapshot: travelPeriods?.value ? JSON.parse(JSON.stringify(travelPeriods.value)) : null
    };
  }

  function restoreExtraState(entry) {
    if (isSeparateSchedules && entry?.isSeparateSchedules !== null && entry?.isSeparateSchedules !== undefined) {
      isSeparateSchedules.value = Boolean(entry.isSeparateSchedules);
    }
    if (intervalPeriods && entry?.intervalPeriodsSnapshot) {
      intervalPeriods.value = entry.intervalPeriodsSnapshot;
    }
    if (travelPeriods && entry?.travelPeriodsSnapshot) {
      travelPeriods.value = entry.travelPeriodsSnapshot;
    }
    if (routePeriods && entry?.periodsSnapshot) {
      routePeriods.value = entry.periodsSnapshot;
    }
    if (selectedPeriodIdx && entry?.periodIdx !== null && entry?.periodIdx !== undefined) {
      const maxIdx = routePeriods?.value?.length ? routePeriods.value.length - 1 : 0;
      selectedPeriodIdx.value = Math.max(0, Math.min(maxIdx, entry.periodIdx));
    }
  }

  function takeSnapshot(actionName, details = null) {
    if (!routeGraph.value) return;

    try {
      const snapshot = JSON.parse(JSON.stringify(routeGraph.value));
      const extra = captureExtraState();
      undoStack.value.push({
        id: Date.now() + Math.random(),
        action: actionName,
        details: details ? JSON.parse(JSON.stringify(details)) : null,
        snapshot,
        ...extra,
        time: new Date().toLocaleTimeString()
      });

      if (undoStack.value.length > MAX_HISTORY) {
        undoStack.value.shift();
      }

      // Any new action clears redo stack
      redoStack.value = [];

      // Add to action logs
      const logEntry = {
        id: Date.now() + Math.random(),
        time: new Date().toLocaleTimeString(),
        type: 'action',
        action: actionName,
        details
      };
      actionLogs.value.unshift(logEntry);
      if (actionLogs.value.length > MAX_LOGS) {
        actionLogs.value.pop();
      }

      // Console logging
      console.groupCollapsed(
        `%c[Graph Action] %c${actionName} %c(${logEntry.time})`,
        `color: ${LOG_COLORS.BLUE}; font-weight: bold;`,
        `color: ${LOG_COLORS.GREEN}; font-weight: bold;`,
        `color: ${LOG_COLORS.GREY}; font-weight: normal;`
      );
      if (details) {
        console.log('Details:', details);
      }
      console.log('Graph Snapshot:', snapshot);
      console.log('Undo Stack Size:', undoStack.value.length);
      console.groupEnd();
    } catch (e) {
      console.error('[GraphHistory] Failed to capture snapshot:', e);
    }
  }

  function undo() {
    if (undoStack.value.length === 0) {
      console.log('%c[Undo] Стек порожній, немає дій для скасування', `color: ${LOG_COLORS.GREY}; font-style: italic;`);
      return false;
    }

    try {
      const currentSnapshot = JSON.parse(JSON.stringify(routeGraph.value));
      const currentExtra = captureExtraState();
      const entry = undoStack.value.pop();

      redoStack.value.push({
        id: Date.now() + Math.random(),
        action: entry.action,
        details: entry.details,
        snapshot: currentSnapshot,
        ...currentExtra,
        time: new Date().toLocaleTimeString()
      });

      routeGraph.value = entry.snapshot;
      restoreExtraState(entry);

      const logEntry = {
        id: Date.now() + Math.random(),
        time: new Date().toLocaleTimeString(),
        type: 'undo',
        action: `Скасовано: ${entry.action}`,
        details: entry.details
      };
      actionLogs.value.unshift(logEntry);
      if (actionLogs.value.length > MAX_LOGS) {
        actionLogs.value.pop();
      }

      console.groupCollapsed(
        `%c[Undo (Ctrl+Z)] %c${entry.action} %c(${logEntry.time})`,
        `color: ${LOG_COLORS.AMBER}; font-weight: bold;`,
        `color: ${LOG_COLORS.RED}; font-weight: bold;`,
        `color: ${LOG_COLORS.GREY}; font-weight: normal;`
      );
      console.log('Restored Snapshot:', entry.snapshot);
      console.log('Remaining Undo Stack:', undoStack.value.length);
      console.log('Redo Stack Size:', redoStack.value.length);
      console.groupEnd();

      return true;
    } catch (e) {
      console.error('[GraphHistory] Failed to undo:', e);
      return false;
    }
  }

  function redo() {
    if (redoStack.value.length === 0) {
      console.log('%c[Redo] Стек порожній, немає дій для повторення', `color: ${LOG_COLORS.GREY}; font-style: italic;`);
      return false;
    }

    try {
      const currentSnapshot = JSON.parse(JSON.stringify(routeGraph.value));
      const currentExtra = captureExtraState();
      const entry = redoStack.value.pop();

      undoStack.value.push({
        id: Date.now() + Math.random(),
        action: entry.action,
        details: entry.details,
        snapshot: currentSnapshot,
        ...currentExtra,
        time: new Date().toLocaleTimeString()
      });

      routeGraph.value = entry.snapshot;
      restoreExtraState(entry);

      const logEntry = {
        id: Date.now() + Math.random(),
        time: new Date().toLocaleTimeString(),
        type: 'redo',
        action: `Повторено: ${entry.action}`,
        details: entry.details
      };
      actionLogs.value.unshift(logEntry);
      if (actionLogs.value.length > MAX_LOGS) {
        actionLogs.value.pop();
      }

      console.groupCollapsed(
        `%c[Redo (Ctrl+Y)] %c${entry.action} %c(${logEntry.time})`,
        `color: ${LOG_COLORS.GREEN}; font-weight: bold;`,
        `color: ${LOG_COLORS.BLUE}; font-weight: bold;`,
        `color: ${LOG_COLORS.GREY}; font-weight: normal;`
      );
      console.log('Restored Snapshot:', entry.snapshot);
      console.log('Undo Stack Size:', undoStack.value.length);
      console.log('Remaining Redo Stack:', redoStack.value.length);
      console.groupEnd();

      return true;
    } catch (e) {
      console.error('[GraphHistory] Failed to redo:', e);
      return false;
    }
  }

  function clearHistory() {
    undoStack.value = [];
    redoStack.value = [];
    actionLogs.value = [];
    console.log('%c[GraphHistory] Історію та логи очищено', `color: ${LOG_COLORS.GREY};`);
  }

  const canUndo = computed(() => undoStack.value.length > 0);
  const canRedo = computed(() => redoStack.value.length > 0);

  return {
    undoStack,
    redoStack,
    actionLogs,
    takeSnapshot,
    undo,
    redo,
    clearHistory,
    canUndo,
    canRedo
  };
}
