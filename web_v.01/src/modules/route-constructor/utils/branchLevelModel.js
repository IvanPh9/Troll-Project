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
function getSubBranchLocalSpan(sb, parentBr) {
  const pNodes = (parentBr?.nodes || []).filter(n => n && n.name !== 'Контрольна (альтернатива)');
  let startSec = 0;
  if (sb.parentNodeId) {
    const nIdx = pNodes.findIndex(n => String(n.id) === String(sb.parentNodeId));
    if (nIdx !== -1) startSec = nIdx + 1;
  }
  let endSec = pNodes.length + 1;
  if (sb.finished) {
    if (sb.targetType === 'node' && sb.targetNodeId) {
      const tIdx = pNodes.findIndex(n => String(n.id) === String(sb.targetNodeId));
      if (tIdx !== -1) endSec = tIdx + 1;
    } else if (sb.targetType === 'current') {
      endSec = startSec + 0.5;
    } else if (sb.targetType === 'bottom_arc' || sb.targetType === 'main_node') {
      endSec = pNodes.length + 2;
    }
  }
  return [startSec, Math.max(startSec + 0.5, endSec)];
}

function doSubSpansOverlap(spanA, spanB) {
  // Half-open [start, end): a sub-branch ending at bN2 sits strictly above bN2,
  // while one starting at bN2 sits strictly below bN2 — they do not collide.
  return Math.max(spanA[0], spanB[0]) < Math.min(spanA[1], spanB[1]);
}

export function calculateBranchLevels(branches = [], segments = [], nodes = []) {
  const levels = {};
  if (!branches || branches.length === 0) return levels;

  const rightBranches = branches.filter(b => b.side !== 'left' && !b.parentBranchId);
  const leftBranches = branches.filter(b => b.side === 'left' && !b.parentBranchId);

  function assignSubtreeLevels(parentBr, parentLevel, visited = new Set()) {
    if (visited.has(String(parentBr.id))) return parentLevel;
    visited.add(String(parentBr.id));

    const children = branches.filter(b => b && String(b.parentBranchId) === String(parentBr.id));
    if (children.length === 0) return parentLevel;

    const childItems = children.map(sb => ({
      branch: sb,
      span: getSubBranchLocalSpan(sb, parentBr),
      isOuterEnd: sb.targetType === 'parent_end' || sb.targetType === 'bottom_arc' || sb.targetType === 'main_node'
    }));

    childItems.sort((a, b) => {
      if (a.isOuterEnd && !b.isOuterEnd) return 1;
      if (!a.isOuterEnd && b.isOuterEnd) return -1;
      const lenA = a.span[1] - a.span[0];
      const lenB = b.span[1] - b.span[0];
      if (lenA !== lenB) return lenA - lenB;
      return a.span[0] - b.span[0];
    });

    const placedSiblings = [];
    let maxSubtreeLvl = parentLevel;

    for (const ci of childItems) {
      let minLvl = parentLevel + 1;
      const overlapping = placedSiblings.filter(prev => doSubSpansOverlap(ci.span, prev.span));
      for (const prev of overlapping) {
        if (prev.subtreeMaxLevel >= minLvl) {
          minLvl = prev.subtreeMaxLevel + 1;
        }
      }
      levels[ci.branch.id] = minLvl;
      const subMax = assignSubtreeLevels(ci.branch, minLvl, visited);
      ci.subtreeMaxLevel = subMax;
      placedSiblings.push(ci);
      if (subMax > maxSubtreeLvl) maxSubtreeLvl = subMax;
    }

    return maxSubtreeLvl;
  }

  function assignLevelsForSide(sideBranches) {
    if (sideBranches.length === 0) return;

    const withSpans = sideBranches.map(b => ({
      branch: b,
      span: getBranchSpan(b, segments),
      isBottomArc: b.targetType === 'bottom_arc',
      subtreeMaxLevel: 1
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

      const overlapping = assigned.filter(prev => doSpansOverlap(span, prev.span));
      const usedLevels = new Set();
      overlapping.forEach(prev => {
        const startL = levels[prev.branch.id] || 1;
        const endL = prev.subtreeMaxLevel || startL;
        for (let l = startL; l <= endL; l++) usedLevels.add(l);
      });

      let minLevel = 1;
      for (const prev of overlapping) {
        const prevSpan = prev.span;
        const isStrictlyContained = (prevSpan[0] >= span[0] && prevSpan[1] <= span[1] && (prevSpan[0] > span[0] || prevSpan[1] < span[1]));
        if (isStrictlyContained || (item.isBottomArc && !prev.isBottomArc)) {
          const prevMax = prev.subtreeMaxLevel || levels[prev.branch.id] || 1;
          if (prevMax >= minLevel) {
            minLevel = prevMax + 1;
          }
        }
      }

      let chosenLevel = minLevel;
      while (usedLevels.has(chosenLevel)) {
        chosenLevel++;
      }

      levels[b.id] = chosenLevel;
      item.subtreeMaxLevel = assignSubtreeLevels(b, chosenLevel, new Set());
      assigned.push(item);
    }
  }

  assignLevelsForSide(rightBranches);
  assignLevelsForSide(leftBranches);

  return levels;
}

export function doesBranchBypassMainContent(br, allSegments = []) {
  if (!br || !br.finished || !allSegments || allSegments.length === 0) {
    return false;
  }

  const startSegIdx = br.segIdx ?? 0;
  const targetSegIdx = getBranchTargetSegIdx(br, allSegments);

  // If the branch spans across different segments, there is at least one
  // intermediate control node inside the bypassed main rail section.
  // Note: a bottom_arc branch on the LAST segment (targetSegIdx === startSegIdx)
  // has no intermediate control node inside, so it only needs extra width if stops exist.
  if (targetSegIdx !== startSegIdx) {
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

  function computeSubtreeDx(parentBr, parentDx, visited = new Set()) {
    if (visited.has(String(parentBr.id))) {
      return { maxDx: parentDx, outermostBranch: parentBr };
    }
    visited.add(String(parentBr.id));

    const children = branches.filter(b => b && String(b.parentBranchId) === String(parentBr.id));
    if (children.length === 0) {
      return { maxDx: parentDx, outermostBranch: parentBr };
    }

    const childItems = children.map(sb => ({
      branch: sb,
      span: getSubBranchLocalSpan(sb, parentBr),
      level: resolvedLevels[sb.id] || ((resolvedLevels[parentBr.id] || 1) + 1),
      isOuterEnd: sb.targetType === 'parent_end' || sb.targetType === 'bottom_arc' || sb.targetType === 'main_node'
    }));

    childItems.sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      if (a.isOuterEnd && !b.isOuterEnd) return 1;
      if (!a.isOuterEnd && b.isOuterEnd) return -1;
      return (a.span[1] - a.span[0]) - (b.span[1] - b.span[0]);
    });

    const placedSiblings = [];
    let subtreeMaxDx = parentDx;
    let subtreeOutermost = parentBr;
    const baseParentStep = branchHasOwnContent(parentBr) ? 224 : 128;

    for (const ci of childItems) {
      let dx = parentDx + baseParentStep;
      const overlapping = placedSiblings.filter(prev => doSubSpansOverlap(ci.span, prev.span));
      for (const prev of overlapping) {
        const prevStep = branchHasOwnContent(prev.outermostBranch) ? 224 : 128;
        dx = Math.max(dx, prev.maxDx + prevStep);
      }
      while (overlapping.some(prev => Math.abs((dxMap[prev.branch.id] ?? 0) - dx) < 96)) {
        dx += 128;
      }

      dxMap[ci.branch.id] = dx;
      const subRes = computeSubtreeDx(ci.branch, dx, visited);
      ci.maxDx = subRes.maxDx;
      ci.outermostBranch = subRes.outermostBranch;
      placedSiblings.push(ci);

      if (subRes.maxDx > subtreeMaxDx) {
        subtreeMaxDx = subRes.maxDx;
        subtreeOutermost = subRes.outermostBranch;
      }
    }

    return { maxDx: subtreeMaxDx, outermostBranch: subtreeOutermost };
  }

  function computeSideDx(sideBranches) {
    if (sideBranches.length === 0) return;

    const items = sideBranches.map(b => ({
      branch: b,
      span: getBranchSpan(b, segments),
      level: resolvedLevels[b.id] || 1,
      isBottomArc: b.targetType === 'bottom_arc',
      maxSubtreeDx: 0,
      outermostBranch: b
    }));

    // Process inner levels first so outer branches base their offset on actual inner subtree dx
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
      let dx = hasMainContentInside ? 224 : 128;

      const overlapping = placed.filter(prev => doSpansOverlap(item.span, prev.span));
      for (const prev of overlapping) {
        const prevMaxDx = prev.maxSubtreeDx ?? dxMap[prev.branch.id] ?? 128;
        const step = branchHasOwnContent(prev.outermostBranch || prev.branch) ? 224 : 128;
        if (item.level > prev.level || (item.isBottomArc && !prev.isBottomArc)) {
          dx = Math.max(dx, prevMaxDx + step);
        }
      }

      // Guard against two overlapping branches landing on the exact same dx
      while (overlapping.some(prev => Math.abs((dxMap[prev.branch.id] ?? 0) - dx) < 96)) {
        dx += 128;
      }

      dxMap[b.id] = dx;
      const subRes = computeSubtreeDx(b, dx, new Set());
      item.maxSubtreeDx = subRes.maxDx;
      item.outermostBranch = subRes.outermostBranch;
      placed.push(item);
    }
  }

  computeSideDx(rightBranches);
  computeSideDx(leftBranches);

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
  if (!br) return 128;
  const level = (typeof levelsOrLevel === 'number') 
    ? levelsOrLevel 
    : (levelsOrLevel && br.id && levelsOrLevel[br.id] ? levelsOrLevel[br.id] : 1);

  const numericLevel = Number(level) || 1;
  const hasMainContentInside = doesBranchBypassMainContent(br, allSegments);
  const baseDx = hasMainContentInside ? 224 : 128;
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

export function getMaxBranchDx(branches = [], dxMap = {}) {
  let maxRightDx = 0;
  let maxLeftDx = 0;
  for (const b of branches) {
    const dx = dxMap[b.id] || 0;
    if (b.side === 'left') {
      if (dx > maxLeftDx) maxLeftDx = dx;
    } else {
      if (dx > maxRightDx) maxRightDx = dx;
    }
  }
  return { maxRightDx, maxLeftDx };
}
