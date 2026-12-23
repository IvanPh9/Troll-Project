import { traverseGraph } from './graphModel.js';
import { analyzeRouteChains } from './routeChains.js';

export function fmtTimeMin(min) {
  const clamped = Math.max(0, Math.min(1439, Math.round(Number(min) || 0)));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export function parseTimeMin(tStr, fallback = 0) {
  if (!tStr || typeof tStr !== 'string' || !tStr.includes(':')) return fallback;
  const [h, m] = tStr.trim().split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return fallback;
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export function parsePeriodRange(periodStr) {
  const parts = String(periodStr || '').split('-');
  if (parts.length < 2) return { start: 360, end: 540 };
  const s = parseTimeMin(parts[0], 360);
  const e = parseTimeMin(parts[1], 540);
  const start = Math.max(0, Math.min(1438, s));
  const end = Math.max(start + 1, Math.min(1439, e));
  return { start, end };
}

export function makeSplitId(prefix = 'sp') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function snapshotGraphNodeWaits(graphObj) {
  const waits = {};
  Object.values(graphObj?.nodes || {}).forEach(n => {
    if (!n || !n.isTerminus) return;
    waits[String(n.id)] = {
      waitMin: Number(n.waitMin ?? 5),
      waitMax: Number(n.waitMax ?? 9)
    };
  });
  return waits;
}

/**
 * Computes loop chain analysis for an arbitrary period entry without mutating routeGraph.
 */
export function analyzeGraphForPeriod(routeGraph, periodEntry, preTraversed = null) {
  if (!routeGraph || !routeGraph.nodes || !routeGraph.segments) return null;
  const { nodes, segments, branches } = preTraversed || traverseGraph(routeGraph);
  const segData = periodEntry?.segmentsData || periodEntry?.segmentsTravelData || {};
  const nodeWaits = periodEntry?.nodeWaits || {};

  const patchedNodes = nodes.map(n => {
    const w = nodeWaits[String(n.id)];
    return w ? { ...n, waitMin: Number(w.waitMin ?? n.waitMin ?? 5), waitMax: Number(w.waitMax ?? n.waitMax ?? 9) } : n;
  });

  const patchedSegs = segments.map(s => {
    const sd = segData[String(s.id)] ?? segData[s.id];
    return sd && sd.travelTime !== undefined
      ? { ...s, travelTime: Number(sd.travelTime) }
      : s;
  });

  const patchedBranches = branches.map(br => ({
    ...br,
    nodes: (br.nodes || []).map(bn => {
      const w = nodeWaits[String(bn.id)];
      return w ? { ...bn, waitMin: Number(w.waitMin ?? bn.waitMin ?? 5), waitMax: Number(w.waitMax ?? bn.waitMax ?? 9) } : bn;
    }),
    sections: (br.sections || []).map(sec => {
      const sd = segData[String(sec.id)] ?? segData[sec.id];
      return sd && sd.travelTime !== undefined
        ? { ...sec, travelTime: Number(sd.travelTime) }
        : sec;
    })
  }));

  const originId = routeGraph?.originNodeId || routeGraph?.startNodeId;
  return analyzeRouteChains(patchedNodes, patchedSegs, patchedBranches, periodEntry?.disabledIds || [], originId);
}

/**
 * Extracts independent intervalPeriods and travelPeriods from unified routePeriods.
 */
export function extractSplitSchedulesFromUnified(unifiedPeriods, routeGraph, fallbackDepotIds = []) {
  const baseSegs = Object.values(routeGraph?.segments || {});
  const baseWaits = snapshotGraphNodeWaits(routeGraph);

  const intervalPeriods = [];
  const travelPeriods = [];

  (unifiedPeriods || []).forEach((p, idx) => {
    const segData = p.segmentsData || {};
    const segmentsIntervalData = {};
    const segmentsTravelData = {};

    baseSegs.forEach(s => {
      const saved = segData[s.id] || {};
      segmentsIntervalData[s.id] = {
        interval: String(saved.interval ?? s.interval ?? p.interval ?? '15'),
        intervalMax: String(saved.intervalMax ?? s.intervalMax ?? p.intervalMax ?? '20')
      };
      segmentsTravelData[s.id] = {
        travelTime: Number(saved.travelTime ?? s.travelTime ?? 6)
      };
    });

    const nodeWaits = {};
    Object.keys(baseWaits).forEach(nId => {
      const pw = p.nodeWaits?.[nId];
      nodeWaits[nId] = pw
        ? { waitMin: Number(pw.waitMin ?? baseWaits[nId].waitMin), waitMax: Number(pw.waitMax ?? baseWaits[nId].waitMax) }
        : { ...baseWaits[nId] };
    });

    intervalPeriods.push({
      id: makeSplitId(`ip_${idx}`),
      period: p.period,
      interval: String(p.interval || '15'),
      intervalMax: String(p.intervalMax || '20'),
      segmentsIntervalData,
      disabledIds: p.disabledIds ? [...p.disabledIds] : [],
      allowedDepotNodeIds: Array.isArray(p.allowedDepotNodeIds)
        ? [...p.allowedDepotNodeIds]
        : [...fallbackDepotIds]
    });

    travelPeriods.push({
      id: makeSplitId(`tp_${idx}`),
      period: p.period,
      segmentsTravelData,
      nodeWaits
    });
  });

  return { intervalPeriods, travelPeriods };
}

function findBestCoveringIndex(ranges, mid) {
  const exactIdx = ranges.findIndex(r => r.start <= mid && mid <= r.end);
  if (exactIdx !== -1) return exactIdx;

  // Fallback to closest covering range if schedules have slightly offset outer boundaries
  let bestIdx = 0;
  let bestDist = Infinity;
  ranges.forEach((r, idx) => {
    const dist = mid < r.start ? (r.start - mid) : (mid - r.end);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

/**
 * Merges independent intervalPeriods and travelPeriods into exact refined elementary slices
 * compatible with routePeriods, activeChainAnalysis, and route saving.
 * E.g. I=[8-10, 10-18, 18-22], T=[8-17:30, 17:30-22] -> [8-10, 10-17:30, 17:30-18, 18-22].
 */
export function mergeSplitSchedules(intervalPeriods, travelPeriods, routeGraph, fallbackDepotIds = []) {
  if (!Array.isArray(intervalPeriods) || !intervalPeriods.length) return [];
  if (!Array.isArray(travelPeriods) || !travelPeriods.length) return [];

  const iRanges = intervalPeriods.map(p => parsePeriodRange(p.period));
  const tRanges = travelPeriods.map(p => parsePeriodRange(p.period));

  const boundarySet = new Set();
  iRanges.forEach(r => { boundarySet.add(r.start); boundarySet.add(r.end); });
  tRanges.forEach(r => { boundarySet.add(r.start); boundarySet.add(r.end); });

  const boundaries = [...boundarySet].sort((a, b) => a - b);
  const baseSegs = Object.values(routeGraph?.segments || {});
  const baseWaits = snapshotGraphNodeWaits(routeGraph);
  const merged = [];

  for (let k = 0; k < boundaries.length - 1; k++) {
    const s = boundaries[k];
    const e = boundaries[k + 1];
    if (e <= s) continue;
    const mid = (s + e) / 2;

    const coveredByI = iRanges.some(r => r.start <= mid && mid <= r.end);
    const coveredByT = tRanges.some(r => r.start <= mid && mid <= r.end);
    if (!coveredByI && !coveredByT) continue;

    const iIdx = findBestCoveringIndex(iRanges, mid);
    const tIdx = findBestCoveringIndex(tRanges, mid);
    const iPeriod = intervalPeriods[iIdx];
    const tPeriod = travelPeriods[tIdx];

    const segmentsData = {};
    baseSegs.forEach(seg => {
      const iSeg = iPeriod.segmentsIntervalData?.[seg.id];
      const tSeg = tPeriod.segmentsTravelData?.[seg.id];
      segmentsData[seg.id] = {
        travelTime: Number(tSeg?.travelTime ?? seg.travelTime ?? 6),
        interval: String(iSeg?.interval ?? iPeriod.interval ?? seg.interval ?? '15'),
        intervalMax: String(iSeg?.intervalMax ?? iPeriod.intervalMax ?? seg.intervalMax ?? '20')
      };
    });

    const nodeWaits = {};
    Object.keys(baseWaits).forEach(nId => {
      const w = tPeriod.nodeWaits?.[nId];
      nodeWaits[nId] = w
        ? { waitMin: Number(w.waitMin ?? baseWaits[nId].waitMin), waitMax: Number(w.waitMax ?? baseWaits[nId].waitMax) }
        : { ...baseWaits[nId] };
    });

    const disabledIds = iPeriod.disabledIds ? [...iPeriod.disabledIds] : [];
    const analysis = analyzeGraphForPeriod(routeGraph, {
      segmentsData,
      nodeWaits,
      disabledIds
    });
    const disabledNodeIds = analysis?.disabledNodeIds || new Set();
    const rawDepots = Array.isArray(iPeriod.allowedDepotNodeIds)
      ? iPeriod.allowedDepotNodeIds.map(String)
      : [...fallbackDepotIds].map(String);

    merged.push({
      period: `${fmtTimeMin(s)} - ${fmtTimeMin(e)}`,
      travelTime: analysis?.dynamicTotalTime ?? 0,
      interval: String(iPeriod.interval || '15'),
      intervalMax: String(iPeriod.intervalMax || '20'),
      segmentsData,
      nodeWaits,
      disabledIds,
      allowedDepotNodeIds: rawDepots.filter(id => !disabledNodeIds.has(String(id))),
      __intervalIdx: iIdx,
      __travelIdx: tIdx
    });
  }

  return merged;
}

/**
 * Ensures any newly created segments/termini in routeGraph exist on all split schedule entries
 * and prunes deleted segment/node IDs.
 */
export function syncSplitSchedulesWithGraph(intervalPeriods, travelPeriods, routeGraph) {
  alignSchedulesOuterUnion(intervalPeriods, travelPeriods);
  const segMap = routeGraph?.segments || {};
  const validSegIds = new Set(Object.keys(segMap).map(String));
  const baseWaits = snapshotGraphNodeWaits(routeGraph);
  const validNodeIds = new Set(Object.keys(routeGraph?.nodes || {}).map(String));

  (intervalPeriods || []).forEach(ip => {
    if (!ip.segmentsIntervalData) ip.segmentsIntervalData = {};
    Object.keys(ip.segmentsIntervalData).forEach(sid => {
      if (!validSegIds.has(String(sid))) delete ip.segmentsIntervalData[sid];
    });
    Object.values(segMap).forEach(seg => {
      if (!ip.segmentsIntervalData[seg.id]) {
        ip.segmentsIntervalData[seg.id] = {
          interval: String(seg.interval ?? ip.interval ?? '15'),
          intervalMax: String(seg.intervalMax ?? ip.intervalMax ?? '20')
        };
      }
    });
    if (Array.isArray(ip.allowedDepotNodeIds)) {
      ip.allowedDepotNodeIds = ip.allowedDepotNodeIds.filter(id => validNodeIds.has(String(id)));
    }
  });

  (travelPeriods || []).forEach(tp => {
    if (!tp.segmentsTravelData) tp.segmentsTravelData = {};
    Object.keys(tp.segmentsTravelData).forEach(sid => {
      if (!validSegIds.has(String(sid))) delete tp.segmentsTravelData[sid];
    });
    Object.values(segMap).forEach(seg => {
      if (!tp.segmentsTravelData[seg.id]) {
        tp.segmentsTravelData[seg.id] = {
          travelTime: Number(seg.travelTime ?? 6)
        };
      }
    });

    if (!tp.nodeWaits) tp.nodeWaits = {};
    Object.keys(tp.nodeWaits).forEach(nid => {
      if (!baseWaits[nid]) delete tp.nodeWaits[nid];
    });
    Object.keys(baseWaits).forEach(nid => {
      if (!tp.nodeWaits[nid]) {
        tp.nodeWaits[nid] = { ...baseWaits[nid] };
      }
    });
  });
}

/**
 * Shared boundary editing utilities for both Interval and Travel period lists.
 */
export function updatePeriodListBoundary(list, idx, edge, minutes) {
  const cur = list[idx];
  if (!cur) return;
  const curB = parsePeriodRange(cur.period);
  const prev = list[idx - 1];
  const prevB = prev ? parsePeriodRange(prev.period) : null;
  const next = list[idx + 1];
  const nextB = next ? parsePeriodRange(next.period) : null;

  if (edge === 'start') {
    const minS = prevB ? Math.min(1438, prevB.start + 1) : 0;
    const maxS = Math.max(minS, curB.end - 1);
    const clamped = Math.max(minS, Math.min(maxS, minutes));
    cur.period = `${fmtTimeMin(clamped)} - ${fmtTimeMin(curB.end)}`;
    if (prev && prevB && (prevB.end === curB.start || prevB.end > clamped)) {
      if (clamped > prevB.start) {
        prev.period = `${fmtTimeMin(prevB.start)} - ${fmtTimeMin(clamped)}`;
      }
    }
  } else {
    const minE = Math.min(1439, curB.start + 1);
    const maxE = nextB ? Math.max(1, Math.min(1439, nextB.end - 1)) : 1439;
    const clamped = Math.max(minE, Math.min(maxE, minutes));
    cur.period = `${fmtTimeMin(curB.start)} - ${fmtTimeMin(clamped)}`;
    if (next && nextB && (nextB.start === curB.end || nextB.start < clamped)) {
      if (clamped < nextB.end) {
        next.period = `${fmtTimeMin(clamped)} - ${fmtTimeMin(nextB.end)}`;
      }
    }
  }
}

export function splitPeriodInList(list, idx, splitMin = null, cloneFn = JSON.parse) {
  const target = list[idx];
  if (!target) return false;
  const { start, end } = parsePeriodRange(target.period);
  if (end - start < 2) return false;

  let splitM = splitMin !== null && splitMin !== undefined
    ? Number(splitMin)
    : Math.round(((start + end) / 2) / 5) * 5;
  if (splitM <= start || splitM >= end) {
    splitM = Math.floor((start + end) / 2);
  }
  if (splitM <= start || splitM >= end) return false;

  const clone = JSON.parse(JSON.stringify(target));
  clone.id = makeSplitId(target.id ? target.id.split('_')[0] : 'sp');
  target.period = `${fmtTimeMin(start)} - ${fmtTimeMin(splitM)}`;
  clone.period = `${fmtTimeMin(splitM)} - ${fmtTimeMin(end)}`;
  list.splice(idx + 1, 0, clone);
  return true;
}

export function addPeriodToList(list) {
  if (!Array.isArray(list) || list.length === 0) return false;
  const last = list[list.length - 1];
  const { start: lastStart, end: lastEnd } = parsePeriodRange(last.period);
  let newStart = lastEnd;

  if (newStart >= 1439) {
    if (1439 - lastStart < 2) return false;
    newStart = Math.max(lastStart + 1, Math.min(1438, Math.floor((lastStart + 1439) / 2)));
    last.period = `${fmtTimeMin(lastStart)} - ${fmtTimeMin(newStart)}`;
  }

  const newEnd = Math.min(1439, Math.max(newStart + 1, newStart + 120));
  const clone = JSON.parse(JSON.stringify(last));
  clone.id = makeSplitId(last.id ? last.id.split('_')[0] : 'sp');
  clone.period = `${fmtTimeMin(newStart)} - ${fmtTimeMin(newEnd)}`;
  list.push(clone);
  return true;
}

/**
 * Removes period `idx` and seamlessly seals the time gap with its adjacent neighbor.
 */
export function removePeriodFromList(list, idx) {
  if (!Array.isArray(list) || list.length <= 1) return false;
  const removed = list[idx];
  if (!removed) return false;
  const remB = parsePeriodRange(removed.period);

  if (idx > 0 && list[idx - 1]) {
    const prevB = parsePeriodRange(list[idx - 1].period);
    if (prevB.end <= remB.end) {
      list[idx - 1].period = `${fmtTimeMin(prevB.start)} - ${fmtTimeMin(remB.end)}`;
    }
  } else if (list[idx + 1]) {
    const nextB = parsePeriodRange(list[idx + 1].period);
    if (remB.start <= nextB.start) {
      list[idx + 1].period = `${fmtTimeMin(remB.start)} - ${fmtTimeMin(nextB.end)}`;
    }
  }

  list.splice(idx, 1);
  return true;
}

/**
 * Propagates sourceList's outer [start, end] operating bounds onto targetList
 * while keeping targetList's internal split points intact.
 */
export function syncScheduleOuterBounds(sourceList, targetList) {
  if (!Array.isArray(sourceList) || sourceList.length === 0) return false;
  if (!Array.isArray(targetList) || targetList.length === 0) return false;

  const srcStart = parsePeriodRange(sourceList[0].period).start;
  const srcEnd = parsePeriodRange(sourceList[sourceList.length - 1].period).end;
  if (srcEnd <= srcStart) return false;

  let changed = false;

  // Trim any leading items that fall completely at or before srcStart (always keep >= 1 item)
  while (targetList.length > 1) {
    const firstB = parsePeriodRange(targetList[0].period);
    if (firstB.end <= srcStart) {
      targetList.shift();
      changed = true;
    } else {
      break;
    }
  }

  // Adjust first item's start to match srcStart
  {
    const firstB = parsePeriodRange(targetList[0].period);
    const nextEnd = firstB.end <= srcStart ? Math.max(srcStart + 1, srcEnd) : firstB.end;
    if (firstB.start !== srcStart || firstB.end !== nextEnd) {
      targetList[0].period = `${fmtTimeMin(srcStart)} - ${fmtTimeMin(nextEnd)}`;
      changed = true;
    }
  }

  // Trim any trailing items that start at or after srcEnd (always keep >= 1 item)
  while (targetList.length > 1) {
    const lastB = parsePeriodRange(targetList[targetList.length - 1].period);
    if (lastB.start >= srcEnd) {
      targetList.pop();
      changed = true;
    } else {
      break;
    }
  }

  // Adjust last item's end to match srcEnd
  {
    const lastIdx = targetList.length - 1;
    const lastB = parsePeriodRange(targetList[lastIdx].period);
    const safeEnd = Math.max(lastB.start + 1, srcEnd);
    if (lastB.end !== safeEnd) {
      targetList[lastIdx].period = `${fmtTimeMin(lastB.start)} - ${fmtTimeMin(safeEnd)}`;
      changed = true;
    }
  }

  return changed;
}

/**
 * Ensures both independent schedules cover at least the union [minStart, maxEnd]
 * of their outer operating hours (heals any legacy or pre-existing mismatch).
 */
export function alignSchedulesOuterUnion(listA, listB) {
  if (!Array.isArray(listA) || listA.length === 0) return false;
  if (!Array.isArray(listB) || listB.length === 0) return false;

  const aStart = parsePeriodRange(listA[0].period).start;
  const aEnd = parsePeriodRange(listA[listA.length - 1].period).end;
  const bStart = parsePeriodRange(listB[0].period).start;
  const bEnd = parsePeriodRange(listB[listB.length - 1].period).end;

  const uStart = Math.min(aStart, bStart);
  const uEnd = Math.max(aEnd, bEnd);
  let changed = false;

  if (aStart > uStart) {
    const firstA = parsePeriodRange(listA[0].period);
    listA[0].period = `${fmtTimeMin(uStart)} - ${fmtTimeMin(firstA.end)}`;
    changed = true;
  }
  if (aEnd < uEnd) {
    const lastA = parsePeriodRange(listA[listA.length - 1].period);
    listA[listA.length - 1].period = `${fmtTimeMin(lastA.start)} - ${fmtTimeMin(uEnd)}`;
    changed = true;
  }
  if (bStart > uStart) {
    const firstB = parsePeriodRange(listB[0].period);
    listB[0].period = `${fmtTimeMin(uStart)} - ${fmtTimeMin(firstB.end)}`;
    changed = true;
  }
  if (bEnd < uEnd) {
    const lastB = parsePeriodRange(listB[listB.length - 1].period);
    listB[listB.length - 1].period = `${fmtTimeMin(lastB.start)} - ${fmtTimeMin(uEnd)}`;
    changed = true;
  }

  return changed;
}

function sameSortedStringArrays(a, b) {
  const sa = [...new Set((a || []).map(String))].sort();
  const sb = [...new Set((b || []).map(String))].sort();
  if (sa.length !== sb.length) return false;
  return sa.every((v, idx) => v === sb[idx]);
}

export function areIntervalPeriodsEqual(a, b) {
  if (!a || !b) return false;
  if (!sameSortedStringArrays(a.disabledIds, b.disabledIds)) return false;
  if (!sameSortedStringArrays(a.allowedDepotNodeIds, b.allowedDepotNodeIds)) return false;

  const segA = a.segmentsIntervalData || {};
  const segB = b.segmentsIntervalData || {};
  const keys = new Set([...Object.keys(segA), ...Object.keys(segB)]);
  if (keys.size === 0) {
    return String(a.interval ?? '15') === String(b.interval ?? '15') &&
      String(a.intervalMax ?? '20') === String(b.intervalMax ?? '20');
  }
  for (const k of keys) {
    const va = segA[k];
    const vb = segB[k];
    const ia = String(va?.interval ?? a.interval ?? '15');
    const ib = String(vb?.interval ?? b.interval ?? '15');
    const ma = String(va?.intervalMax ?? a.intervalMax ?? '20');
    const mb = String(vb?.intervalMax ?? b.intervalMax ?? '20');
    if (ia !== ib || ma !== mb) return false;
  }
  return true;
}

export function areTravelPeriodsEqual(a, b) {
  if (!a || !b) return false;
  const segA = a.segmentsTravelData || {};
  const segB = b.segmentsTravelData || {};
  const segKeys = new Set([...Object.keys(segA), ...Object.keys(segB)]);
  for (const k of segKeys) {
    const ta = segA[k]?.travelTime;
    const tb = segB[k]?.travelTime;
    if (ta === undefined && tb === undefined) continue;
    if (Number(ta ?? 6) !== Number(tb ?? 6)) return false;
  }

  const wA = a.nodeWaits || {};
  const wB = b.nodeWaits || {};
  const wKeys = new Set([...Object.keys(wA), ...Object.keys(wB)]);
  for (const k of wKeys) {
    const na = wA[k];
    const nb = wB[k];
    if (!na && !nb) continue;
    if (Number(na?.waitMin ?? 5) !== Number(nb?.waitMin ?? 5)) return false;
    if (Number(na?.waitMax ?? 9) !== Number(nb?.waitMax ?? 9)) return false;
  }
  return true;
}

function coalesceAdjacentPeriods(list, equalFn) {
  if (!Array.isArray(list) || list.length <= 1) return Array.isArray(list) ? list.map(item => JSON.parse(JSON.stringify(item))) : [];
  const res = [JSON.parse(JSON.stringify(list[0]))];
  for (let i = 1; i < list.length; i++) {
    const prev = res[res.length - 1];
    const cur = list[i];
    const prevB = parsePeriodRange(prev.period);
    const curB = parsePeriodRange(cur.period);
    if (prevB.end === curB.start && equalFn(prev, cur)) {
      prev.period = `${fmtTimeMin(prevB.start)} - ${fmtTimeMin(curB.end)}`;
    } else {
      res.push(JSON.parse(JSON.stringify(cur)));
    }
  }
  return res;
}

export function coalesceIntervalPeriods(list) {
  return coalesceAdjacentPeriods(list, areIntervalPeriodsEqual);
}

export function coalesceTravelPeriods(list) {
  return coalesceAdjacentPeriods(list, areTravelPeriodsEqual);
}

/**
 * Visually glues adjacent periods `list[idx]` and `list[idx + 1]` into one range
 * while preserving the left column's data.
 */
export function mergePeriodWithNextInList(list, idx) {
  if (!Array.isArray(list) || idx < 0 || idx >= list.length - 1) return false;
  const cur = list[idx];
  const next = list[idx + 1];
  if (!cur || !next) return false;
  const curB = parsePeriodRange(cur.period);
  const nextB = parsePeriodRange(next.period);
  const mergedEnd = Math.max(curB.start + 1, nextB.end);
  cur.period = `${fmtTimeMin(curB.start)} - ${fmtTimeMin(mergedEnd)}`;
  list.splice(idx + 1, 1);
  return true;
}

/**
 * Copy-on-write splitter: ensures `list[idx]` matches `[sliceStart, sliceEnd]` exactly
 * when a broader schedule entry covers a narrower active unified slice.
 */
export function ensureExactSliceBoundaryInList(list, idx, sliceStart, sliceEnd) {
  if (!Array.isArray(list) || !list[idx]) return idx;
  let targetIdx = idx;
  let curB = parsePeriodRange(list[targetIdx].period);
  if (curB.start < sliceStart && sliceStart < curB.end) {
    if (splitPeriodInList(list, targetIdx, sliceStart)) {
      targetIdx += 1;
      curB = parsePeriodRange(list[targetIdx].period);
    }
  }
  if (curB.start < sliceEnd && sliceEnd < curB.end) {
    splitPeriodInList(list, targetIdx, sliceEnd);
  }
  return targetIdx;
}
