<script setup lang="ts">
import SvgIcon from '@/components/ui/SvgIcon.vue'

// Головна (CTA) кнопка сторінки. Колір не передається: bg-accent бере акцент
// розділу з data-section (див. src/assets/tokens.css), тож кнопка не може
// «позичити» колір чужого розділу.
const props = withDefaults(defineProps<{
  icon?: string
}>(), {
  icon: 'plus'
})
</script>

<template>
  <button
    type="button"
    class="flex items-center gap-2 h-11 pl-3.5 pr-4 rounded-full bg-accent hover:bg-accent-hover text-on-solid text-sm font-medium shadow-sm active:scale-95 transition-all cursor-pointer border-none"
  >
    <SvgIcon :name="props.icon" class="w-5 h-5 flex-shrink-0" />
    <slot />
  </button>
</template>
