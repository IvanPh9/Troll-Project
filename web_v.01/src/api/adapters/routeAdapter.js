import { getNodeBranchEntries, migrateToGraph } from '../../modules/route-constructor/utils/graphModel.js'

/**
 * Адаптер для цілісного маршруту між форматом REST API (на базі ER-діаграми)
 * та фронтовою моделлю RouteItem + routeGraph (RouteConstructor).
 *
 * ER-таблиці в агрегаті маршруту:
 * - routes (routeId, routeNumber, + UI-метадані)
 * - controlpoints (controlPointId, stopId)
 * - routesegments (routeSegmentId, routeId, fromControlPointId, toControlPointId, hierarchyLevel)
 * - segmentstops (segmentStopId, routeSegmentId, stopId, sequenceNumber, description)
 * - dayperiods (dayPeriodId, startTime, endTime)
 * - routesegmentregulations (routeSegmentRegulationId, routeSegmentId, dayPeriodId, normTravelTime, minInterval, maxInterval)
 * - depottraveltime (depotTravelTimeId, routeId, depotStopId, controlPointId, travelTimeMinutes)
 *
 * Примітка щодо ієрархії:
 * - Основний оборот (головне кільце маршруту) має `hierarchyLevel = 0`.
 * - Альтернативні гілки зберігають рівень ієрархії як:
 *   `число поточної ієрархії + індекс/кількість альтернатив` (1, 2, 3...).
 */

function parsePeriodString(periodStr) {
  const parts = String(periodStr || '06:00 - 22:00').split('-')
  return {
    startTime: (parts[0] || '06:00').trim(),
    endTime: (parts[1] || '22:00').trim()
  }
}

function collectSegmentStops(graph, seg) {
  const list = []
  let currId = seg?.firstStopId
  const visited = new Set()
  while (currId && !visited.has(currId)) {
    visited.add(currId)
    const st = graph.stops?.[currId]
    if (!st) break
    list.push({ ...st })
    currId = st.nextStopId
  }
  return list
}

function syncLegacyBranchFields(node) {
  const list = Array.isArray(node.altBranches) ? node.altBranches.filter(e => e && e.altSegId) : []
  node.altBranches = list
  if (list.length > 0) {
    node.altSegId = list[0].altSegId
    node.branchConfig = list[0].branchConfig
  } else {
    node.altSegId = null
    node.branchConfig = null
  }
}

/**
 * Серіалізація: RouteItem (Фронт + routeGraph) -> Цілісний ER JSON маршруту
 * @param {Object} routeItem
 * @param {Array} stopsCatalog - опційний довідник зупинок для витягу depotTravelTimes
 * @returns {Object}
 */
export function routeToJson(routeItem, stopsCatalog = []) {
  if (!routeItem) return null

  const routeId = Number(routeItem.id || 0) || null
  const graph = routeItem.graph || migrateToGraph([], [], [])
  const nodesMap = graph.nodes || {}
  const segmentsMap = graph.segments || {}

  // 1. Нумерація controlPoints (ER `controlpoints`: controlPointId -> stopId)
  const nodeIdToCpId = new Map()
  const usedCpIds = new Set()
  let nextAutoCpId = 1

  const allocCpId = (rawNodeId) => {
    const asNum = Number(rawNodeId)
    if (
      Number.isInteger(asNum) &&
      asNum > 0 &&
      String(asNum) === String(rawNodeId) &&
      !usedCpIds.has(asNum)
    ) {
      usedCpIds.add(asNum)
      return asNum
    }
    while (usedCpIds.has(nextAutoCpId)) nextAutoCpId++
    const allocated = nextAutoCpId++
    usedCpIds.add(allocated)
    return allocated
  }

  Object.values(nodesMap).forEach(node => {
    if (!node) return
    const cpId = allocCpId(node.id)
    nodeIdToCpId.set(String(node.id), cpId)
  })

  const controlPoints = Object.values(nodesMap)
    .filter(Boolean)
    .map(node => ({
      controlPointId: nodeIdToCpId.get(String(node.id)),
      stopId: Number(node.realId || node.stopId || 0) || null,
      name: node.name || '',
      side: node.side || 'right',
      isTerminus: Boolean(node.isTerminus),
      terminusStop: node.terminusStop || node.name || '',
      waitMin: Number(node.waitMin ?? 5),
      waitMax: Number(node.waitMax ?? 9),
      canLunch: Boolean(node.canLunch),
      isDepot: Boolean(node.isDepot),
      isBranchNode: Boolean(node.isBranchNode),
      ownerBranchId: node.ownerBranchId ?? null,
      isOrigin: String(node.id) === String(graph.startNodeId)
    }))

  // 2. Періоди доби (ER `dayperiods`)
  const rawPeriods = Array.isArray(routeItem.periodTimes) && routeItem.periodTimes.length > 0
    ? routeItem.periodTimes
    : [{ period: '06:00 - 22:00', travelTime: 90, interval: '15', intervalMax: '20' }]

  const dayPeriods = rawPeriods.map((p, idx) => {
    const { startTime, endTime } = parsePeriodString(p.period)
    return {
      dayPeriodId: idx + 1,
      startTime,
      endTime,
      travelTime: Number(p.travelTime || 0),
      minInterval: Number(p.interval || 15),
      maxInterval: Number(p.intervalMax || 20),
      disabledIds: Array.isArray(p.disabledIds) ? [...p.disabledIds] : []
    }
  })

  // 3. Обхід сегментів: основний оборот (hierarchyLevel = 0) + альтернативи (H + k)
  const usedSegIds = new Set()
  let nextAutoSegId = 1
  const allocSegId = (rawSegId) => {
    const asNum = Number(rawSegId)
    if (
      Number.isInteger(asNum) &&
      asNum > 0 &&
      String(asNum) === String(rawSegId) &&
      !usedSegIds.has(asNum)
    ) {
      usedSegIds.add(asNum)
      return asNum
    }
    while (usedSegIds.has(nextAutoSegId)) nextAutoSegId++
    const allocated = nextAutoSegId++
    usedSegIds.add(allocated)
    return allocated
  }

  let seqOrder = 0
  let nextSegmentStopId = 1
  let nextRegulationId = 1

  // Базова сума часу проїзду по основному обороту (для масштабування періодів, якщо segmentsData ще не задано)
  const mainBaseSum = (() => {
    let sum = 0
    const v = new Set()
    let cid = graph.startNodeId
    while (cid && !v.has(String(cid))) {
      v.add(String(cid))
      const n = nodesMap[cid]
      if (!n || !n.nextSegId) break
      const s = segmentsMap[n.nextSegId]
      if (!s) break
      sum += Number(s.travelTime || 6)
      cid = s.nextNodeId
    }
    return sum || 1
  })()

  const buildSegmentDto = (seg, fromNodeId, toNodeId, hierarchyLevel, branchMeta = null) => {
    const routeSegmentId = allocSegId(seg.id)
    const rawStops = collectSegmentStops(graph, seg)
    const segmentStops = rawStops.map((st, idx) => ({
      segmentStopId: nextSegmentStopId++,
      routeSegmentId,
      stopId: Number(st.realId || st.stopId || st.id || 0) || null,
      sequenceNumber: idx + 1,
      description: st.name || '',
      graphStopId: String(st.id)
    }))

    const regulations = dayPeriods.map((dp, dpIdx) => {
      const srcPeriod = rawPeriods[dpIdx]
      const segData = srcPeriod?.segmentsData?.[seg.id] || srcPeriod?.segmentsData?.[String(seg.id)]
      const ratio = (dp.travelTime > 0 && mainBaseSum > 0) ? (dp.travelTime / mainBaseSum) : 1
      const fallbackTravel = segData
        ? Number(segData.travelTime)
        : (hierarchyLevel === 0
            ? Math.max(2, Math.round(Number(seg.travelTime ?? 6) * ratio))
            : Number(seg.travelTime ?? 5))

      return {
        routeSegmentRegulationId: nextRegulationId++,
        routeSegmentId,
        dayPeriodId: dp.dayPeriodId,
        normTravelTime: fallbackTravel,
        minInterval: Number(segData?.interval ?? (dpIdx === 0 ? seg.interval : undefined) ?? dp.minInterval ?? 15),
        maxInterval: Number(segData?.intervalMax ?? (dpIdx === 0 ? seg.intervalMax : undefined) ?? dp.maxInterval ?? 20)
      }
    })

    return {
      routeSegmentId,
      routeId,
      fromControlPointId: fromNodeId !== null && fromNodeId !== undefined
        ? (nodeIdToCpId.get(String(fromNodeId)) ?? null)
        : null,
      toControlPointId: toNodeId !== null && toNodeId !== undefined
        ? (nodeIdToCpId.get(String(toNodeId)) ?? null)
        : null,
      hierarchyLevel,
      side: seg.side || 'right',
      sequenceOrder: ++seqOrder,
      branchMeta,
      segmentStops,
      regulations
    }
  }

  const routeSegments = []

  // 3a. Основний оборот (hierarchyLevel = 0)
  const visitedMainNodes = new Set()
  const mainNodeIds = new Set()
  let currMainId = graph.startNodeId
  while (currMainId && !visitedMainNodes.has(String(currMainId))) {
    visitedMainNodes.add(String(currMainId))
    mainNodeIds.add(String(currMainId))
    const node = nodesMap[currMainId]
    if (!node || !node.nextSegId) break
    const seg = segmentsMap[node.nextSegId]
    if (!seg) break
    routeSegments.push(buildSegmentDto(seg, node.id, seg.nextNodeId, 0, null))
    currMainId = seg.nextNodeId
  }

  // 3b. Збір та топологічне впорядкування альтернативних гілок (H + k)
  const allEntries = []
  Object.values(nodesMap).forEach(node => {
    if (!node) return
    getNodeBranchEntries(node).forEach(entry => {
      allEntries.push({ anchorNode: node, entry })
    })
  })

  const branchHierarchyMap = new Map()
  const orderedBranches = []
  const placedIds = new Set()

  // Корінні альтернативи (від основного обороту, поточна ієрархія = 0)
  const rootGroupsByAnchor = new Map()
  allEntries.forEach(item => {
    const cfg = item.entry.branchConfig || {}
    if (!cfg.parentBranchId) {
      const key = String(item.anchorNode.id)
      if (!rootGroupsByAnchor.has(key)) rootGroupsByAnchor.set(key, [])
      rootGroupsByAnchor.get(key).push(item)
    }
  })

  rootGroupsByAnchor.forEach(items => {
    items.forEach((item, idx) => {
      const level = 0 + (idx + 1) // поточна ієрархія (0) + кількість альтернатив
      branchHierarchyMap.set(String(item.entry.id), level)
      orderedBranches.push(item)
      placedIds.add(String(item.entry.id))
    })
  })

  // Вкладені підгілки (від батьківської гілки з поточною ієрархією H)
  let remaining = allEntries.filter(item => !placedIds.has(String(item.entry.id)))
  let guard = 0
  while (remaining.length > 0 && guard++ < 50) {
    const ready = remaining.filter(item => placedIds.has(String(item.entry.branchConfig?.parentBranchId)))
    if (ready.length === 0) {
      // Фолбек для осиротілих записів
      remaining.forEach((item, idx) => {
        branchHierarchyMap.set(String(item.entry.id), 1 + idx)
        orderedBranches.push(item)
        placedIds.add(String(item.entry.id))
      })
      break
    }

    const groups = new Map()
    ready.forEach(item => {
      const cfg = item.entry.branchConfig || {}
      const groupKey = `${cfg.parentBranchId}::${cfg.parentNodeId ?? 'root'}`
      if (!groups.has(groupKey)) groups.set(groupKey, [])
      groups.get(groupKey).push(item)
    })

    groups.forEach(items => {
      items.forEach((item, idx) => {
        const cfg = item.entry.branchConfig || {}
        const parentH = branchHierarchyMap.get(String(cfg.parentBranchId)) ?? 1
        const level = parentH + (idx + 1)
        branchHierarchyMap.set(String(item.entry.id), level)
        orderedBranches.push(item)
        placedIds.add(String(item.entry.id))
      })
    })

    remaining = remaining.filter(item => !placedIds.has(String(item.entry.id)))
  }

  orderedBranches.forEach(({ anchorNode, entry }) => {
    const cfg = entry.branchConfig || {}
    const hierarchyLevel = branchHierarchyMap.get(String(entry.id)) ?? 1
    let currSegId = entry.altSegId
    let currFromNodeId = cfg.parentNodeId || anchorNode.id
    const visitedAltSegs = new Set()
    let sectionIndex = 0

    while (currSegId && !visitedAltSegs.has(String(currSegId))) {
      visitedAltSegs.add(String(currSegId))
      const seg = segmentsMap[currSegId]
      if (!seg) break

      const nextNode = nodesMap[seg.nextNodeId]
      const continues = Boolean(
        nextNode &&
        nextNode.isBranchNode &&
        nextNode.nextSegId &&
        String(cfg.targetNodeId) !== String(nextNode.id) &&
        (nextNode.ownerBranchId === null ||
          nextNode.ownerBranchId === undefined ||
          String(nextNode.ownerBranchId) === String(entry.id)) &&
        !mainNodeIds.has(String(nextNode.id))
      )

      const branchMeta = {
        graphSegId: String(seg.id),
        branchId: String(entry.id),
        anchorControlPointId: nodeIdToCpId.get(String(anchorNode.id)) ?? null,
        sectionIndex,
        isLastSection: !continues,
        parentBranchId: cfg.parentBranchId || null,
        parentControlPointId: cfg.parentNodeId ? (nodeIdToCpId.get(String(cfg.parentNodeId)) ?? null) : null,
        startAfterStopId: cfg.startAfterStopId || null,
        targetType: cfg.targetType || (cfg.parentBranchId ? 'parent_end' : 'node'),
        targetControlPointId: cfg.targetNodeId ? (nodeIdToCpId.get(String(cfg.targetNodeId)) ?? null) : null,
        targetStopId: cfg.targetStopId || null,
        name: cfg.name || 'Альтернатива',
        finished: cfg.finished ?? true,
        mergeConfigured: cfg.mergeConfigured,
        bypassedMainState: cfg.bypassedMainState
      }

      routeSegments.push(
        buildSegmentDto(
          seg,
          currFromNodeId,
          seg.nextNodeId,
          hierarchyLevel,
          branchMeta
        )
      )

      sectionIndex++
      if (continues) {
        currFromNodeId = nextNode.id
        currSegId = nextNode.nextSegId
      } else {
        currSegId = null
      }
    }
  })

  // 4. Нульові рейси (ER `depottraveltime`)
  let depotTravelTimes = []
  if (Array.isArray(routeItem.depotTravelTimes) && routeItem.depotTravelTimes.length > 0) {
    depotTravelTimes = routeItem.depotTravelTimes.map((dt, idx) => ({
      depotTravelTimeId: dt.depotTravelTimeId || idx + 1,
      routeId,
      depotStopId: Number(dt.depotStopId),
      controlPointId: Number(dt.controlPointId),
      travelTimeMinutes: Number(dt.travelTimeMinutes)
    }))
  } else if (Array.isArray(stopsCatalog) && stopsCatalog.length > 0) {
    let dtCounter = 1
    controlPoints
      .filter(cp => cp.isTerminus && cp.stopId)
      .forEach(cp => {
        const stopObj = stopsCatalog.find(s => Number(s.stopId) === Number(cp.stopId))
        const dtMap = stopObj?.depotTravelTimes || {}
        Object.entries(dtMap).forEach(([depotStopId, minutes]) => {
          depotTravelTimes.push({
            depotTravelTimeId: dtCounter++,
            routeId,
            depotStopId: Number(depotStopId),
            controlPointId: cp.controlPointId,
            travelTimeMinutes: Number(minutes)
          })
        })
      })
  }

  return {
    routeId,
    routeNumber: String(routeItem.number || `${routeItem.routeNumberRaw || '1'}${routeItem.routeLetterRaw || ''}`),
    routeNumberRaw: String(routeItem.routeNumberRaw ?? routeItem.number ?? '1'),
    routeLetterRaw: String(routeItem.routeLetterRaw ?? ''),
    name: routeItem.name || '',
    pointsCount: Number(routeItem.pointsCount) || undefined,
    transportType: routeItem.transportType || 'trolleybus',
    status: routeItem.status || 'Активний',
    color: routeItem.color || '#1D43EF',
    selectedWorkModeId: Number(routeItem.selectedWorkMode || routeItem.selectedWorkModeId || 1),
    timeStart: Number(routeItem.timeStart ?? 360),
    timeEnd: Number(routeItem.timeEnd ?? 640),
    controlPoints,
    dayPeriods,
    routeSegments,
    depotTravelTimes
  }
}

/**
 * Десеріалізація: Цілісний ER JSON маршруту -> RouteItem + routeGraph (Vue RouteConstructor)
 * @param {Object} dto
 * @returns {Object}
 */
export function routeFromJson(dto) {
  if (!dto) return null

  const routeId = Number(dto.routeId ?? dto.routeid ?? dto.id ?? 0)
  const routeNumber = String(dto.routeNumber ?? dto.routenumber ?? dto.number ?? '1')
  const controlPoints = Array.isArray(dto.controlPoints) ? dto.controlPoints : []
  const dayPeriods = Array.isArray(dto.dayPeriods) && dto.dayPeriods.length > 0
    ? dto.dayPeriods
    : [{ dayPeriodId: 1, startTime: '06:00', endTime: '22:00', travelTime: 90, minInterval: 15, maxInterval: 20 }]
  const rawSegments = Array.isArray(dto.routeSegments) ? [...dto.routeSegments] : []
  rawSegments.sort((a, b) => Number(a.sequenceOrder || 0) - Number(b.sequenceOrder || 0))

  // 1. Відновлення вузлів графа з `controlPoints`
  const graph = {
    startNodeId: null,
    originNodeId: null,
    nodes: {},
    segments: {},
    stops: {}
  }

  controlPoints.forEach((cp, idx) => {
    const id = cp.controlPointId ?? cp.controlpointid
    graph.nodes[id] = {
      id,
      type: 'control',
      realId: cp.stopId ?? cp.stopid ?? null,
      name: cp.name || `Контрольна ${idx + 1}`,
      side: cp.side || (idx === 0 ? 'top' : 'right'),
      isTerminus: Boolean(cp.isTerminus),
      terminusStop: cp.terminusStop || cp.name || '',
      waitMin: Number(cp.waitMin ?? 5),
      waitMax: Number(cp.waitMax ?? 9),
      canLunch: Boolean(cp.canLunch),
      isDepot: Boolean(cp.isDepot),
      isBranchNode: Boolean(cp.isBranchNode),
      ownerBranchId: cp.ownerBranchId ?? null,
      nextSegId: null,
      altSegId: null,
      altBranches: [],
      branchConfig: null
    }
    if (cp.isOrigin) {
      graph.startNodeId = id
      graph.originNodeId = id
    }
  })

  // Механізм виділення унікальних graph-ID для зупинок сегмента
  const usedGraphStopIds = new Set()
  const allocGraphStopId = (preferredId, stopId) => {
    if (preferredId && !usedGraphStopIds.has(String(preferredId))) {
      usedGraphStopIds.add(String(preferredId))
      return preferredId
    }
    const baseNum = Number(stopId)
    if (!isNaN(baseNum) && baseNum > 0 && !usedGraphStopIds.has(String(baseNum))) {
      usedGraphStopIds.add(String(baseNum))
      return baseNum
    }
    let suffix = 2
    while (usedGraphStopIds.has(`${stopId}_${suffix}`)) suffix++
    const nextId = `${stopId}_${suffix}`
    usedGraphStopIds.add(nextId)
    return nextId
  }

  const firstPeriodId = dayPeriods[0]?.dayPeriodId ?? 1
  const segIdToGraphKey = new Map()

  const populateStopsLinkedList = (segmentStops = [], side = 'right') => {
    const sorted = [...segmentStops].sort((a, b) => Number(a.sequenceNumber || 0) - Number(b.sequenceNumber || 0))
    let firstStopId = null
    let prevStop = null
    sorted.forEach(st => {
      const stopGraphId = allocGraphStopId(st.graphStopId, st.stopId)
      const stopNode = {
        id: stopGraphId,
        realId: Number(st.stopId),
        name: st.description || st.name || `Зупинка ${st.stopId}`,
        side,
        nextStopId: null
      }
      graph.stops[stopGraphId] = stopNode
      if (!firstStopId) firstStopId = stopGraphId
      if (prevStop) prevStop.nextStopId = stopGraphId
      prevStop = stopNode
    })
    return firstStopId
  }

  const getFirstReg = (seg) => {
    const regs = Array.isArray(seg.regulations) ? seg.regulations : []
    return regs.find(r => Number(r.dayPeriodId) === Number(firstPeriodId)) || regs[0] || null
  }

  // 2. Розділення на основний оборот (hierarchyLevel === 0) та альтернативні гілки (> 0)
  const mainSegments = rawSegments.filter(s => Number(s.hierarchyLevel || 0) === 0)
  const altSegments = rawSegments.filter(s => Number(s.hierarchyLevel || 0) > 0)

  if (!graph.startNodeId && mainSegments.length > 0) {
    graph.startNodeId = mainSegments[0].fromControlPointId
    graph.originNodeId = graph.startNodeId
  }

  mainSegments.forEach(s => {
    const reg = getFirstReg(s)
    const side = s.side || 'right'
    const firstStopId = populateStopsLinkedList(s.segmentStops, side)
    const segKey = s.routeSegmentId
    segIdToGraphKey.set(String(s.routeSegmentId), segKey)

    graph.segments[segKey] = {
      id: segKey,
      side,
      travelTime: Number(reg?.normTravelTime ?? 6),
      interval: String(reg?.minInterval ?? 15),
      intervalMax: String(reg?.maxInterval ?? 20),
      nextNodeId: s.toControlPointId,
      firstStopId
    }

    if (graph.nodes[s.fromControlPointId]) {
      graph.nodes[s.fromControlPointId].nextSegId = segKey
    }
  })

  // 3. Групування та відновлення альтернативних гілок (hierarchyLevel > 0)
  const branchGroups = new Map()
  let fallbackBranchCounter = 1

  altSegments.forEach(s => {
    const explicitBranchId = s.branchMeta?.branchId
    if (explicitBranchId) {
      if (!branchGroups.has(explicitBranchId)) branchGroups.set(explicitBranchId, [])
      branchGroups.get(explicitBranchId).push(s)
      return
    }

    // Фолбек для чистого бекенд-JSON без branchMeta: групуємо суміжні сегменти одного рівня
    let matchedKey = null
    for (const [bKey, arr] of branchGroups.entries()) {
      const last = arr[arr.length - 1]
      if (
        Number(last.hierarchyLevel) === Number(s.hierarchyLevel) &&
        String(last.toControlPointId) === String(s.fromControlPointId) &&
        graph.nodes[s.fromControlPointId]?.isBranchNode
      ) {
        matchedKey = bKey
        break
      }
    }
    const key = matchedKey || `br_auto_${fallbackBranchCounter++}`
    if (!branchGroups.has(key)) branchGroups.set(key, [])
    branchGroups.get(key).push(s)
  })

  branchGroups.forEach((sections, branchId) => {
    sections.sort((a, b) => Number(a.branchMeta?.sectionIndex ?? a.sequenceOrder ?? 0) - Number(b.branchMeta?.sectionIndex ?? b.sequenceOrder ?? 0))
    const firstSec = sections[0]
    const lastSec = sections[sections.length - 1]
    const meta = firstSec.branchMeta || {}
    const lastMeta = lastSec.branchMeta || {}

    let firstBrSegKey = null
    sections.forEach((sec, idx) => {
      const reg = getFirstReg(sec)
      const side = sec.side || 'right'
      const firstStopId = populateStopsLinkedList(sec.segmentStops, side)
      const segKey = sec.branchMeta?.graphSegId || `br_seg_${sec.routeSegmentId}`
      segIdToGraphKey.set(String(sec.routeSegmentId), segKey)

      graph.segments[segKey] = {
        id: segKey,
        isBranch: true,
        side,
        travelTime: Number(reg?.normTravelTime ?? 5),
        interval: String(reg?.minInterval ?? 15),
        intervalMax: String(reg?.maxInterval ?? 20),
        nextNodeId: sec.toControlPointId,
        firstStopId,
        hierarchyLevel: Number(sec.hierarchyLevel)
      }

      if (idx === 0) {
        firstBrSegKey = segKey
      } else {
        const prevToNodeId = sections[idx - 1].toControlPointId
        if (prevToNodeId && graph.nodes[prevToNodeId]) {
          graph.nodes[prevToNodeId].isBranchNode = true
          graph.nodes[prevToNodeId].ownerBranchId = branchId
          graph.nodes[prevToNodeId].nextSegId = segKey
        }
      }
    })

    const anchorNodeId = meta.anchorControlPointId ?? firstSec.fromControlPointId
    const anchorNode = graph.nodes[anchorNodeId]
    if (anchorNode && firstBrSegKey) {
      if (!Array.isArray(anchorNode.altBranches)) anchorNode.altBranches = []
      const targetNodeId = lastMeta.targetControlPointId !== undefined
        ? lastMeta.targetControlPointId
        : (lastSec.toControlPointId ?? null)
      const targetType = lastMeta.targetType || (targetNodeId ? 'node' : 'bottom_arc')

      anchorNode.altBranches.push({
        id: branchId,
        altSegId: firstBrSegKey,
        branchConfig: {
          finished: meta.finished ?? true,
          parentBranchId: meta.parentBranchId || null,
          parentNodeId: meta.parentControlPointId || null,
          targetType,
          targetNodeId,
          targetStopId: lastMeta.targetStopId || null,
          startAfterStopId: meta.startAfterStopId || null,
          mergeConfigured: lastMeta.mergeConfigured,
          bypassedMainState: meta.bypassedMainState,
          name: meta.name || `Альтернатива ${firstSec.hierarchyLevel}`
        }
      })
      syncLegacyBranchFields(anchorNode)
    }
  })

  // 4. Відновлення `periodTimes` із `dayPeriods` + `regulations`
  const periodTimes = dayPeriods.map(dp => {
    const segmentsData = {}
    let mainTravelSum = 0

    rawSegments.forEach(s => {
      const segKey = segIdToGraphKey.get(String(s.routeSegmentId)) ?? s.routeSegmentId
      const regs = Array.isArray(s.regulations) ? s.regulations : []
      const reg = regs.find(r => Number(r.dayPeriodId) === Number(dp.dayPeriodId))
      if (reg) {
        segmentsData[segKey] = {
          travelTime: Number(reg.normTravelTime ?? 6),
          interval: String(reg.minInterval ?? dp.minInterval ?? 15),
          intervalMax: String(reg.maxInterval ?? dp.maxInterval ?? 20)
        }
        if (Number(s.hierarchyLevel || 0) === 0) {
          mainTravelSum += Number(reg.normTravelTime ?? 0)
        }
      }
    })

    const declaredTravelTime = Number(dp.travelTime)
    const travelTime = Number.isFinite(declaredTravelTime) && declaredTravelTime > 0
      ? declaredTravelTime
      : (mainTravelSum > 0 ? mainTravelSum : 90)
    return {
      period: `${dp.startTime} - ${dp.endTime}`,
      travelTime,
      interval: String(dp.minInterval ?? 15),
      intervalMax: String(dp.maxInterval ?? 20),
      segmentsData,
      disabledIds: Array.isArray(dp.disabledIds) ? [...dp.disabledIds] : []
    }
  })

  // Підрахунок точок і базової тривалості обороту
  const totalStopsCount = Object.keys(graph.stops).length
  const mainControlCount = Object.values(graph.nodes).filter(n => !n.isBranchNode).length
  const declaredPointsCount = Number(dto.pointsCount)
  const pointsCount = Number.isFinite(declaredPointsCount) && declaredPointsCount > 0
    ? declaredPointsCount
    : mainControlCount + totalStopsCount
  const baseLength = periodTimes[0]?.travelTime || 90

  return {
    id: routeId,
    number: routeNumber,
    routeNumberRaw: dto.routeNumberRaw ?? (routeNumber.replace(/[^\d]/g, '') || routeNumber),
    routeLetterRaw: dto.routeLetterRaw ?? routeNumber.replace(/[\d]/g, ''),
    transportType: dto.transportType || 'trolleybus',
    name: dto.name || `Маршрут ${routeNumber}`,
    status: dto.status || 'Активний',
    pointsCount,
    color: dto.color || '#1D43EF',
    length: `${baseLength} хв`,
    selectedWorkMode: Number(dto.selectedWorkModeId ?? dto.selectedWorkMode ?? 1),
    timeStart: Number(dto.timeStart ?? 360),
    timeEnd: Number(dto.timeEnd ?? 640),
    periodTimes,
    depotTravelTimes: Array.isArray(dto.depotTravelTimes) ? dto.depotTravelTimes : [],
    graph
  }
}

export function routesListFromJson(list) {
  if (!Array.isArray(list)) return []
  return list.map(routeFromJson).filter(Boolean)
}
