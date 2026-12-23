<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useRoutesStore, type RouteItem } from '@/stores/routes';
import SvgIcon from '@/components/ui/SvgIcon.vue';

const router = useRouter();
const currentRoute = useRoute();
const routesStore = useRoutesStore();
const { routes } = storeToRefs(routesStore);

onMounted(() => {
  routesStore.fetchRoutes().catch(() => {});
});

// === ФІЛЬТРАЦІЯ ТА СОРТУВАННЯ ===
// Статус, транспорт, сортування й напрямок живуть у URL (?status=&transport=&sort=&dir=),
// тому переживають оновлення сторінки та кнопку «Назад». Пошук — локальний.
type MenuName = 'status' | 'transport' | 'sort';
type SortKey = 'number' | 'name' | 'points' | 'turnaround';
type SortDir = 'asc' | 'desc';

interface Option<T extends string> { value: T; label: string; dot?: string }

const STATUS_OPTIONS: Option<string>[] = [
  { value: 'all', label: 'Всі статуси', dot: 'bg-blue-500' },
  { value: 'Активний', label: 'Активні', dot: 'bg-green-500' },
  { value: 'Неактивний', label: 'Неактивні', dot: 'bg-gray-400' },
  { value: 'В розробці', label: 'В розробці', dot: 'bg-amber-500' }
];

const TRANSPORT_OPTIONS: Option<string>[] = [
  { value: 'all', label: 'Весь транспорт', dot: 'bg-blue-500' },
  { value: 'trolleybus', label: 'Тролейбуси', dot: 'bg-teal-500' },
  { value: 'bus', label: 'Автобуси', dot: 'bg-orange-500' }
];

const SORT_OPTIONS: Option<SortKey>[] = [
  { value: 'number', label: 'За номером' },
  { value: 'name', label: 'За назвою' },
  { value: 'points', label: 'За кількістю точок' },
  { value: 'turnaround', label: 'За часом обороту' }
];

const queryValue = <T extends string>(key: string, options: Option<T>[], fallback: T): T => {
  const raw = currentRoute.query[key];
  return options.some(o => o.value === raw) ? (raw as T) : fallback;
};

const statusFilter = computed(() => queryValue('status', STATUS_OPTIONS, 'all'));
const transportFilter = computed(() => queryValue('transport', TRANSPORT_OPTIONS, 'all'));
const sortKey = computed(() => queryValue('sort', SORT_OPTIONS, 'number'));
const sortDir = computed<SortDir>(() => (currentRoute.query.dir === 'desc' ? 'desc' : 'asc'));

const searchQuery = ref('');
const openMenu = ref<MenuName | null>(null);

const toggleMenu = (name: MenuName) => {
  openMenu.value = openMenu.value === name ? null : name;
};

// Значення за замовчуванням прибираємо з URL, щоб посилання лишались чистими
const DEFAULTS: Record<string, string> = { status: 'all', transport: 'all', sort: 'number', dir: 'asc' };

const setQueryParam = (key: string, value: string) => {
  const query = { ...currentRoute.query };
  if (value === DEFAULTS[key]) delete query[key];
  else query[key] = value;
  router.replace({ query }).catch(console.warn);
  openMenu.value = null;
};

const toggleSortDir = () => setQueryParam('dir', sortDir.value === 'asc' ? 'desc' : 'asc');

const optionFor = <T extends string>(options: Option<T>[], value: T) =>
  options.find(o => o.value === value) ?? options[0];

const statusOption = computed(() => optionFor(STATUS_OPTIONS, statusFilter.value));
const transportOption = computed(() => optionFor(TRANSPORT_OPTIONS, transportFilter.value));
const sortOption = computed(() => optionFor(SORT_OPTIONS, sortKey.value));

const hasActiveFilters = computed(() =>
  searchQuery.value.trim() !== '' || statusFilter.value !== 'all' || transportFilter.value !== 'all'
);

const resetFilters = () => {
  searchQuery.value = '';
  const query = { ...currentRoute.query };
  delete query.status;
  delete query.transport;
  router.replace({ query }).catch(console.warn);
};

// Природний порядок номерів: 1, 2, 5, 10A, 12, 57A
const compareNumbers = (a: RouteItem, b: RouteItem) =>
  String(a.number).localeCompare(String(b.number), 'uk', { numeric: true, sensitivity: 'base' });

// Час обороту маршруту — найбільший серед періодів доби; null, якщо періодів немає
const maxTurnaround = (r: RouteItem) =>
  r.periodTimes?.length ? Math.max(...r.periodTimes.map(p => Number(p.travelTime) || 0)) : null;

const sortValue = (r: RouteItem): number | string | null => {
  switch (sortKey.value) {
    case 'name': return r.name || '';
    case 'points': return r.pointsCount ?? null;
    case 'turnaround': return maxTurnaround(r);
    default: return null;
  }
};

const filteredRoutes = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortDir.value === 'asc' ? 1 : -1;

  return routes.value
    .filter(r => statusFilter.value === 'all' || r.status === statusFilter.value)
    .filter(r => transportFilter.value === 'all' || (r.transportType || 'trolleybus') === transportFilter.value)
    .filter(r => !q ||
      String(r.number).toLowerCase().includes(q) ||
      (r.name || '').toLowerCase().includes(q))
    .sort((a, b) => {
      if (sortKey.value === 'number') return dir * compareNumbers(a, b);
      const va = sortValue(a);
      const vb = sortValue(b);
      // Маршрути без значення (наприклад, без періодів) — завжди в кінці
      if (va === null || vb === null) {
        if (va === vb) return compareNumbers(a, b);
        return va === null ? 1 : -1;
      }
      const diff = typeof va === 'string'
        ? va.localeCompare(vb as string, 'uk', { sensitivity: 'base' })
        : va - (vb as number);
      return dir * diff || compareNumbers(a, b);
    });
});

const viewRoute = (id: number) => {
  router.push({ name: 'route-detail', params: { id } });
};

const openConstructor = (id?: number) => {
  if (typeof id === 'number') {
    router.push({ name: 'route-create', query: { id } });
  } else {
    router.push({ name: 'route-create' });
  }
};

const deleteRoute = (id: number) => {
  if (confirm('Ви впевнені, що хочете видалити цей маршрут?')) {
    routesStore.deleteRoute(id);
  }
};
</script>

<template>
  <div class="flex-1 flex flex-col p-6 w-full max-w-7xl mx-auto bg-transparent">

    <!-- Overlay для закриття випадних меню -->
    <div v-if="openMenu" @click="openMenu = null" class="fixed inset-0 z-40"></div>

    <!-- ПАНЕЛЬ ПОШУКУ, ФІЛЬТРІВ І СОРТУВАННЯ (Capsule Glass HUD) -->
    <div class="flex justify-center mb-6">
      <div class="relative z-50 max-w-full flex flex-wrap items-center justify-center gap-2 bg-white/55 backdrop-blur-xl py-1.5 px-3.5 rounded-3xl sm:rounded-full border border-gray-200/40 shadow-[0_12px_24px_rgba(37,99,235,0.05),_0_1px_1px_rgba(255,255,255,0.4)_inset]">

        <!-- Пошук за номером або назвою -->
        <div class="relative flex-shrink-0 w-44">
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Номер або назва..."
            autocomplete="off"
            class="w-full bg-transparent border-none text-gray-700 text-xs pl-7 pr-1 py-1.5 outline-none focus:ring-0 font-medium placeholder-gray-400"
            @keydown.esc="searchQuery = ''"
          >
          <div class="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none flex items-center justify-center">
            <SvgIcon name="search" class="w-3.5 h-3.5" />
          </div>
        </div>

        <div class="w-px h-5 bg-gray-200/60"></div>

        <div class="relative flex-shrink-0">
          <button @click="toggleMenu('status')"
                  class="h-8 px-3.5 rounded-full bg-white/50 hover:bg-white/80 border border-white/40 text-[11px] font-semibold text-gray-600 flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                  :class="{ 'border-blue-300/40 text-blue-700 bg-blue-50/40': statusFilter !== 'all' }">
            <div class="w-1.5 h-1.5 rounded-full" :class="statusOption.dot"></div>
            <span>{{ statusOption.label }}</span>
            <SvgIcon name="chevron-down" class="w-3 h-3 text-gray-400 transition-transform duration-200" :class="openMenu === 'status' ? 'rotate-180' : ''" />
          </button>
          <transition name="menu-fade">
            <div v-show="openMenu === 'status'" class="absolute left-0 mt-2 w-48 bg-white/90 backdrop-blur-xl border border-white/40 rounded-2xl shadow-xl py-1 z-50">
              <button v-for="o in STATUS_OPTIONS" :key="o.value" @click="setQueryParam('status', o.value)"
                      class="w-full text-left px-4 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center justify-between cursor-pointer bg-transparent border-none"
                      :class="{ 'font-semibold text-blue-700 bg-blue-50/50': statusOption.value === o.value }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full" :class="o.dot"></div>
                  {{ o.label }}
                </span>
                <span v-if="statusOption.value === o.value" class="w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>
        <div class="relative flex-shrink-0">
          <button @click="toggleMenu('transport')"
                  class="h-8 px-3.5 rounded-full bg-white/50 hover:bg-white/80 border border-white/40 text-[11px] font-semibold text-gray-600 flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                  :class="{ 'border-blue-300/40 text-blue-700 bg-blue-50/40': transportFilter !== 'all' }">
            <div class="w-1.5 h-1.5 rounded-full" :class="transportOption.dot"></div>
            <span>{{ transportOption.label }}</span>
            <SvgIcon name="chevron-down" class="w-3 h-3 text-gray-400 transition-transform duration-200" :class="openMenu === 'transport' ? 'rotate-180' : ''" />
          </button>
          <transition name="menu-fade">
            <div v-show="openMenu === 'transport'" class="absolute left-0 mt-2 w-48 bg-white/90 backdrop-blur-xl border border-white/40 rounded-2xl shadow-xl py-1 z-50">
              <button v-for="o in TRANSPORT_OPTIONS" :key="o.value" @click="setQueryParam('transport', o.value)"
                      class="w-full text-left px-4 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center justify-between cursor-pointer bg-transparent border-none"
                      :class="{ 'font-semibold text-blue-700 bg-blue-50/50': transportOption.value === o.value }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full" :class="o.dot"></div>
                  {{ o.label }}
                </span>
                <span v-if="transportOption.value === o.value" class="w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>

        <div class="w-px h-5 bg-gray-200/60"></div>

        <!-- Сортування + напрямок -->
        <div class="relative flex-shrink-0 flex items-center gap-1">
          <button @click="toggleMenu('sort')"
                  class="h-8 px-3.5 rounded-full bg-white/50 hover:bg-white/80 border border-white/40 text-[11px] font-semibold text-gray-600 flex items-center gap-1.5 shadow-xs cursor-pointer transition-all">
            <SvgIcon name="sort" class="w-3.5 h-3.5 text-gray-400" />
            <span>{{ sortOption.label }}</span>
            <SvgIcon name="chevron-down" class="w-3 h-3 text-gray-400 transition-transform duration-200" :class="openMenu === 'sort' ? 'rotate-180' : ''" />
          </button>
          <button @click="toggleSortDir"
                  class="h-8 w-8 rounded-full bg-white/50 hover:bg-white/80 border border-white/40 text-gray-500 hover:text-gray-800 flex items-center justify-center shadow-xs cursor-pointer transition-all"
                  :title="sortDir === 'asc' ? 'За зростанням' : 'За спаданням'"
                  :aria-label="sortDir === 'asc' ? 'Сортування за зростанням' : 'Сортування за спаданням'">
            <svg class="w-3.5 h-3.5 transition-transform duration-200" :class="sortDir === 'desc' ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M12 19V5m0 0l-6 6m6-6l6 6" />
            </svg>
          </button>
          <transition name="menu-fade">
            <div v-show="openMenu === 'sort'" class="absolute right-0 top-full mt-2 w-52 bg-white/90 backdrop-blur-xl border border-white/40 rounded-2xl shadow-xl py-1 z-50">
              <button v-for="o in SORT_OPTIONS" :key="o.value" @click="setQueryParam('sort', o.value)"
                      class="w-full text-left px-4 py-1.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center justify-between cursor-pointer bg-transparent border-none"
                      :class="{ 'font-semibold text-blue-700 bg-blue-50/50': sortKey === o.value }">
                <span>{{ o.label }}</span>
                <span v-if="sortKey === o.value" class="w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>

      </div>
    </div>

    <div class="flex justify-between items-center mb-8 pb-4 border-b border-gray-200">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">
          Маршрути
        </h1>
        <p class="text-gray-500 text-sm mt-1">Управління мережею маршрутів та розкладами руху</p>
      </div>
      
      <button @click="openConstructor()" class="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-5 rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-2 cursor-pointer border-none">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
        <span>Створити маршрут</span>
      </button>
    </div>

    <!-- Routes Grid -->
    <div v-if="filteredRoutes.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div 
        v-for="route in filteredRoutes" 
        :key="route.id" 
        class="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md transition-all group relative flex flex-col justify-between"
      >
        <div>
          <!-- Header with Square Badge (Letters & Numbers) and Status -->
          <div class="flex justify-between items-start mb-4">
            <div 
              class="text-white font-bold text-lg h-14 w-14 rounded-xl flex items-center justify-center text-center shadow-xs select-none"
              :style="{ backgroundColor: route.color || '#2563eb' }"
            >
              {{ route.number }}
            </div>
            <span :class="['px-2.5 py-1 rounded-full text-xs font-medium', route.status === 'Активний' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-gray-100 text-gray-600 border border-gray-200']">
              {{ route.status }}
            </span>
          </div>
          
          <h3 class="text-lg font-semibold text-gray-900 mb-1 leading-snug">{{ route.name }}</h3>
          
          <!-- Простий сіренький рядок: кількість точок і години обороту -->
          <div class="mt-3 text-sm text-gray-500 mb-4 space-y-1.5">
            <div class="flex items-center gap-1.5 text-xs text-gray-400">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              <span>{{ route.pointsCount }} точок</span>
            </div>

            <!-- Лаконічний сірий список періодів доби -->
            <div v-if="route.periodTimes && route.periodTimes.length > 0" class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-400 pt-0.5">
              <span v-for="(p, pIdx) in route.periodTimes" :key="pIdx" class="inline-flex items-center gap-1">
                <span>{{ p.period }}:</span>
                <span class="text-gray-600 font-medium">{{ p.travelTime }} хв</span>
                <span v-if="pIdx < route.periodTimes.length - 1" class="text-gray-300">·</span>
              </span>
            </div>
          </div>
        </div>
        
        <!-- Нижні дії як у минулому варіанті -->
        <div class="flex justify-between items-center pt-4 border-t border-gray-100">
          <button @click="viewRoute(route.id)" class="text-blue-600 hover:text-blue-800 font-medium text-sm transition-colors cursor-pointer bg-transparent border-none">
            Переглянути
          </button>
          
          <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button @click="openConstructor(route.id)" class="p-1.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-all cursor-pointer bg-transparent border-none" title="Редагувати в конструкторі">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
            </button>
            <button @click="deleteRoute(route.id)" class="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-all cursor-pointer bg-transparent border-none" title="Видалити">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Маршрути є, але під фільтри нічого не підходить -->
    <div v-else-if="routes.length > 0" class="flex-1 flex flex-col items-center justify-center text-gray-500 bg-white rounded-xl border border-gray-200 border-dashed m-8 p-12">
      <div class="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
        <SvgIcon name="search" class="h-7 w-7 text-gray-400" />
      </div>
      <p class="text-lg font-medium text-gray-900">Маршрутів не знайдено</p>
      <p class="text-sm mt-1 max-w-sm text-center">Спробуйте змінити запит або фільтри</p>
      <button v-if="hasActiveFilters" @click="resetFilters" class="mt-6 px-5 py-2 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg text-gray-700 text-sm font-medium transition-colors shadow-sm cursor-pointer">Скинути фільтри</button>
    </div>

    <div v-else class="flex-1 flex flex-col items-center justify-center text-gray-500 bg-white rounded-xl border border-gray-200 border-dashed m-8 p-12">
      <div class="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
      </div>
      <p class="text-lg font-medium text-gray-900">Маршрутів ще не створено</p>
      <p class="text-sm mt-1 max-w-sm text-center">Створіть свій перший маршрут за допомогою конструктора</p>
      <button @click="openConstructor()" class="mt-6 px-5 py-2 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg text-gray-700 text-sm font-medium transition-colors shadow-sm cursor-pointer">Створити маршрут</button>
    </div>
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
