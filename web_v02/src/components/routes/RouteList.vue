<script setup lang="ts">
import { DEFAULT_ROUTE_COLOR } from '@/theme/routeColors'
import { computed, onMounted, ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useRoutesStore, type RouteItem } from '@/stores/routes';
import SvgIcon from '@/components/ui/SvgIcon.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import PrimaryButton from '@/components/ui/PrimaryButton.vue';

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
  { value: 'all', label: 'Всі статуси', dot: 'bg-accent' },
  { value: 'Активний', label: 'Активні', dot: 'bg-route-status-active' },
  { value: 'Неактивний', label: 'Неактивні', dot: 'bg-route-status-inactive' },
  { value: 'В розробці', label: 'В розробці', dot: 'bg-route-status-draft' }
];

const TRANSPORT_OPTIONS: Option<string>[] = [
  { value: 'all', label: 'Весь транспорт', dot: 'bg-accent' },
  { value: 'trolleybus', label: 'Тролейбуси', dot: 'bg-transport-trolleybus' },
  { value: 'bus', label: 'Автобуси', dot: 'bg-transport-bus' }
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
  <div class="flex-1 flex flex-col w-full pb-20">

    <!-- Overlay для закриття випадних меню -->
    <div v-if="openMenu" @click="openMenu = null" class="fixed inset-0 z-40"></div>

    <PageHeader title="Маршрути" subtitle="Управління мережею маршрутів та розкладами руху">
      <template #actions>
        <PrimaryButton @click="openConstructor()">Створити маршрут</PrimaryButton>
      </template>
    </PageHeader>

    <!-- ПАНЕЛЬ ПОШУКУ, ФІЛЬТРІВ І СОРТУВАННЯ (Capsule Glass HUD) -->
    <!-- sticky: при скролі «магнітиться» під фіксовану навігацію InfoView (як fixed top-[90px] на зупинках) -->
    <div class="sticky top-[90px] z-50 flex justify-center mb-6">
      <div class="relative max-w-full flex flex-wrap items-center justify-center gap-2 bg-surface/75 backdrop-blur-xl p-1.5 rounded-3xl sm:rounded-full border border-glass-border shadow-glass-lg">

        <!-- Пошук за номером або назвою -->
        <div class="relative flex-shrink-0 w-44">
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Номер або назва..."
            autocomplete="off"
            class="w-full bg-transparent border-none text-text-body text-xs pl-7 pr-1 py-1.5 outline-none focus:ring-0 font-medium placeholder-text-subtle"
            @keydown.esc="searchQuery = ''"
          >
          <div class="absolute left-2 top-1/2 -translate-y-1/2 text-text-subtle pointer-events-none flex items-center justify-center">
            <SvgIcon name="search" class="w-3.5 h-3.5" />
          </div>
        </div>

        <div class="w-px h-5 bg-surface-pressed/60"></div>

        <div class="relative flex-shrink-0">
          <button @click="toggleMenu('status')"
                  class="h-8 px-3.5 rounded-full bg-surface/50 hover:bg-surface/80 border border-glass-border text-[11px] font-semibold text-text-secondary flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                  :class="{ 'border-accent-border/40 text-accent-text bg-accent-soft/40': statusFilter !== 'all' }">
            <div class="w-1.5 h-1.5 rounded-full" :class="statusOption.dot"></div>
            <span>{{ statusOption.label }}</span>
            <SvgIcon name="chevron-down" class="w-3 h-3 text-text-subtle transition-transform duration-200" :class="openMenu === 'status' ? 'rotate-180' : ''" />
          </button>
          <transition name="menu-fade">
            <div v-show="openMenu === 'status'" class="absolute left-0 mt-2 w-48 bg-surface/90 backdrop-blur-xl border border-surface/40 rounded-2xl shadow-xl py-1 z-50">
              <button v-for="o in STATUS_OPTIONS" :key="o.value" @click="setQueryParam('status', o.value)"
                      class="w-full text-left px-4 py-1.5 text-xs text-text-body hover:bg-surface-subtle flex items-center justify-between cursor-pointer bg-transparent border-none"
                      :class="{ 'font-semibold text-accent-text bg-accent-soft/50': statusOption.value === o.value }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full" :class="o.dot"></div>
                  {{ o.label }}
                </span>
                <span v-if="statusOption.value === o.value" class="w-1.5 h-1.5 bg-accent rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>
        <div class="relative flex-shrink-0">
          <button @click="toggleMenu('transport')"
                  class="h-8 px-3.5 rounded-full bg-surface/50 hover:bg-surface/80 border border-glass-border text-[11px] font-semibold text-text-secondary flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                  :class="{ 'border-accent-border/40 text-accent-text bg-accent-soft/40': transportFilter !== 'all' }">
            <div class="w-1.5 h-1.5 rounded-full" :class="transportOption.dot"></div>
            <span>{{ transportOption.label }}</span>
            <SvgIcon name="chevron-down" class="w-3 h-3 text-text-subtle transition-transform duration-200" :class="openMenu === 'transport' ? 'rotate-180' : ''" />
          </button>
          <transition name="menu-fade">
            <div v-show="openMenu === 'transport'" class="absolute left-0 mt-2 w-48 bg-surface/90 backdrop-blur-xl border border-surface/40 rounded-2xl shadow-xl py-1 z-50">
              <button v-for="o in TRANSPORT_OPTIONS" :key="o.value" @click="setQueryParam('transport', o.value)"
                      class="w-full text-left px-4 py-1.5 text-xs text-text-body hover:bg-surface-subtle flex items-center justify-between cursor-pointer bg-transparent border-none"
                      :class="{ 'font-semibold text-accent-text bg-accent-soft/50': transportOption.value === o.value }">
                <span class="flex items-center gap-2">
                  <div class="w-1.5 h-1.5 rounded-full" :class="o.dot"></div>
                  {{ o.label }}
                </span>
                <span v-if="transportOption.value === o.value" class="w-1.5 h-1.5 bg-accent rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>

        <div class="w-px h-5 bg-surface-pressed/60"></div>

        <!-- Сортування + напрямок -->
        <div class="relative flex-shrink-0 flex items-center gap-1">
          <button @click="toggleMenu('sort')"
                  class="h-8 px-3.5 rounded-full bg-surface/50 hover:bg-surface/80 border border-glass-border text-[11px] font-semibold text-text-secondary flex items-center gap-1.5 shadow-xs cursor-pointer transition-all">
            <SvgIcon name="sort" class="w-3.5 h-3.5 text-text-subtle" />
            <span>{{ sortOption.label }}</span>
            <SvgIcon name="chevron-down" class="w-3 h-3 text-text-subtle transition-transform duration-200" :class="openMenu === 'sort' ? 'rotate-180' : ''" />
          </button>
          <button @click="toggleSortDir"
                  class="h-8 w-8 rounded-full bg-surface/50 hover:bg-surface/80 border border-glass-border text-text-muted hover:text-text-strong flex items-center justify-center shadow-xs cursor-pointer transition-all"
                  :title="sortDir === 'asc' ? 'За зростанням' : 'За спаданням'"
                  :aria-label="sortDir === 'asc' ? 'Сортування за зростанням' : 'Сортування за спаданням'">
            <SvgIcon name="arrow-up" class="w-3.5 h-3.5 transition-transform duration-200" :class="sortDir === 'desc' ? 'rotate-180' : ''" />
          </button>
          <transition name="menu-fade">
            <div v-show="openMenu === 'sort'" class="absolute right-0 top-full mt-2 w-52 bg-surface/90 backdrop-blur-xl border border-surface/40 rounded-2xl shadow-xl py-1 z-50">
              <button v-for="o in SORT_OPTIONS" :key="o.value" @click="setQueryParam('sort', o.value)"
                      class="w-full text-left px-4 py-1.5 text-xs text-text-body hover:bg-surface-subtle flex items-center justify-between cursor-pointer bg-transparent border-none"
                      :class="{ 'font-semibold text-accent-text bg-accent-soft/50': sortKey === o.value }">
                <span>{{ o.label }}</span>
                <span v-if="sortKey === o.value" class="w-1.5 h-1.5 bg-accent rounded-full"></span>
              </button>
            </div>
          </transition>
        </div>

      </div>
    </div>

    <!-- Routes Grid -->
    <div v-if="filteredRoutes.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div 
        v-for="route in filteredRoutes" 
        :key="route.id" 
        class="bg-surface border border-border rounded-xl p-5 hover:shadow-md transition-all group relative flex flex-col justify-between"
      >
        <div>
          <!-- Header with Square Badge (Letters & Numbers) and Status -->
          <div class="flex justify-between items-start mb-4">
            <div 
              class="text-on-solid font-bold text-lg h-14 w-14 rounded-xl flex items-center justify-center text-center shadow-xs select-none"
              :style="{ backgroundColor: route.color || DEFAULT_ROUTE_COLOR }"
            >
              {{ route.number }}
            </div>
            <span :class="['px-2.5 py-1 rounded-full text-xs font-medium', route.status === 'Активний' ? 'bg-success-soft text-success-text border border-success-border' : 'bg-surface-hover text-text-secondary border border-border']">
              {{ route.status }}
            </span>
          </div>
          
          <h3 class="text-lg font-semibold text-text mb-1 leading-snug">{{ route.name }}</h3>
          
          <!-- Простий сіренький рядок: кількість точок і години обороту -->
          <div class="mt-3 text-sm text-text-muted mb-4 space-y-1.5">
            <div class="flex items-center gap-1.5 text-xs text-text-subtle">
              <SvgIcon name="map-pin" class="h-4 w-4 text-text-subtle" />
              <span>{{ route.pointsCount }} точок</span>
            </div>

            <!-- Лаконічний сірий список періодів доби -->
            <div v-if="route.periodTimes && route.periodTimes.length > 0" class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-text-subtle pt-0.5">
              <span v-for="(p, pIdx) in route.periodTimes" :key="pIdx" class="inline-flex items-center gap-1">
                <span>{{ p.period }}:</span>
                <span class="text-text-secondary font-medium">{{ p.travelTime }} хв</span>
                <span v-if="pIdx < route.periodTimes.length - 1" class="text-text-disabled">·</span>
              </span>
            </div>
          </div>
        </div>
        
        <!-- Нижні дії як у минулому варіанті -->
        <div class="flex justify-between items-center pt-4 border-t border-border-subtle">
          <button @click="viewRoute(route.id)" class="text-accent hover:text-accent-hover font-medium text-sm transition-colors cursor-pointer bg-transparent border-none">
            Переглянути
          </button>
          
          <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button @click="openConstructor(route.id)" class="p-1.5 text-text-subtle hover:text-text hover:bg-surface-hover rounded-md transition-all cursor-pointer bg-transparent border-none" title="Редагувати в конструкторі">
              <SvgIcon name="pencil" class="h-4 w-4" />
            </button>
            <button @click="deleteRoute(route.id)" class="p-1.5 text-danger hover:text-danger-text hover:bg-danger-soft rounded-md transition-all cursor-pointer bg-transparent border-none" title="Видалити">
              <SvgIcon name="trash" class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Маршрути є, але під фільтри нічого не підходить -->
    <div v-else-if="routes.length > 0" class="flex-1 flex flex-col items-center justify-center text-text-muted bg-surface rounded-xl border border-border border-dashed m-8 p-12">
      <div class="w-16 h-16 bg-surface-subtle rounded-full flex items-center justify-center mb-4">
        <SvgIcon name="search" class="h-7 w-7 text-text-subtle" />
      </div>
      <p class="text-lg font-medium text-text">Маршрутів не знайдено</p>
      <p class="text-sm mt-1 max-w-sm text-center">Спробуйте змінити запит або фільтри</p>
      <button v-if="hasActiveFilters" @click="resetFilters" class="mt-6 px-5 py-2 bg-surface hover:bg-surface-subtle border border-border-strong rounded-lg text-text-body text-sm font-medium transition-colors shadow-sm cursor-pointer">Скинути фільтри</button>
    </div>

    <div v-else class="flex-1 flex flex-col items-center justify-center text-text-muted bg-surface rounded-xl border border-border border-dashed m-8 p-12">
      <div class="w-16 h-16 bg-surface-subtle rounded-full flex items-center justify-center mb-4">
        <SvgIcon name="map" class="h-8 w-8 text-text-subtle" />
      </div>
      <p class="text-lg font-medium text-text">Маршрутів ще не створено</p>
      <p class="text-sm mt-1 max-w-sm text-center">Створіть свій перший маршрут за допомогою конструктора</p>
      <button @click="openConstructor()" class="mt-6 px-5 py-2 bg-surface hover:bg-surface-subtle border border-border-strong rounded-lg text-text-body text-sm font-medium transition-colors shadow-sm cursor-pointer">Створити маршрут</button>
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
