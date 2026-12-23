/**
 * branchLevelModel.js
 * 
 * Computes topological nesting levels and lateral DX offsets for alternative branches.
 * 
 * Levels:
 * - Level 1: Closest to main rail (baseDx: 128px when empty, 224px+ when bypassing/displaying stops or nodes)
 * - Level 2: Outer layer
 * - Level K: Outer layer
 */

export function splitStopName(name, maxLength = 20) {
  if (!name || typeof name !== 'string') return [name || ''];
  const trimmed = name.trim();
  if (trimmed.length <= maxLength) return [trimmed];

  const words = trimmed.split(/\s+/);
  if (words.length <= 1) return [trimmed];

  let bestIdx = 1;
  let minScore = Infinity;

  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const overPenalty = l1.length > maxLength ? (l1.length - maxLength) * 3 : 0;
    const balanceDiff = Math.abs(l1.length - l2.length);
    const score = overPenalty + balanceDiff;

    if (score < minScore) {
      minScore = score;
      bestIdx = i;
    }
  }

  const line1 = words.slice(0, bestIdx).join(' ');
  const line2 = words.slice(bestIdx).join(' ');
  return [line1, line2];
}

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
      if (sb.targetStopId) {
        const pSections = parentBr?.sections || [];
        const tSec = pSections.findIndex(sec => (sec?.stops || []).some(st => String(st.id) === String(sb.targetStopId)));
        endSec = (tSec !== -1 ? Math.max(startSec, tSec) : startSec) + 0.5;
      } else {
        endSec = startSec + 0.5;
      }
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

function getBranchOwnStops(br) {
  if (!br) return [];
  const all = [];
  for (const sec of (br.sections || [])) {
    if (sec?.stops?.length) all.push(...sec.stops);
  }
  if (!(br.sections?.length) && br.stops?.length) {
    all.push(...br.stops);
  }
  return all;
}

function branchHasOwnStops(br) {
  return getBranchOwnStops(br).length > 0;
}

function getMaxInnerLabelExtent(stops = [], controlNodes = []) {
  let maxPx = 0;
  for (const st of stops) {
    const lines = splitStopName(st?.name || '');
    const maxLen = Math.max(...lines.map(l => l.length), 0);
    if (maxLen > 0) {
      maxPx = Math.max(maxPx, 18 + maxLen * 7.2);
    }
  }
  for (const node of controlNodes) {
    if (!node || !node.name || node.name === 'Контрольна (альтернатива)') continue;
    if (node.side === 'top' || node.side === 'bottom' || node.type === 'virtual') continue;
    const label = (node.type === 'end' || node.isTerminus) && node.terminusStop
      ? node.terminusStop
      : node.name;
    if (label) {
      maxPx = Math.max(maxPx, 18 + label.length * 7.8 + 50);
    }
  }
  return maxPx;
}

function snapClearanceStep(maxLabelPx, hasContent) {
  if (!hasContent) return 192;
  // Minimum 224px clears standard labels and [stop|+] pills;
  // widen on 32px grid when inner labels approach branch interval text (dx - 80).
  const minClear = maxLabelPx > 0 ? Math.max(224, maxLabelPx + 92) : 224;
  return Math.ceil(minClear / 32) * 32;
}

function isEndNodeSideControl(seg, allSegments, isLeft, nodeById) {
  if (!seg) return false;
  if (seg.nextNodeId && nodeById.has(String(seg.nextNodeId))) {
    const n = nodeById.get(String(seg.nextNodeId));
    return Boolean(n && (n.side === 'right' || n.side === 'left') && n.type !== 'virtual');
  }
  const sideSegs = allSegments.filter(s => isLeft ? s.side === 'left' : (!s.side || s.side === 'right'));
  const idx = sideSegs.indexOf(seg);
  if (idx === -1) return false;
  return isLeft ? (idx > 0) : (idx < sideSegs.length - 1);
}

export function getBypassedMainContent(br, allSegments = [], allNodes = []) {
  if (!br || !allSegments || allSegments.length === 0) {
    return { bypassesContent: false, stops: [], controlNodes: [] };
  }

  const startSegIdx = br.segIdx ?? 0;
  const startSeg = allSegments[startSegIdx];
  if (!startSeg) {
    return { bypassesContent: false, stops: [], controlNodes: [] };
  }

  const startStops = startSeg.stops || [];
  let splitSlot = 0;
  if (br.startAfterStopId && startStops.length > 0) {
    const spIdx = startStops.findIndex(st => String(st.id) === String(br.startAfterStopId));
    if (spIdx !== -1) splitSlot = spIdx + 1;
  }

  const nodeById = new Map((allNodes || []).filter(n => n && n.id != null).map(n => [String(n.id), n]));
  const stops = [];
  const controlNodes = [];

  if (!br.finished) {
    stops.push(...startStops.slice(splitSlot));
    const endNode = startSeg.nextNodeId ? nodeById.get(String(startSeg.nextNodeId)) : null;
    const hasSideEnd = isEndNodeSideControl(startSeg, allSegments, br.side === 'left', nodeById);
    if (endNode && hasSideEnd) {
      controlNodes.push(endNode);
    }
    return {
      bypassesContent: stops.length > 0 || hasSideEnd,
      stops,
      controlNodes
    };
  }

  const targetSegIdx = getBranchTargetSegIdx(br, allSegments);
  if (targetSegIdx === startSegIdx) {
    if (br.targetStopId) {
      const mergeStopIdx = startStops.findIndex(st => String(st.id) === String(br.targetStopId));
      if (mergeStopIdx !== -1) {
        if (mergeStopIdx > splitSlot) stops.push(...startStops.slice(splitSlot, mergeStopIdx));
        return { bypassesContent: stops.length > 0, stops, controlNodes };
      }
    }
    stops.push(...startStops.slice(splitSlot));
    return { bypassesContent: stops.length > 0, stops, controlNodes };
  }

  stops.push(...startStops.slice(splitSlot));
  const dir = targetSegIdx > startSegIdx ? 1 : -1;
  for (let k = startSegIdx; k !== targetSegIdx; k += dir) {
    const segK = allSegments[k];
    if (!segK) continue;
    if (k !== startSegIdx && segK.stops?.length) {
      stops.push(...segK.stops);
    }
    if (segK.nextNodeId) {
      const n = nodeById.get(String(segK.nextNodeId));
      if (n) controlNodes.push(n);
    }
  }

  const targetStops = allSegments[targetSegIdx]?.stops || [];
  if (br.targetStopId) {
    const mergeStopIdx = targetStops.findIndex(st => String(st.id) === String(br.targetStopId));
    stops.push(...(mergeStopIdx !== -1 ? targetStops.slice(0, mergeStopIdx) : targetStops));
  } else {
    stops.push(...targetStops);
  }

  return { bypassesContent: true, stops, controlNodes };
}

export function doesBranchBypassMainContent(br, allSegments = [], allNodes = []) {
  return getBypassedMainContent(br, allSegments, allNodes).bypassesContent;
}

export function branchHasOwnContent(br) {
  if (!br) return false;
  const hasNodes = (br.nodes || []).some(n => n && n.name !== 'Контрольна (альтернатива)');
  return hasNodes || branchHasOwnStops(br);
}

function getBranchOuterStep(br) {
  if (!branchHasOwnContent(br)) return 192;
  const maxLabelPx = Math.max(96, getMaxInnerLabelExtent(getBranchOwnStops(br), br.nodes || []));
  return snapClearanceStep(maxLabelPx, true);
}

/**
 * Returns only the parent stops and strictly intermediate parent control nodes
 * that sit vertically inside `sb`'s bypassed span (excluding split/merge junction nodes).
 */
export function getBypassedParentContent(sb, parentBr) {
  if (!sb || !parentBr) {
    return { bypassesContent: false, stops: [], controlNodes: [] };
  }

  const pNodes = (parentBr.nodes || []).filter(n => n && n.name !== 'Контрольна (альтернатива)');
  const pSections = parentBr.sections || [];

  let startSecIdx = 0;
  if (sb.parentNodeId) {
    const startNodeIdx = pNodes.findIndex(n => String(n.id) === String(sb.parentNodeId));
    if (startNodeIdx !== -1) startSecIdx = startNodeIdx + 1;
  }

  const stops = [];
  const controlNodes = [];

  if (!sb.finished) {
    const startSecStops = pSections[startSecIdx]?.stops || [];
    stops.push(...startSecStops);
    if (pNodes[startSecIdx]) {
      controlNodes.push(pNodes[startSecIdx]);
    }
    return {
      bypassesContent: stops.length > 0 || controlNodes.length > 0,
      stops,
      controlNodes
    };
  }

  if (sb.targetType === 'current') {
    let targetSecIdx = startSecIdx;
    if (sb.targetStopId) {
      const foundSec = pSections.findIndex(sec => (sec?.stops || []).some(st => String(st.id) === String(sb.targetStopId)));
      if (foundSec !== -1 && foundSec >= startSecIdx) targetSecIdx = foundSec;
    }
    for (let s = startSecIdx; s <= targetSecIdx; s++) {
      const secStops = pSections[s]?.stops || [];
      if (s === targetSecIdx && sb.targetStopId) {
        const mIdx = secStops.findIndex(st => String(st.id) === String(sb.targetStopId));
        stops.push(...(mIdx !== -1 ? secStops.slice(0, mIdx) : secStops));
      } else {
        stops.push(...secStops);
      }
    }
    for (let k = startSecIdx; k < targetSecIdx; k++) {
      if (pNodes[k]) controlNodes.push(pNodes[k]);
    }
    return {
      bypassesContent: stops.length > 0 || controlNodes.length > 0,
      stops,
      controlNodes
    };
  }

  if (sb.targetType === 'node' && sb.targetNodeId) {
    const targetNodeIdx = pNodes.findIndex(n => String(n.id) === String(sb.targetNodeId));
    if (targetNodeIdx !== -1 && targetNodeIdx >= startSecIdx) {
      for (let s = startSecIdx; s <= targetNodeIdx; s++) {
        const secStops = pSections[s]?.stops || [];
        if (s === targetNodeIdx && sb.targetStopId) {
          const mIdx = secStops.findIndex(st => String(st.id) === String(sb.targetStopId));
          stops.push(...(mIdx !== -1 ? secStops.slice(0, mIdx) : secStops));
        } else {
          stops.push(...secStops);
        }
      }
      for (let k = startSecIdx; k < targetNodeIdx; k++) {
        if (pNodes[k]) controlNodes.push(pNodes[k]);
      }
      return {
        bypassesContent: stops.length > 0 || controlNodes.length > 0,
        stops,
        controlNodes
      };
    }
  }

  for (let s = startSecIdx; s < pSections.length; s++) {
    if (pSections[s]?.stops?.length) {
      stops.push(...pSections[s].stops);
    }
  }
  for (let k = startSecIdx; k < pNodes.length; k++) {
    if (pNodes[k]) controlNodes.push(pNodes[k]);
  }
  return {
    bypassesContent: stops.length > 0 || controlNodes.length > 0,
    stops,
    controlNodes
  };
}

function getSubBranchStep(sb, parentBr) {
  const bypassed = getBypassedParentContent(sb, parentBr);
  const hasOwnStops = branchHasOwnStops(sb);
  if (!bypassed.bypassesContent && !hasOwnStops) return 192;
  const maxLabelPx = Math.max(
    hasOwnStops ? 96 : 0,
    getMaxInnerLabelExtent(bypassed.stops, bypassed.controlNodes)
  );
  return snapClearanceStep(maxLabelPx, true);
}

function getRootBranchBaseDx(br, allSegments = [], allNodes = []) {
  const bypassed = getBypassedMainContent(br, allSegments, allNodes);
  const hasOwnStops = branchHasOwnStops(br);
  if (!bypassed.bypassesContent && !hasOwnStops) return 192;
  const maxLabelPx = Math.max(
    hasOwnStops ? 96 : 0,
    getMaxInnerLabelExtent(bypassed.stops, bypassed.controlNodes)
  );
  return snapClearanceStep(maxLabelPx, true);
}

/**
 * Computes compact, content-aware lateral DX offsets for all branches.
 * Empty inner branches (no stops/nodes) only require 128px clearance instead of 224px+,
 * eliminating huge empty horizontal gaps while preventing label collisions when content exists.
 */
export function calculateBranchDxMap(branches = [], segments = [], nodes = [], levels = null) {
  const dxMap = {};
  if (!branches || branches.length === 0) return dxMap;

  const resolvedLevels = levels || calculateBranchLevels(branches, segments, nodes);
  const rightBranches = branches.filter(b => b.side !== 'left' && !b.parentBranchId);
  const leftBranches = branches.filter(b => b.side === 'left' && !b.parentBranchId);

  function computeSubtreeDx(parentBr, parentDx, visited = new Set()) {
    const parentOuterDx = parentDx + getBranchOuterStep(parentBr);
    if (visited.has(String(parentBr.id))) {
      return { maxDx: parentDx, maxOuterDx: parentOuterDx, outermostBranch: parentBr };
    }
    visited.add(String(parentBr.id));

    const children = branches.filter(b => b && String(b.parentBranchId) === String(parentBr.id));
    if (children.length === 0) {
      return { maxDx: parentDx, maxOuterDx: parentOuterDx, outermostBranch: parentBr };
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
    let subtreeMaxOuterDx = parentOuterDx;
    let subtreeOutermost = parentBr;

    for (const ci of childItems) {
      let dx = parentDx + getSubBranchStep(ci.branch, parentBr);
      const overlapping = placedSiblings.filter(prev => doSubSpansOverlap(ci.span, prev.span));
      for (const prev of overlapping) {
        const minSiblingDx = branchHasOwnStops(ci.branch)
          ? Math.max(prev.maxOuterDx, prev.maxDx + 224)
          : prev.maxOuterDx;
        dx = Math.max(dx, minSiblingDx);
      }
      while (overlapping.some(prev => Math.abs((dxMap[prev.branch.id] ?? 0) - dx) < 96)) {
        dx += 128;
      }

      dxMap[ci.branch.id] = dx;
      const subRes = computeSubtreeDx(ci.branch, dx, visited);
      ci.maxDx = subRes.maxDx;
      ci.maxOuterDx = subRes.maxOuterDx;
      ci.outermostBranch = subRes.outermostBranch;
      placedSiblings.push(ci);

      if (subRes.maxDx > subtreeMaxDx) {
        subtreeMaxDx = subRes.maxDx;
        subtreeOutermost = subRes.outermostBranch;
      }
      if (subRes.maxOuterDx > subtreeMaxOuterDx) {
        subtreeMaxOuterDx = subRes.maxOuterDx;
      }
    }

    return { maxDx: subtreeMaxDx, maxOuterDx: subtreeMaxOuterDx, outermostBranch: subtreeOutermost };
  }

  function computeSideDx(sideBranches) {
    if (sideBranches.length === 0) return;

    const items = sideBranches.map(b => ({
      branch: b,
      span: getBranchSpan(b, segments),
      level: resolvedLevels[b.id] || 1,
      isBottomArc: b.targetType === 'bottom_arc',
      maxSubtreeDx: 0,
      maxOuterDx: 0,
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
      let dx = getRootBranchBaseDx(b, segments, nodes);

      const overlapping = placed.filter(prev => doSpansOverlap(item.span, prev.span));
      for (const prev of overlapping) {
        if (item.level > prev.level || (item.isBottomArc && !prev.isBottomArc)) {
          dx = Math.max(dx, prev.maxOuterDx);
        }
      }

      // Guard against two overlapping branches landing on the exact same dx
      while (overlapping.some(prev => Math.abs((dxMap[prev.branch.id] ?? 0) - dx) < 96)) {
        dx += 128;
      }

      dxMap[b.id] = dx;
      const subRes = computeSubtreeDx(b, dx, new Set());
      item.maxSubtreeDx = subRes.maxDx;
      item.maxOuterDx = subRes.maxOuterDx;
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
 * @param {Array} allNodes - Nodes array
 * @returns {number} Lateral offset in pixels
 */
export function getBranchDxForLevel(br, levelsOrLevel = 1, allSegments = [], allNodes = []) {
  if (!br) return 192;
  const level = (typeof levelsOrLevel === 'number') 
    ? levelsOrLevel 
    : (levelsOrLevel && br.id && levelsOrLevel[br.id] ? levelsOrLevel[br.id] : 1);

  const numericLevel = Number(level) || 1;
  const baseDx = getRootBranchBaseDx(br, allSegments, allNodes);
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
