<template>
  <div class="relative w-full" ref="rootRef">
    <div class="relative flex items-center">
      <input type="text"
        v-model="query"
        @focus="onFocus"
        @input="isOpen = true"
        placeholder="Пошук або створення..."
        class="w-full bg-surface border border-border rounded-lg px-2 py-1.5 text-xs font-semibold text-text-body focus:outline-none focus:border-accent-400 pr-6"
      />
      <button v-if="modelValue" 
              type="button"
              @click.stop="clearSelection" 
              class="absolute right-2 text-text-subtle hover:text-text-secondary text-xs font-bold focus:outline-none cursor-pointer p-0.5"
              title="Очистити прив'язку">
        ✕
      </button>
    </div>
    
    <div v-if="isOpen" class="absolute z-[100] w-full mt-1 bg-surface border border-border rounded-lg shadow-lg max-h-56 overflow-y-auto">
      <div v-for="rs in filteredStops" :key="rs.id"
           @mousedown.prevent
           @click="selectStop(rs)"
           class="px-3 py-2 cursor-pointer hover:bg-accent-50 text-xs border-b border-ink-50 last:border-0">
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-text-strong leading-snug">{{ rs.name }}</span>
          <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-surface-hover text-text-secondary shrink-0">#{{ rs.id }}</span>
        </div>
        <div v-if="rs.directionCode || rs.direction" class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[9px] text-text-subtle uppercase">
          <span v-if="rs.directionCode" class="font-bold text-cat-teal-700 bg-cat-teal-50 px-1 py-0.2 rounded">Н{{ rs.directionCode }}</span>
          <span v-if="rs.direction">{{ rs.direction }}</span>
        </div>
      </div>
      
      <div v-if="query && query.trim()" 
           @mousedown.prevent
           @click="createNewStop"
           class="px-3 py-2 cursor-pointer hover:bg-cat-teal-50 text-xs text-cat-teal-700 border-t border-border-subtle flex items-center gap-1.5 sticky bottom-0 bg-surface">
        <SvgIcon name="plus" class="w-3.5 h-3.5 shrink-0" />
        <span class="font-bold truncate">
          {{ exactMatch ? `Додати новий напрямок "${query.trim()}"` : `Створити зупинку "${query.trim()}"` }}
        </span>
      </div>
      <div v-else
           @mousedown.prevent
           @click="openNewStopConstructor"
           class="px-3 py-2 cursor-pointer hover:bg-cat-teal-50 text-xs text-cat-teal-700 border-t border-border-subtle flex items-center gap-1.5 sticky bottom-0 bg-surface">
        <SvgIcon name="plus" class="w-3.5 h-3.5 shrink-0" />
        <span class="font-bold">Конструктор нової зупинки...</span>
      </div>
      
      <div v-if="filteredStops.length === 0 && !query" class="px-3 py-2 text-xs text-text-subtle">
        Введіть назву зупинки...
      </div>
    </div>
  </div>
</template>

<script setup>
import SvgIcon from '@/components/ui/SvgIcon.vue'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  modelValue: { type: [Number, String], default: null },
  stops: { type: Array, required: true }
});
const emit = defineEmits(['update:modelValue', 'create']);

const rootRef = ref(null);
const query = ref('');
const isOpen = ref(false);

function syncQueryWithSelected() {
  if (props.modelValue != null && props.modelValue !== '') {
    const s = props.stops.find(s => String(s.id) === String(props.modelValue));
    if (s) {
      query.value = s.name;
      return;
    }
  }
  query.value = '';
}

const closeDropdown = (e) => {
  if (rootRef.value && !rootRef.value.contains(e.target)) {
    isOpen.value = false;
    syncQueryWithSelected();
  }
};

const onFocus = () => {
  isOpen.value = true;
};

onMounted(() => {
  document.addEventListener('click', closeDropdown);
  syncQueryWithSelected();
});

onUnmounted(() => {
  document.removeEventListener('click', closeDropdown);
});

watch(() => props.modelValue, () => {
  syncQueryWithSelected();
}, { immediate: true });

watch(() => props.stops, () => {
  syncQueryWithSelected();
}, { deep: true });

const filteredStops = computed(() => {
  if (!query.value) return props.stops;
  const q = query.value.toLowerCase().trim();
  return props.stops.filter(s => 
    s.name.toLowerCase().includes(q) || 
    String(s.id).includes(q) ||
    `#${s.id}`.includes(q) ||
    (s.direction && s.direction.toLowerCase().includes(q))
  );
});

const exactMatch = computed(() => {
  if (!query.value) return false;
  const q = query.value.trim().toLowerCase();
  return props.stops.some(s => s.name.toLowerCase() === q);
});

function openNewStopConstructor() {
  isOpen.value = false;
  emit('create', '');
}

function selectStop(rs) {
  query.value = rs.name;
  isOpen.value = false;
  emit('update:modelValue', rs.id);
}

function clearSelection() {
  query.value = '';
  isOpen.value = false;
  emit('update:modelValue', null);
}

function createNewStop() {
  const trimmed = query.value.trim();
  if (!trimmed) return;
  emit('create', trimmed);
  isOpen.value = false;
}
</script>
