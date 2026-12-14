/**
 * Graph Model Utilities for Route Constructor
 * Implements a cyclical linked list for nodes, segments, and stops.
 */

export function getNodeBranchEntries(node) {
  if (!node) return [];
  if (Array.isArray(node.altBranches)) {
    return node.altBranches.filter(e => e && e.altSegId);
  }
  if (node.altSegId) {
    return [{
      id: `br_${node.id}`,
      altSegId: node.altSegId,
      branchConfig: node.branchConfig || {}
    }];
  }
  return [];
}

function ensureNodeAltBranches(node) {
  if (!node) return [];
  if (!Array.isArray(node.altBranches)) {
    if (node.altSegId) {
      node.altBranches = [{
        id: `br_${node.id}`,
        altSegId: node.altSegId,
        branchConfig: node.branchConfig || {}
      }];
    } else {
      node.altBranches = [];
    }
  }
  return node.altBranches;
}

function syncNodeLegacyBranchFields(node) {
  if (!node) return;
  const list = Array.isArray(node.altBranches) ? node.altBranches.filter(e => e && e.altSegId) : [];
  node.altBranches = list;
  if (list.length > 0) {
    node.altSegId = list[0].altSegId;
    node.branchConfig = list[0].branchConfig;
  } else {
    node.altSegId = null;
    delete node.branchConfig;
  }
}

export function findBranchEntry(graph, brIdOrNodeId) {
  if (!graph?.nodes || brIdOrNodeId === null || brIdOrNodeId === undefined) return null;
  const key = String(brIdOrNodeId);
  for (const node of Object.values(graph.nodes)) {
    if (!node) continue;
    const entries = getNodeBranchEntries(node);
    const hit = entries.find(e => String(e.id) === key || String(e.altSegId) === key);
    if (hit) return { node, entry: hit };
  }
  const stripped = key.startsWith('br_') ? key.slice(3) : key;
  const directNode = graph.nodes[key] || graph.nodes[stripped];
  if (directNode) {
    const entries = getNodeBranchEntries(directNode);
    if (entries.length > 0) return { node: directNode, entry: entries[0] };
  }
  return null;
}

function getAllBranchEntries(graph) {
  const all = [];
  Object.values(graph?.nodes || {}).forEach(node => {
    if (!node) return;
    getNodeBranchEntries(node).forEach(entry => {
      all.push({ node, entry });
    });
  });
  return all;
}

function makeUniqueBranchId(graph, startNodeId, preferredId = null) {
  const existingIds = new Set(getAllBranchEntries(graph).map(x => String(x.entry.id)));
  const base = preferredId ? String(preferredId) : `br_${startNodeId}`;
  if (!existingIds.has(base)) return base;
  let counter = 2;
  while (existingIds.has(`${base}_${counter}`)) counter++;
  return `${base}_${counter}`;
}

function canContinueBranchChain(nextN, entry) {
  if (!nextN || !nextN.isBranchNode || !nextN.nextSegId) return false;
  if (entry?.branchConfig?.targetNodeId && String(entry.branchConfig.targetNodeId) === String(nextN.id)) {
    return false;
  }
  if (nextN.ownerBranchId !== undefined && nextN.ownerBranchId !== null && entry?.id !== undefined && entry?.id !== null) {
    return String(nextN.ownerBranchId) === String(entry.id);
  }
  return true;
}

export function isFlushTopSubBranchChain(br, allBranches = []) {
  if (!br || !br.parentBranchId) return false;
  const byId = new Map((allBranches || []).filter(Boolean).map(b => [String(b.id), b]));
  let curr = br;
  const visited = new Set();
  while (curr && curr.parentBranchId) {
    if (visited.has(String(curr.id))) return false;
    visited.add(String(curr.id));
    if (curr.parentNodeId !== null && curr.parentNodeId !== undefined) {
      return false;
    }
    curr = byId.get(String(curr.parentBranchId)) || null;
  }
  return Boolean(curr && !curr.parentBranchId);
}

export function getAllowedMainNodeTargetsForSubBranch(br, nodes = [], segments = [], branches = [], isTurnaroundFn = null) {
  if (!br || !br.parentBranchId) return [];
  const byId = new Map((branches || []).filter(Boolean).map(b => [String(b.id), b]));
  const nodeById = new Map((nodes || []).filter(Boolean).map(n => [String(n.id), n]));
  const checkTurnaround = isTurnaroundFn || (n => !n || n.side === 'top' || n.side === 'bottom' || (!n.side && !n.isBranchNode && n.isTerminus));

  const ancestors = [];
  let curr = br;
  const visited = new Set();
  while (curr && curr.parentBranchId && !visited.has(String(curr.id))) {
    visited.add(String(curr.id));
    const p = byId.get(String(curr.parentBranchId));
    if (!p) break;
    ancestors.push(p);
    curr = p;
  }
  const rootBr = ancestors[ancestors.length - 1] || br;
  const side = br.side || rootBr?.side || 'right';
  const sideSegsInOrder = side === 'left'
    ? [...(segments || []).filter(s => s.side === 'left')].reverse()
    : (segments || []).filter(s => !s.side || s.side === 'right');

  const rootSeg = segments[rootBr.segIdx];
  const rootPos = rootSeg
    ? Math.max(0, sideSegsInOrder.findIndex(s => String(s.id) === String(rootSeg.id)))
    : 0;

  let minAllowedSegPos = rootPos;

  // Flush-top sub-branch chains share rootBr's start vertex on the main rail and can swap
  // visually inside rootBr when targeting an earlier main control node (zero crossings).
  // Node-anchored sub-branches (parentNodeId != null anywhere in chain) cannot cross an
  // ancestor's vertical rail, so they may only target main nodes at or after every main-merging ancestor.
  if (!isFlushTopSubBranchChain(br, branches)) {
    if (!rootBr.finished || ancestors.some(a => a.finished && a.targetType === 'bottom_arc')) {
      return [];
    }
    for (const anc of ancestors) {
      if (!anc.finished) continue;
      const mergesToMain = !anc.parentBranchId || anc.targetType === 'main_node';
      if (!mergesToMain) continue;

      let ancMergePos = -1;
      if (anc.targetStopId) {
        ancMergePos = sideSegsInOrder.findIndex(s => s.stops && s.stops.some(st => String(st.id) === String(anc.targetStopId)));
      }
      if (ancMergePos === -1 && anc.targetNodeId) {
        ancMergePos = sideSegsInOrder.findIndex(s => String(s.nextNodeId) === String(anc.targetNodeId));
      }
      if (ancMergePos === -1 && !anc.parentBranchId && anc.segIdx !== undefined && segments[anc.segIdx]) {
        ancMergePos = sideSegsInOrder.findIndex(s => String(s.id) === String(segments[anc.segIdx].id));
      }
      if (ancMergePos !== -1) {
        minAllowedSegPos = Math.max(minAllowedSegPos, ancMergePos);
      }
    }
  }

  const opts = [];
  const seen = new Set();
  for (let k = minAllowedSegPos; k < sideSegsInOrder.length; k++) {
    const nextId = sideSegsInOrder[k]?.nextNodeId;
    if (nextId === undefined || nextId === null || seen.has(String(nextId))) continue;
    const nObj = nodeById.get(String(nextId));
    if (!nObj || checkTurnaround(nObj)) continue;
    seen.add(String(nextId));
    opts.push(nObj);
  }
  return opts;
}

export function promoteSubBranchToRootPeerGraph(graph, brId, config = {}) {
  const found = findBranchEntry(graph, brId);
  if (!found || !found.entry) return false;

  // Walk up parentBranchId chain to verify pure flush-top chain and find root top-level branch
  let currFound = found;
  const visited = new Set();
  while (currFound?.entry?.branchConfig?.parentBranchId) {
    const curId = String(currFound.entry.id);
    if (visited.has(curId)) return false;
    visited.add(curId);
    if (currFound.entry.branchConfig.parentNodeId !== null && currFound.entry.branchConfig.parentNodeId !== undefined) {
      return false;
    }
    const parentFound = findBranchEntry(graph, currFound.entry.branchConfig.parentBranchId);
    if (!parentFound) return false;
    currFound = parentFound;
  }

  const rootNode = currFound.node;
  const rootEntry = currFound.entry;
  if (!rootNode || !rootEntry) return false;

  // Move entry onto rootNode if it wasn't already stored there
  if (String(found.node.id) !== String(rootNode.id)) {
    const oldEntries = ensureNodeAltBranches(found.node);
    found.node.altBranches = oldEntries.filter(e => String(e.id) !== String(found.entry.id));
    syncNodeLegacyBranchFields(found.node);
    const rootEntries = ensureNodeAltBranches(rootNode);
    rootEntries.push(found.entry);
  }

  const nextTargetType = config.targetType === 'main_node' ? 'node' : (config.targetType || 'bottom_arc');
  const nextTargetNodeId = nextTargetType === 'bottom_arc' ? null : (config.targetNodeId ?? null);

  setBranchConfigGraph(graph, found.entry.id, {
    ...config,
    parentBranchId: null,
    parentNodeId: null,
    startAfterStopId: rootEntry.branchConfig?.startAfterStopId || null,
    targetType: nextTargetType,
    targetNodeId: nextTargetNodeId,
    targetStopId: null,
    finished: true
  });
  return true;
}

// 1. Migration: Convert old array-based state to graph-based state
export function migrateToGraph(nodesArr, segmentsArr, branchesArr) {
  const graph = {
    startNodeId: null,
    nodes: {},
    segments: {},
    stops: {}
  };

  if (!nodesArr || nodesArr.length === 0) return graph;

  const nodes = JSON.parse(JSON.stringify(nodesArr));
  const segments = JSON.parse(JSON.stringify(segmentsArr));
  const branches = JSON.parse(JSON.stringify(branchesArr || []));

  const topNode = nodes.find(n => n.side === 'top' || (!n.side && nodes.indexOf(n) === 0));
  const bottomNode = nodes.find(n => n.side === 'bottom' || (!n.side && nodes.indexOf(n) > 0));
  const rightNodes = nodes.filter(n => n.side === 'right');
  const leftNodes = nodes.filter(n => n.side === 'left');

  const rightSegs = segments.filter(s => s.side === 'right' || (!s.side && segments.indexOf(s) < Math.ceil(segments.length / 2)));
  const leftSegs = segments.filter(s => s.side === 'left' || (!s.side && segments.indexOf(s) >= Math.ceil(segments.length / 2)));

  nodes.forEach(n => {
    let side = n.side;
    if (!side) {
      if (topNode && n.id === topNode.id) side = 'top';
      else if (bottomNode && n.id === bottomNode.id) side = 'bottom';
      else side = 'right';
    }
    graph.nodes[n.id] = { ...n, side, nextSegId: null, altSegId: null, altBranches: [], branchConfig: null };
  });

  graph.startNodeId = topNode ? topNode.id : nodes[0].id;
  graph.originNodeId = graph.startNodeId;

  // Ordered list of nodes along right rail: [topNode, ...rightNodes, bottomNode]
  const fullRightNodes = [topNode, ...rightNodes, bottomNode].filter(Boolean);

  rightSegs.forEach((seg, i) => {
    const fromNode = fullRightNodes[i];
    const toNode = fullRightNodes[i + 1] || bottomNode || leftNodes[0] || topNode;
    if (fromNode && graph.nodes[fromNode.id]) graph.nodes[fromNode.id].nextSegId = seg.id;
    
    let firstStopId = null, prevStop = null;
    (seg.stops || []).forEach(st => {
      const stopClone = { ...st, nextStopId: null };
      graph.stops[st.id] = stopClone;
      if (!firstStopId) firstStopId = st.id;
      if (prevStop) prevStop.nextStopId = st.id;
      prevStop = stopClone;
    });

    graph.segments[seg.id] = { ...seg, stops: undefined, side: 'right', nextNodeId: toNode ? toNode.id : null, firstStopId };
  });

  // Ordered list of nodes along left rail: [bottomNode, ...leftNodes, topNode]
  const fullLeftNodes = [bottomNode, ...leftNodes, topNode].filter(Boolean);

  leftSegs.forEach((seg, i) => {
    const fromNode = fullLeftNodes[i];
    const toNode = fullLeftNodes[i + 1] || topNode || fullRightNodes[0];
    if (fromNode && graph.nodes[fromNode.id]) graph.nodes[fromNode.id].nextSegId = seg.id;
    
    let firstStopId = null, prevStop = null;
    (seg.stops || []).forEach(st => {
      const stopClone = { ...st, nextStopId: null };
      graph.stops[st.id] = stopClone;
      if (!firstStopId) firstStopId = st.id;
      if (prevStop) prevStop.nextStopId = st.id;
      prevStop = stopClone;
    });

    graph.segments[seg.id] = { ...seg, stops: undefined, side: 'left', nextNodeId: toNode ? toNode.id : null, firstStopId };
  });

  branches.forEach(br => {
    if (!br.finished) return;
    const parentSeg = segments.find((s, idx) => idx === br.segIdx);
    if (!parentSeg) return;
    
    let branchStartNode = null;
    if (br.parentBranchId && br.parentNodeId && graph.nodes[br.parentNodeId]) {
      branchStartNode = graph.nodes[br.parentNodeId];
    } else if (br.parentBranchId) {
      const parentFound = findBranchEntry(graph, br.parentBranchId);
      branchStartNode = parentFound?.node || null;
    }
    if (!branchStartNode) {
      branchStartNode = nodes.find(n => graph.nodes[n.id] && graph.nodes[n.id].nextSegId === parentSeg.id);
    }
    if (!branchStartNode || !graph.nodes[branchStartNode.id]) return;

    const targetNode = graph.nodes[branchStartNode.id];
    const brId = makeUniqueBranchId(graph, targetNode.id, br.id || null);

    const brNodes = br.nodes || [];
    const brSections = br.sections || [];
    
    brNodes.forEach((n) => {
      graph.nodes[n.id] = { ...n, nextSegId: null, altSegId: null, altBranches: [], branchConfig: null, isBranchNode: true, ownerBranchId: brId };
    });

    let firstBrSegId = null;
    brSections.forEach((sec, idx) => {
      const segId = getUniqueId(graph.segments, 'br_seg');
      let firstStopId = null, prevStop = null;
      (sec.stops || []).forEach(st => {
        const stopClone = { ...st, nextStopId: null };
        graph.stops[st.id] = stopClone;
        if (!firstStopId) firstStopId = st.id;
        if (prevStop) prevStop.nextStopId = st.id;
        prevStop = stopClone;
      });

      const toNodeId = brNodes[idx]
        ? brNodes[idx].id
        : (br.targetType === 'parent_end' || br.targetType === 'bottom_arc'
            ? null
            : (br.targetNodeId || graph.segments[parentSeg.id].nextNodeId));
      
      graph.segments[segId] = { 
        id: segId, isBranch: true, travelTime: 5, interval: parentSeg.interval || '20', intervalMax: parentSeg.intervalMax || '25',
        side: parentSeg.side, nextNodeId: toNodeId, firstStopId 
      };

      if (idx === 0) firstBrSegId = segId;
      else if (brNodes[idx - 1]) graph.nodes[brNodes[idx - 1].id].nextSegId = segId;
    });

    if (firstBrSegId && graph.nodes[branchStartNode.id]) {
      const entries = ensureNodeAltBranches(targetNode);
      entries.push({
        id: brId,
        altSegId: firstBrSegId,
        branchConfig: {
          finished: br.finished,
          parentBranchId: br.parentBranchId || null,
          parentNodeId: br.parentNodeId || null,
          targetType: br.targetType,
          targetNodeId: br.targetNodeId,
          targetStopId: br.targetStopId,
          startAfterStopId: br.startAfterStopId || null,
          mergeConfigured: br.mergeConfigured,
          bypassedMainState: br.bypassedMainState,
          name: br.name || 'Альтернатива'
        }
      });
      syncNodeLegacyBranchFields(targetNode);
    }
  });

  return graph;
}

export function traverseGraph(graph) {
  const result = { nodes: [], segments: [], branches: [] };
  if (!graph.startNodeId) return result;

  const visitedNodes = new Set();
  let currentNodeId = graph.startNodeId;

  const leftSegs = [];
  const leftNodes = [];

  while (currentNodeId && !visitedNodes.has(currentNodeId)) {
    const node = graph.nodes[currentNodeId];
    if (!node) break;
    
    visitedNodes.add(currentNodeId);
    
    const effectiveSide = (node.side === 'top' || node.side === 'bottom') ? undefined : node.side;
    const outNode = { ...node, side: effectiveSide };
    
    if (node.side === 'left') {
      leftNodes.unshift(outNode); // prepend for left side visual reversing
    } else {
      result.nodes.push(outNode);
    }

    const segId = node.nextSegId;
    if (segId) {
      const seg = graph.segments[segId];
      if (seg) {
        const stops = [];
        let stopId = seg.firstStopId;
        while (stopId) {
          const st = graph.stops[stopId];
          if (st) {
            stops.push({ ...st });
            stopId = st.nextStopId;
          } else break;
        }

        const segSide = seg.side || (node.side === 'left' ? 'left' : 'right');
        const outSeg = { 
          ...seg, 
          stops, 
          side: segSide,
          fromNodeId: node.id,
          nextNodeId: seg.nextNodeId
        };
        if (segSide === 'left') {
          leftSegs.unshift(outSeg);
        } else {
          result.segments.push(outSeg);
        }
        currentNodeId = seg.nextNodeId;
      } else currentNodeId = null;
    } else currentNodeId = null;
  }

  result.nodes = result.nodes.concat(leftNodes);
  result.segments = result.segments.concat(leftSegs);

  const rawBranches = [];

  Object.values(graph.nodes).forEach(node => {
    const entries = getNodeBranchEntries(node);
    entries.forEach(entry => {
      const parentSeg = result.segments.find(s => s.id === node.nextSegId);
      const cfg = entry.branchConfig || {};
      const br = {
        id: entry.id,
        startNodeId: node.id,
        altSegId: entry.altSegId,
        parentBranchId: cfg.parentBranchId || null,
        parentNodeId: cfg.parentNodeId ?? (node.isBranchNode ? node.id : null),
        depth: 0,
        segIdx: parentSeg ? result.segments.indexOf(parentSeg) : 0,
        side: parentSeg ? parentSeg.side : (graph.segments[entry.altSegId]?.side || node.side || 'right'),
        finished: cfg.finished ?? true,
        targetType: cfg.targetType ?? (cfg.parentBranchId ? 'parent_end' : 'node'),
        targetNodeId: cfg.targetNodeId,
        targetStopId: cfg.targetStopId,
        startAfterStopId: cfg.startAfterStopId || null,
        mergeConfigured: cfg.mergeConfigured,
        bypassedMainState: cfg.bypassedMainState,
        name: cfg.name || 'Альтернатива',
        nodes: [],
        sections: []
      };
      
      let currentAltSegId = entry.altSegId;
      const visitedAltSegs = new Set();
      while (currentAltSegId && !visitedAltSegs.has(currentAltSegId)) {
        visitedAltSegs.add(currentAltSegId);
        const altSeg = graph.segments[currentAltSegId];
        if (!altSeg) break;
        
        const stops = [];
        let stopId = altSeg.firstStopId;
        const visitedStops = new Set();
        const targetStopId = cfg.targetStopId;

        while (stopId && !visitedStops.has(stopId)) {
          if (targetStopId && String(stopId) === String(targetStopId)) {
            break;
          }
          visitedStops.add(stopId);
          const st = graph.stops[stopId];
          if (st) {
            stops.push({ ...st });
            stopId = st.nextStopId;
          } else break;
        }
        
        br.sections.push({ ...altSeg, stops });
        
        const nextN = graph.nodes[altSeg.nextNodeId];
        if (canContinueBranchChain(nextN, entry) && !visitedNodes.has(nextN.id)) {
          br.nodes.push({ ...nextN });
          currentAltSegId = nextN.nextSegId;
        } else {
          if (cfg.targetType === 'parent_end' || cfg.targetType === 'bottom_arc') {
            br.targetNodeId = null;
          } else {
            br.targetNodeId = cfg.targetNodeId || altSeg.nextNodeId || (parentSeg ? parentSeg.nextNodeId : null);
          }
          currentAltSegId = null;
        }
      }

      // Link last stop of branch to main segment stop / target stop
      let lastBranchStop = null;
      for (let i = br.sections.length - 1; i >= 0; i--) {
        const secStops = br.sections[i].stops;
        if (secStops && secStops.length > 0) {
          lastBranchStop = secStops[secStops.length - 1];
          break;
        }
      }

      if (lastBranchStop) {
        let targetNextStopId = (br.targetType !== 'node' && br.targetType !== 'main_node' && br.targetStopId) ? br.targetStopId : null;
        lastBranchStop.nextStopId = targetNextStopId;
      }

      rawBranches.push(br);
    });
  });

  // Topologically order branches (parents strictly before children) and inherit root segIdx/side & depth
  const placedMap = new Map();
  let remaining = [...rawBranches];
  let guard = 0;
  while (remaining.length > 0 && guard++ < 50) {
    const nextRemaining = [];
    let progressed = false;
    for (const br of remaining) {
      if (!br.parentBranchId) {
        br.depth = 0;
        placedMap.set(String(br.id), br);
        result.branches.push(br);
        progressed = true;
      } else if (placedMap.has(String(br.parentBranchId))) {
        const parentBr = placedMap.get(String(br.parentBranchId));
        br.segIdx = parentBr.segIdx;
        br.side = parentBr.side;
        br.depth = (parentBr.depth || 0) + 1;
        placedMap.set(String(br.id), br);
        result.branches.push(br);
        progressed = true;
      } else {
        nextRemaining.push(br);
      }
    }
    if (!progressed) break;
    remaining = nextRemaining;
  }

  return result;
}

function checkStopInSeg(graph, segId, stopId) {
  if (!graph || !graph.segments[segId] || !stopId) return false;
  let curr = graph.segments[segId].firstStopId;
  const visited = new Set();
  while (curr && !visited.has(curr)) {
    visited.add(curr);
    if (String(curr) === String(stopId)) return true;
    curr = graph.stops[curr]?.nextStopId;
  }
  return false;
}

function getUniqueId(collection, prefix = '') {
  if (prefix) {
    let counter = 1;
    let id = `${prefix}_${counter}`;
    while (collection && collection[id]) {
      counter++;
      id = `${prefix}_${counter}`;
    }
    return id;
  }
  const existingNums = Object.keys(collection || {})
    .map(k => parseInt(k, 10))
    .filter(n => !isNaN(n) && n < 100000);
  let nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
  while (collection && collection[nextNum]) {
    nextNum++;
  }
  return nextNum;
}

/**
 * Migrates root branches whose takeoff slot sits at or beyond a split point onto `newNode`,
 * along with any dependent top-shoulder sub-branches.
 */
function migrateTakeoffsOnSegmentSplit(graph, targetSegId, segStops, splitAt, newNode, includeExactSlot = true) {
  const startNode = Object.values(graph.nodes).find(
    n => n && !n.isBranchNode && String(n.nextSegId) === String(targetSegId)
  );
  if (!startNode) return;
  const startEntries = ensureNodeAltBranches(startNode);
  if (startEntries.length === 0) return;

  const movedIds = new Set();
  const pendingSub = [];
  const stayOnStart = [];
  const moveToNew = ensureNodeAltBranches(newNode);
  for (const entry of startEntries) {
    if (entry.branchConfig?.parentBranchId) {
      pendingSub.push(entry);
      continue;
    }
    const spId = entry.branchConfig?.startAfterStopId;
    let eSplitSlot = 0;
    if (spId && segStops.length > 0) {
      const spIdx = segStops.findIndex(stId => String(stId) === String(spId));
      if (spIdx !== -1) eSplitSlot = spIdx + 1;
    }
    const shouldMove = includeExactSlot ? eSplitSlot >= splitAt : eSplitSlot > splitAt;
    if (shouldMove) {
      movedIds.add(String(entry.id));
      moveToNew.push({
        id: entry.id,
        altSegId: entry.altSegId,
        branchConfig: {
          ...(entry.branchConfig || {}),
          startAfterStopId: eSplitSlot === splitAt ? null : spId
        }
      });
    } else {
      stayOnStart.push(entry);
    }
  }
  let addedSub = true;
  const remainingSub = [...pendingSub];
  while (addedSub && remainingSub.length > 0) {
    addedSub = false;
    for (let idx = remainingSub.length - 1; idx >= 0; idx--) {
      const sub = remainingSub[idx];
      if (movedIds.has(String(sub.branchConfig?.parentBranchId))) {
        movedIds.add(String(sub.id));
        moveToNew.push(sub);
        remainingSub.splice(idx, 1);
        addedSub = true;
      }
    }
  }
  remainingSub.forEach(sub => stayOnStart.push(sub));
  startNode.altBranches = stayOnStart;
  syncNodeLegacyBranchFields(startNode);
  syncNodeLegacyBranchFields(newNode);
}

/**
 * Updates `targetNodeId` of branches merging onto any stop that remains on `oldSeg`.
 */
function retargetMergesForKeptStops(graph, keptStopIds, newNodeId) {
  if (!keptStopIds || keptStopIds.length === 0) return;
  const keptSet = new Set(keptStopIds.map(String));
  Object.values(graph.nodes).forEach(n => {
    if (!n) return;
    const entries = ensureNodeAltBranches(n);
    let touched = false;
    entries.forEach(entry => {
      if (entry?.branchConfig?.targetStopId && keptSet.has(String(entry.branchConfig.targetStopId))) {
        entry.branchConfig.targetNodeId = newNodeId;
        const { lastSeg } = getBranchChainInfo(graph, entry.id);
        if (lastSeg) lastSeg.nextNodeId = newNodeId;
        touched = true;
      }
    });
    if (touched) syncNodeLegacyBranchFields(n);
  });
}

export function addControlNodeGraph(graph, targetSegId, posMode = 'before', side = 'right', insertIdx = -1, mergedBranchIds = null) {
  const oldSeg = graph.segments[targetSegId];
  if (!oldSeg) return null;

  const newNodeId = getUniqueId(graph.nodes);
  const newSegId = getUniqueId(graph.segments);

  const newNode = {
    id: newNodeId,
    type: 'control',
    name: 'Контрольна ' + (Object.values(graph.nodes).filter(n => n.type === 'control').length + 1),
    nextSegId: newSegId,
    altSegId: null,
    side: oldSeg.side || side
  };
  graph.nodes[newNodeId] = newNode;

  const half = Math.max(1, Math.floor(oldSeg.travelTime / 2));

  // Collect existing stops of oldSeg
  const segStops = [];
  let curr = oldSeg.firstStopId;
  const visited = new Set();
  while (curr && !visited.has(curr)) {
    visited.add(curr);
    segStops.push(curr);
    curr = graph.stops[curr]?.nextStopId;
  }

  if (posMode === 'before_split') {
    // Insert control node right BEFORE the branch takeoff (at splitSlot = insertIdx)
    // and move the branch from startNode onto newNode!
    const splitAt = (insertIdx !== -1 && insertIdx >= 0) ? Math.min(insertIdx, segStops.length) : 0;
    let newSegFirstStopId = null;
    if (splitAt === 0) {
      newSegFirstStopId = oldSeg.firstStopId;
      oldSeg.firstStopId = null;
    } else if (splitAt < segStops.length) {
      const prevStopId = segStops[splitAt - 1];
      newSegFirstStopId = segStops[splitAt];
      if (prevStopId && graph.stops[prevStopId]) {
        graph.stops[prevStopId].nextStopId = null;
      }
    }

    const newSeg = {
      id: newSegId,
      travelTime: half,
      interval: oldSeg.interval,
      intervalMax: oldSeg.intervalMax,
      side: oldSeg.side || side,
      nextNodeId: oldSeg.nextNodeId,
      firstStopId: newSegFirstStopId
    };
    graph.segments[newSegId] = newSeg;

    oldSeg.travelTime = Math.max(1, oldSeg.travelTime - half);
    oldSeg.nextNodeId = newNodeId;

    migrateTakeoffsOnSegmentSplit(graph, targetSegId, segStops, splitAt, newNode, true);
    retargetMergesForKeptStops(graph, segStops.slice(0, splitAt), newNodeId);
  } else if (posMode === 'after_bottom_arc') {
    // Insert control node AFTER a bottom_arc merge (between the merge and turnaround terminus)
    // and retarget finished bottom_arc branches on this side to merge into newNode!
    const targetSide = oldSeg.side || side;
    const newSeg = {
      id: newSegId,
      travelTime: half,
      interval: oldSeg.interval,
      intervalMax: oldSeg.intervalMax,
      side: targetSide,
      nextNodeId: oldSeg.nextNodeId,
      firstStopId: null
    };
    graph.segments[newSegId] = newSeg;

    oldSeg.travelTime = Math.max(1, oldSeg.travelTime - half);
    oldSeg.nextNodeId = newNodeId;

    Object.values(graph.nodes).forEach(n => {
      if (!n) return;
      const entries = ensureNodeAltBranches(n);
      let touched = false;
      const nOutSeg = n.nextSegId ? graph.segments[n.nextSegId] : null;
      const brSide = nOutSeg?.side || (n.side === 'left' || n.side === 'bottom' ? 'left' : 'right');
      if (brSide !== targetSide) return;
      entries.forEach(entry => {
        if (!entry?.branchConfig?.finished || entry.branchConfig?.targetType !== 'bottom_arc') return;
        entry.branchConfig.targetType = entry.branchConfig.parentBranchId ? 'main_node' : 'node';
        entry.branchConfig.targetNodeId = newNodeId;
        entry.branchConfig.targetStopId = null;
        const { lastSeg, lastStop } = getBranchChainInfo(graph, entry.id);
        if (lastSeg) lastSeg.nextNodeId = newNodeId;
        if (lastStop) lastStop.nextStopId = null;
        touched = true;
      });
      if (touched) syncNodeLegacyBranchFields(n);
    });
  } else if (posMode === 'after_node_merge') {
    // Insert a shared control node right AFTER a branch merge (between merges or before oldSeg.nextNodeId)
    const targetSide = oldSeg.side || side;
    const prevNextNodeId = oldSeg.nextNodeId;
    const splitAt = (insertIdx !== -1 && insertIdx >= 0) ? Math.min(insertIdx, segStops.length) : segStops.length;
    let newSegFirstStopId = null;
    if (splitAt === 0) {
      newSegFirstStopId = oldSeg.firstStopId;
      oldSeg.firstStopId = null;
    } else if (splitAt < segStops.length) {
      const prevStopId = segStops[splitAt - 1];
      newSegFirstStopId = segStops[splitAt];
      if (prevStopId && graph.stops[prevStopId]) {
        graph.stops[prevStopId].nextStopId = null;
      }
    }

    const newSeg = {
      id: newSegId,
      travelTime: half,
      interval: oldSeg.interval,
      intervalMax: oldSeg.intervalMax,
      side: targetSide,
      nextNodeId: prevNextNodeId,
      firstStopId: newSegFirstStopId
    };
    graph.segments[newSegId] = newSeg;

    oldSeg.travelTime = Math.max(1, oldSeg.travelTime - half);
    oldSeg.nextNodeId = newNodeId;

    const oldSegStopIdSet = new Set(segStops.slice(0, splitAt).map(String));
    const onlyIds = (Array.isArray(mergedBranchIds) && mergedBranchIds.length > 0)
      ? new Set(mergedBranchIds.map(String))
      : null;

    Object.values(graph.nodes).forEach(n => {
      if (!n) return;
      const entries = ensureNodeAltBranches(n);
      let touched = false;
      entries.forEach(entry => {
        const cfg = entry?.branchConfig;
        if (!cfg?.finished || cfg.targetType === 'bottom_arc') return;
        if (cfg.parentBranchId && cfg.targetType !== 'main_node') return;
        const { lastSeg, lastStop } = getBranchChainInfo(graph, entry.id);

        if (onlyIds) {
          if (onlyIds.has(String(entry.id))) {
            cfg.targetType = cfg.parentBranchId ? 'main_node' : 'node';
            cfg.targetNodeId = newNodeId;
            cfg.targetStopId = null;
            if (lastSeg) lastSeg.nextNodeId = newNodeId;
            if (lastStop) lastStop.nextStopId = null;
            touched = true;
          } else if (cfg.targetStopId && oldSegStopIdSet.has(String(cfg.targetStopId))) {
            cfg.targetNodeId = newNodeId;
            if (lastSeg) lastSeg.nextNodeId = newNodeId;
            touched = true;
          } else if (
            cfg.targetType === 'current' &&
            !cfg.targetStopId &&
            String(n.nextSegId) === String(targetSegId)
          ) {
            // Keep outer current-segment branches anchored at prevNextNodeId below newNodeId
            cfg.targetType = cfg.parentBranchId ? 'main_node' : 'node';
            cfg.targetNodeId = prevNextNodeId;
            if (lastSeg) lastSeg.nextNodeId = prevNextNodeId;
            touched = true;
          }
          return;
        }

        if (cfg.targetStopId && graph.stops[cfg.targetStopId]) {
          if (oldSegStopIdSet.has(String(cfg.targetStopId))) {
            cfg.targetNodeId = newNodeId;
            if (lastSeg) lastSeg.nextNodeId = newNodeId;
            touched = true;
          }
          return;
        }

        const matchesPrevEnd = (prevNextNodeId !== null && prevNextNodeId !== undefined) && (
          String(cfg.targetNodeId) === String(prevNextNodeId) ||
          String(lastSeg?.nextNodeId) === String(prevNextNodeId) ||
          (cfg.targetType === 'current' && String(n.nextSegId) === String(targetSegId))
        );
        if (!matchesPrevEnd) return;
        cfg.targetType = cfg.parentBranchId ? 'main_node' : 'node';
        cfg.targetNodeId = newNodeId;
        cfg.targetStopId = null;
        if (lastSeg) lastSeg.nextNodeId = newNodeId;
        if (lastStop) lastStop.nextStopId = null;
        touched = true;
      });
      if (touched) syncNodeLegacyBranchFields(n);
    });
  } else if (insertIdx !== -1 && insertIdx < segStops.length) {
    // Explicit insert inside segment stops (e.g. inside bypassed loop)
    if (insertIdx === 0) {
      const newSeg = {
        id: newSegId,
        travelTime: half,
        interval: oldSeg.interval,
        intervalMax: oldSeg.intervalMax,
        side: oldSeg.side || side,
        nextNodeId: oldSeg.nextNodeId,
        firstStopId: oldSeg.firstStopId
      };
      graph.segments[newSegId] = newSeg;

      oldSeg.firstStopId = null;
      oldSeg.travelTime = Math.max(1, oldSeg.travelTime - half);
      oldSeg.nextNodeId = newNodeId;
    } else {
      const splitPrevStopId = segStops[insertIdx - 1];
      const splitFirstStopId = segStops[insertIdx];

      if (splitPrevStopId && graph.stops[splitPrevStopId]) {
        graph.stops[splitPrevStopId].nextStopId = null;
      }

      const newSeg = {
        id: newSegId,
        travelTime: half,
        interval: oldSeg.interval,
        intervalMax: oldSeg.intervalMax,
        side: oldSeg.side || side,
        nextNodeId: oldSeg.nextNodeId,
        firstStopId: splitFirstStopId
      };
      graph.segments[newSegId] = newSeg;

      oldSeg.travelTime = Math.max(1, oldSeg.travelTime - half);
      oldSeg.nextNodeId = newNodeId;
    }
    migrateTakeoffsOnSegmentSplit(graph, targetSegId, segStops, insertIdx, newNode, false);
    retargetMergesForKeptStops(graph, segStops.slice(0, insertIdx), newNodeId);
  } else if (posMode === 'before') {
    // FIRST ARROW (posMode === 'before'):
    // Add new control node after existing stops of this segment.
    // oldSeg keeps all existing stops (firstStopId remains untouched) and now ends at newNodeId.
    // newSeg is created between newNodeId and oldSeg.nextNodeId and is EMPTY (firstStopId: null).
    const newSeg = {
      id: newSegId,
      travelTime: half,
      interval: oldSeg.interval,
      intervalMax: oldSeg.intervalMax,
      side: oldSeg.side || side,
      nextNodeId: oldSeg.nextNodeId,
      firstStopId: null
    };
    graph.segments[newSegId] = newSeg;

    oldSeg.travelTime = Math.max(1, oldSeg.travelTime - half);
    oldSeg.nextNodeId = newNodeId;

    // Keep any branch merging into a stop of oldSeg synced with oldSeg's new end node
    retargetMergesForKeptStops(graph, segStops, newNodeId);
  } else if (posMode === 'bypassed_split') {
    // Find the branch that bypasses this segment
    const brNodeId = Object.keys(graph.nodes).find(nId => {
       const n = graph.nodes[nId];
       if (!n.altSegId || (!n.branchConfig?.finished && n.branchConfig?.bypassedMainState !== 'add_pills')) return false;
       if (graph.segments[n.nextSegId]?.id === targetSegId) return true;
       if (graph.segments[targetSegId] && checkStopInSeg(graph, targetSegId, n.branchConfig?.targetStopId)) return true;
       let currNodeId = n.id;
       const visited = new Set();
       while (currNodeId && !visited.has(currNodeId)) {
         visited.add(currNodeId);
         const segId = graph.nodes[currNodeId]?.nextSegId;
         if (segId === targetSegId) return true;
         const seg = graph.segments[segId];
         if (!seg || (n.branchConfig?.targetNodeId && String(seg.nextNodeId) === String(n.branchConfig.targetNodeId))) break;
         currNodeId = seg.nextNodeId;
       }
       return false;
    });
    
    let targetStopId = null;
    let brNode = brNodeId ? graph.nodes[brNodeId] : null;
    if (brNode && brNode.branchConfig) {
       targetStopId = brNode.branchConfig.targetStopId;
    }

    let isTargetInOldSeg = false;
    let prevStopBeforeTarget = null;

    if (targetStopId && oldSeg.firstStopId) {
      let curr = oldSeg.firstStopId;
      const visited = new Set();
      while (curr && !visited.has(curr)) {
        visited.add(curr);
        if (String(curr) === String(targetStopId)) {
          isTargetInOldSeg = true;
          break;
        }
        prevStopBeforeTarget = curr;
        curr = graph.stops[curr]?.nextStopId;
      }
    }

    let newSegFirstStopId = null;
    if (isTargetInOldSeg) {
      newSegFirstStopId = targetStopId;
      if (String(oldSeg.firstStopId) === String(targetStopId)) {
        oldSeg.firstStopId = null;
      } else if (prevStopBeforeTarget && graph.stops[prevStopBeforeTarget]) {
        graph.stops[prevStopBeforeTarget].nextStopId = null;
      }
    } else {
      newSegFirstStopId = null;
    }

    const newSeg = {
      id: newSegId,
      travelTime: half,
      interval: oldSeg.interval,
      intervalMax: oldSeg.intervalMax,
      side: oldSeg.side || side,
      nextNodeId: oldSeg.nextNodeId,
      firstStopId: newSegFirstStopId
    };
    graph.segments[newSegId] = newSeg;

    oldSeg.travelTime = Math.max(1, oldSeg.travelTime - half);
    oldSeg.nextNodeId = newNodeId;

    if (brNode && brNode.branchConfig) {
      if (isTargetInOldSeg && targetStopId) {
        brNode.branchConfig.targetStopId = targetStopId;
      }
      brNode.branchConfig.targetNodeId = newSeg.nextNodeId;
    }
  } else {
    // SECOND ARROW (posMode === 'after'):
    // Add a new control node after the end control point of this segment,
    // creating a new empty section below starting from the end of the previous control point.
    const endNodeId = oldSeg.nextNodeId;
    const endNode = endNodeId ? graph.nodes[endNodeId] : null;

    if (endNode && endNode.nextSegId && graph.segments[endNode.nextSegId]) {
      const segAfter = graph.segments[endNode.nextSegId];
      // Create newSeg after newNodeId pointing to segAfter's target, with segAfter's stops
      const newSeg = {
        id: newSegId,
        travelTime: Math.max(1, Math.floor(segAfter.travelTime / 2)),
        interval: segAfter.interval,
        intervalMax: segAfter.intervalMax,
        side: segAfter.side || side,
        nextNodeId: segAfter.nextNodeId,
        firstStopId: segAfter.firstStopId
      };
      graph.segments[newSegId] = newSeg;

      // segAfter becomes the NEW EMPTY segment from endNodeId to newNodeId
      segAfter.travelTime = Math.max(1, segAfter.travelTime - Math.floor(segAfter.travelTime / 2));
      segAfter.nextNodeId = newNodeId;
      segAfter.firstStopId = null; // EMPTY!
    } else {
      // Fallback if endNode has no nextSegId (e.g. at end of graph/rail)
      const newSeg = {
        id: newSegId,
        travelTime: half,
        interval: oldSeg.interval,
        intervalMax: oldSeg.intervalMax,
        side: oldSeg.side || side,
        nextNodeId: null,
        firstStopId: null
      };
      graph.segments[newSegId] = newSeg;
      if (endNode) {
        endNode.nextSegId = newSegId;
      }
    }
  }

  return newNodeId;
}

export function addStopGraph(graph, segId, side, insertIdx = -1) {
  const seg = graph.segments[segId];
  if (!seg) return;

  const newStopId = getUniqueId(graph.stops);
  const newStop = { id: newStopId, name: 'Нова зупинка', side, nextStopId: null };
  graph.stops[newStop.id] = newStop;

  if (insertIdx === 0 || !seg.firstStopId) {
    newStop.nextStopId = seg.firstStopId;
    seg.firstStopId = newStop.id;
  } else {
    let curr = seg.firstStopId;
    const visited = new Set();
    const segStops = [];

    while (curr && !visited.has(curr)) {
      visited.add(curr);
      segStops.push(curr);
      if (insertIdx !== -1 && segStops.length > insertIdx) break;
      curr = graph.stops[curr]?.nextStopId;
    }

    if (insertIdx === -1 || insertIdx >= segStops.length) {
      const lastStopId = segStops[segStops.length - 1];
      if (lastStopId && graph.stops[lastStopId]) {
        newStop.nextStopId = graph.stops[lastStopId].nextStopId;
        graph.stops[lastStopId].nextStopId = newStop.id;
      } else {
        seg.firstStopId = newStop.id;
      }
    } else {
      const targetStopId = segStops[insertIdx];
      const prevStopId = segStops[insertIdx - 1];
      if (prevStopId && graph.stops[prevStopId]) {
        newStop.nextStopId = targetStopId;
        graph.stops[prevStopId].nextStopId = newStop.id;
      } else {
        newStop.nextStopId = seg.firstStopId;
        seg.firstStopId = newStop.id;
      }
    }
  }

  return newStop.id;
}

export function removeStopGraph(graph, segId, stopId) {
  const seg = graph.segments[segId];
  if (!seg || !seg.firstStopId) return;

  const stopKey = Object.keys(graph.stops).find(k => String(k) === String(stopId)) || stopId;
  const nextStopId = graph.stops[stopKey]?.nextStopId || null;
  let prevStopId = null;

  if (String(seg.firstStopId) === String(stopId)) {
    seg.firstStopId = nextStopId;
  } else {
    let curr = seg.firstStopId;
    let prev = null;
    while (curr && String(curr) !== String(stopId)) {
      prev = curr;
      curr = graph.stops[curr]?.nextStopId;
    }
    if (String(curr) === String(stopId) && prev) {
      prevStopId = prev;
      if (graph.stops[prev]) {
        graph.stops[prev].nextStopId = nextStopId;
      }
    }
  }

  delete graph.stops[stopKey];

  // Update any branch starts/targets that were pointing to this deleted stop
  Object.values(graph.nodes).forEach(n => {
    if (!n) return;
    const entries = ensureNodeAltBranches(n);
    let touched = false;
    entries.forEach(entry => {
      const cfg = entry.branchConfig;
      if (!cfg) return;
      if (String(cfg.startAfterStopId) === String(stopId)) {
        cfg.startAfterStopId = prevStopId || null;
        touched = true;
      }
      if (String(cfg.targetStopId) === String(stopId)) {
        cfg.targetStopId = nextStopId || null;
        if (!nextStopId) {
          if (cfg.parentBranchId) {
            cfg.targetType = 'parent_end';
            cfg.targetNodeId = null;
          } else {
            const endNode = graph.nodes[seg.nextNodeId];
            if (isTurnaroundNode(graph, endNode)) {
              cfg.targetType = 'bottom_arc';
              cfg.targetNodeId = null;
            } else {
              cfg.targetType = 'current';
              cfg.targetNodeId = seg.nextNodeId;
            }
          }
        }
        touched = true;
      }
    });
    if (touched) syncNodeLegacyBranchFields(n);
  });
}

function isTurnaroundNode(graph, node) {
  if (!node || node.isBranchNode) return false;
  if (node.side === 'top' || node.side === 'bottom') return true;
  if (!node.side && (String(node.id) === String(graph.startNodeId) || node.isTerminus)) return true;
  return false;
}

function collectMainStopIds(graph) {
  const stopIds = new Set();
  if (!graph?.startNodeId) return stopIds;
  const visitedNodes = new Set();
  let currNodeId = graph.startNodeId;
  while (currNodeId && !visitedNodes.has(String(currNodeId))) {
    visitedNodes.add(String(currNodeId));
    const node = graph.nodes[currNodeId];
    if (!node || !node.nextSegId) break;
    const seg = graph.segments[node.nextSegId];
    if (!seg) break;
    let stId = seg.firstStopId;
    const visitedStops = new Set();
    while (stId && !visitedStops.has(String(stId))) {
      visitedStops.add(String(stId));
      stopIds.add(String(stId));
      stId = graph.stops[stId]?.nextStopId;
    }
    currNodeId = seg.nextNodeId;
  }
  return stopIds;
}

function deleteSegmentStops(graph, seg, protectedStopIds = new Set()) {
  const deleted = new Set();
  if (!seg || !seg.firstStopId) return deleted;
  let curr = seg.firstStopId;
  const visited = new Set();
  while (curr && !visited.has(String(curr))) {
    if (protectedStopIds.has(String(curr))) break;
    visited.add(String(curr));
    const next = graph.stops[curr]?.nextStopId;
    delete graph.stops[curr];
    deleted.add(String(curr));
    curr = next;
  }
  seg.firstStopId = null;
  return deleted;
}

function getBranchChainInfo(graph, brIdOrNodeId) {
  const found = findBranchEntry(graph, brIdOrNodeId);
  const branchNodes = [];
  const branchSegs = [];
  if (!found || !found.entry?.altSegId) return { branchNodes, branchSegs, lastSeg: null, lastStop: null, node: null, entry: null };

  const mainStopIds = collectMainStopIds(graph);
  const visitedSegs = new Set();
  let currSegId = found.entry.altSegId;
  while (currSegId && !visitedSegs.has(String(currSegId))) {
    visitedSegs.add(String(currSegId));
    const seg = graph.segments[currSegId];
    if (!seg) break;
    branchSegs.push(seg);
    const nextN = graph.nodes[seg.nextNodeId];
    if (canContinueBranchChain(nextN, found.entry)) {
      branchNodes.push(nextN);
      currSegId = nextN.nextSegId;
    } else {
      break;
    }
  }

  let lastStop = null;
  for (let i = branchSegs.length - 1; i >= 0; i--) {
    let stId = branchSegs[i].firstStopId;
    const visitedSt = new Set();
    let tail = null;
    while (stId && !visitedSt.has(String(stId)) && !mainStopIds.has(String(stId))) {
      visitedSt.add(String(stId));
      const st = graph.stops[stId];
      if (!st) break;
      tail = st;
      stId = st.nextStopId;
    }
    if (tail) {
      lastStop = tail;
      break;
    }
  }

  return {
    branchNodes,
    branchSegs,
    lastSeg: branchSegs[branchSegs.length - 1] || null,
    lastStop,
    node: found.node,
    entry: found.entry
  };
}

function getDownstreamInfoFromNode(graph, startNodeId) {
  const startNode = graph.nodes[startNodeId];
  const downstreamNodeIds = [];
  const downstreamStopIds = new Set();
  const segByStopId = new Map();
  if (!startNode || !startNode.nextSegId) {
    return { downstreamNodeIds, downstreamStopIds, segByStopId, turnaroundNodeId: null };
  }

  const firstSeg = graph.segments[startNode.nextSegId];
  const targetSide = firstSeg?.side || (startNode.side === 'left' || startNode.side === 'bottom' ? 'left' : 'right');

  const visitedNodes = new Set([String(startNodeId)]);
  let currSeg = firstSeg;
  let turnaroundNodeId = null;

  while (currSeg && (currSeg.side || 'right') === targetSide) {
    let stId = currSeg.firstStopId;
    const visitedSt = new Set();
    while (stId && !visitedSt.has(String(stId))) {
      visitedSt.add(String(stId));
      downstreamStopIds.add(String(stId));
      segByStopId.set(String(stId), currSeg);
      stId = graph.stops[stId]?.nextStopId;
    }

    const nextId = currSeg.nextNodeId;
    if (!nextId || visitedNodes.has(String(nextId))) break;
    visitedNodes.add(String(nextId));
    downstreamNodeIds.push(String(nextId));

    const nextNode = graph.nodes[nextId];
    if (!nextNode) break;
    if (isTurnaroundNode(graph, nextNode)) {
      turnaroundNodeId = nextNode.id;
      break;
    }
    currSeg = nextNode.nextSegId ? graph.segments[nextNode.nextSegId] : null;
  }

  return { downstreamNodeIds, downstreamStopIds, segByStopId, turnaroundNodeId };
}

export function removeBranchGraph(graph, brIdOrNodeId) {
  const found = findBranchEntry(graph, brIdOrNodeId);
  if (!found || !found.entry?.altSegId) return false;
  const { node: startNode, entry } = found;
  const targetBrId = String(entry.id);

  // Recursively remove all direct child sub-branches first
  const childEntries = getAllBranchEntries(graph)
    .filter(x => String(x.entry.branchConfig?.parentBranchId || '') === targetBrId);
  childEntries.forEach(child => {
    removeBranchGraph(graph, child.entry.id);
  });

  const mainStopIds = collectMainStopIds(graph);
  const { branchNodes, branchSegs } = getBranchChainInfo(graph, entry.id);

  branchSegs.forEach(seg => {
    deleteSegmentStops(graph, seg, mainStopIds);
    delete graph.segments[seg.id];
  });
  branchNodes.forEach(bn => {
    removeAllBranchesOnNode(graph, bn.id);
    delete graph.nodes[bn.id];
  });

  const entries = ensureNodeAltBranches(startNode);
  startNode.altBranches = entries.filter(e => String(e.id) !== targetBrId);
  syncNodeLegacyBranchFields(startNode);
  return true;
}

function removeAllBranchesOnNode(graph, nodeId) {
  const node = graph.nodes[nodeId];
  if (!node) return;
  const entries = [...getNodeBranchEntries(node)];
  entries.forEach(entry => removeBranchGraph(graph, entry.id));
}

export function reattachBranchGraph(graph, fromNodeId, toNodeId, specificBrId = null) {
  const fromNode = graph.nodes[fromNodeId];
  const toNode = graph.nodes[toNodeId];
  if (!fromNode || !toNode || String(fromNode.id) === String(toNode.id)) {
    return false;
  }
  const fromEntries = ensureNodeAltBranches(fromNode);
  const movingEntries = specificBrId
    ? fromEntries.filter(e => String(e.id) === String(specificBrId))
    : [...fromEntries];
  if (movingEntries.length === 0) return false;

  const toEntries = ensureNodeAltBranches(toNode);
  const toOutSeg = toNode.nextSegId ? graph.segments[toNode.nextSegId] : null;
  const newSide = toOutSeg?.side || (toNode.side === 'left' || toNode.side === 'bottom' ? 'left' : 'right');
  const { downstreamNodeIds, downstreamStopIds, segByStopId, turnaroundNodeId } = getDownstreamInfoFromNode(graph, toNode.id);

  movingEntries.forEach(entry => {
    const { branchSegs, lastSeg, lastStop } = getBranchChainInfo(graph, entry.id);
    branchSegs.forEach(seg => { seg.side = newSide; });

    const cfg = { ...(entry.branchConfig || {}), startAfterStopId: null };

    if (cfg.targetType === 'bottom_arc') {
      cfg.targetStopId = null;
      cfg.targetNodeId = null;
      if (lastSeg && turnaroundNodeId) lastSeg.nextNodeId = turnaroundNodeId;
      if (lastStop) lastStop.nextStopId = null;
    } else if (cfg.targetStopId && downstreamStopIds.has(String(cfg.targetStopId))) {
      const targetSeg = segByStopId.get(String(cfg.targetStopId));
      cfg.targetNodeId = targetSeg?.nextNodeId || cfg.targetNodeId;
      if (lastSeg && cfg.targetNodeId) lastSeg.nextNodeId = cfg.targetNodeId;
      if (lastStop) lastStop.nextStopId = cfg.targetStopId;
    } else if (cfg.targetNodeId && downstreamNodeIds.includes(String(cfg.targetNodeId))) {
      cfg.targetStopId = null;
      if (turnaroundNodeId && String(cfg.targetNodeId) === String(turnaroundNodeId)) {
        cfg.targetType = 'bottom_arc';
        cfg.targetNodeId = null;
        if (lastSeg) lastSeg.nextNodeId = turnaroundNodeId;
      } else {
        cfg.targetType = 'node';
        if (lastSeg) lastSeg.nextNodeId = cfg.targetNodeId;
      }
      if (lastStop) lastStop.nextStopId = null;
    } else {
      if (toOutSeg && turnaroundNodeId && String(toOutSeg.nextNodeId) === String(turnaroundNodeId) && !toOutSeg.firstStopId) {
        cfg.targetType = 'bottom_arc';
        cfg.targetNodeId = null;
        cfg.targetStopId = null;
        if (lastSeg) lastSeg.nextNodeId = turnaroundNodeId;
        if (lastStop) lastStop.nextStopId = null;
      } else {
        cfg.targetType = 'current';
        cfg.targetNodeId = toOutSeg?.nextNodeId || null;
        cfg.targetStopId = toOutSeg?.firstStopId || null;
        if (lastSeg && cfg.targetNodeId) lastSeg.nextNodeId = cfg.targetNodeId;
        if (lastStop) lastStop.nextStopId = cfg.targetStopId || null;
      }
    }

    toEntries.push({
      id: entry.id,
      altSegId: entry.altSegId,
      branchConfig: cfg
    });
  });

  const movedIds = new Set(movingEntries.map(e => String(e.id)));
  fromNode.altBranches = fromEntries.filter(e => !movedIds.has(String(e.id)));
  syncNodeLegacyBranchFields(fromNode);
  syncNodeLegacyBranchFields(toNode);
  return true;
}

function repairIncomingBranchesAfterRemoval(graph, removedNodeId, preferredReplacementNodeId, fallbackDownstreamNodeId, deletedStopIds = new Set()) {
  Object.values(graph.nodes || {}).forEach(n => {
    if (!n) return;
    const entries = [...ensureNodeAltBranches(n)];
    if (entries.length === 0) return;

    const { downstreamNodeIds, downstreamStopIds, segByStopId, turnaroundNodeId } = getDownstreamInfoFromNode(graph, n.id);

    entries.forEach(entry => {
      const { lastSeg, lastStop } = getBranchChainInfo(graph, entry.id);
      const cfg = entry.branchConfig || (entry.branchConfig = {});
      if (cfg.parentBranchId) {
        // Sub-branches targeting parent branch are unaffected by main-rail node removals,
        // except main_node targets pointing to removedNodeId -> gracefully fall back to parent_end.
        if (cfg.targetType === 'main_node' && removedNodeId !== null && removedNodeId !== undefined && String(cfg.targetNodeId) === String(removedNodeId)) {
          cfg.targetType = 'parent_end';
          cfg.targetNodeId = null;
          cfg.targetStopId = null;
          if (lastStop) lastStop.nextStopId = null;
        }
        return;
      }
      if (cfg.startAfterStopId && (deletedStopIds.has(String(cfg.startAfterStopId)) || !graph.stops[cfg.startAfterStopId])) {
        cfg.startAfterStopId = null;
      }

      const stopWasDeleted = cfg.targetStopId && (deletedStopIds.has(String(cfg.targetStopId)) || !graph.stops[cfg.targetStopId]);
      const nodeWasRemoved = (removedNodeId !== null && removedNodeId !== undefined) && (
        String(cfg.targetNodeId) === String(removedNodeId) ||
        String(lastSeg?.nextNodeId) === String(removedNodeId)
      );

      if (!stopWasDeleted && !nodeWasRemoved) {
        if (cfg.targetStopId && !downstreamStopIds.has(String(cfg.targetStopId))) {
          cfg.targetStopId = null;
        }
        return;
      }

      if (stopWasDeleted) {
        cfg.targetStopId = null;
      }

      if (cfg.targetType === 'bottom_arc') {
        cfg.targetNodeId = null;
        if (lastSeg && turnaroundNodeId) lastSeg.nextNodeId = turnaroundNodeId;
        if (lastStop) lastStop.nextStopId = null;
        return;
      }

      if (cfg.targetStopId && downstreamStopIds.has(String(cfg.targetStopId))) {
        const targetSeg = segByStopId.get(String(cfg.targetStopId));
        if (targetSeg) {
          cfg.targetNodeId = targetSeg.nextNodeId;
          if (lastSeg) lastSeg.nextNodeId = targetSeg.nextNodeId;
          if (lastStop) lastStop.nextStopId = cfg.targetStopId;
          return;
        }
      }

      let nextTargetId = null;
      if (preferredReplacementNodeId && String(preferredReplacementNodeId) !== String(n.id) && downstreamNodeIds.includes(String(preferredReplacementNodeId))) {
        nextTargetId = preferredReplacementNodeId;
      } else if (fallbackDownstreamNodeId && String(fallbackDownstreamNodeId) !== String(n.id) && downstreamNodeIds.includes(String(fallbackDownstreamNodeId))) {
        nextTargetId = fallbackDownstreamNodeId;
      } else if (downstreamNodeIds.length > 0) {
        const outSeg = n.nextSegId ? graph.segments[n.nextSegId] : null;
        nextTargetId = outSeg?.nextNodeId || downstreamNodeIds[0];
      }

      if (nextTargetId && turnaroundNodeId && String(nextTargetId) === String(turnaroundNodeId)) {
        cfg.targetType = 'bottom_arc';
        cfg.targetNodeId = null;
        cfg.targetStopId = null;
        if (lastSeg) lastSeg.nextNodeId = turnaroundNodeId;
        if (lastStop) lastStop.nextStopId = null;
      } else if (nextTargetId) {
        cfg.targetType = 'node';
        cfg.targetNodeId = nextTargetId;
        cfg.targetStopId = null;
        if (lastSeg) lastSeg.nextNodeId = nextTargetId;
        if (lastStop) lastStop.nextStopId = null;
      } else {
        removeBranchGraph(graph, entry.id);
      }
    });

    syncNodeLegacyBranchFields(n);
  });
}

export function clearSegmentStopsGraph(graph, segId) {
  const seg = graph.segments[segId];
  if (!seg) return false;
  const protectedStops = seg.isBranch ? collectMainStopIds(graph) : new Set();
  const deletedStopIds = deleteSegmentStops(graph, seg, protectedStops);
  if (!seg.isBranch && deletedStopIds.size > 0) {
    Object.values(graph.nodes || {}).forEach(n => {
      if (!n) return;
      const entries = ensureNodeAltBranches(n);
      let touched = false;
      entries.forEach(entry => {
        if (entry?.branchConfig?.startAfterStopId && deletedStopIds.has(String(entry.branchConfig.startAfterStopId))) {
          entry.branchConfig.startAfterStopId = null;
          touched = true;
        }
      });
      if (touched) syncNodeLegacyBranchFields(n);
    });
    repairIncomingBranchesAfterRemoval(graph, null, seg.nextNodeId, seg.nextNodeId, deletedStopIds);
  }
  return true;
}

export function removeNodeGraph(graph, nodeId, options = {}) {
  const node = graph.nodes[nodeId];
  if (!node || node.type !== 'control' || isTurnaroundNode(graph, node)) return false;

  const prevSeg = Object.values(graph.segments).find(s => !s.isBranch && String(s.nextNodeId) === String(nodeId));
  if (!prevSeg) return false;

  const nextSegId = node.nextSegId;
  const nextSeg = graph.segments[nextSegId];
  if (!nextSeg) return false;

  const branchAction = options.branchAction || 'delete';
  const reattachNodeId = options.reattachNodeId ?? null;
  const hadBranch = getNodeBranchEntries(node).length > 0;

  if (hadBranch && branchAction !== 'reattach') {
    removeAllBranchesOnNode(graph, nodeId);
  }

  prevSeg.travelTime = Number(prevSeg.travelTime || 0) + Number(nextSeg.travelTime || 0);
  prevSeg.nextNodeId = nextSeg.nextNodeId;

  let lastPrevStopId = prevSeg.firstStopId;
  if (lastPrevStopId) {
    let curr = lastPrevStopId;
    const visited = new Set();
    while (curr && !visited.has(String(curr)) && graph.stops[curr]?.nextStopId) {
      visited.add(String(curr));
      curr = graph.stops[curr].nextStopId;
    }
    if (curr && graph.stops[curr]) {
      graph.stops[curr].nextStopId = nextSeg.firstStopId;
    }
  } else {
    prevSeg.firstStopId = nextSeg.firstStopId;
  }

  delete graph.segments[nextSegId];

  if (hadBranch && branchAction === 'reattach' && reattachNodeId && String(reattachNodeId) !== String(nodeId)) {
    const moved = reattachBranchGraph(graph, nodeId, reattachNodeId);
    if (!moved) {
      removeAllBranchesOnNode(graph, nodeId);
    }
  }

  delete graph.nodes[nodeId];
  repairIncomingBranchesAfterRemoval(graph, nodeId, prevSeg.nextNodeId, prevSeg.nextNodeId, new Set());
  return true;
}

export function removeMainSegmentGraph(graph, segId, options = {}) {
  const seg = graph.segments[segId];
  if (!seg || seg.isBranch) return { ok: false };

  const fromNode = Object.values(graph.nodes).find(n => !n.isBranchNode && String(n.nextSegId) === String(segId));
  const toNode = graph.nodes[seg.nextNodeId];
  if (!fromNode || !toNode) return { ok: false };

  const canRemoveFrom = !isTurnaroundNode(graph, fromNode);
  const canRemoveTo = !isTurnaroundNode(graph, toNode);

  if (!canRemoveFrom && !canRemoveTo) {
    clearSegmentStopsGraph(graph, segId);
    return { ok: true, mode: 'cleared_stops' };
  }

  const removeEndpoint = (options.removeEndpoint === 'from' && canRemoveFrom)
    ? 'from'
    : (canRemoveTo ? 'to' : 'from');
  const branchAction = options.branchAction || 'delete';
  const reattachNodeId = options.reattachNodeId ?? null;

  const deletedStopIds = deleteSegmentStops(graph, seg);

  if (removeEndpoint === 'to') {
    const afterSegId = toNode.nextSegId;
    const afterSeg = afterSegId ? graph.segments[afterSegId] : null;
    if (!afterSeg) return { ok: false };

    const hadBranch = getNodeBranchEntries(toNode).length > 0;
    if (hadBranch && branchAction !== 'reattach') {
      removeAllBranchesOnNode(graph, toNode.id);
    }

    fromNode.nextSegId = afterSegId;
    delete graph.segments[segId];

    if (hadBranch && branchAction === 'reattach' && reattachNodeId && String(reattachNodeId) !== String(toNode.id)) {
      const moved = reattachBranchGraph(graph, toNode.id, reattachNodeId);
      if (!moved) removeAllBranchesOnNode(graph, toNode.id);
    }

    delete graph.nodes[toNode.id];
    repairIncomingBranchesAfterRemoval(graph, toNode.id, fromNode.id, afterSeg.nextNodeId, deletedStopIds);
    return { ok: true, mode: 'deleted_segment', survivingSegId: afterSegId, removedNodeId: toNode.id };
  } else {
    const prevSeg = Object.values(graph.segments).find(s => !s.isBranch && String(s.nextNodeId) === String(fromNode.id));
    if (!prevSeg) return { ok: false };

    const hadBranch = getNodeBranchEntries(fromNode).length > 0;
    if (hadBranch && branchAction !== 'reattach') {
      removeAllBranchesOnNode(graph, fromNode.id);
    }

    prevSeg.nextNodeId = toNode.id;
    delete graph.segments[segId];

    if (hadBranch && branchAction === 'reattach' && reattachNodeId && String(reattachNodeId) !== String(fromNode.id)) {
      const moved = reattachBranchGraph(graph, fromNode.id, reattachNodeId);
      if (!moved) removeAllBranchesOnNode(graph, fromNode.id);
    }

    delete graph.nodes[fromNode.id];
    repairIncomingBranchesAfterRemoval(graph, fromNode.id, toNode.id, toNode.nextSegId ? graph.segments[toNode.nextSegId]?.nextNodeId : null, deletedStopIds);
    return { ok: true, mode: 'deleted_segment', survivingSegId: prevSeg.id, removedNodeId: fromNode.id };
  }
}

export function removeBranchSectionGraph(graph, brIdOrNodeId, sectionIdx, options = {}) {
  const found = findBranchEntry(graph, brIdOrNodeId);
  if (!found || !found.entry?.altSegId) return { ok: false };
  const { node: startNode, entry } = found;

  const { branchNodes, branchSegs } = getBranchChainInfo(graph, entry.id);
  if (branchSegs.length <= 1) {
    removeBranchGraph(graph, entry.id);
    return { ok: true, mode: 'deleted_branch' };
  }

  const sec = branchSegs[sectionIdx];
  if (!sec) return { ok: false };

  const mainStopIds = collectMainStopIds(graph);
  deleteSegmentStops(graph, sec, mainStopIds);

  if (sectionIdx === 0) {
    const removedBrNode = branchNodes[0];
    const nextSeg = branchSegs[1];
    entry.altSegId = nextSeg.id;
    syncNodeLegacyBranchFields(startNode);
    delete graph.segments[sec.id];
    if (removedBrNode) {
      cleanupRemovedBranchNodeSubBranches(graph, removedBrNode.id);
      delete graph.nodes[removedBrNode.id];
    }
    return { ok: true, mode: 'deleted_section', survivingSegId: nextSeg.id };
  } else if (sectionIdx === branchSegs.length - 1) {
    const removedBrNode = branchNodes[sectionIdx - 1];
    const prevSeg = branchSegs[sectionIdx - 1];
    prevSeg.nextNodeId = sec.nextNodeId;
    delete graph.segments[sec.id];
    if (removedBrNode) {
      cleanupRemovedBranchNodeSubBranches(graph, removedBrNode.id);
      delete graph.nodes[removedBrNode.id];
    }

    const targetStopId = entry.branchConfig?.targetStopId || null;
    if (targetStopId && prevSeg.firstStopId) {
      let curr = prevSeg.firstStopId;
      const visited = new Set();
      while (curr && !visited.has(String(curr)) && graph.stops[curr]?.nextStopId && !mainStopIds.has(String(graph.stops[curr].nextStopId))) {
        visited.add(String(curr));
        curr = graph.stops[curr].nextStopId;
      }
      if (curr && graph.stops[curr]) graph.stops[curr].nextStopId = targetStopId;
    }
    return { ok: true, mode: 'deleted_section', survivingSegId: prevSeg.id };
  } else {
    const removeEndpoint = options.removeEndpoint === 'from' ? 'from' : 'to';
    if (removeEndpoint === 'from') {
      const removedBrNode = branchNodes[sectionIdx - 1];
      const prevSeg = branchSegs[sectionIdx - 1];
      const keptEndNode = branchNodes[sectionIdx];
      prevSeg.nextNodeId = keptEndNode.id;
      delete graph.segments[sec.id];
      if (removedBrNode) {
        cleanupRemovedBranchNodeSubBranches(graph, removedBrNode.id);
        delete graph.nodes[removedBrNode.id];
      }
      return { ok: true, mode: 'deleted_section', survivingSegId: prevSeg.id };
    } else {
      const keptStartNode = branchNodes[sectionIdx - 1];
      const removedBrNode = branchNodes[sectionIdx];
      const nextSeg = branchSegs[sectionIdx + 1];
      keptStartNode.nextSegId = nextSeg.id;
      delete graph.segments[sec.id];
      if (removedBrNode) {
        cleanupRemovedBranchNodeSubBranches(graph, removedBrNode.id);
        delete graph.nodes[removedBrNode.id];
      }
      return { ok: true, mode: 'deleted_section', survivingSegId: nextSeg.id };
    }
  }
}

function cleanupRemovedBranchNodeSubBranches(graph, removedBrNodeId) {
  if (!removedBrNodeId) return;
  removeAllBranchesOnNode(graph, removedBrNodeId);
  Object.values(graph.nodes || {}).forEach(n => {
    if (!n) return;
    const entries = ensureNodeAltBranches(n);
    let touched = false;
    entries.forEach(e => {
      if (e.branchConfig?.parentBranchId && String(e.branchConfig.targetNodeId) === String(removedBrNodeId)) {
        e.branchConfig.targetType = 'parent_end';
        e.branchConfig.targetNodeId = null;
        e.branchConfig.targetStopId = null;
        touched = true;
      }
    });
    if (touched) syncNodeLegacyBranchFields(n);
  });
}

export function addSubBranchGraph(graph, parentBrId, parentNodeId = null) {
  const parentFound = findBranchEntry(graph, parentBrId);
  if (!parentFound || !parentFound.entry?.altSegId) return null;

  const { branchSegs } = getBranchChainInfo(graph, parentFound.entry.id);
  if (branchSegs.length === 0) return null;

  let ownerNode = parentFound.node;
  let parentSec = branchSegs[0];
  let resolvedParentNodeId = null;

  if (parentNodeId !== null && parentNodeId !== undefined && graph.nodes[parentNodeId]) {
    ownerNode = graph.nodes[parentNodeId];
    resolvedParentNodeId = ownerNode.id;
    parentSec = (ownerNode.nextSegId && graph.segments[ownerNode.nextSegId])
      ? graph.segments[ownerNode.nextSegId]
      : branchSegs[branchSegs.length - 1];
  }

  const brSegId = getUniqueId(graph.segments, 'br_seg');
  const side = parentSec?.side || 'right';

  graph.segments[brSegId] = {
    id: brSegId,
    isBranch: true,
    travelTime: 5,
    interval: parentSec?.interval || '20',
    intervalMax: parentSec?.intervalMax || '25',
    side,
    nextNodeId: null,
    firstStopId: null
  };

  const totalExisting = getAllBranchEntries(graph).length;
  const brId = makeUniqueBranchId(graph, 'sub');
  const entries = ensureNodeAltBranches(ownerNode);
  entries.push({
    id: brId,
    altSegId: brSegId,
    branchConfig: {
      name: 'Альтернатива ' + (totalExisting + 1),
      finished: false,
      parentBranchId: parentFound.entry.id,
      parentNodeId: resolvedParentNodeId,
      targetType: 'parent_end',
      targetNodeId: null,
      targetStopId: null,
      startAfterStopId: null,
      bypassedMainState: 'add_pills'
    }
  });
  syncNodeLegacyBranchFields(ownerNode);
  return brId;
}

export function addBranchGraph(graph, parentSegId) {
  const parentSeg = graph.segments[parentSegId];
  if (!parentSeg) return;

  const startNode = Object.values(graph.nodes).find(n => n.nextSegId === parentSegId);
  if (!startNode) return;

  const brSegId = getUniqueId(graph.segments, 'br_seg');

  graph.segments[brSegId] = {
    id: brSegId,
    isBranch: true,
    travelTime: 5,
    interval: parentSeg.interval || '20',
    intervalMax: parentSeg.intervalMax || '25',
    side: parentSeg.side,
    nextNodeId: parentSeg.nextNodeId,
    firstStopId: null
  };

  const totalExisting = getAllBranchEntries(graph).length;
  const brId = makeUniqueBranchId(graph, startNode.id);
  const entries = ensureNodeAltBranches(startNode);
  entries.push({
    id: brId,
    altSegId: brSegId,
    branchConfig: {
      name: 'Альтернатива ' + (totalExisting + 1),
      finished: false,
      targetType: 'current',
      targetNodeId: parentSeg.nextNodeId,
      targetStopId: parentSeg.firstStopId || null,
      startAfterStopId: null,
      bypassedMainState: 'add_pills'
    }
  });
  syncNodeLegacyBranchFields(startNode);
  return brSegId;
}

export function addBranchNodeGraph(graph, brIdOrNodeId, sectionIdx = 0, posMode = 'after', insertIdx = -1) {
  const found = findBranchEntry(graph, brIdOrNodeId);
  if (!found || !found.entry?.altSegId) return null;

  // Collect all branch segments in order
  const branchSegs = [];
  let currAltSegId = found.entry.altSegId;
  const visitedAlt = new Set();
  while (currAltSegId && !visitedAlt.has(currAltSegId)) {
    visitedAlt.add(currAltSegId);
    const altSeg = graph.segments[currAltSegId];
    if (!altSeg) break;
    branchSegs.push(altSeg);
    const nextN = graph.nodes[altSeg.nextNodeId];
    if (canContinueBranchChain(nextN, found.entry)) {
      currAltSegId = nextN.nextSegId;
    } else break;
  }

  if (branchSegs.length === 0) return null;

  const targetIdx = Math.max(0, Math.min(sectionIdx, branchSegs.length - 1));
  const targetSeg = branchSegs[targetIdx];

  const brNodeId = getUniqueId(graph.nodes, 'br_node');
  const brSegId = getUniqueId(graph.segments, 'br_seg');

  const allControls = Object.values(graph.nodes).filter(n => n.type === 'control');
  const maxNum = allControls.reduce((max, n) => {
    const match = n.name && n.name.match(/\d+/);
    return match ? Math.max(max, parseInt(match[0], 10)) : max;
  }, 0);
  const nextNum = maxNum + 1;

  graph.nodes[brNodeId] = {
    id: brNodeId,
    type: 'control',
    name: 'Контрольна ' + nextNum,
    nextSegId: null,
    altSegId: null,
    isBranchNode: true,
    ownerBranchId: found.entry.id
  };

  const endNodeId = targetSeg.nextNodeId;
  const endNode = endNodeId ? graph.nodes[endNodeId] : null;

  // Collect ordered stops belonging to targetSeg in case insertIdx splits before a sub-branch merge
  const segStops = [];
  let sId = targetSeg.firstStopId;
  const visitedSt = new Set();
  const ownerTargetStopId = found.entry.branchConfig?.targetStopId;
  while (sId && !visitedSt.has(sId)) {
    if (ownerTargetStopId && String(sId) === String(ownerTargetStopId)) break;
    visitedSt.add(sId);
    if (!graph.stops[sId]) break;
    segStops.push(sId);
    sId = graph.stops[sId].nextStopId;
  }

  if (insertIdx !== -1 && insertIdx < segStops.length) {
    const half = Math.max(1, Math.floor((targetSeg.travelTime || 5) / 2));
    const splitFirstStopId = segStops[insertIdx];
    if (insertIdx === 0) {
      targetSeg.firstStopId = null;
    } else if (segStops[insertIdx - 1] && graph.stops[segStops[insertIdx - 1]]) {
      graph.stops[segStops[insertIdx - 1]].nextStopId = null;
    }

    graph.segments[brSegId] = {
      id: brSegId,
      isBranch: true,
      travelTime: half,
      interval: targetSeg.interval,
      intervalMax: targetSeg.intervalMax,
      side: targetSeg.side,
      nextNodeId: targetSeg.nextNodeId,
      firstStopId: splitFirstStopId
    };
    graph.nodes[brNodeId].nextSegId = brSegId;
    targetSeg.travelTime = Math.max(1, (targetSeg.travelTime || 5) - half);
    targetSeg.nextNodeId = brNodeId;
  } else if (posMode === 'after' && endNode && canContinueBranchChain(endNode, found.entry) && graph.segments[endNode.nextSegId]) {
    // Add after endNode (intermediate branch node)
    const segAfter = graph.segments[endNode.nextSegId];
    const newSeg = {
      id: brSegId,
      isBranch: true,
      travelTime: Math.max(1, Math.floor(segAfter.travelTime / 2)),
      interval: segAfter.interval,
      intervalMax: segAfter.intervalMax,
      side: segAfter.side,
      nextNodeId: segAfter.nextNodeId,
      firstStopId: segAfter.firstStopId
    };
    graph.segments[brSegId] = newSeg;
    graph.nodes[brNodeId].nextSegId = brSegId;

    // segAfter becomes empty between endNode and brNodeId
    segAfter.travelTime = Math.max(1, segAfter.travelTime - Math.floor(segAfter.travelTime / 2));
    segAfter.nextNodeId = brNodeId;
    segAfter.firstStopId = null;
  } else {
    // posMode === 'before' OR endNode is not a branch node (e.g. at branch end)
    // Insert before endNode of targetSeg
    graph.segments[brSegId] = {
      id: brSegId,
      isBranch: true,
      travelTime: 5,
      interval: targetSeg.interval,
      intervalMax: targetSeg.intervalMax,
      side: targetSeg.side,
      nextNodeId: targetSeg.nextNodeId,
      firstStopId: null
    };

    graph.nodes[brNodeId].nextSegId = brSegId;
    targetSeg.nextNodeId = brNodeId;
  }

  return brNodeId;
}

export function removeBranchNodeGraph(graph, brIdOrNodeId, bNIdx) {
  const found = findBranchEntry(graph, brIdOrNodeId);
  if (!found || !found.entry?.altSegId) return;

  // Collect the branch path
  const branchNodes = [];
  const branchSegs = [];
  
  let currentSegId = found.entry.altSegId;
  const visitedSegs = new Set();
  while (currentSegId && !visitedSegs.has(String(currentSegId))) {
    visitedSegs.add(String(currentSegId));
    const seg = graph.segments[currentSegId];
    if (!seg) break;
    branchSegs.push(seg);
    
    const nextNode = graph.nodes[seg.nextNodeId];
    if (canContinueBranchChain(nextNode, found.entry)) {
      branchNodes.push(nextNode);
      currentSegId = nextNode.nextSegId;
    } else {
      currentSegId = null;
    }
  }

  const nodeToRemove = branchNodes[bNIdx];
  if (!nodeToRemove) return;

  const prevSeg = branchSegs[bNIdx];
  const nextSeg = branchSegs[bNIdx + 1];

  if (!prevSeg || !nextSeg) return;

  prevSeg.travelTime += nextSeg.travelTime;
  prevSeg.nextNodeId = nextSeg.nextNodeId;

  let lastPrevStopId = prevSeg.firstStopId;
  if (lastPrevStopId) {
    let curr = lastPrevStopId;
    while (graph.stops[curr].nextStopId) {
      curr = graph.stops[curr].nextStopId;
    }
    graph.stops[curr].nextStopId = nextSeg.firstStopId;
  } else {
    prevSeg.firstStopId = nextSeg.firstStopId;
  }

  cleanupRemovedBranchNodeSubBranches(graph, nodeToRemove.id);
  delete graph.nodes[nodeToRemove.id];
  delete graph.segments[nextSeg.id];
}

export function setBranchConfigGraph(graph, brIdOrNodeId, config) {
  const found = findBranchEntry(graph, brIdOrNodeId);
  if (found && found.entry) {
    const { node: startNode, entry } = found;
    ensureNodeAltBranches(startNode);
    entry.branchConfig = { ...(entry.branchConfig || {}), ...config };
    if (entry.altSegId) {
      let currSegId = entry.altSegId;
      const visitedSegs = new Set();
      while (currSegId && !visitedSegs.has(String(currSegId))) {
        visitedSegs.add(String(currSegId));
        const seg = graph.segments[currSegId];
        if (!seg) break;
        const nextN = graph.nodes[seg.nextNodeId];
        if (canContinueBranchChain(nextN, entry)) {
          currSegId = nextN.nextSegId;
        } else {
          if (config.targetType === 'parent_end' || config.targetType === 'bottom_arc') {
            seg.nextNodeId = null;
          } else if (config.targetNodeId !== undefined) {
            seg.nextNodeId = config.targetNodeId;
          }
          break;
        }
      }
    }
    syncNodeLegacyBranchFields(startNode);
  }
}

export function renameStopIdGraph(graph, oldStopId, newStopId, newName, extraProps = {}) {
  if (!graph || !graph.stops) return oldStopId;
  const oldKey = Object.keys(graph.stops).find(k => String(k) === String(oldStopId));
  if (!oldKey) return oldStopId;

  const targetId = (newStopId !== undefined && newStopId !== null) ? newStopId : oldKey;
  const stopObj = graph.stops[oldKey];

  if (newName !== undefined && newName !== null) {
    stopObj.name = newName;
  }
  if (extraProps && typeof extraProps === 'object') {
    Object.assign(stopObj, extraProps);
  }

  // If the ID is actually changing
  if (String(oldKey) !== String(targetId)) {
    let finalId = targetId;
    if (graph.stops[finalId] && graph.stops[finalId] !== stopObj) {
      finalId = `${targetId}_${Date.now().toString().slice(-4)}`;
    }

    stopObj.id = finalId;
    graph.stops[finalId] = stopObj;
    delete graph.stops[oldKey];

    // 1. Update firstStopId on all segments
    Object.values(graph.segments || {}).forEach(seg => {
      if (String(seg.firstStopId) === String(oldKey)) {
        seg.firstStopId = finalId;
      }
    });

    // 2. Update nextStopId on all stops
    Object.values(graph.stops || {}).forEach(st => {
      if (String(st.nextStopId) === String(oldKey)) {
        st.nextStopId = finalId;
      }
    });

    // 3. Update targetStopId & startAfterStopId in branchConfig on all nodes
    Object.values(graph.nodes || {}).forEach(node => {
      if (!node) return;
      const entries = ensureNodeAltBranches(node);
      let touched = false;
      entries.forEach(entry => {
        if (entry.branchConfig && String(entry.branchConfig.targetStopId) === String(oldKey)) {
          entry.branchConfig.targetStopId = finalId;
          touched = true;
        }
        if (entry.branchConfig && String(entry.branchConfig.startAfterStopId) === String(oldKey)) {
          entry.branchConfig.startAfterStopId = finalId;
          touched = true;
        }
      });
      if (touched) syncNodeLegacyBranchFields(node);
    });

    return finalId;
  }

  return targetId;
}

export function renameNodeIdGraph(graph, oldNodeId, newNodeId, newName, extraProps = {}) {
  if (!graph || !graph.nodes) return oldNodeId;
  const oldKey = Object.keys(graph.nodes).find(k => String(k) === String(oldNodeId));
  if (!oldKey) return oldNodeId;

  const targetId = (newNodeId !== undefined && newNodeId !== null) ? newNodeId : oldKey;
  const nodeObj = graph.nodes[oldKey];

  if (newName !== undefined && newName !== null) {
    nodeObj.name = newName;
  }
  if (extraProps && typeof extraProps === 'object') {
    Object.assign(nodeObj, extraProps);
  }

  if (String(oldKey) !== String(targetId)) {
    let finalId = targetId;
    if (graph.nodes[finalId] && graph.nodes[finalId] !== nodeObj) {
      let suffix = 2;
      while (graph.nodes[`${targetId}_${suffix}`]) suffix++;
      finalId = `${targetId}_${suffix}`;
    }

    nodeObj.id = finalId;
    graph.nodes[finalId] = nodeObj;
    delete graph.nodes[oldKey];

    if (String(graph.startNodeId) === String(oldKey)) {
      graph.startNodeId = finalId;
    }
    if (String(graph.originNodeId) === String(oldKey)) {
      graph.originNodeId = finalId;
    }

    Object.values(graph.segments || {}).forEach(seg => {
      if (String(seg.nextNodeId) === String(oldKey)) {
        seg.nextNodeId = finalId;
      }
    });

    Object.values(graph.nodes || {}).forEach(n => {
      if (!n) return;
      const entries = ensureNodeAltBranches(n);
      let touched = false;
      entries.forEach(entry => {
        if (entry.branchConfig && String(entry.branchConfig.targetNodeId) === String(oldKey)) {
          entry.branchConfig.targetNodeId = finalId;
          touched = true;
        }
        if (entry.branchConfig && String(entry.branchConfig.parentNodeId) === String(oldKey)) {
          entry.branchConfig.parentNodeId = finalId;
          touched = true;
        }
      });
      if (touched) syncNodeLegacyBranchFields(n);
    });

    return finalId;
  }

  return targetId;
}

export function rotateGraph180(graph) {
  if (!graph || !graph.nodes) return;

  if (!graph.originNodeId) {
    graph.originNodeId = graph.startNodeId;
  }

  let newStartNodeId = null;

  Object.values(graph.nodes).forEach(node => {
    if (!node) return;
    if (node.side === 'top' || (!node.side && String(node.id) === String(graph.startNodeId))) {
      node.side = 'bottom';
    } else if (node.side === 'bottom') {
      node.side = 'top';
      newStartNodeId = node.id;
    } else if (node.side === 'right') {
      node.side = 'left';
    } else if (node.side === 'left') {
      node.side = 'right';
    }
  });

  if (newStartNodeId !== null) {
    graph.startNodeId = newStartNodeId;
  }

  Object.values(graph.segments || {}).forEach(seg => {
    if (!seg) return;
    if (seg.side === 'right') {
      seg.side = 'left';
    } else if (seg.side === 'left') {
      seg.side = 'right';
    }
  });

  Object.values(graph.stops || {}).forEach(stop => {
    if (!stop) return;
    if (stop.side === 'right') {
      stop.side = 'left';
    } else if (stop.side === 'left') {
      stop.side = 'right';
    }
  });
}

