<script setup>
import { computed, ref, watch } from 'vue';
import { useStopsStore } from '@/stores/stops';
import { Stop } from '@/models/stop';
import SvgIcon from '@/components/ui/SvgIcon.vue';

const DEFAULT_SUMY_CENTER = [50.9077, 34.7981];

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  mode: { type: String, default: 'create' }, // 'create' | 'edit'
  stopData: { type: Object, default: null },
  initialName: { type: String, default: '' },
  initialType: { type: String, default: 'normal' },
  initialDirectionComment: { type: String, default: '' },
  initialPlatformsCount: { type: Number, default: 1 }
});

const emit = defineEmits(['close', 'saved']);

const stopsStore = useStopsStore();

const formName = ref('');
const formType = ref('normal');
const formDirectionCode = ref(1);
const formDirectionComment = ref('');
const formPlatformsCount = ref(1);
const formCoordinates = ref('');
const formDepotTravelTimes = ref({});
const validationErrors = ref({});
const submitError = ref('');
const isSubmitting = ref(false);
const directionCodeManuallyEdited = ref(false);

const availableDepots = computed(() => {
  return stopsStore.stopsList.filter(
    s => s.type === 'depo' && (!props.stopData || Number(s.stopId) !== Number(props.stopData.stopId))
  );
});

const existingSiblingStops = computed(() => {
  const q = formName.value.trim().toLowerCase();
  if (!q) return [];
  return stopsStore.stopsList
    .filter(s => s.name?.trim().toLowerCase() === q)
    .sort((a, b) => Number(a.directionCode || 0) - Number(b.directionCode || 0));
});

const parsedCoordinates = computed(() => {
  const raw = (formCoordinates.value || '').trim();
  if (!raw) return null;
  const probe = new Stop(null, 'probe', 'normal', 1, '', raw, 0, 1, {});
  const lat = Number(probe.latitude);
  const lng = Number(probe.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return null;
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
});

const isPlaceholderSumyCoords = computed(() => {
  if (!parsedCoordinates.value) return false;
  return (
    Math.abs(parsedCoordinates.value.lat - DEFAULT_SUMY_CENTER[0]) < 1e-4 &&
    Math.abs(parsedCoordinates.value.lng - DEFAULT_SUMY_CENTER[1]) < 1e-4
  );
});

const stopDetailHref = computed(() => {
  const targetName = (props.stopData?.name || formName.value || '').trim();
  if (!targetName) return '/base/stops';
  return `/base/stops/${encodeURIComponent(targetName)}`;
});

function computeNextDirectionCode(name) {
  const trimmed = (name || '').trim().toLowerCase();
  if (!trimmed) return 1;
  const matching = stopsStore.stopsList.filter(s => s.name?.trim().toLowerCase() === trimmed);
  if (matching.length === 0) return 1;
  return Math.max(...matching.map(s => Number(s.directionCode) || 0)) + 1;
}

function buildDepotTimesForm(existingTimes = {}) {
  const result = {};
  availableDepots.value.forEach(depo => {
    const val = existingTimes?.[depo.stopId] ?? existingTimes?.[String(depo.stopId)];
    result[depo.stopId] = val !== undefined && val !== null ? val : '';
  });
  return result;
}

function resetFormFromProps() {
  validationErrors.value = {};
  submitError.value = '';
  directionCodeManuallyEdited.value = false;

  if (props.mode === 'edit' && props.stopData) {
    const s = props.stopData;
    formName.value = s.name || '';
    formType.value = s.type || 'normal';
    formDirectionCode.value = Number(s.directionCode || 1);
    formDirectionComment.value = s.directionComment || '';
    formPlatformsCount.value = Number(s.platformsCount || 1);
    const lat = Number(s.latitude || 0);
    const lng = Number(s.longitude || 0);
    formCoordinates.value = (lat !== 0 || lng !== 0) ? `${lat}, ${lng}` : '';
    formDepotTravelTimes.value = buildDepotTimesForm(s.depotTravelTimes);
    return;
  }

  const initName = (props.initialName || '').trim();
  formName.value = initName;
  formType.value = props.initialType || 'normal';
  formDirectionCode.value = computeNextDirectionCode(initName);
  formDirectionComment.value = props.initialDirectionComment || '';
  formPlatformsCount.value = Number(props.initialPlatformsCount || 1);
  formCoordinates.value = '';
  formDepotTravelTimes.value = buildDepotTimesForm({});
}

watch(formName, (newName) => {
  if (!props.isOpen || props.mode !== 'create' || directionCodeManuallyEdited.value) return;
  formDirectionCode.value = computeNextDirectionCode(newName);
});

watch(
  () => [props.isOpen, props.mode, props.stopData, props.initialName],
  ([open]) => {
    if (open) {
      resetFormFromProps();
    }
  },
  { immediate: true }
);

function useCenterSumyCoordinates() {
  formCoordinates.value = `${DEFAULT_SUMY_CENTER[0]}, ${DEFAULT_SUMY_CENTER[1]}`;
  if (validationErrors.value.coordinates) {
    const nextErrors = { ...validationErrors.value };
    delete nextErrors.coordinates;
    validationErrors.value = nextErrors;
  }
}

function getNextStopId() {
  const maxId = stopsStore.stopsList.reduce((acc, s) => {
    const n = Number(s.stopId);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 0);
  return maxId + 1;
}

async function handleSubmit() {
  validationErrors.value = {};
  submitError.value = '';

  const trimmedName = formName.value.trim();
  const dirCodeNum = Number(formDirectionCode.value);
  const platCountNum = Number(formPlatformsCount.value);

  const cleanDepotTimes = {};
  if (formType.value !== 'depo') {
    Object.entries(formDepotTravelTimes.value || {}).forEach(([depoId, val]) => {
      if (val !== '' && val !== null && !isNaN(Number(val))) {
        cleanDepotTimes[Number(depoId)] = Number(val);
      }
    });
  }

  const targetId =
    props.mode === 'edit' && props.stopData?.stopId !== undefined && props.stopData?.stopId !== null
      ? Number(props.stopData.stopId)
      : getNextStopId();

  const candidateStop = new Stop(
    targetId,
    trimmedName,
    formType.value,
    dirCodeNum,
    formDirectionComment.value.trim(),
    formCoordinates.value.trim(),
    0,
    platCountNum,
    cleanDepotTimes
  );

  const { isValid, errors } = candidateStop.validate();
  if (!isValid) {
    validationErrors.value = errors;
    return;
  }

  const isDuplicate = stopsStore.stopsList.some(s => {
    if (props.mode === 'edit' && Number(s.stopId) === Number(targetId)) return false;
    return (
      s.name?.trim().toLowerCase() === trimmedName.toLowerCase() &&
      Number(s.directionCode) === dirCodeNum
    );
  });

  if (isDuplicate) {
    validationErrors.value = {
      directionCode: `Напрямок №${dirCodeNum} для станції «${trimmedName}» вже існує (оберіть код ${computeNextDirectionCode(trimmedName)})`
    };
    return;
  }

  isSubmitting.value = true;
  try {
    const saved =
      props.mode === 'edit'
        ? await stopsStore.updateStop(targetId, candidateStop)
        : await stopsStore.addStop(candidateStop);

    emit('saved', { mode: props.mode, stop: saved });
    emit('close');
  } catch (err) {
    try {
      const parsed = JSON.parse(err.message);
      validationErrors.value = parsed;
    } catch {
      submitError.value = err?.message || 'Не вдалося зберегти зупинку';
    }
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        class="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
        @click.self="emit('close')"
      >
        <div class="bg-white rounded-3xl w-full max-w-lg max-h-[92vh] overflow-hidden shadow-2xl border border-gray-200 flex flex-col">
          <!-- Header -->
          <div class="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4 shrink-0 bg-white">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center shrink-0">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="text-lg font-bold text-gray-900">
                    {{ mode === 'edit' ? 'Конструктор зупинки' : 'Нова зупинка / напрямок' }}
                  </h3>
                  <span v-if="mode === 'edit' && stopData?.stopId" class="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                    #{{ stopData.stopId }}
                  </span>
                </div>
                <p class="text-xs text-gray-500 truncate">
                  {{ mode === 'edit'
                    ? 'Відредагуйте координати, напрямок або параметри зупинки'
                    : 'Задайте координати, код напрямку та параметри зупинки' }}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <a
                v-if="formName.trim()"
                :href="stopDetailHref"
                target="_blank"
                rel="noopener noreferrer"
                class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:text-teal-700 hover:border-teal-200 hover:bg-teal-50/50 transition-colors"
                title="Відкрити повну сторінку зупинки в базі у новій вкладці"
              >
                <span>В базі зупинок</span>
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
                </svg>
              </a>
              <button
                type="button"
                @click="emit('close')"
                class="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-2 rounded-full transition-colors cursor-pointer"
                title="Закрити"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Body -->
          <form @submit.prevent="handleSubmit" class="flex-1 overflow-y-auto p-6 space-y-4" novalidate>
            <div class="space-y-4">
              <!-- Existing sibling directions notice -->
              <div
                v-if="existingSiblingStops.length > 0"
                class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs"
              >
                <div class="font-bold text-slate-700 mb-1.5">
                  Наявні напрямки для «{{ formName.trim() }}» ({{ existingSiblingStops.length }}):
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <span
                    v-for="sib in existingSiblingStops"
                    :key="sib.stopId"
                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px]"
                    :class="mode === 'edit' && Number(sib.stopId) === Number(stopData?.stopId)
                      ? 'bg-teal-50 border-teal-300 text-teal-800 font-bold'
                      : 'bg-white border-gray-200 text-gray-600'"
                  >
                    <span class="font-mono font-bold">#{{ sib.stopId }}</span>
                    <span>Н{{ sib.directionCode }}</span>
                    <span v-if="sib.directionComment" class="text-gray-400 truncate max-w-[120px]">· {{ sib.directionComment }}</span>
                  </span>
                </div>
              </div>

              <!-- Name -->
              <div class="space-y-1">
                <label class="text-xs font-bold text-gray-700 pl-1">
                  Назва станції / зупинки <span class="text-red-500">*</span>
                </label>
                <input
                  v-model="formName"
                  type="text"
                  placeholder="Наприклад: Друга прохідна Хімпром"
                  class="w-full bg-[#F8FAFC] border text-gray-800 text-sm rounded-xl px-3.5 py-2.5 outline-none focus:bg-white focus:border-teal-500 focus:ring-3 focus:ring-teal-50 transition-all"
                  :class="validationErrors.name ? 'border-red-400' : 'border-gray-200'"
                  required
                />
                <p v-if="validationErrors.name" class="text-xs text-red-500 pl-1">{{ validationErrors.name }}</p>
              </div>

              <!-- Type & Platforms -->
              <div class="grid grid-cols-3 gap-3">
                <div class="col-span-2 space-y-1">
                  <label class="text-xs font-bold text-gray-700 pl-1">Тип зупинки <span class="text-red-500">*</span></label>
                  <select
                    v-model="formType"
                    class="w-full bg-[#F8FAFC] border border-gray-200 text-gray-800 text-sm rounded-xl px-3.5 py-2.5 outline-none focus:bg-white focus:border-teal-500 focus:ring-3 focus:ring-teal-50 transition-all cursor-pointer"
                  >
                    <option value="normal">Звичайна</option>
                    <option value="end">Кінцева</option>
                    <option value="depo">Депо</option>
                  </select>
                </div>
                <div class="col-span-1 space-y-1">
                  <label class="text-xs font-bold text-gray-700 pl-1" title="Кількість платформ">Платформи</label>
                  <input
                    v-model.number="formPlatformsCount"
                    type="number"
                    min="1"
                    class="w-full bg-[#F8FAFC] border text-gray-800 text-sm text-center font-bold rounded-xl px-3 py-2.5 outline-none focus:bg-white focus:border-teal-500 focus:ring-3 focus:ring-teal-50 transition-all"
                    :class="validationErrors.platformsCount ? 'border-red-400' : 'border-gray-200'"
                  />
                </div>
              </div>
              <p v-if="validationErrors.platformsCount" class="text-xs text-red-500 pl-1">{{ validationErrors.platformsCount }}</p>

              <!-- Direction Code & Comment -->
              <div class="grid grid-cols-4 gap-3">
                <div class="col-span-1 space-y-1">
                  <label class="text-xs font-bold text-gray-700 pl-1" title="Код напрямку">Код <span class="text-red-500">*</span></label>
                  <input
                    v-model.number="formDirectionCode"
                    type="number"
                    min="1"
                    @input="directionCodeManuallyEdited = true"
                    class="w-full bg-[#F8FAFC] border text-gray-800 text-sm text-center font-bold rounded-xl px-2.5 py-2.5 outline-none focus:bg-white focus:border-teal-500 focus:ring-3 focus:ring-teal-50 transition-all"
                    :class="validationErrors.directionCode ? 'border-red-400' : 'border-gray-200'"
                    required
                  />
                </div>
                <div class="col-span-3 space-y-1">
                  <label class="text-xs font-bold text-gray-700 pl-1">Напрямок руху (коментар)</label>
                  <input
                    v-model="formDirectionComment"
                    type="text"
                    placeholder="Наприклад: В бік ТОВ ГТВ / У місто"
                    class="w-full bg-[#F8FAFC] border text-gray-800 text-sm rounded-xl px-3.5 py-2.5 outline-none focus:bg-white focus:border-teal-500 focus:ring-3 focus:ring-teal-50 transition-all"
                    :class="validationErrors.directionComment ? 'border-red-400' : 'border-gray-200'"
                  />
                </div>
              </div>
              <p v-if="validationErrors.directionCode" class="text-xs text-red-500 pl-1">{{ validationErrors.directionCode }}</p>
              <p v-if="validationErrors.directionComment" class="text-xs text-red-500 pl-1">{{ validationErrors.directionComment }}</p>

              <!-- Coordinates -->
              <div class="space-y-1">
                <div class="flex items-center justify-between gap-2 pl-1">
                  <label class="text-xs font-bold text-gray-700">
                    Координати (широта, довгота) <span class="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    @click="useCenterSumyCoordinates"
                    class="text-[11px] font-semibold text-gray-500 hover:text-teal-700 underline decoration-dotted cursor-pointer"
                  >
                    Центр Сум (тимч.)
                  </button>
                </div>
                <input
                  v-model="formCoordinates"
                  type="text"
                  placeholder="50.9077, 34.7981 або посилання Google Maps..."
                  class="w-full bg-[#F8FAFC] border text-gray-800 text-sm font-mono rounded-xl px-3.5 py-2.5 outline-none focus:bg-white focus:border-teal-500 focus:ring-3 focus:ring-teal-50 transition-all"
                  :class="validationErrors.coordinates ? 'border-red-400' : 'border-gray-200'"
                />
                <p v-if="validationErrors.coordinates" class="text-xs text-red-500 pl-1">{{ validationErrors.coordinates }}</p>
                <p v-else-if="isPlaceholderSumyCoords && mode === 'edit'" class="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                  Зараз стоять типові координати (центр Сум `50.9077, 34.7981`). За потреби вставте точні координати з Google Maps.
                </p>
              </div>

              <!-- Depot Travel Times -->
              <div v-if="formType !== 'depo' && availableDepots.length > 0" class="space-y-2 p-3 bg-amber-50/50 rounded-2xl border border-amber-200/60">
                <div class="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <SvgIcon name="clock" class="w-4 h-4 text-amber-600" />
                  <span>Час добирання з депо (хв)</span>
                </div>
                <div class="space-y-1.5">
                  <div
                    v-for="depo in availableDepots"
                    :key="depo.stopId"
                    class="flex items-center justify-between gap-2 bg-white px-2.5 py-2 rounded-xl border border-amber-100"
                  >
                    <span class="text-xs font-semibold text-gray-700 truncate" :title="depo.name">{{ depo.name }}</span>
                    <div class="flex items-center gap-1 shrink-0">
                      <input
                        v-model.number="formDepotTravelTimes[depo.stopId]"
                        type="number"
                        min="0"
                        placeholder="хв"
                        class="w-16 bg-[#F8FAFC] border border-gray-200 text-gray-800 text-xs text-center font-bold rounded-lg px-2 py-1 outline-none focus:bg-white focus:border-teal-500"
                      />
                      <span class="text-[11px] text-gray-400 font-medium">хв</span>
                    </div>
                  </div>
                </div>
              </div>

              <p v-if="submitError" class="text-xs text-red-600 font-medium bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {{ submitError }}
              </p>
            </div>

            <!-- Footer -->
            <div class="pt-4 border-t border-gray-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                @click="emit('close')"
                class="px-5 py-2.5 rounded-xl text-gray-600 bg-gray-100 hover:bg-gray-200 font-semibold text-sm transition-colors cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="submit"
                :disabled="isSubmitting"
                class="px-6 py-2.5 rounded-xl text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-60 font-semibold text-sm shadow-sm transition-colors cursor-pointer"
              >
                {{ isSubmitting ? 'Збереження...' : (mode === 'edit' ? 'Зберегти зміни' : 'Створити та прив’язати') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
