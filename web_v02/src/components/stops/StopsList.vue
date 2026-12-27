<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useStopsStore } from '@/stores/stops'
import { Stop } from '@/models/stop'
import SvgIcon from '@/components/ui/SvgIcon.vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const store = useStopsStore()
const router = useRouter()
const route = useRoute()

const isDeleteMode = computed(() => store.isDeleteMode)

// === ДІАЛОГ ПІДТВЕРДЖЕННЯ ВИДАЛЕННЯ ===
const isDeleteConfirmModalOpen = ref(false)
const selectedGroupNameForDelete = ref<string>('')

const triggerDeleteConfirmation = (name: string) => {
  selectedGroupNameForDelete.value = name
  isDeleteConfirmModalOpen.value = true
}

const closeDeleteConfirmModal = () => {
  isDeleteConfirmModalOpen.value = false
  selectedGroupNameForDelete.value = ''
}

const confirmDeleteGroup = () => {
  if (selectedGroupNameForDelete.value) {
    const targets = store.stopsList.filter(s => s.name.toLowerCase() === selectedGroupNameForDelete.value.toLowerCase())
    targets.forEach(t => store.deleteStop(t.stopId))
    closeDeleteConfirmModal()
  }
}

// === ЛОГІКА ДОДАВАННЯ ЗУПИНКИ ===
const isModalOpen = ref(false)
const formName = ref('')
const formType = ref('normal')
const formDirectionCode = ref(1)
const formDirectionComment = ref('')
const formCoordinates = ref('')
const formPlatformsCount = ref(1)
const formDepotTravelTimes = ref<Record<number, number | ''>>({})
const validationErrors = ref<Record<string, string>>({})

// Список усіх наявних депо в системі
const availableDepots = computed(() => {
  return store.stopsList.filter(s => s.type === 'depo')
})

const initDepotTimes = () => {
  const times: Record<number, number | ''> = {}
  availableDepots.value.forEach(depo => {
    times[depo.stopId] = ''
  })
  formDepotTravelTimes.value = times
}

watch(() => store.isAddStopModalOpen, (newVal) => {
  if (newVal) {
    formName.value = ''
    formType.value = 'normal'
    formDirectionCode.value = 1
    formDirectionComment.value = ''
    formCoordinates.value = ''
    formPlatformsCount.value = 1
    initDepotTimes()
    validationErrors.value = {}
    isModalOpen.value = true
  }
})

const closeModal = () => {
  isModalOpen.value = false
  store.isAddStopModalOpen = false
}

const saveStop = () => {
  validationErrors.value = {}

  const maxId = store.stopsList.length > 0
    ? Math.max(...store.stopsList.map(s => s.stopId))
    : 0
  const newId = maxId + 1

  const cleanDepotTimes: Record<number, number> = {}
  if (formType.value === 'normal') {
    Object.entries(formDepotTravelTimes.value).forEach(([depoId, val]) => {
      if (val !== '' && val !== null && !isNaN(Number(val))) {
        cleanDepotTimes[Number(depoId)] = Number(val)
      }
    })
  }

  const tempStop = new Stop(
    newId,
    formName.value.trim(),
    formType.value,
    Number(formDirectionCode.value),
    formDirectionComment.value.trim(),
    formCoordinates.value.trim(),
    0,
    Number(formPlatformsCount.value),
    cleanDepotTimes
  )

  const { isValid, errors } = tempStop.validate()
  if (!isValid) {
    validationErrors.value = errors
    return
  }

  const isDuplicate = store.stopsList.some(s => 
    s.name.toLowerCase() === formName.value.trim().toLowerCase() &&
    s.directionCode === Number(formDirectionCode.value)
  )

  if (isDuplicate) {
    validationErrors.value = { directionCode: `Напрямок №${formDirectionCode.value} для цієї зупинки вже існує` }
    return
  }

  try {
    store.addStop(tempStop)
    closeModal()
    viewDetail(tempStop.name)
  } catch (err: any) {
    try {
      const parsedErrors = JSON.parse(err.message)
      validationErrors.value = parsedErrors
    } catch {
      alert(err.message)
    }
  }
}

// === ЛОГІКА ФІЛЬТРАЦІЇ ТА СОРТУВАННЯ ===
const currentType = computed(() => (route.query.type as string) || 'all')

const isTypeMenuOpen = ref(false)

const closeMenus = () => {
  isTypeMenuOpen.value = false
}

const setTypeFilter = (typeStr: string) => {
  const query = { ...route.query }
  if (typeStr === 'all') delete query.type
  else query.type = typeStr
  router.replace({ query }).catch(console.warn)
  isTypeMenuOpen.value = false
}

const searchQuery = ref('')

const terminusStationNames = [
  'Залізничний вокзал',
  'Центральний ринок',
  'Універмаг «Київ»',
  'АТ «Хімпром»',
  'Тролейбусне депо (КП «Електроавтотранс» )',
  'Тролейбусне депо (Хімпром)',
  'Сумський державний університет (СумДУ)',
  'Сумський державний університет',
  'Автовокзал',
  'Вулиця Героїв Крут'
]

const isStopTerminus = (stop: Stop) => {
  return stop.type === 'end' || 
    (stop.directionComment && stop.directionComment.toLowerCase().includes('кінцев')) ||
    terminusStationNames.some(t => t.toLowerCase() === stop.name.trim().toLowerCase())
}

const displayedStops = computed(() => {
  let result = [...store.stopsList]

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim()
    result = result.filter(s => 
      s.name.toLowerCase().includes(q) || 
      (s.directionComment && s.directionComment.toLowerCase().includes(q))
    )
  }

  if (currentType.value !== 'all') {
    if (currentType.value === 'end') {
      result = result.filter(s => isStopTerminus(s))
    } else {
      result = result.filter(s => s.type === currentType.value)
    }
  }

  return result
})

// Групування відфільтрованого результату
const groupedStops = computed(() => {
  const groups: Record<string, Stop[]> = {}
  
  displayedStops.value.forEach(stop => {
    if (!groups[stop.name]) {
      groups[stop.name] = []
    }
    groups[stop.name].push(stop)
  })

  return Object.keys(groups).map(name => ({
    name,
    stops: groups[name]
  })).sort((a, b) => a.name.localeCompare(b.name))
})

const typeLabel = computed(() => {
  if (currentType.value === 'normal') return 'Звичайні'
  if (currentType.value === 'end') return 'Кінцеві'
  if (currentType.value === 'depo') return 'Депо'
  return 'Всі типи'
})

const typeDotClass = computed(() => {
  if (currentType.value === 'end') return 'bg-stop-end shadow-[0_0_4px_var(--color-stop-end)]'
  if (currentType.value === 'depo') return 'bg-stop-depot shadow-[0_0_4px_var(--color-stop-depot)]'
  return 'bg-stop-normal shadow-[0_0_4px_var(--color-stop-normal)]'
})

// === ВИПАДНИЙ СПИСОК ПОШУКУ ЗУПИНКИ ===
// Підказки беруться з displayedStops — того самого результату, що й маркери на карті,
// тому список і карта завжди узгоджені (пошук + фільтр типу). Кожен напрямок — окремий рядок.
const searchInputRef = ref<HTMLInputElement | null>(null)
const suggestionsListRef = ref<HTMLElement | null>(null)
const isSuggestOpen = ref(false)
const activeSuggestionIndex = ref(-1)

const normalizedQuery = computed(() => searchQuery.value.trim().toLowerCase())

const suggestions = computed(() => {
  const q = normalizedQuery.value
  if (!q) return []
  const startsWith = (s: Stop) => s.name.toLowerCase().startsWith(q) ? 0 : 1
  return [...displayedStops.value].sort((a, b) =>
    startsWith(a) - startsWith(b) ||
    a.name.localeCompare(b.name, 'uk') ||
    a.directionCode - b.directionCode
  )
})

const showSuggestions = computed(() => isSuggestOpen.value && normalizedQuery.value.length > 0)

const highlightParts = (text: string) => {
  const q = normalizedQuery.value
  const idx = q ? text.toLowerCase().indexOf(q) : -1
  if (idx === -1) return [{ text, match: false }]
  return [
    { text: text.slice(0, idx), match: false },
    { text: text.slice(idx, idx + q.length), match: true },
    { text: text.slice(idx + q.length), match: false }
  ].filter(p => p.text)
}

const suggestionSubtitle = (stop: Stop) =>
  stop.directionComment?.trim() || `Напрямок №${stop.directionCode}`

const suggestionDotClass = (stop: Stop) => {
  if (stop.type === 'depo') return 'bg-stop-depot'
  if (isStopTerminus(stop)) return 'bg-stop-end'
  return 'bg-stop-normal'
}

const openSuggestions = () => {
  isSuggestOpen.value = true
  isTypeMenuOpen.value = false
}

const closeSuggestions = () => {
  isSuggestOpen.value = false
  activeSuggestionIndex.value = -1
}

const onSearchInput = () => {
  activeSuggestionIndex.value = -1
  openSuggestions()
}

const scrollActiveIntoView = () => {
  nextTick(() => {
    suggestionsListRef.value
      ?.querySelector(`[data-index="${activeSuggestionIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

const onSearchKeydown = (e: KeyboardEvent) => {
  const count = suggestions.value.length
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!showSuggestions.value) {
      openSuggestions()
      return
    }
    if (!count) return
    const step = e.key === 'ArrowDown' ? 1 : -1
    const current = activeSuggestionIndex.value
    activeSuggestionIndex.value = current === -1
      ? (step === 1 ? 0 : count - 1)
      : (current + step + count) % count
    scrollActiveIntoView()
  } else if (e.key === 'Enter') {
    if (!showSuggestions.value || !count) return
    e.preventDefault()
    const index = activeSuggestionIndex.value === -1 ? 0 : activeSuggestionIndex.value
    selectSuggestion(suggestions.value[index])
  } else if (e.key === 'Escape') {
    if (showSuggestions.value) {
      e.preventDefault()
      closeSuggestions()
    }
  }
}

// Вибір зупинки: поле отримує її назву (маркери звужуються до неї),
// карта наближається до вибраного напрямку й відкриває popup.
const selectSuggestion = async (stop: Stop) => {
  searchQuery.value = stop.name
  closeSuggestions()
  searchInputRef.value?.blur()
  await nextTick() // дочекатися перемальовування маркерів
  focusStopOnMap(stop)
}

const viewDetail = (name: string) => {
  router.push({ name: 'stop-detail', params: { name }, query: route.query })
}

// === ІНТЕГРАЦІЯ LEAFLET MAP ===
const mapContainer = ref<HTMLElement | null>(null)
let leafletMap: any = null
let markersLayer: any = null
const markersByName = new Map<string, any>()

const FOCUS_ZOOM = 17

// Карта на весь екран, а зверху над нею плавають навігація і панель пошуку (низ ≈136px).
// Leaflet про них не знає, тож задаємо відступи для autoPan: при відкритті попапа
// карта зсувається так, щоб він повністю був нижче панелей.
const POPUP_OPTIONS = {
  autoPanPaddingTopLeft: [16, 156] as [number, number],
  autoPanPaddingBottomRight: [16, 16] as [number, number]
}

const focusStopOnMap = (stop: Stop) => {
  if (!leafletMap) return
  const marker = markersByName.get(stop.name)
  const hasOwnCoords = stop.latitude && stop.longitude
  const target = hasOwnCoords ? L.latLng(stop.latitude, stop.longitude) : marker?.getLatLng()
  if (!target) return
  if (marker) leafletMap.once('moveend', () => marker.openPopup())
  leafletMap.setView(target, Math.max(leafletMap.getZoom(), FOCUS_ZOOM), { animate: true })
}

onMounted(() => {
  window.viewStopDetail = (name: string) => {
    if (isDeleteMode.value) {
      triggerDeleteConfirmation(name)
    } else {
      viewDetail(name)
    }
  }

  if (mapContainer.value) {
    leafletMap = L.map(mapContainer.value, {
      center: [50.9077, 34.7981], // Центр міста Суми
      zoom: 13,
      zoomControl: false 
    })

    L.control.zoom({
      position: 'bottomright'
    }).addTo(leafletMap)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(leafletMap)

    markersLayer = L.layerGroup().addTo(leafletMap)
    renderMapMarkers()

    // Виклик invalidateSize після завершення анімації переходу сторінки Vue (0.3s)
    setTimeout(() => {
      if (leafletMap) {
        leafletMap.invalidateSize({ animate: true })
      }
    }, 350)
  }
})

onBeforeUnmount(() => {
  if (leafletMap) {
    try {
      leafletMap.remove()
    } catch (e) {
      console.warn("Leaflet map removal warning:", e)
    }
    leafletMap = null
  }
  markersLayer = null
  markersByName.clear()
  delete (window as any).viewStopDetail
})

const createCustomIcon = () => {
  // HTML маркера створює Leaflet, тому кольори — CSS-змінні з tokens.css у inline-стилі
  const borderColor = isDeleteMode.value ? 'var(--color-danger)' : 'var(--color-map-marker)'
  const shadowColor = isDeleteMode.value
    ? 'color-mix(in srgb, var(--color-danger) 40%, transparent)'
    : 'color-mix(in srgb, var(--color-map-marker) 15%, transparent)'
  const borderSize = isDeleteMode.value ? '3px' : '2.5px'
  
  return L.divIcon({
    html: `<div class="w-6 h-6 rounded-full bg-surface shadow-md flex items-center justify-center hover:scale-110 transition-transform cursor-pointer" style="border: ${borderSize} solid ${borderColor}; box-shadow: 0 2px 6px ${shadowColor};"></div>`,
    className: 'leaflet-custom-circle-icon',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12]
  })
}

const renderMapMarkers = () => {
  if (!leafletMap || !markersLayer || !L) return
  
  markersLayer.clearLayers()
  markersByName.clear()

  groupedStops.value.forEach(group => {
    const firstStop = group.stops.find(s => s.latitude && s.longitude)
    if (firstStop) {
      const marker = L.marker([firstStop.latitude, firstStop.longitude], {
        icon: createCustomIcon()
      })

      const btnBgColor = isDeleteMode.value ? 'bg-danger hover:bg-danger-hover' : 'bg-accent hover:bg-accent-hover'
      const btnText = isDeleteMode.value ? 'Видалити' : 'Детальніше'
      const indicatorColor = isDeleteMode.value ? 'border-danger-strong' : 'border-map-marker'

      const terminusMap: Record<string, string[]> = {
        'Залізничний вокзал': ['1', '7', '57A'],
        'Центральний ринок': ['2', '10A', '12'],
        'Універмаг «Київ»': ['1', '10A'],
        'АТ «Хімпром»': ['5', '8'],
        'Тролейбусне депо (КП «Електроавтотранс» )': ['1', '2', '3', '5', '7'],
        'Сумський державний університет (СумДУ)': ['3', '4', '9'],
        'Автовокзал': ['2', '12'],
        'Вулиця Героїв Крут': ['1', '4', '15A']
      }
      const matchedKey = Object.keys(terminusMap).find(k => k.toLowerCase() === group.name.trim().toLowerCase())
      const routesForTerminus = matchedKey ? terminusMap[matchedKey] : null
      const terminusBadgeHtml = routesForTerminus 
        ? `<div class="mb-2"><span class="px-2 py-0.5 rounded text-[10px] font-bold bg-warning-soft text-warning-text border border-warning-border/60 inline-block">Кінцева: ${routesForTerminus.map(r => '№' + r).join(', ')}</span></div>`
        : ''

      const popupHtml = `
        <div class="p-2 text-center font-sans" style="min-width: 160px;">
          <div class="w-4 h-4 rounded-full border-2 bg-surface mx-auto mb-1 ${indicatorColor}"></div>
          <h4 class="font-bold text-text-strong text-sm mb-1 leading-tight">${group.name}</h4>
          ${terminusBadgeHtml}
          <p class="text-xs text-text-subtle font-semibold mb-2">Напрямків: ${group.stops.length}</p>
          <button 
            class="px-4 py-1.5 text-on-solid text-[11px] font-bold rounded-lg transition-colors cursor-pointer inline-block ${btnBgColor}"
            onclick="window.viewStopDetail('${group.name.replace(/'/g, "\\'")}')"
          >
            ${btnText}
          </button>
        </div>
      `
      marker.bindPopup(popupHtml, POPUP_OPTIONS)
      markersLayer.addLayer(marker)
      markersByName.set(group.name, marker)
    }
  })
}

watch(
  () => groupedStops.value,
  () => {
    renderMapMarkers()
  },
  { deep: true, immediate: true }
)

watch(isDeleteMode, () => {
  renderMapMarkers()
})
</script>

<template>
  <div class="w-full h-full relative">

    <!-- Overlay для закриття меню -->
    <div v-if="isTypeMenuOpen" @click="closeMenus" class="fixed inset-0 z-40"></div>

    <!-- КАРТА НА 100% ПОВНИЙ ЕКРАН (фіксована підкладка) -->
    <div 
      ref="mapContainer" 
      class="fixed inset-0 w-screen h-screen z-0 bg-surface-muted overflow-hidden"
    ></div>

    <!-- КРУГЛА РІДКА СКЛЯНА ПАНЕЛЬ КЕРУВАННЯ ЗВЕРХУ (Capsule Glass HUD) -->
    <div class="fixed top-[90px] inset-x-0 z-50 pointer-events-none flex justify-center px-4">
      <div class="w-auto flex items-center gap-2 bg-surface/55 backdrop-blur-xl py-1.5 px-3.5 rounded-full border border-border/40 shadow-glass-lg pointer-events-auto">
        
        <!-- Рядок пошуку (безваговий, прозорий, обмежений 100px) -->
        <div class="relative flex-shrink-0 w-45">
          <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="text"
              placeholder="Шукати..."
              autocomplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="stop-search-suggestions"
              :aria-expanded="showSuggestions"
              :aria-activedescendant="activeSuggestionIndex >= 0 ? `stop-suggestion-${activeSuggestionIndex}` : undefined"
              class="w-full bg-transparent border-none text-text-body text-xs pl-7 pr-1 py-1.5 outline-none focus:ring-0 font-medium placeholder-text-subtle"
              @input="onSearchInput"
              @focus="openSuggestions"
              @blur="closeSuggestions"
              @keydown="onSearchKeydown"
          >
          <div class="absolute left-2 top-1/2 -translate-y-1/2 text-text-subtle pointer-events-none flex items-center justify-center">
            <SvgIcon name="search" class="w-3.5 h-3.5" />
          </div>

          <!-- Випадний список зупинок (кожен напрямок — окремий рядок, видно 8, решта — прокрутка) -->
          <transition name="menu-fade">
            <div
              v-if="showSuggestions"
              class="absolute left-0 top-full mt-3 w-72 max-w-[calc(100vw-2rem)] bg-surface/90 backdrop-blur-xl border border-surface/40 rounded-2xl shadow-xl overflow-hidden z-[9999]"
            >
              <ul
                v-if="suggestions.length"
                id="stop-search-suggestions"
                ref="suggestionsListRef"
                role="listbox"
                class="max-h-[22.5rem] overflow-y-auto py-1"
              >
                <li
                  v-for="(stop, index) in suggestions"
                  :id="`stop-suggestion-${index}`"
                  :key="stop.stopId"
                  :data-index="index"
                  role="option"
                  :aria-selected="index === activeSuggestionIndex"
                  class="h-11 px-4 flex items-center gap-2.5 cursor-pointer transition-colors"
                  :class="index === activeSuggestionIndex ? 'bg-accent-soft/80' : 'hover:bg-surface-subtle'"
                  @mousedown.prevent="selectSuggestion(stop)"
                  @mousemove="activeSuggestionIndex = index"
                >
                  <div class="w-1.5 h-1.5 rounded-full flex-shrink-0" :class="suggestionDotClass(stop)"></div>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs text-text-body truncate leading-tight">
                      <template v-for="(part, i) in highlightParts(stop.name)" :key="i">
                        <span :class="part.match ? 'font-bold text-text' : 'font-medium'">{{ part.text }}</span>
                      </template>
                    </div>
                    <div class="text-[10px] text-text-subtle truncate leading-tight mt-0.5">{{ suggestionSubtitle(stop) }}</div>
                  </div>
                </li>
              </ul>
              <div v-else class="px-4 py-3 text-xs text-text-subtle text-center">
                Зупинок не знайдено
              </div>
            </div>
          </transition>
        </div>

        <!-- Вибір типу (круглий, скляний) -->
        <div class="relative w-full md:w-auto flex-shrink-0 border-l border-border/20 pl-2">
          <button @click="isTypeMenuOpen = !isTypeMenuOpen; isSortMenuOpen = false; closeSuggestions()"
                  class="w-full md:w-auto h-8 px-4 rounded-full bg-surface/50 hover:bg-surface/80 border border-surface/40 text-[11px] font-semibold text-text-secondary flex items-center justify-between md:justify-start gap-1.5 shadow-xs cursor-pointer transition-all"
                  :class="{ 'border-accent-border/40 text-accent-text bg-accent-soft/20': currentType !== 'all' }">
            <div class="w-1.5 h-1.5 rounded-full" :class="typeDotClass"></div>
            <span>{{ typeLabel }}</span>
            <SvgIcon name="chevron-down" class="w-3 h-3 text-text-subtle transition-transform duration-200" :class="isTypeMenuOpen ? 'rotate-180' : ''" />
          </button>
          
          <transition name="menu-fade">
            <div v-show="isTypeMenuOpen" class="pointer-events-auto absolute right-0 mt-2 w-48 bg-surface/90 backdrop-blur-xl border border-surface/40 rounded-2xl shadow-xl py-1 z-[9999]">
              <button @click="setTypeFilter('all')" class="w-full text-left px-4 py-1.5 text-xs text-text-body hover:bg-surface-subtle flex items-center justify-between rounded-t-xl" :class="{ 'font-semibold text-accent-text bg-accent-soft/50': currentType === 'all' }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full bg-stop-normal"></div>
                  Всі типи
                </span>
                <span v-if="currentType === 'all'" class="w-1.5 h-1.5 bg-accent rounded-full"></span>
              </button>
              <button @click="setTypeFilter('normal')" class="w-full text-left px-4 py-1.5 text-xs text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-text bg-accent-soft/50': currentType === 'normal' }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full bg-stop-normal"></div>
                  Звичайні
                </span>
                <span v-if="currentType === 'normal'" class="w-1.5 h-1.5 bg-accent rounded-full"></span>
              </button>
              <button @click="setTypeFilter('end')" class="w-full text-left px-4 py-1.5 text-xs text-text-body hover:bg-surface-subtle flex items-center justify-between" :class="{ 'font-semibold text-accent-text bg-accent-soft/50': currentType === 'end' }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full bg-stop-end"></div>
                  Кінцеві
                </span>
                <span v-if="currentType === 'end'" class="w-1.5 h-1.5 bg-accent rounded-full"></span>
              </button>
              <button @click="setTypeFilter('depo')" class="w-full text-left px-4 py-1.5 text-xs text-text-body hover:bg-surface-subtle flex items-center justify-between rounded-b-xl" :class="{ 'font-semibold text-accent-text bg-accent-soft/50': currentType === 'depo' }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full bg-stop-depot"></div>
                  Депо
                </span>
                <span v-if="currentType === 'depo'" class="w-1.5 h-1.5 bg-accent rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>

      </div>
    </div>

    <!-- МОДАЛЬНЕ ВІКНО ДОДАВАННЯ ЗУПИНКИ -->
    <transition
      enter-active-class="transition ease-out duration-300"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition ease-in duration-200"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isModalOpen" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-overlay backdrop-blur-sm">
        <div class="bg-surface rounded-[2rem] w-full max-w-md p-6 shadow-2xl border border-border-subtle transform transition-all relative">
          
          <div class="flex items-start justify-between pb-6 mb-6 border-b border-border-subtle relative">
            <div class="flex items-center gap-4">
              <div class="w-14 h-14 bg-accent-soft text-accent rounded-full flex items-center justify-center border border-accent-border">
                <SvgIcon name="map-pin" class="w-7 h-7" />
              </div>
              <div>
                <h3 class="text-2xl font-semibold text-text-strong">Нова зупинка</h3>
                <p class="text-sm text-text-muted">Створіть першу точку для нової станції</p>
              </div>
            </div>
            
            <button @click="closeModal" class="text-text-subtle hover:text-text-secondary transition-colors p-1.5 rounded-full hover:bg-surface-subtle absolute right-0 top-0">
              <SvgIcon name="close" class="w-5 h-5" />
            </button>
          </div>

          <form @submit.prevent="saveStop" class="space-y-4" novalidate>
            
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-text-body pl-1">Назва станції / зупинки <span class="text-danger">*</span></label>
              <input
                v-model="formName"
                type="text"
                placeholder="Наприклад: Залізничний вокзал"
                class="w-full bg-surface-muted border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent focus:ring-4 focus:ring-accent-soft transition-all"
                :class="validationErrors.name ? 'border-danger-strong focus:border-danger-strong focus:ring-danger-soft' : 'border-border'"
                required
              >
              <p v-if="validationErrors.name" class="text-xs text-danger pl-1 mt-1">{{ validationErrors.name }}</p>
            </div>

              <div class="space-y-1.5">
                <label class="text-sm font-semibold text-text-body pl-1">Тип зупинки <span class="text-danger">*</span></label>
                <select
                  v-model="formType"
                  class="w-full bg-surface-muted border border-border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent focus:ring-4 focus:ring-accent-soft transition-all appearance-none cursor-pointer"
                >
                  <option value="normal">Звичайна</option>
                  <option value="depo">Депо</option>
                </select>
              </div>

              <!-- Час добирання з наявних депо (тільки якщо тип "Звичайна") -->
              <div v-if="formType === 'normal' && availableDepots.length > 0" class="space-y-2 p-3.5 bg-warning-soft/50 rounded-2xl border border-warning-border/60">
                <div class="flex items-center gap-1.5 text-xs font-bold text-warning-text">
                  <SvgIcon name="clock" class="w-4 h-4 text-warning" />
                  <span>Час добирання з депо (хв)</span>
                </div>
                <div class="space-y-2">
                  <div 
                    v-for="depo in availableDepots" 
                    :key="depo.stopId"
                    class="flex items-center justify-between gap-3 bg-surface p-2.5 rounded-xl border border-warning-border/60 shadow-2xs"
                  >
                    <span class="text-xs font-semibold text-text-body truncate max-w-[200px]" :title="depo.name">
                      {{ depo.name }}
                    </span>
                    <div class="flex items-center gap-1.5 flex-shrink-0">
                      <input
                        v-model.number="formDepotTravelTimes[depo.stopId]"
                        type="number"
                        min="0"
                        placeholder="хв"
                        class="w-16 bg-surface-muted border border-border text-text-strong text-xs text-center font-bold rounded-lg px-2 py-1.5 outline-none focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent-soft transition-all"
                      />
                      <span class="text-[11px] text-text-subtle font-medium">хв</span>
                    </div>
                  </div>
                </div>
              </div>

            <div class="grid grid-cols-4 gap-3">
              <div class="col-span-1 space-y-1.5">
                <label class="text-sm font-semibold text-text-body pl-1" title="Код напрямку">Код <span class="text-danger">*</span></label>
                <input
                  v-model="formDirectionCode"
                  type="number"
                  min="1"
                  class="w-full bg-surface-muted border text-text-strong text-sm rounded-2xl px-3 py-3 outline-none focus:bg-surface focus:border-accent focus:ring-4 focus:ring-accent-soft transition-all text-center font-bold"
                  :class="validationErrors.directionCode ? 'border-danger-strong focus:border-danger-strong focus:ring-danger-soft' : 'border-border'"
                  required
                >
              </div>
              <div class="col-span-3 space-y-1.5">
                <label class="text-sm font-semibold text-text-body pl-1">Напрямок руху (коментар)</label>
                <input
                  v-model="formDirectionComment"
                  type="text"
                  placeholder="Наприклад: В бік Хімпрому"
                  class="w-full bg-surface-muted border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent focus:ring-4 focus:ring-accent-soft transition-all"
                  :class="validationErrors.directionComment ? 'border-danger-strong focus:border-danger-strong focus:ring-danger-soft' : 'border-border'"
                >
              </div>
            </div>
            <p v-if="validationErrors.directionCode" class="text-xs text-danger pl-1 mt-0.5">{{ validationErrors.directionCode }}</p>
            <p v-if="validationErrors.directionComment" class="text-xs text-danger pl-1 mt-0.5">{{ validationErrors.directionComment }}</p>

            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-text-body pl-1 flex items-center justify-between">
                <span>Координати (Google Maps)</span>
              </label>
              <input
                v-model="formCoordinates"
                type="text"
                placeholder="50.9077, 34.7981 або посилання..."
                class="w-full bg-surface-muted border text-text-strong text-sm rounded-2xl px-4 py-3 outline-none focus:bg-surface focus:border-accent focus:ring-4 focus:ring-accent-soft transition-all"
                :class="validationErrors.coordinates ? 'border-danger-strong focus:border-danger-strong focus:ring-danger-soft' : 'border-border'"
              />
              <p v-if="validationErrors.coordinates" class="text-xs text-danger pl-1 mt-1">{{ validationErrors.coordinates }}</p>
            </div>

            <div class="pt-6 border-t border-border-subtle flex flex-col sm:flex-row gap-3 justify-end">
              <button
                type="button"
                @click="closeModal"
                class="px-6 py-3 rounded-2xl text-text-secondary bg-surface-subtle hover:bg-surface-hover font-medium transition-colors border border-transparent hover:border-border text-sm"
              >
                Скасувати
              </button>
              <button
                type="submit"
                class="px-8 py-3 rounded-2xl text-on-solid bg-accent hover:bg-accent-hover font-medium transition-all text-sm shadow-md"
              >
                Зберегти
              </button>
            </div>

          </form>
        </div>
      </div>
    </transition>

    <!-- ДІАЛОГ ПІДТВЕРДЖЕННЯ ВИДАЛЕННЯ ГРУПИ ЗУПИНОК -->
    <transition
      enter-active-class="transition ease-out duration-250"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition ease-in duration-200"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isDeleteConfirmModalOpen" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-overlay backdrop-blur-xs">
        <div class="bg-surface rounded-[2rem] w-full max-w-sm p-6 shadow-2xl border border-border-subtle relative">
          <div class="flex flex-col items-center text-center">
            <div class="w-14 h-14 bg-danger-soft text-danger rounded-full flex items-center justify-center mb-4 border border-danger-border shadow-sm animate-pulse">
              <SvgIcon name="trash" class="w-6 h-6" />
            </div>
            <h3 class="text-xl font-bold text-text-strong mb-2">Видалити зупинку?</h3>
            <p class="text-sm text-text-muted mb-6 px-2">
              Ви впевнені, що хочете видалити <strong>всі напрямки</strong> для зупинки <strong>"{{ selectedGroupNameForDelete }}"</strong>? Цю дію неможливо буде скасувати.
            </p>
            <div class="flex w-full gap-3">
              <button
                type="button"
                @click="closeDeleteConfirmModal"
                class="flex-1 py-3 rounded-2xl text-text-secondary bg-surface-subtle hover:bg-surface-hover font-semibold transition-all text-sm border border-border"
              >
                Скасувати
              </button>
              <button
                type="button"
                @click="confirmDeleteGroup"
                class="flex-1 py-3 rounded-2xl text-on-solid bg-danger hover:bg-danger-hover font-semibold transition-all text-sm shadow-md hover:shadow-lg"
              >
                Видалити
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>

  </div>
</template>

<style scoped>
.menu-fade-enter-active,
.menu-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.menu-fade-enter-from,
.menu-fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
<style>
/* Маркери створює Leaflet поза шаблоном Vue, тому стиль не scoped.
   Прибираємо квадратний контур фокуса після кліку мишею,
   а для клавіатури (Tab) лишаємо круглу рамку навколо маркера. */
.leaflet-custom-circle-icon:focus {
  outline: none;
}
.leaflet-custom-circle-icon:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
  border-radius: 9999px;
}
</style>
