/**
 * branchLevelModel.js
 * 
 * Computes topological nesting levels and lateral DX offsets for alternative branches.
 * 
 * Levels:
 * - Level 1: Closest to main rail (baseDx: 128px or 224px when bypassing stops/nodes)
 * - Level 2: Outer layer (384px = 224 + 160)
 * - Level K: Outer layer (224 + (K - 1) * 160)
 */

export function getBranchTargetSegIdx(b, allSegments) {
  if (!b || !allSegments || allSegments.length === 0) return b?.segIdx ?? 0;
  
  if (b.targetStopId) {
    const sIdx = allSegments.findIndex(s => s.stops && s.stops.some(st => String(st.id) === String(b.targetStopId)));
    if (sIdx !== -1) return sIdx;
  }
  
  if (b.targetNodeId && b.targetType !== 'bottom_arc') {
    const sIdx = allSegments.findIndex(s => String(s.nextNodeId) === String(b.targetNodeId));
    if (sIdx !== -1) return sIdx;
  }

  if (b.targetType === 'bottom_arc') {
    // For right side, bottom arc is at the end of the right rail
    const rightSegs = allSegments.filter(s => s.side === 'right' || (!s.side && allSegments.indexOf(s) < Math.ceil(allSegments.length / 2)));
    if (b.side !== 'left') {
      const lastRightSeg = rightSegs[rightSegs.length - 1];
      const idx = lastRightSeg ? allSegments.indexOf(lastRightSeg) : allSegments.length - 1;
      return idx !== -1 ? idx : (b.segIdx ?? 0);
    } else {
      // For left side, bottom arc is at the first segment of the left rail
      const leftSegs = allSegments.filter(s => s.side === 'left' || (!s.side && allSegments.indexOf(s) >= Math.ceil(allSegments.length / 2)));
      const firstLeftSeg = leftSegs[0];
      const idx = firstLeftSeg ? allSegments.indexOf(firstLeftSeg) : 0;
      return idx !== -1 ? idx : (b.segIdx ?? 0);
    }
  }

  if (b.segIdx !== undefined && allSegments[b.segIdx]) {
    return b.segIdx;
  }

  return b.segIdx ?? 0;
}

export function getBranchSpan(b, allSegments) {
  if (!b || !allSegments || allSegments.length === 0) return [0, 0];
  const sIdx = b.segIdx ?? 0;
  const startSeg = allSegments[sIdx];
  const startStops = startSeg?.stops || [];
  let splitSlot = 0;
  if (b.startAfterStopId && startStops.length > 0) {
    const spIdx = startStops.findIndex(st => String(st.id) === String(b.startAfterStopId));
    if (spIdx !== -1) splitSlot = spIdx + 1;
  }

  const targetIdx = b.finished ? getBranchTargetSegIdx(b, allSegments) : sIdx;
  const targetSeg = allSegments[targetIdx];
  const targetStops = targetSeg?.stops || [];
  let mergeSlot = targetStops.length + 1;
  if (b.finished && b.targetStopId && targetStops.length > 0) {
    const mIdx = targetStops.findIndex(st => String(st.id) === String(b.targetStopId));
    if (mIdx !== -1) mergeSlot = mIdx;
  } else if (b.finished && b.targetType === 'bottom_arc') {
    mergeSlot = targetStops.length + 2;
  }

  if (b.side === 'left') {
    const startPos = sIdx + 1 - (splitSlot / 1000);
    const endPos = (b.finished && b.targetType === 'bottom_arc')
      ? targetIdx
      : (targetIdx + 1 - Math.min(0.998, mergeSlot / 1000));
    return [Math.min(startPos, endPos), Math.max(startPos, endPos)];
  } else {
    const startPos = sIdx + (splitSlot / 1000);
    const endPos = (b.finished && b.targetType === 'bottom_arc')
      ? (targetIdx + 0.999)
      : (targetIdx + Math.min(0.998, mergeSlot / 1000));
    return [Math.min(startPos, endPos), Math.max(startPos, endPos)];
  }
}

export function doSpansOverlap(spanA, spanB) {
  return Math.max(spanA[0], spanB[0]) <= Math.min(spanA[1], spanB[1]);
}

/**
 * Calculates topological levels (1, 2, 3...) for all branches on the route.
 * 
 * @param {Array} branches - Array of branch objects
 * @param {Array} segments - Array of main route segments
 * @param {Array} nodes - Array of main route nodes
 * @returns {Object} Map of branchId -> level (integer >= 1)
 */
export function calculateBranchLevels(branches = [], segments = [], nodes = []) {
  const levels = {};
  if (!branches || branches.length === 0) return levels;

  // Separate by side (Right vs Left)
  const rightBranches = branches.filter(b => b.side !== 'left' && !b.parentBranchId);
  const leftBranches = branches.filter(b => b.side === 'left' && !b.parentBranchId);
  const subBranches = branches.filter(b => !!b.parentBranchId);

  function assignLevelsForSide(sideBranches) {
    if (sideBranches.length === 0) return;

    // Calculate span for each branch
    const withSpans = sideBranches.map(b => ({
      branch: b,
      span: getBranchSpan(b, segments),
      isBottomArc: b.targetType === 'bottom_arc'
    }));

    // Sort: shorter/inner spans first, bottom_arc last
    withSpans.sort((a, b) => {
      if (a.isBottomArc && !b.isBottomArc) return 1;
      if (!a.isBottomArc && b.isBottomArc) return -1;
      const lenA = a.span[1] - a.span[0];
      const lenB = b.span[1] - b.span[0];
      if (lenA !== lenB) return lenA - lenB;
      return a.span[0] - b.span[0];
    });

    const assigned = [];

    for (const item of withSpans) {
      const b = item.branch;
      const span = item.span;

      // Find all previously assigned branches that overlap with this branch
      const overlapping = assigned.filter(prev => doSpansOverlap(span, prev.span));
      const usedLevels = new Set(overlapping.map(prev => levels[prev.branch.id]));

      // Determine minimum level: must be higher than any strictly contained inner branch
      let minLevel = 1;
      for (const prev of overlapping) {
        const prevSpan = prev.span;
        const isStrictlyContained = (prevSpan[0] >= span[0] && prevSpan[1] <= span[1] && (prevSpan[0] > span[0] || prevSpan[1] < span[1]));
        if (isStrictlyContained || (item.isBottomArc && !prev.isBottomArc)) {
          const prevLvl = levels[prev.branch.id] || 1;
          if (prevLvl >= minLevel) {
            minLevel = prevLvl + 1;
          }
        }
      }

      let chosenLevel = minLevel;
      while (usedLevels.has(chosenLevel)) {
        chosenLevel++;
      }

      levels[b.id] = chosenLevel;
      assigned.push(item);
    }
  }

  assignLevelsForSide(rightBranches);
  assignLevelsForSide(leftBranches);

  // Sub-branches (hierarchical child branches)
  for (const sb of subBranches) {
    const parentLvl = levels[sb.parentBranchId] || 1;
    levels[sb.id] = parentLvl + 1;
  }

  return levels;
}

export function doesBranchBypassMainContent(br, allSegments = []) {
  if (!br || !br.finished || !allSegments || allSegments.length === 0) {
    return false;
  }

  const startSegIdx = br.segIdx ?? 0;
  const targetSegIdx = getBranchTargetSegIdx(br, allSegments);

  // If the branch spans across different segments (or to bottom_arc),
  // there is at least one control node inside the bypassed main rail section.
  if (targetSegIdx !== startSegIdx || br.targetType === 'bottom_arc') {
    return true;
  }

  // Same segment: check if there are any stops on the main rail inside the loop (between split and merge).
  const seg = allSegments[startSegIdx];
  const stops = seg?.stops || [];
  if (stops.length === 0) {
    return false;
  }

  let splitSlot = 0;
  if (br.startAfterStopId) {
    const spIdx = stops.findIndex(st => String(st.id) === String(br.startAfterStopId));
    if (spIdx !== -1) splitSlot = spIdx + 1;
  }

  if (br.targetStopId) {
    const mergeStopIdx = stops.findIndex(st => String(st.id) === String(br.targetStopId));
    if (mergeStopIdx !== -1) {
      return (mergeStopIdx - splitSlot) > 0;
    }
  }

  // If merging into the segment's end control node (or no targetStopId while stops exist on the segment),
  // all stops after splitSlot are inside the loop.
  return (stops.length - splitSlot) > 0;
}

export function branchHasOwnContent(br) {
  if (!br) return false;
  const hasNodes = (br.nodes || []).some(n => n && n.name !== 'Контрольна (альтернатива)');
  if (hasNodes) return true;
  const hasStops = (br.sections || []).some(sec => sec?.stops && sec.stops.length > 0);
  if (hasStops) return true;
  return (br.stops || []).length > 0;
}

/**
 * Computes compact, content-aware lateral DX offsets for all branches.
 * Empty inner branches (no stops/nodes) only require 144px clearance instead of 224px,
 * eliminating huge empty horizontal gaps while preventing label collisions when content exists.
 */
export function calculateBranchDxMap(branches = [], segments = [], nodes = [], levels = null) {
  const dxMap = {};
  if (!branches || branches.length === 0) return dxMap;

  const resolvedLevels = levels || calculateBranchLevels(branches, segments, nodes);
  const rightBranches = branches.filter(b => b.side !== 'left' && !b.parentBranchId);
  const leftBranches = branches.filter(b => b.side === 'left' && !b.parentBranchId);
  const subBranches = branches.filter(b => !!b.parentBranchId);

  function computeSideDx(sideBranches) {
    if (sideBranches.length === 0) return;

    const items = sideBranches.map(b => ({
      branch: b,
      span: getBranchSpan(b, segments),
      level: resolvedLevels[b.id] || 1,
      isBottomArc: b.targetType === 'bottom_arc'
    }));

    // Process inner levels first so outer branches base their offset on actual inner dx
    items.sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      if (a.isBottomArc && !b.isBottomArc) return 1;
      if (!a.isBottomArc && b.isBottomArc) return -1;
      return (a.span[1] - a.span[0]) - (b.span[1] - b.span[0]);
    });

    const placed = [];

    for (const item of items) {
      const b = item.branch;
      const hasMainContentInside = doesBranchBypassMainContent(b, segments);
      let dx = hasMainContentInside ? 224 : 112;

      const overlapping = placed.filter(prev => doSpansOverlap(item.span, prev.span));
      for (const prev of overlapping) {
        const prevDx = dxMap[prev.branch.id] ?? 112;
        const step = branchHasOwnContent(prev.branch) ? 224 : 144;
        if (item.level > prev.level || (item.isBottomArc && !prev.isBottomArc)) {
          dx = Math.max(dx, prevDx + step);
        }
      }

      // Guard against two overlapping branches landing on the exact same dx
      while (overlapping.some(prev => Math.abs((dxMap[prev.branch.id] ?? 0) - dx) < 96)) {
        dx += 112;
      }

      dxMap[b.id] = dx;
      placed.push(item);
    }
  }

  computeSideDx(rightBranches);
  computeSideDx(leftBranches);

  for (const sb of subBranches) {
    const parentDx = dxMap[sb.parentBranchId] ?? 224;
    const parentBr = branches.find(b => b.id === sb.parentBranchId);
    const step = branchHasOwnContent(parentBr) ? 224 : 144;
    dxMap[sb.id] = parentDx + step;
  }

  return dxMap;
}

/**
 * Computes the lateral DX offset for a branch given its assigned level.
 * 
 * @param {Object} br - Branch object
 * @param {Object|number} levelsOrLevel - Level number or levels map
 * @param {Array} allSegments - Segments array
 * @returns {number} Lateral offset in pixels
 */
export function getBranchDxForLevel(br, levelsOrLevel = 1, allSegments = []) {
  if (!br) return 112;
  const level = (typeof levelsOrLevel === 'number') 
    ? levelsOrLevel 
    : (levelsOrLevel && br.id && levelsOrLevel[br.id] ? levelsOrLevel[br.id] : 1);

  const numericLevel = Number(level) || 1;
  const hasMainContentInside = doesBranchBypassMainContent(br, allSegments);
  const baseDx = hasMainContentInside ? 224 : 112;
  return baseDx + Math.round((numericLevel - 1) * 160);
}

export function getMaxBranchLevel(branches = [], levels = {}) {
  let maxRight = 1;
  let maxLeft = 1;
  for (const b of branches) {
    const lvl = levels[b.id] || 1;
    if (b.side === 'left') {
      if (lvl > maxLeft) maxLeft = lvl;
    } else {
      if (lvl > maxRight) maxRight = lvl;
    }
  }
  return { maxRight, maxLeft, maxOverall: Math.max(maxRight, maxLeft) };
}
