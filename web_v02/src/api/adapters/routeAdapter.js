import { DEFAULT_ROUTE_COLOR } from '@/theme/routeColors'
import { getNodeBranchEntries, migrateToGraph, traverseGraph } from '../../modules/route-constructor/utils/graphModel.js'
import { analyzeRouteChains } from '../../modules/route-constructor/utils/routeChains.js'

/**
 * Адаптер для цілісного маршруту між форматом REST API (на базі ER-діаграми)
 * та фронтовою моделлю RouteItem + routeGraph (RouteConstructor).
 *
 * Чистий контракт бекенд JSON:
 * - routes: routeId, routeNumber (+ метадані маршруту) — БЕЗ selectedWorkModeId
 * - controlPoints[]: controlPointId, stopId, name, isTerminus, waitMin, waitMax, canLunch, isDepot, isOrigin
 *   (БЕЗ side, terminusStop, ownerBranchId, isBranchNode — обчислюються на фронті)
 * - dayPeriods[]: dayPeriodId, startTime, endTime
 *   (БЕЗ minInterval, maxInterval, disabledIds, travelTime — це атрибути сегментів у цей період)
 * - routeSegments[]: routeSegmentId, fromControlPointId, toControlPointId, hierarchyLevel,
 *   segmentStops[] (БЕЗ graphStopId), regulations[] (normTravelTime, minInterval, maxInterval, isActive)
 *   (БЕЗ routeId, side, sequenceOrder, branchMeta — порядок збирається як зв'язний список)
 * - depotTravelTimes[]: depotTravelTimeId, depotStopId, controlPointId, dayPeriodId, travelTimeMinutes
 *   (БЕЗ routeId, з прив'язкою до часу доби dayPeriodId)
 *
 * Примітка щодо ієрархії:
 * - Основний оборот (головне кільце маршруту) має `hierarchyLevel = 0`.
 * - Альтернативні гілки мають `hierarchyLevel = поточна_ієрархія + індекс_альтернативи` (1, 2, 3...).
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
 * Серіалізація: RouteItem (Фронт + routeGraph) -> Чистий ER JSON маршруту для бекенду
 * @param {Object} routeItem
 * @param {Array} stopsCatalog - довідник зупинок для витягу depotTravelTimes
 * @returns {Object}
 */
export function routeToJson(routeItem, stopsCatalog = []) {
  if (!routeItem) return null

  const routeId = Number(routeItem.id || 0) || null
  const graph = routeItem.graph || migrateToGraph([], [], [])
  const nodesMap = graph.nodes || {}
  const segmentsMap = graph.segments || {}

  // 1. Нумерація controlPoints (тільки ER-поля + базові параметри вузла, без side / terminusStop / ownerBranchId)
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
      name: node.name || node.terminusStop || '',
      isTerminus: Boolean(node.isTerminus),
      waitMin: Number(node.waitMin ?? 5),
      waitMax: Number(node.waitMax ?? 9),
      canLunch: Boolean(node.canLunch),
      isDepot: Boolean(node.isDepot),
      isOrigin: String(node.id) === String(graph.originNodeId || graph.startNodeId)
    }))

  // 2. Періоди доби (тільки dayPeriodId, startTime, endTime — без minInterval/maxInterval/disabledIds)
  const rawPeriods = Array.isArray(routeItem.periodTimes) && routeItem.periodTimes.length > 0
    ? routeItem.periodTimes
    : [{ period: '06:00 - 22:00', travelTime: 90, interval: '15', intervalMax: '20' }]

  const dayPeriods = rawPeriods.map((p, idx) => {
    const { startTime, endTime } = parsePeriodString(p.period)
    return {
      dayPeriodId: idx + 1,
      startTime,
      endTime
    }
  })

  // 3. Збір сегментів (основний оборот = 0, альтернативи = H + k)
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

  let nextSegmentStopId = 1
  let nextRegulationId = 1
  const graphStopIdToSegmentStopId = new Map()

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

  const buildSegmentDto = (seg, fromNodeId, toNodeId, hierarchyLevel) => {
    const routeSegmentId = allocSegId(seg.id)
    const rawStops = collectSegmentStops(graph, seg)
    const segmentStops = rawStops.map((st, idx) => {
      const segmentStopId = nextSegmentStopId++
      if (st?.id !== undefined && st?.id !== null) {
        graphStopIdToSegmentStopId.set(String(st.id), segmentStopId)
      }
      return {
        segmentStopId,
        routeSegmentId,
        stopId: Number(st.realId || st.stopId || st.id || 0) || null,
        sequenceNumber: idx + 1,
        description: st.name || ''
      }
    })

    const regulations = dayPeriods.map((dp, dpIdx) => {
      const srcPeriod = rawPeriods[dpIdx]
      const segData = srcPeriod?.segmentsData?.[seg.id] || srcPeriod?.segmentsData?.[String(seg.id)]
      const disabledSet = new Set((srcPeriod?.disabledIds || []).map(String))
      const isDisabled = disabledSet.has(String(seg.id))

      const periodTravel = Number(srcPeriod?.travelTime || 0)
      const ratio = (periodTravel > 0 && mainBaseSum > 0) ? (periodTravel / mainBaseSum) : 1
      const fallbackTravel = segData
        ? Number(segData.travelTime)
        : (hierarchyLevel === 0
            ? Math.max(2, Math.round(Number(seg.travelTime ?? 6) * ratio))
            : Number(seg.travelTime ?? 5))

      const toNum = (val, fb) => {
        if (val === null || val === undefined || String(val).trim() === '') return fb
        const n = Number(val)
        return Number.isFinite(n) ? n : fb
      }
      return {
        routeSegmentRegulationId: nextRegulationId++,
        routeSegmentId,
        dayPeriodId: dp.dayPeriodId,
        normTravelTime: toNum(fallbackTravel, 6),
        minInterval: toNum(segData?.interval ?? (dpIdx === 0 ? seg.interval : undefined) ?? srcPeriod?.interval, 15),
        maxInterval: toNum(segData?.intervalMax ?? (dpIdx === 0 ? seg.intervalMax : undefined) ?? srcPeriod?.intervalMax, 20),
        isActive: !isDisabled
      }
    })

    return {
      routeSegmentId,
      fromControlPointId: fromNodeId !== null && fromNodeId !== undefined
        ? (nodeIdToCpId.get(String(fromNodeId)) ?? null)
        : null,
      toControlPointId: toNodeId !== null && toNodeId !== undefined
        ? (nodeIdToCpId.get(String(toNodeId)) ?? null)
        : null,
      hierarchyLevel,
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
    routeSegments.push(buildSegmentDto(seg, node.id, seg.nextNodeId, 0))
    currMainId = seg.nextNodeId
  }

  // 3b. Альтернативні гілки (рівень ієрархії = поточна ієрархія + індекс альтернативи)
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
      const level = 0 + (idx + 1)
      branchHierarchyMap.set(String(item.entry.id), level)
      orderedBranches.push(item)
      placedIds.add(String(item.entry.id))
    })
  })

  let remaining = allEntries.filter(item => !placedIds.has(String(item.entry.id)))
  let guard = 0
  while (remaining.length > 0 && guard++ < 50) {
    const ready = remaining.filter(item => placedIds.has(String(item.entry.branchConfig?.parentBranchId)))
    if (ready.length === 0) {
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

    let stepIdx = 0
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

      const segDto = buildSegmentDto(seg, currFromNodeId, seg.nextNodeId, hierarchyLevel)
      if (stepIdx === 0 && cfg.startAfterStopId) {
        const startSegStopId = graphStopIdToSegmentStopId.get(String(cfg.startAfterStopId))
        if (startSegStopId !== undefined) segDto.startAfterSegmentStopId = startSegStopId
      }
      if (!continues && cfg.targetStopId) {
        const targetSegStopId = graphStopIdToSegmentStopId.get(String(cfg.targetStopId))
        if (targetSegStopId !== undefined) segDto.targetSegmentStopId = targetSegStopId
      }
      routeSegments.push(segDto)

      if (continues) {
        currFromNodeId = nextNode.id
        currSegId = nextNode.nextSegId
      } else {
        currSegId = null
      }
      stepIdx++
    }
  })

  // 4. Нульові рейси (без routeId, з прив'язкою до часу доби dayPeriodId)
  let depotTravelTimes = []
  if (Array.isArray(routeItem.depotTravelTimes) && routeItem.depotTravelTimes.length > 0) {
    depotTravelTimes = routeItem.depotTravelTimes.map((dt, idx) => ({
      depotTravelTimeId: dt.depotTravelTimeId || idx + 1,
      depotStopId: Number(dt.depotStopId),
      controlPointId: Number(dt.controlPointId),
      dayPeriodId: Number(dt.dayPeriodId ?? dayPeriods[0]?.dayPeriodId ?? 1),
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
          dayPeriods.forEach(dp => {
            depotTravelTimes.push({
              depotTravelTimeId: dtCounter++,
              depotStopId: Number(depotStopId),
              controlPointId: cp.controlPointId,
              dayPeriodId: dp.dayPeriodId,
              travelTimeMinutes: Number(minutes)
            })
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
    transportType: routeItem.transportType || 'trolleybus',
    status: routeItem.status || 'Активний',
    color: routeItem.color || DEFAULT_ROUTE_COLOR,
    timeStart: Number(routeItem.timeStart ?? 360),
    timeEnd: Number(routeItem.timeEnd ?? 640),
    controlPoints,
    dayPeriods,
    routeSegments,
    depotTravelTimes
  }
}

/**
 * Десеріалізація: Чистий ER JSON маршруту -> RouteItem + routeGraph (Vue RouteConstructor)
 *
 * Відновлює:
 * - Порядок основного обороту як зв'язний список (fromControlPointId -> toControlPointId)
 * - Сторони схеми (top / right / bottom / left)
 * - Гілки та підгілки за hierarchyLevel (> 0)
 * - Унікальні graph-ID для зупинок та гілок (br_seg_...)
 * - Агреговані periodTimes із сегментних regulations
 *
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
    : [{ dayPeriodId: 1, startTime: '06:00', endTime: '22:00' }]
  const rawSegments = Array.isArray(dto.routeSegments) ? dto.routeSegments : []

  // 1. Базова ініціалізація вузлів із controlPoints
  const graph = {
    startNodeId: null,
    originNodeId: null,
    nodes: {},
    segments: {},
    stops: {}
  }

  const cpMap = new Map()
  controlPoints.forEach((cp, idx) => {
    const id = cp.controlPointId ?? cp.controlpointid
    cpMap.set(String(id), cp)
    graph.nodes[id] = {
      id,
      type: 'control',
      realId: cp.stopId ?? cp.stopid ?? null,
      name: cp.name || `Контрольна ${idx + 1}`,
      side: 'right', // буде обчислено зв'язним обходом нижче
      isTerminus: Boolean(cp.isTerminus),
      terminusStop: cp.isTerminus ? (cp.name || '') : '',
      waitMin: Number(cp.waitMin ?? 5),
      waitMax: Number(cp.waitMax ?? 9),
      canLunch: Boolean(cp.canLunch),
      isDepot: Boolean(cp.isDepot),
      isBranchNode: false,
      ownerBranchId: null,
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

  // Механізм виділення унікальних graph-ID для зупинок сегмента на фронті
  const usedGraphStopIds = new Set()
  const allocGraphStopId = (stopId) => {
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
  const segmentStopIdToGraphStopId = new Map()
  const graphStopOwnerByStopId = new Map()

  const populateStopsLinkedList = (segmentStops = [], side = 'right', ownerKey = null) => {
    const sorted = [...segmentStops].sort((a, b) => Number(a.sequenceNumber || 0) - Number(b.sequenceNumber || 0))
    let firstStopId = null
    let prevStop = null
    sorted.forEach(st => {
      const stopGraphId = allocGraphStopId(st.stopId)
      if (st.segmentStopId !== undefined && st.segmentStopId !== null) {
        segmentStopIdToGraphStopId.set(String(st.segmentStopId), stopGraphId)
      }
      if (ownerKey !== null) {
        graphStopOwnerByStopId.set(String(stopGraphId), ownerKey)
      }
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

  // 2. Збирання основного обороту (hierarchyLevel === 0) як зв'язного списку
  const mainSegmentsRaw = rawSegments.filter(s => Number(s.hierarchyLevel || 0) === 0)
  const mainByFrom = new Map()
  mainSegmentsRaw.forEach(s => {
    if (s.fromControlPointId !== null && s.fromControlPointId !== undefined) {
      mainByFrom.set(String(s.fromControlPointId), s)
    }
  })

  if (!graph.startNodeId) {
    const firstTerminus = controlPoints.find(cp => cp.isTerminus)
    graph.startNodeId = firstTerminus?.controlPointId ?? mainSegmentsRaw[0]?.fromControlPointId ?? controlPoints[0]?.controlPointId ?? null
    graph.originNodeId = graph.startNodeId
  }

  const orderedMainSegments = []
  const orderedMainNodeIds = []
  const visitedMainCp = new Set()
  let currMainCpId = graph.startNodeId

  while (currMainCpId !== null && currMainCpId !== undefined && !visitedMainCp.has(String(currMainCpId))) {
    visitedMainCp.add(String(currMainCpId))
    orderedMainNodeIds.push(currMainCpId)
    const seg = mainByFrom.get(String(currMainCpId))
    if (!seg) break
    orderedMainSegments.push(seg)
    currMainCpId = seg.toControlPointId
  }

  // Додаємо сегменти обороту, якщо раптом граф не був замкнений з startNodeId
  mainSegmentsRaw.forEach(s => {
    if (!orderedMainSegments.includes(s)) {
      orderedMainSegments.push(s)
      if (!visitedMainCp.has(String(s.fromControlPointId))) {
        visitedMainCp.add(String(s.fromControlPointId))
        orderedMainNodeIds.push(s.fromControlPointId)
      }
    }
  })

  const mainNodeSet = new Set(orderedMainNodeIds.map(String))

  // 3. Обчислення сторін схеми (top / right / bottom / left) виключно на фронті
  const extraTerminusIndices = []
  for (let i = 1; i < orderedMainNodeIds.length; i++) {
    if (graph.nodes[orderedMainNodeIds[i]]?.isTerminus) {
      extraTerminusIndices.push(i)
    }
  }
  const hasTwoTermini = extraTerminusIndices.length === 1
  const splitIdx = hasTwoTermini
    ? extraTerminusIndices[0]
    : Math.floor(orderedMainNodeIds.length / 2)

  orderedMainNodeIds.forEach((nodeId, idx) => {
    const node = graph.nodes[nodeId]
    if (!node) return
    if (idx === 0) {
      node.side = 'top'
    } else if (splitIdx > 0 && idx === splitIdx) {
      node.side = 'bottom'
    } else if (idx < splitIdx) {
      node.side = 'right'
    } else {
      node.side = 'left'
    }
  })

  orderedMainSegments.forEach((s, idx) => {
    const side = idx < splitIdx ? 'right' : 'left'
    const reg = getFirstReg(s)
    const segKey = s.routeSegmentId
    const firstStopId = populateStopsLinkedList(s.segmentStops, side, { isMain: true, segKey })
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

  // 4. Відновлення альтернативних гілок (hierarchyLevel > 0) як зв'язних ланцюгів
  const altSegmentsRaw = rawSegments
    .filter(s => Number(s.hierarchyLevel || 0) > 0)
    .sort((a, b) => Number(a.hierarchyLevel) - Number(b.hierarchyLevel))

  // Позначаємо всі не-магістральні вузли як вузли гілок
  Object.values(graph.nodes).forEach(n => {
    if (!mainNodeSet.has(String(n.id))) {
      n.isBranchNode = true
    }
  })

  // Карта рівня -> сегменти
  const usedAltSegIds = new Set()
  const branchInfoByNodeId = new Map() // branchNodeId -> { branchId, level }
  let brCounter = 1

  const levelsPresent = [...new Set(altSegmentsRaw.map(s => Number(s.hierarchyLevel)))].sort((a, b) => a - b)

  levelsPresent.forEach(level => {
    const levelSegs = altSegmentsRaw.filter(s => Number(s.hierarchyLevel) === level)
    const outgoingByFrom = new Map()
    const incomingCount = new Map()

    levelSegs.forEach(s => {
      const fKey = String(s.fromControlPointId)
      if (!outgoingByFrom.has(fKey)) outgoingByFrom.set(fKey, [])
      outgoingByFrom.get(fKey).push(s)
      if (s.toControlPointId !== null && s.toControlPointId !== undefined) {
        const tKey = String(s.toControlPointId)
        incomingCount.set(tKey, (incomingCount.get(tKey) || 0) + 1)
      }
    })

    // Стартові сегменти гілок цього рівня: ті, що починаються від магістралі, від вузла нижчого рівня або не мають вхідного ребра цього ж рівня
    const startSegs = levelSegs.filter(s => {
      const fKey = String(s.fromControlPointId)
      const fromNodeIsAnchor = mainNodeSet.has(fKey) || (branchInfoByNodeId.has(fKey) && branchInfoByNodeId.get(fKey).level < level)
      return fromNodeIsAnchor || !incomingCount.has(fKey)
    })

    startSegs.forEach(startSeg => {
      if (usedAltSegIds.has(String(startSeg.routeSegmentId))) return

      const chainSegs = []
      let curr = startSeg
      const chainVisited = new Set()

      while (curr && !usedAltSegIds.has(String(curr.routeSegmentId))) {
        usedAltSegIds.add(String(curr.routeSegmentId))
        chainSegs.push(curr)

        const nextCp = curr.toControlPointId
        if (nextCp === null || nextCp === undefined) break
        const nextKey = String(nextCp)
        if (chainVisited.has(nextKey)) break
        chainVisited.add(nextKey)

        // Зупиняємо ланцюг, якщо він злився з основним оборотом або з батьківською гілкою нижчого рівня
        if (mainNodeSet.has(nextKey)) break
        if (branchInfoByNodeId.has(nextKey) && branchInfoByNodeId.get(nextKey).level < level) break

        const candidates = (outgoingByFrom.get(nextKey) || []).filter(c => !usedAltSegIds.has(String(c.routeSegmentId)))
        curr = candidates[0] || null
      }

      if (chainSegs.length === 0) return

      const firstSec = chainSegs[0]
      const lastSec = chainSegs[chainSegs.length - 1]
      const startCpId = firstSec.fromControlPointId
      const startNode = graph.nodes[startCpId]
      const branchId = `br_${startCpId}_${brCounter++}`

      const parentInfo = branchInfoByNodeId.get(String(startCpId)) || null
      const parentBranchId = parentInfo ? parentInfo.branchId : null
      const parentNodeId = parentInfo ? startCpId : null

      let branchSide = startNode?.side || 'right'
      if (branchSide === 'top') branchSide = 'right'
      if (branchSide === 'bottom') branchSide = 'left'

      let firstBrSegKey = null
      chainSegs.forEach((sec, idx) => {
        const reg = getFirstReg(sec)
        const segKey = `br_seg_${sec.routeSegmentId}`
        const firstStopId = populateStopsLinkedList(sec.segmentStops, branchSide, { isMain: false, branchId, segKey })
        segIdToGraphKey.set(String(sec.routeSegmentId), segKey)

        graph.segments[segKey] = {
          id: segKey,
          isBranch: true,
          side: branchSide,
          travelTime: Number(reg?.normTravelTime ?? 5),
          interval: String(reg?.minInterval ?? 15),
          intervalMax: String(reg?.maxInterval ?? 20),
          nextNodeId: sec.toControlPointId,
          firstStopId,
          hierarchyLevel: level
        }

        if (idx === 0) {
          firstBrSegKey = segKey
        } else {
          const prevToNodeId = chainSegs[idx - 1].toControlPointId
          const midNode = graph.nodes[prevToNodeId]
          if (midNode) {
            midNode.isBranchNode = true
            midNode.side = branchSide
            midNode.ownerBranchId = branchId
            midNode.nextSegId = segKey
            branchInfoByNodeId.set(String(prevToNodeId), { branchId, level })
          }
        }
      })

      if (startNode && firstBrSegKey) {
        const endCpId = lastSec.toControlPointId
        let targetType = 'node'
        let targetNodeId = endCpId ?? null
        let targetStopId = null
        let startAfterStopId = null

        if (firstSec.startAfterSegmentStopId !== undefined && firstSec.startAfterSegmentStopId !== null) {
          startAfterStopId = segmentStopIdToGraphStopId.get(String(firstSec.startAfterSegmentStopId)) ?? null
        }

        if (lastSec.targetSegmentStopId !== undefined && lastSec.targetSegmentStopId !== null) {
          const resolvedStopId = segmentStopIdToGraphStopId.get(String(lastSec.targetSegmentStopId)) ?? null
          if (resolvedStopId !== null) {
            targetStopId = resolvedStopId
            const stopOwner = graphStopOwnerByStopId.get(String(resolvedStopId))
            if (parentBranchId && stopOwner && !stopOwner.isMain && String(stopOwner.branchId) === String(parentBranchId)) {
              targetType = 'current'
              targetNodeId = endCpId ?? null
            } else {
              targetType = 'stop'
              targetNodeId = endCpId ?? null
            }
          }
        }

        if (!targetStopId) {
          if (endCpId === null || endCpId === undefined) {
            targetType = parentBranchId ? 'parent_end' : 'bottom_arc'
            targetNodeId = null
          } else if (parentBranchId && mainNodeSet.has(String(endCpId))) {
            targetType = 'main_node'
          }
        }

        if (!Array.isArray(startNode.altBranches)) startNode.altBranches = []
        startNode.altBranches.push({
          id: branchId,
          altSegId: firstBrSegKey,
          branchConfig: {
            finished: true,
            parentBranchId,
            parentNodeId,
            targetType,
            targetNodeId,
            targetStopId,
            startAfterStopId,
            name: `Альтернатива ${level}`
          }
        })
        syncLegacyBranchFields(startNode)
      }
    })
  })

  // 5. Агрегація `periodTimes` із `dayPeriods` + сегментних `regulations` і підрахунок точного обороту
  const { nodes: tNodes, segments: tSegs, branches: tBranches } = traverseGraph(graph)
  const baseDepotIds = controlPoints
    .filter(cp => cp && cp.isTerminus && cp.isDepot)
    .map(cp => String(cp.controlPointId ?? cp.controlpointid))

  const baseNodeWaits = {}
  controlPoints.forEach(cp => {
    if (!cp || !cp.isTerminus) return
    const idStr = String(cp.controlPointId ?? cp.controlpointid)
    baseNodeWaits[idStr] = {
      waitMin: Number(cp.waitMin ?? 5),
      waitMax: Number(cp.waitMax ?? 9)
    }
  })

  let firstUnbrokenTravelTime = null
  const periodTimes = dayPeriods.map(dp => {
    const segmentsData = {}
    const disabledIds = []
    let mainTravelSum = 0
    let firstMinInt = null
    let firstMaxInt = null
    let firstActiveMinInt = null
    let firstActiveMaxInt = null

    rawSegments.forEach(s => {
      const segKey = segIdToGraphKey.get(String(s.routeSegmentId)) ?? s.routeSegmentId
      const regs = Array.isArray(s.regulations) ? s.regulations : []
      const reg = regs.find(r => Number(r.dayPeriodId) === Number(dp.dayPeriodId))
      if (reg) {
        const minI = String(reg.minInterval ?? 15)
        const maxI = String(reg.maxInterval ?? 20)
        if (firstMinInt === null) firstMinInt = minI
        if (firstMaxInt === null) firstMaxInt = maxI

        segmentsData[segKey] = {
          travelTime: Number(reg.normTravelTime ?? 6),
          interval: minI,
          intervalMax: maxI
        }

        if (reg.isActive === false) {
          disabledIds.push(String(segKey))
        } else {
          if (firstActiveMinInt === null) firstActiveMinInt = minI
          if (firstActiveMaxInt === null) firstActiveMaxInt = maxI
          if (Number(s.hierarchyLevel || 0) === 0) {
            mainTravelSum += Number(reg.normTravelTime ?? 0)
          }
        }
      }
    })

    const patchedSegs = tSegs.map(s => {
      const sd = segmentsData[s.id] ?? segmentsData[String(s.id)]
      return sd ? { ...s, travelTime: sd.travelTime } : s
    })
    const patchedBranches = tBranches.map(br => ({
      ...br,
      sections: (br.sections || []).map(sec => {
        const sd = segmentsData[sec.id] ?? segmentsData[String(sec.id)]
        return sd ? { ...sec, travelTime: sd.travelTime } : sec
      })
    }))
    const chainAnalysis = analyzeRouteChains(
      tNodes,
      patchedSegs,
      patchedBranches,
      disabledIds,
      graph.originNodeId || graph.startNodeId
    )
    const disabledNodeIds = chainAnalysis?.disabledNodeIds || new Set()
    const nodeWaits = JSON.parse(JSON.stringify(baseNodeWaits))
    const allowedDepotNodeIds = baseDepotIds.filter(id => !disabledNodeIds.has(String(id)))

    const computedTravel = chainAnalysis?.dynamicTotalTime > 0
      ? chainAnalysis.dynamicTotalTime
      : mainTravelSum
    const travelTime = computedTravel > 0 ? computedTravel : 90
    if (firstUnbrokenTravelTime === null && !chainAnalysis?.isBrokenLoop && travelTime > 0) {
      firstUnbrokenTravelTime = travelTime
    }
    return {
      period: `${dp.startTime} - ${dp.endTime}`,
      travelTime,
      interval: firstActiveMinInt ?? firstMinInt ?? '15',
      intervalMax: firstActiveMaxInt ?? firstMaxInt ?? '20',
      segmentsData,
      nodeWaits,
      disabledIds,
      allowedDepotNodeIds
    }
  })

  const totalStopsCount = Object.keys(graph.stops).length
  const mainControlCount = Object.values(graph.nodes).filter(n => !n.isBranchNode).length
  const pointsCount = mainControlCount + totalStopsCount
  const baseLength = firstUnbrokenTravelTime || periodTimes[0]?.travelTime || 90

  return {
    id: routeId,
    number: routeNumber,
    routeNumberRaw: dto.routeNumberRaw ?? (routeNumber.replace(/[^\d]/g, '') || routeNumber),
    routeLetterRaw: dto.routeLetterRaw ?? routeNumber.replace(/[\d]/g, ''),
    transportType: dto.transportType || 'trolleybus',
    name: dto.name || `Маршрут ${routeNumber}`,
    status: dto.status || 'Активний',
    pointsCount,
    color: dto.color || DEFAULT_ROUTE_COLOR,
    length: `${baseLength} хв`,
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
