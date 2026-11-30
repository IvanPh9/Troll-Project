/**
 * routeGeometry.js
 * Mathematical model for the oval (stadium-shaped) transit route diagram.
 *
 * Coordinate system:
 *   - Center of oval at (0, 0)
 *   - Right rail at x = +RAIL_HALF   (forward direction, going DOWN)
 *   - Left  rail at x = -RAIL_HALF   (return direction, going UP)
 *   - First node (top terminus) at y = 0
 *   - Last  node (bottom terminus) at y = totalH
 *
 * Clockwise travel (screen coords, y↓):
 *   DOWN the right rail → around bottom cap (LEFT) → UP the left rail → around top cap (RIGHT)
 */

import { calculateBranchLevels, calculateBranchDxMap, getBranchDxForLevel, getMaxBranchLevel, getMaxBranchDx } from './branchLevelModel.js';

export const OVAL_DEFAULTS = {
  RAIL_HALF : 96,   // half-width between rail centers (3 * 32px grid)
  RAIL_W    :  9,   // stroke-width of rails and caps
  CAP_R     : 96,   // radius of semicircle caps (matches RAIL_HALF)
  SEG_BASE  : 64,   // minimum height of a segment
  STOP_H    :  32,  // additional height per stop
  END_R     :  15,  // radius of terminus node circle
  CTRL_R    :  10,  // radius of control node circle
};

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

export function isStopMultiline(stopOrName) {
  const name = typeof stopOrName === 'string' ? stopOrName : (stopOrName?.name || '');
  return splitStopName(name).length > 1;
}

export function getStopHeight(stopOrName) {
  return isStopMultiline(stopOrName) ? 64 : 32;
}

export class OvalLayout {
  constructor(nodes, segments, branches = [], opts = {}) {
    this.nodes = nodes || [];
    this.segments = segments || [];
    this.branches = branches || [];
    this.isBranchMode = opts.isBranchMode || false;
    Object.assign(this, OVAL_DEFAULTS, opts);

    // Calculate branch nesting levels (Level 1..N) and compact content-aware lateral offsets
    this._branchLevels = calculateBranchLevels(this.branches, this.segments, this.nodes);
    this._branchDxMap = calculateBranchDxMap(this.branches, this.segments, this.nodes, this._branchLevels);
    this._branchInternalCache = new Map();

    // Pre-compute once at construction time for O(1) property access
    this._rightNodes = this.nodes.filter(n => !n.side || n.side === 'right');
    this._leftNodes = this.nodes.filter(n => n.side === 'left');
    this._rightSegments = this.segments.filter(s => s.side === 'right' || (!s.side && this.segments.indexOf(s) < Math.ceil(this.segments.length / 2)));
    this._leftSegments = this.segments.filter(s => s.side === 'left' || (!s.side && this.segments.indexOf(s) >= Math.ceil(this.segments.length / 2)));

    const isEditable = (this.editable !== false && !this.isBranchMode);

    // Calculate initial right node Ys
    this._rightNodeY = this._computeRightYs(this._rightSegments);
    const hasRightBottomArc = this.branches.some(b => b && b.side !== 'left' && b.finished && b.targetType === 'bottom_arc');
    let botPadding = isEditable ? 160 : (hasRightBottomArc ? 32 : 0);
    let rightMergeY = this._rightNodeY[this._rightNodeY.length - 1] + botPadding;

    // Right finished bottom_arc branches merge near botY (not rightNodeY[last]),
    // so ensure rightMergeY directly accommodates them instead of inflating rightNodeY + botPadding twice.
    for (let b of this.branches) {
      if (b.side === 'left' || !b.finished || b.targetType !== 'bottom_arc') continue;
      const neededMergeY = this.getBranchStartY(b, true) + this.getBranchRequiredHeight(b);
      if (neededMergeY > rightMergeY) rightMergeY = neededMergeY;
    }
    // Reserve 64px below the right bottom_arc merge for the shared post-merge add pill when editable
    let botY = (hasRightBottomArc && isEditable) ? (rightMergeY + 64) : rightMergeY;
    
    // Calculate left node Ys based on current botY
    this._leftNodeY = this._computeLeftYs(this._leftSegments, botY);
    
    // If the top left node gets too close to topY (or left bottom_arc merge anchor), the left rail needs more space.
    const hasLeftBottomArc = this.branches.some(b => b && b.side === 'left' && b.finished && b.targetType === 'bottom_arc');
    const leftMergeAnchorY = (hasLeftBottomArc && isEditable) ? (this.topY + 64) : this.topY;
    let topPadding = isEditable ? 160 : (hasLeftBottomArc ? 32 : 0);
    if (this._leftNodeY[0] < leftMergeAnchorY + topPadding) {
      const deficit = (leftMergeAnchorY + topPadding) - this._leftNodeY[0];
      botY += deficit;
      this._leftNodeY = this._computeLeftYs(this._leftSegments, botY);
    }

    // Left finished bottom_arc branches travel up and merge at leftMergeAnchorY,
    // so ensure startY - leftMergeAnchorY directly accommodates them without double-counting topPadding.
    let leftArcDeficit = 0;
    for (let b of this.branches) {
      if (b.side !== 'left' || !b.finished || b.targetType !== 'bottom_arc') continue;
      const startY = this.getBranchStartY(b, false);
      const neededStartY = leftMergeAnchorY + this.getBranchRequiredHeight(b);
      if (neededStartY > startY) {
        leftArcDeficit = Math.max(leftArcDeficit, neededStartY - startY);
      }
    }
    if (leftArcDeficit > 0) {
      botY += leftArcDeficit;
      this._leftNodeY = this._computeLeftYs(this._leftSegments, botY);
    }
    
    this._botY = botY;
  }

  get rightX() { return  this.RAIL_HALF; }
  get leftX()  { return -this.RAIL_HALF; }

  // Cached getters for O(1) property access
  get rightNodes()    { return this._rightNodes; }
  get leftNodes()     { return this._leftNodes; }
  get rightSegments() { return this._rightSegments; }
  get leftSegments()  { return this._leftSegments; }
  get branchLevels()  { return this._branchLevels; }

  getBranchLevel(b) { return this._branchLevels[b?.id] || 1; }
  getBranchDx(b) {
    if (b && b.id && this._branchDxMap && this._branchDxMap[b.id] !== undefined) {
      return this._branchDxMap[b.id];
    }
    return getBranchDxForLevel(b, this._branchLevels, this.segments);
  }

  getBranchPreSplitOffset(br, isRight = true) {
    if (!br || br.parentBranchId) return 0;
    const parentSeg = this.segments[br.segIdx];
    if (!parentSeg) return 0;
    const globalSegIdx = this.segments.findIndex(s => String(s.id) === String(parentSeg.id));
    const sideSegments = isRight ? this._rightSegments : this._leftSegments;
    const sideSegIdx = sideSegments ? sideSegments.findIndex(s => String(s.id) === String(parentSeg.id)) : -1;
    if (sideSegIdx === -1) return 0;

    const stops = parentSeg.stops || [];
    const isTerminusStartSeg = isRight
      ? (sideSegIdx === 0)
      : (sideSegIdx === sideSegments.length - 1);
    const isEditable = (this.editable !== false && !this.isBranchMode);

    const segStartBrs = (this.branches || []).filter(b => b && !b.parentBranchId && b.segIdx === globalSegIdx);
    const splitSlots = new Set();
    for (const sb of segStartBrs) {
      let s = 0;
      if (sb.startAfterStopId && stops.length > 0) {
        const idx = stops.findIndex(st => String(st.id) === String(sb.startAfterStopId));
        if (idx !== -1) s = idx + 1;
      }
      splitSlots.add(s);
    }

    let mySplitSlot = 0;
    if (br.startAfterStopId && stops.length > 0) {
      const idx = stops.findIndex(st => String(st.id) === String(br.startAfterStopId));
      if (idx !== -1) mySplitSlot = idx + 1;
    }

    let y = 32;
    for (let slot = 0; slot <= mySplitSlot; slot++) {
      if (splitSlots.has(slot)) {
        if (slot === 0 && !isTerminusStartSeg) {
          if (slot === mySplitSlot) return 0;
          y = 64;
        } else {
          if (isEditable) y += 32;
          const brStartOffset = (slot === 0 && !isEditable) ? 0 : y;
          if (slot === mySplitSlot) return brStartOffset;
          y = brStartOffset + 64;
        }
      }
      if (slot < mySplitSlot && slot < stops.length) {
        y += getStopHeight(stops[slot]);
      }
    }
    return y;
  }

  getBranchStartY(br, isRight = true) {
    if (!br) return 0;
    if (br.parentBranchId) {
      const parentBr = this.branches.find(b => b && String(b.id) === String(br.parentBranchId));
      if (parentBr) {
        const parentStartY = this.getBranchStartY(parentBr, isRight);
        const parentLayout = this.getBranchInternalLayout(parentBr, isRight);
        const relStart = parentLayout.childStartRelY.get(String(br.id)) ?? 0;
        return isRight ? (parentStartY + relStart) : (parentStartY - relStart);
      }
    }
    const parentSeg = this.segments[br.segIdx];
    const sideSegments = isRight ? this._rightSegments : this._leftSegments;
    const sideSegIdx = parentSeg && sideSegments
      ? sideSegments.findIndex(s => String(s.id) === String(parentSeg.id))
      : (br.segIdx ?? 0);
    const baseY = isRight
      ? ((sideSegIdx !== -1 && this._rightNodeY?.[sideSegIdx] !== undefined) ? this._rightNodeY[sideSegIdx] : 0)
      : ((sideSegIdx !== -1 && this._leftNodeY?.[sideSegIdx + 1] !== undefined) ? this._leftNodeY[sideSegIdx + 1] : 0);
    const preOffset = this.getBranchPreSplitOffset(br, isRight);
    return isRight ? (baseY + preOffset) : (baseY - preOffset);
  }

  getBranchStartX(br, isRight = true) {
    if (!br) return isRight ? this.rightX : this.leftX;
    if (br.parentBranchId) {
      const parentBr = this.branches.find(b => b && String(b.id) === String(br.parentBranchId));
      if (parentBr) return this.getBranchX(parentBr, isRight);
    }
    return isRight ? this.rightX : this.leftX;
  }

  getBranchX(br, isRight = true) {
    const dx = this.getBranchDx(br);
    return isRight ? (this.rightX + dx) : (this.leftX - dx);
  }

  getBranchMergeX(br, isRight = true) {
    if (!br || !br.parentBranchId || br.targetType === 'main_node' || br.targetType === 'bottom_arc') {
      return isRight ? this.rightX : this.leftX;
    }
    const parentBr = this.branches.find(b => b && String(b.id) === String(br.parentBranchId));
    return parentBr ? this.getBranchX(parentBr, isRight) : (isRight ? this.rightX : this.leftX);
  }

  getMaxBranchDx() {
    return getMaxBranchDx(this.branches, this._branchDxMap);
  }

  getBottomArcMergeY(isRight = true) {
    const isEditable = (this.editable !== false && !this.isBranchMode);
    if (isRight) {
      const hasRight = this.branches.some(b => b && b.side !== 'left' && b.finished && b.targetType === 'bottom_arc');
      return (hasRight && isEditable) ? (this._botY - 64) : this._botY;
    } else {
      const hasLeft = this.branches.some(b => b && b.side === 'left' && b.finished && b.targetType === 'bottom_arc');
      return (hasLeft && isEditable) ? (this.topY + 64) : this.topY;
    }
  }

  getBranchInternalLayout(br, isRight = true, visited = new Set()) {
    const fallback = {
      validNodes: [],
      nodeRelYs: [],
      stopRelYs: [[]],
      pillRelYs: [64],
      endpointRelY: 64,
      childStartRelY: new Map(),
      subMergesRelY: new Map(),
      requiredHeight: 128
    };
    if (!br) return fallback;

    const cacheKey = `${br.id}_${isRight ? 'R' : 'L'}`;
    if (this._branchInternalCache && this._branchInternalCache.has(cacheKey)) {
      return this._branchInternalCache.get(cacheKey);
    }
    if (visited.has(String(br.id))) return fallback;
    visited.add(String(br.id));

    const isEditable = (this.editable !== false && !this.isBranchMode);
    const validNodes = (br.nodes || []).filter(n => n && n.name !== 'Контрольна (альтернатива)');
    const nodesLen = validNodes.length;
    const sections = br.sections || [];
    const childBranches = this.branches.filter(sb => sb && String(sb.parentBranchId) === String(br.id));
    const hasTopChild = childBranches.some(sb => !sb.parentNodeId);

    const childStartRelY = new Map();
    const subMergesRelY = new Map();
    childBranches.forEach(sb => {
      // Top-shoulder sub-branches extend straight horizontally along parent's top bar (flush: relStart = 0)
      if (!sb.parentNodeId) childStartRelY.set(String(sb.id), 0);
    });

    const nodeRelYs = [];
    const stopRelYs = [];
    const pillRelYs = [];

    let relY = 64;

    for (let si = 0; si <= nodesLen; si++) {
      if (si > 0) {
        const prevNode = validNodes[si - 1];
        const prevHasChild = childBranches.some(sb => sb.parentNodeId && String(sb.parentNodeId) === String(prevNode.id));
        if (prevHasChild || this.isBranchMode) {
          relY = Math.max(relY, nodeRelYs[si - 1] + 64);
        }
      }

      const secStops = sections[si]?.stops || [];
      const secStopRel = [];

      for (let stIdx = 0; stIdx < secStops.length; stIdx++) {
        const st = secStops[stIdx];
        const mergingHere = childBranches.filter(
          sb => sb.finished && sb.targetStopId && String(sb.targetStopId) === String(st.id)
        );
        for (const sb of mergingHere) {
          const sbStart = childStartRelY.get(String(sb.id)) ?? 0;
          const sbH = this.getBranchRequiredHeight(sb, visited);
          const mRel = Math.max(relY + 32, sbStart + sbH);
          subMergesRelY.set(String(sb.id), mRel);
          relY = mRel + 32;
        }

        const stH = getStopHeight(st);
        const extraH = (!isRight && stH > 32) ? (stH - 32) : 0;
        secStopRel.push(relY + extraH);
        relY += stH;
      }
      stopRelYs.push(secStopRel);

      pillRelYs.push(relY);
      if (isEditable) relY += 32;

      if (si < nodesLen) {
        const currNode = validNodes[si];
        // Accommodate any finished child sub-branch merging into currNode (or current section ending at currNode)
        const mergingAtNode = childBranches.filter(sb => {
          if (!sb.finished) return false;
          if (sb.targetType === 'node' && String(sb.targetNodeId) === String(currNode.id)) return true;
          if (sb.targetType === 'current' && !sb.targetStopId) {
            const sbSecIdx = sb.parentNodeId
              ? (validNodes.findIndex(n => String(n.id) === String(sb.parentNodeId)) + 1)
              : 0;
            return sbSecIdx === si;
          }
          return false;
        });
        if (mergingAtNode.length > 0) {
          // Reserve 32px clearance so incoming merge horizontal bar (at nodeRelY - 32) never overlaps the previous stop/pill
          relY += 32;
          for (const sb of mergingAtNode) {
            const sbStart = childStartRelY.get(String(sb.id)) ?? 0;
            const sbH = this.getBranchRequiredHeight(sb, visited);
            relY = Math.max(relY, sbStart + sbH);
          }
        }

        nodeRelYs.push(relY);
        childBranches.forEach(sb => {
          if (sb.parentNodeId && String(sb.parentNodeId) === String(currNode.id)) {
            childStartRelY.set(String(sb.id), relY);
          }
        });
        relY += 32;
      }
    }

    const endpointRelY = relY;
    // Always snap requiredHeight to whole 32px grid cells (min 128 = 4 cells -> 2 cells between top & bottom bars)
    let requiredHeight = Math.max(128, endpointRelY + 32);

    // Accommodate child sub-branches that stay inside this parent branch (parent_end, unfinished, or last-section current)
    // parent_end merges flush with parent's bottom horizontal bar (same mergeY, no extra +48 step needed)
    for (const sb of childBranches) {
      if (sb.targetType === 'main_node' || sb.targetType === 'bottom_arc') continue;
      if (sb.finished && sb.targetType === 'node' && sb.targetNodeId) continue;
      if (sb.finished && subMergesRelY.has(String(sb.id))) continue;
      const sbStart = childStartRelY.get(String(sb.id)) ?? 0;
      const sbH = this.getBranchRequiredHeight(sb, visited);
      requiredHeight = Math.max(requiredHeight, sbStart + sbH);
    }

    const result = {
      validNodes,
      nodeRelYs,
      stopRelYs,
      pillRelYs,
      endpointRelY,
      childStartRelY,
      subMergesRelY,
      requiredHeight
    };
    if (this._branchInternalCache) {
      this._branchInternalCache.set(cacheKey, result);
    }
    return result;
  }

  getBranchRequiredHeight(b, visited = new Set()) {
    if (!b) return 128;
    const isRight = b.side !== 'left';
    return this.getBranchInternalLayout(b, isRight, new Set(visited)).requiredHeight;
  }

  getBranchPadding(segIdx, ignoreFarBranches = false) {
    const segBranches = (segIdx !== undefined) ? this.branches.filter(b => b.segIdx === segIdx) : [];
    let branchPadding = 0;
    segBranches.forEach(b => {
      if (ignoreFarBranches && b.finished && b.targetType && b.targetType !== 'current') {
        return;
      }
      let branchHeight = this.getBranchRequiredHeight(b);
      
      // Ensure finished branches have grid-aligned height (whole 32px cells)
      if (b.finished) {
        branchHeight = Math.max(128, branchHeight);
      }

      // Sub-branches inside this branch
      const subBrs = this.branches.filter(sb => sb.parentBranchId === b.id);
      const subBrPadding = subBrs.reduce((acc, sb) => {
        const sbSections = sb.sections || [];
        const sbNodeCount = (sb.nodes || []).length;
        const sbSectionCount = Math.max(sbNodeCount + 1, 1);
        let sbH = sb.finished ? 100 : 50;
        for (let si = 0; si < sbSectionCount; si++) {
          sbH += ((sbSections[si]?.stops || []).length) * 32 + 25;
        }
        return acc + sbH;
      }, 0);
      branchPadding += branchHeight + subBrPadding;
    });
    return branchPadding;
  }

  _getBranchTargetSegIdx(b, sideSegments = null) {
    const segs = sideSegments || this.segments;
    if (!b || !segs) return b?.segIdx ?? 0;
    if (b.targetStopId) {
      const idx = segs.findIndex(s => s.stops && s.stops.some(st => String(st.id) === String(b.targetStopId)));
      if (idx !== -1) return idx;
    }
    if (b.targetNodeId && b.targetType !== 'bottom_arc') {
      const idx = segs.findIndex(s => String(s.nextNodeId) === String(b.targetNodeId));
      if (idx !== -1) return idx;
    }
    if (b.targetType === 'bottom_arc') {
      if (sideSegments) {
        return b.side === 'left' ? 0 : (sideSegments.length - 1);
      } else {
        const sideSegs = this.segments.filter(s => b.side === 'left' ? s.side === 'left' : (!s.side || s.side === 'right'));
        const targetSideSeg = b.side === 'left' ? sideSegs[0] : sideSegs[sideSegs.length - 1];
        if (targetSideSeg) return this.segments.indexOf(targetSideSeg);
      }
    }
    if (sideSegments && b.segIdx !== undefined && this.segments && this.segments[b.segIdx]) {
      const pId = this.segments[b.segIdx].id;
      const idx = sideSegments.findIndex(s => String(s.id) === String(pId));
      if (idx !== -1) return idx;
    }
    return b.segIdx ?? 0;
  }

  _getActiveMergeBranches(seg, segIdx) {
    if (!this.branches || !this.branches.length) return [];
    const actualSegIdx = (segIdx !== undefined) 
      ? segIdx 
      : (seg ? this.segments.indexOf(seg) : -1);
    if (actualSegIdx === -1) return [];

    const matches = this.branches.filter(b => {
      if (!b || !b.finished || b.targetType === 'bottom_arc') return false;
      if (b.parentBranchId && b.targetType !== 'main_node') return false;
      const targetSegIdx = this._getBranchTargetSegIdx(b);
      return targetSegIdx === actualSegIdx;
    });

    // Sort by branch level ascending (Level 1 first, Level 2 second, etc.)
    matches.sort((a, b) => (this.getBranchLevel(a) - this.getBranchLevel(b)));
    return matches;
  }

  getSegmentLayout(seg, segIdx, isRight = true) {
    const globalSegIdx = seg
      ? this.segments.findIndex(s => String(s.id) === String(seg.id))
      : ((segIdx !== undefined) ? segIdx : -1);
    const sideSegments = isRight ? this._rightSegments : this._leftSegments;
    const sideSegIdx = (seg && sideSegments)
      ? sideSegments.findIndex(s => String(s.id) === String(seg.id))
      : ((segIdx !== undefined) ? segIdx : -1);
    
    const isBranchMode = !!this.isBranchMode;
    const stops = (seg && seg.stops) ? seg.stops : [];
    const startBrs = (this.branches || []).filter(b => b && !b.parentBranchId && b.segIdx === globalSegIdx);
    const hasSlot0Branch = startBrs.some(
      b => !b.startAfterStopId || !stops.some(st => String(st.id) === String(b.startAfterStopId))
    );
    const topOffset = (isBranchMode && !hasSlot0Branch) ? 64 : 32;
    const bottomOffset = (isBranchMode && !hasSlot0Branch) ? 64 : 32;
    const isEditable = this.editable !== false && !isBranchMode;

    const isTerminusStartSeg = isRight
      ? (sideSegIdx === 0)
      : (sideSegments && sideSegIdx === sideSegments.length - 1);
    const isEndTurnaroundSeg = isRight
      ? (sideSegments && sideSegIdx === sideSegments.length - 1)
      : (sideSegIdx === 0);

    const splitSlotBranches = new Map();
    const branchOwnSplitSlot = new Map();
    for (let slot = 0; slot <= stops.length; slot++) {
      splitSlotBranches.set(slot, []);
    }
    for (const br of startBrs) {
      let s = 0;
      if (br.startAfterStopId && stops.length > 0) {
        const spIdx = stops.findIndex(st => String(st.id) === String(br.startAfterStopId));
        if (spIdx !== -1) s = spIdx + 1;
      }
      splitSlotBranches.get(s).push(br);
      branchOwnSplitSlot.set(br.id, s);
    }

    const mergeBrs = this._getActiveMergeBranches(seg, globalSegIdx);

    const slotBranches = new Map();
    for (let slot = 0; slot <= stops.length; slot++) {
      slotBranches.set(slot, []);
    }

    for (const br of mergeBrs) {
      let slot = stops.length;
      if (br.targetStopId && stops.length > 0) {
        const sIdx = stops.findIndex(st => String(st.id) === String(br.targetStopId));
        if (sIdx !== -1) {
          slot = sIdx;
        }
      } else if (br.targetType === 'node' || br.targetNodeId) {
        slot = stops.length;
      }
      if (br.segIdx === globalSegIdx) {
        const mySplit = branchOwnSplitSlot.get(br.id) ?? 0;
        if (slot < mySplit) slot = mySplit;
      }
      slotBranches.get(slot).push(br);
    }

    for (const [slot, brs] of slotBranches.entries()) {
      brs.sort((a, b) => (this.getBranchLevel(a) - this.getBranchLevel(b)));
    }

    const layoutResult = {
      stops: new Map(),
      merges: new Map(),
      pills: [],
      branchStartY: undefined,
      branchStartYs: new Map(),
      totalHeight: 0
    };

    if (isRight) {
      const topY = (this._rightNodeY && sideSegIdx !== -1 && this._rightNodeY[sideSegIdx] !== undefined)
        ? this._rightNodeY[sideSegIdx]
        : 0;

      let currentY = topY + topOffset;

      for (let slot = 0; slot <= stops.length; slot++) {
        // A. Branch takeoffs (splits) at this slot
        const splitBrs = splitSlotBranches.get(slot) || [];
        let justSplitHere = false;
        if (splitBrs.length > 0) {
          justSplitHere = true;
          if (slot === 0 && !isTerminusStartSeg) {
            const brStartY = topY;
            splitBrs.forEach(sb => layoutResult.branchStartYs.set(sb.id, brStartY));
            if (layoutResult.branchStartY === undefined) layoutResult.branchStartY = brStartY;
            currentY = topY + 64;
          } else {
            if (isEditable) {
              layoutResult.pills.push({
                id: `pill-${globalSegIdx}-presplit-${slot}`,
                y: currentY,
                insertIdx: slot,
                isAfterMerge: false,
                isBeforeSplit: true,
                splitBranchId: splitBrs[0].id,
                title: 'Додати спільну зупинку (до розгалуження)'
              });
              currentY += 32;
            }
            const brStartY = (slot === 0 && !isEditable) ? topY : currentY;
            splitBrs.forEach(sb => layoutResult.branchStartYs.set(sb.id, brStartY));
            if (layoutResult.branchStartY === undefined) layoutResult.branchStartY = brStartY;
            currentY = brStartY + 64;
          }
        }

        const brs = slotBranches.get(slot) || [];

        // B. Pill BEFORE merges at this slot (if entering a loop directly into a merge with 0 stops in between)
        if ((slot === 0 || justSplitHere) && isEditable && brs.some(b => b.finished)) {
          layoutResult.pills.push({
            id: `pill-${globalSegIdx}-${slot}-before`,
            y: currentY,
            insertIdx: slot,
            isAfterMerge: false,
            isBeforeMerge: true,
            title: 'Додати зупинку'
          });
          currentY += 32;
        }

        // C. Merges at this slot
        if (brs.length > 0) {
          for (let k = 0; k < brs.length; k++) {
            const br = brs[k];
            const brH = this.getBranchRequiredHeight(br);
            const isSameSeg = (br.segIdx === globalSegIdx);
            const brStartY = isSameSeg
              ? (layoutResult.branchStartYs.get(br.id) ?? topY)
              : this.getBranchStartY(br, true);

            const mergeY = Math.max(currentY + 32, brStartY + brH);
            layoutResult.merges.set(br.id, {
              mergeY: mergeY,
              turnY: mergeY,
              arrowY: mergeY + 15
            });
            currentY = mergeY + 32;

            // If another finished branch merges at the same slot below this one, place a pill between the merges
            if (isEditable && br.finished && brs.slice(k + 1).some(b => b.finished)) {
              const mergedBranchIds = brs.slice(0, k + 1).filter(b => b.finished).map(b => b.id);
              layoutResult.pills.push({
                id: `pill-${globalSegIdx}-${slot}-between-${k}`,
                y: currentY,
                insertIdx: slot,
                isAfterMerge: true,
                isBetweenMerges: true,
                isAfterNodeMerge: true,
                mergedBranchIds,
                title: 'Додати зупинку (після злиття)'
              });
              currentY += 32;
            }
          }
        }

        // D. Stop at this slot
        if (slot < stops.length) {
          const st = stops[slot];
          layoutResult.stops.set(String(st.id), { y: currentY });
          currentY += getStopHeight(st);

          // If the next slot has a merge (and not a split, which renders its own pre-split pill), add a pill before the merge
          const nextSlotSplits = splitSlotBranches.get(slot + 1) || [];
          const nextSlotBrs = slotBranches.get(slot + 1) || [];
          if (isEditable && nextSlotSplits.length === 0 && nextSlotBrs.some(b => b.finished)) {
            layoutResult.pills.push({
              id: `pill-${globalSegIdx}-${slot + 1}-before`,
              y: currentY,
              insertIdx: slot + 1,
              isAfterMerge: false,
              isBeforeMerge: true,
              title: 'Додати зупинку'
            });
            currentY += 32;
          }
        } else if (slot === stops.length) {
          // E. End of segment pill (or shared post-merge pill below end-of-segment merge)
          const endMerges = (slotBranches.get(stops.length) || []).filter(b => b.finished);
          const hasNodeMerges = endMerges.length > 0;
          if (isEditable && !hasNodeMerges) {
            layoutResult.pills.push({
              id: `pill-${globalSegIdx}-${slot}-after`,
              y: currentY,
              insertIdx: slot,
              isAfterMerge: false,
              title: 'Додати зупинку'
            });
            currentY += 32;
          } else if (isEditable && hasNodeMerges) {
            layoutResult.pills.push({
              id: `pill-${globalSegIdx}-${slot}-after-merge`,
              y: currentY,
              insertIdx: slot,
              isAfterMerge: true,
              isAfterNodeMerge: true,
              title: 'Додати спільну зупинку (після злиття)'
            });
            currentY += 32;
          }
        }
      }

      layoutResult.totalHeight = currentY - topY;
    } else {
      const botY = (this._leftNodeY && sideSegIdx !== -1 && this._leftNodeY[sideSegIdx + 1] !== undefined)
        ? this._leftNodeY[sideSegIdx + 1]
        : 0;

      let currentY = botY - bottomOffset;

      for (let slot = 0; slot <= stops.length; slot++) {
        // A. Branch takeoffs (splits) at this slot
        const splitBrs = splitSlotBranches.get(slot) || [];
        let justSplitHere = false;
        if (splitBrs.length > 0) {
          justSplitHere = true;
          if (slot === 0 && !isTerminusStartSeg) {
            const brStartY = botY;
            splitBrs.forEach(sb => layoutResult.branchStartYs.set(sb.id, brStartY));
            if (layoutResult.branchStartY === undefined) layoutResult.branchStartY = brStartY;
            currentY = botY - 64;
          } else {
            if (isEditable) {
              layoutResult.pills.push({
                id: `pill-${globalSegIdx}-presplit-${slot}`,
                y: currentY,
                insertIdx: slot,
                isAfterMerge: false,
                isBeforeSplit: true,
                splitBranchId: splitBrs[0].id,
                title: 'Додати спільну зупинку (до розгалуження)'
              });
              currentY -= 32;
            }
            const brStartY = (slot === 0 && !isEditable) ? botY : currentY;
            splitBrs.forEach(sb => layoutResult.branchStartYs.set(sb.id, brStartY));
            if (layoutResult.branchStartY === undefined) layoutResult.branchStartY = brStartY;
            currentY = brStartY - 64;
          }
        }

        const brs = slotBranches.get(slot) || [];

        // B. Pill BEFORE merges at this slot
        if ((slot === 0 || justSplitHere) && isEditable && brs.some(b => b.finished)) {
          layoutResult.pills.push({
            id: `pill-${globalSegIdx}-${slot}-before`,
            y: currentY,
            insertIdx: slot,
            isAfterMerge: false,
            isBeforeMerge: true,
            title: 'Додати зупинку'
          });
          currentY -= 32;
        }

        // C. Merges at this slot
        if (brs.length > 0) {
          for (let k = 0; k < brs.length; k++) {
            const br = brs[k];
            const brH = this.getBranchRequiredHeight(br);
            const isSameSeg = (br.segIdx === globalSegIdx);
            const brStartY = isSameSeg
              ? (layoutResult.branchStartYs.get(br.id) ?? botY)
              : this.getBranchStartY(br, false);

            const mergeY = Math.min(currentY - 32, brStartY - brH);
            layoutResult.merges.set(br.id, {
              mergeY: mergeY,
              turnY: mergeY,
              arrowY: mergeY - 15
            });
            currentY = mergeY - 32;

            // If another finished branch merges at the same slot above this one (traveling up), place a pill between the merges
            if (isEditable && br.finished && brs.slice(k + 1).some(b => b.finished)) {
              const mergedBranchIds = brs.slice(0, k + 1).filter(b => b.finished).map(b => b.id);
              layoutResult.pills.push({
                id: `pill-${globalSegIdx}-${slot}-between-${k}`,
                y: currentY,
                insertIdx: slot,
                isAfterMerge: true,
                isBetweenMerges: true,
                isAfterNodeMerge: true,
                mergedBranchIds,
                title: 'Додати зупинку (після злиття)'
              });
              currentY -= 32;
            }
          }
        }

        // D. Stop at this slot
        if (slot < stops.length) {
          const st = stops[slot];
          const extraH = getStopHeight(st) - 32;
          if (extraH > 0) currentY -= extraH;
          layoutResult.stops.set(String(st.id), { y: currentY });
          currentY -= 32;

          const nextSlotSplits = splitSlotBranches.get(slot + 1) || [];
          const nextSlotBrs = slotBranches.get(slot + 1) || [];
          if (isEditable && nextSlotSplits.length === 0 && nextSlotBrs.some(b => b.finished)) {
            layoutResult.pills.push({
              id: `pill-${globalSegIdx}-${slot + 1}-before`,
              y: currentY,
              insertIdx: slot + 1,
              isAfterMerge: false,
              isBeforeMerge: true,
              title: 'Додати зупинку'
            });
            currentY -= 32;
          }
        } else if (slot === stops.length) {
          const endMerges = (slotBranches.get(stops.length) || []).filter(b => b.finished);
          const hasNodeMerges = endMerges.length > 0;
          if (isEditable && !hasNodeMerges) {
            layoutResult.pills.push({
              id: `pill-${globalSegIdx}-${slot}-after`,
              y: currentY,
              insertIdx: slot,
              isAfterMerge: false,
              title: 'Додати зупинку'
            });
            currentY -= 32;
          } else if (isEditable && hasNodeMerges) {
            layoutResult.pills.push({
              id: `pill-${globalSegIdx}-${slot}-after-merge`,
              y: currentY,
              insertIdx: slot,
              isAfterMerge: true,
              isAfterNodeMerge: true,
              title: 'Додати спільну зупинку (після злиття)'
            });
            currentY -= 32;
          }
        }
      }

      layoutResult.totalHeight = botY - currentY;
    }

    return layoutResult;
  }

  getBranchMergeY(br, isRight = true) {
    if (!br) return 0;
    if (br.targetType === 'bottom_arc') return this.getBottomArcMergeY(isRight);

    if (br.parentBranchId && br.targetType !== 'main_node') {
      const parentBr = this.branches.find(b => b && String(b.id) === String(br.parentBranchId));
      if (parentBr) {
        const pStartY = this.getBranchStartY(parentBr, isRight);
        const pLayout = this.getBranchInternalLayout(parentBr, isRight);
        const dir = isRight ? 1 : -1;

        if (br.targetType === 'node' && br.targetNodeId) {
          const tIdx = pLayout.validNodes.findIndex(n => String(n.id) === String(br.targetNodeId));
          if (tIdx !== -1 && pLayout.nodeRelYs[tIdx] !== undefined) {
            return pStartY + dir * pLayout.nodeRelYs[tIdx];
          }
        }
        if (pLayout.subMergesRelY.has(String(br.id))) {
          return pStartY + dir * pLayout.subMergesRelY.get(String(br.id));
        }
        if (br.targetType === 'current' && !br.targetStopId) {
          const startSecIdx = br.parentNodeId
            ? (pLayout.validNodes.findIndex(n => String(n.id) === String(br.parentNodeId)) + 1)
            : 0;
          if (startSecIdx < pLayout.validNodes.length && pLayout.nodeRelYs[startSecIdx] !== undefined) {
            return pStartY + dir * pLayout.nodeRelYs[startSecIdx];
          }
        }

        // parent_end (or fallback): merge flush along parentBr's bottom horizontal bar (same mergeY as parentBr)
        const pMergeY = parentBr.finished
          ? this.getBranchMergeY(parentBr, isRight)
          : (pStartY + dir * pLayout.requiredHeight);
        return pMergeY;
      }
    }

    const targetSegIdx = this._getBranchTargetSegIdx(br);
    const targetSeg = this.segments[targetSegIdx];
    if (!targetSeg) return this.getBottomArcMergeY(isRight);

    const layout = this.getSegmentLayout(targetSeg, targetSegIdx, isRight);
    const mergeInfo = layout.merges.get(br.id);
    return mergeInfo ? mergeInfo.mergeY : this.getBottomArcMergeY(isRight);
  }

  getSegmentPills(seg, segIdx, isRight = true) {
    const actualSegIdx = (segIdx !== undefined) ? segIdx : (seg ? this.segments.indexOf(seg) : -1);
    const globalSegIdx = seg ? this.segments.findIndex(s => String(s.id) === String(seg.id)) : actualSegIdx;
    const layout = this.getSegmentLayout(seg, globalSegIdx, isRight);
    const pills = [...layout.pills];

    const isEditable = (this.editable !== false && !this.isBranchMode);
    if (isEditable && seg && this._botY !== undefined) {
      const sideSegments = isRight ? this._rightSegments : this._leftSegments;
      const sideSegIdx = sideSegments ? sideSegments.findIndex(s => String(s.id) === String(seg.id)) : -1;
      const stops = seg.stops || [];

      if (isRight && sideSegIdx === sideSegments.length - 1) {
        const hasRightBottomArc = this.branches.some(b => b && b.side !== 'left' && b.finished && b.targetType === 'bottom_arc');
        if (hasRightBottomArc) {
          pills.push({
            id: `pill-${globalSegIdx}-after-bottom-arc`,
            y: this.getBottomArcMergeY(true) + 32,
            insertIdx: stops.length,
            isAfterMerge: true,
            isAfterBottomArc: true,
            title: 'Додати спільну зупинку (після злиття)'
          });
        }
      } else if (!isRight && sideSegIdx === 0) {
        const hasLeftBottomArc = this.branches.some(b => b && b.side === 'left' && b.finished && b.targetType === 'bottom_arc');
        if (hasLeftBottomArc) {
          pills.push({
            id: `pill-${globalSegIdx}-after-bottom-arc`,
            y: this.getBottomArcMergeY(false) - 32,
            insertIdx: stops.length,
            isAfterMerge: true,
            isAfterBottomArc: true,
            title: 'Додати спільну зупинку (після злиття)'
          });
        }
      }
    }

    return pills;
  }

  _segH(seg, isLastSeg, segIdx, ignoreFarBranches = false) {
    const isLeft = (seg && seg.side === 'left');
    const actualSegIdx = (segIdx !== undefined) ? segIdx : (seg ? this.segments.indexOf(seg) : -1);
    const layout = this.getSegmentLayout(seg, actualSegIdx, !isLeft);
    return layout.totalHeight;
  }

  _computeRightYs(segs) {
    let ys = [this.topY];
    this._rightNodeY = ys;
    for (let i = 0; i < segs.length; i++) {
      const isLast = (i === segs.length - 1);
      const actualSegIdx = this.segments.findIndex(s => s.id === segs[i].id);
      ys.push(ys[i] + this._segH(segs[i], isLast, actualSegIdx, true));
    }
    
    let changed = true;
    let iterations = 0;
    while (changed && iterations++ < 50) {
      changed = false;
      for (let b of this.branches) {
        if (b.side === 'left') continue;
        if (b.parentBranchId && b.targetType !== 'main_node') continue;
        const parentSeg = this.segments[b.segIdx];
        const sIdx = parentSeg ? this._rightSegments.findIndex(s => String(s.id) === String(parentSeg.id)) : (b.segIdx ?? 0);
        if (sIdx === -1) continue;

        const brH = this.getBranchRequiredHeight(b);
        const startY = this.getBranchStartY(b, true);

        if (b.finished && (b.targetStopId || b.targetType !== 'bottom_arc')) {
          const targetSegIdx = this._getBranchTargetSegIdx(b, this._rightSegments);
          if (targetSegIdx !== -1) {
            const targetSeg = this._rightSegments[targetSegIdx];
            const actualTargetSegIdx = this.segments.findIndex(s => s.id === targetSeg.id);
            const minSegH = this._segH(targetSeg, targetSegIdx === this._rightSegments.length - 1, actualTargetSegIdx, true);
            
            if (ys[targetSegIdx + 1] - ys[targetSegIdx] < minSegH) {
              const diff = minSegH - (ys[targetSegIdx + 1] - ys[targetSegIdx]);
              for (let k = targetSegIdx + 1; k < ys.length; k++) ys[k] += diff;
              changed = true;
            }
          }
        } else if (!b.finished || (!b.targetType || b.targetType === 'current')) {
          const targetIdx = sIdx + 1;
          if (targetIdx < ys.length) {
            const currentH = ys[targetIdx] - startY;
            if (currentH < brH) {
              const diff = brH - currentH;
              for (let k = targetIdx; k < ys.length; k++) ys[k] += diff;
              changed = true;
            }
          }
        }
        // Note: finished bottom_arc branches merge at botY and are handled directly in constructor
        // so they use existing botPadding instead of inflating rightNodeY + botPadding twice.
      }
    }
    return ys;
  }

  _computeLeftYs(segs, botY) {
    const n = segs.length;
    let ys = new Array(n + 1);
    ys[n] = botY;
    this._leftNodeY = ys;
    for (let i = n - 1; i >= 0; i--) {
      const isLast = (i === n - 1);
      const actualSegIdx = this.segments.findIndex(s => s.id === segs[i].id);
      ys[i] = ys[i + 1] - this._segH(segs[i], isLast, actualSegIdx, true);
    }
    
    let changed = true;
    let iterations = 0;
    while (changed && iterations++ < 50) {
      changed = false;
      for (let b of this.branches) {
        if (b.side !== 'left') continue;
        if (b.parentBranchId && b.targetType !== 'main_node') continue;
        const parentSeg = this.segments[b.segIdx];
        const sIdx = parentSeg ? this._leftSegments.findIndex(s => String(s.id) === String(parentSeg.id)) : (b.segIdx ?? 0);
        if (sIdx === -1) continue;

        const brH = this.getBranchRequiredHeight(b);
        const startY = this.getBranchStartY(b, false);

        if (b.finished && (b.targetStopId || b.targetType !== 'bottom_arc')) {
          const targetSegIdx = this._getBranchTargetSegIdx(b, this._leftSegments);
          if (targetSegIdx !== -1) {
            const targetSeg = this._leftSegments[targetSegIdx];
            const actualTargetSegIdx = this.segments.findIndex(s => s.id === targetSeg.id);
            const minSegH = this._segH(targetSeg, targetSegIdx === this._leftSegments.length - 1, actualTargetSegIdx, true);

            if (ys[targetSegIdx + 1] - ys[targetSegIdx] < minSegH) {
              const diff = minSegH - (ys[targetSegIdx + 1] - ys[targetSegIdx]);
              for (let k = 0; k <= targetSegIdx; k++) ys[k] -= diff;
              changed = true;
            }
          }
        } else if (!b.finished || (!b.targetType || b.targetType === 'current')) {
          const targetIdx = sIdx;
          if (targetIdx >= 0) {
            const currentH = startY - ys[targetIdx];
            if (currentH < brH) {
              const diff = brH - currentH;
              for (let k = 0; k <= targetIdx; k++) ys[k] -= diff;
              changed = true;
            }
          }
        }
        // Note: finished bottom_arc branches merge at topY and are handled directly in constructor
        // so they use existing topPadding instead of inflating leftNodeY + topPadding twice.
      }
    }
    return ys;
  }

  get rightNodeY() { return this._rightNodeY; }
  get leftNodeY()  { return this._leftNodeY; }

  get topY() { return 0; }
  get botY() { return this._botY; }
  get totalH() { return this._botY; }

  getMergeStopId(segIdx) {
    if (!this.branches) return null;
    const seg = this.segments ? this.segments[segIdx] : null;
    const br = this.branches.find(b => b.finished && (b.bypassedMainState || b.targetType === 'current' || b.targetStopId) && (b.segIdx === segIdx || (b.targetStopId && seg && seg.stops && seg.stops.some(st => String(st.id) === String(b.targetStopId)))));
    return br ? br.targetStopId : null;
  }

  // Distribute stops properly between top and bot node Ys
  stopY(seg, top, bot, stIdx, isLastSeg, segIdx) {
    const stops = (seg && seg.stops) ? seg.stops : [];
    if (!stops[stIdx]) return (top + bot) / 2;
    const isLeft = (seg && seg.side === 'left');
    const actualSegIdx = (segIdx !== undefined) ? segIdx : (seg ? this.segments.indexOf(seg) : -1);
    const layout = this.getSegmentLayout(seg, actualSegIdx, !isLeft);
    const stopInfo = layout.stops.get(String(stops[stIdx].id));
    return stopInfo ? stopInfo.y : ((top + bot) / 2);
  }

  // Positioning Add Stop & Add Branch buttons
  getRightAddBranchY(seg, top, bot, isLastSeg) {
    return top + 32;
  }
  getRightAddStopY(seg, top, bot, isLastSeg, segIdx) {
    const pills = this.getSegmentPills(seg, segIdx, true);
    return pills.length > 0 ? pills[pills.length - 1].y : (top + 64);
  }

  getLeftAddStopY(seg, top, bot, isLastSeg, segIdx) {
    const pills = this.getSegmentPills(seg, segIdx, false);
    return pills.length > 0 ? pills[pills.length - 1].y : (bot - 64);
  }

  getRightIntervalY(seg, top, bot, isLastSeg, segIdx) {
    const actualSegIdx = (segIdx !== undefined) ? segIdx : (seg ? this.segments.indexOf(seg) : -1);
    const layout = this.getSegmentLayout(seg, actualSegIdx, true);
    const anchorTop = layout.branchStartY !== undefined ? layout.branchStartY : top;
    if (layout.merges && layout.merges.size > 0) {
      const firstMergeY = [...layout.merges.values()][0]?.mergeY;
      if (firstMergeY && Math.abs(firstMergeY - anchorTop) >= 48) {
        return (anchorTop + firstMergeY) / 2;
      }
    }
    return (anchorTop + bot) / 2;
  }

  getLeftIntervalY(seg, top, bot, isLastSeg, segIdx) {
    const actualSegIdx = (segIdx !== undefined) ? segIdx : (seg ? this.segments.indexOf(seg) : -1);
    const layout = this.getSegmentLayout(seg, actualSegIdx, false);
    const anchorBot = layout.branchStartY !== undefined ? layout.branchStartY : bot;
    if (layout.merges && layout.merges.size > 0) {
      const firstMergeY = [...layout.merges.values()][0]?.mergeY;
      if (firstMergeY && Math.abs(anchorBot - firstMergeY) >= 48) {
        return (anchorBot + firstMergeY) / 2;
      }
    }
    return (top + anchorBot) / 2;
  }

  getLeftAddBranchY(seg, top, bot, isLastSeg, segIdx) {
    return this.getLeftAddStopY(seg, top, bot, isLastSeg, segIdx);
  }



  getRightAddNodeY(bot) {
    return bot - 32;
  }
  getLeftAddNodeY(bot) {
    return bot - 32;
  }

  // Cap Paths
  get topCapPath() {
    const y = this.topY;
    return `M ${this.rightX} ${y} A ${this.CAP_R} ${this.CAP_R} 0 0 0 ${this.leftX} ${y}`;
  }

  get botCapPath() {
    const y = this.botY;
    // Sweep-flag 0 ensures the arc bows DOWNWARD correctly
    return `M ${this.leftX} ${y} A ${this.CAP_R} ${this.CAP_R} 0 0 0 ${this.rightX} ${y}`;
  }

  get dirArrows() {
    const midY = (this.topY + this.botY) / 2;
    return [
      { x: this.rightX + 20, y: midY,                           rotate:  90 },
      { x: 0,                y: this.botY + this.CAP_R + 20,    rotate: 180 },
      { x: this.leftX - 20,  y: midY,                           rotate: 270 },
      { x: 0,                y: this.topY - this.CAP_R - 20,    rotate:   0 },
    ];
  }

  isCapSegment(sIdx) {
    // Left for backwards compatibility if needed
    return false;
  }
}
