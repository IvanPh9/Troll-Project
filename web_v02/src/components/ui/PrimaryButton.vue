<script setup lang="ts">
import SvgIcon from '@/components/ui/SvgIcon.vue'

// Головна (CTA) кнопка сторінки. Колір = акцент розділу у верхній навігації.
type Accent = 'slate' | 'amber' | 'teal'

const props = withDefaults(defineProps<{
  accent?: Accent
  icon?: string
}>(), {
  accent: 'teal',
  icon: 'plus'
})

// Повні назви класів, щоб Tailwind їх знайшов при збірці
const accentClasses: Record<Accent, string> = {
  slate: 'bg-slate-700 hover:bg-slate-800',
  amber: 'bg-amber-600 hover:bg-amber-700',
  teal: 'bg-teal-600 hover:bg-teal-700'
}
</script>

<template>
  <button
    type="button"
    class="flex items-center gap-2 h-11 pl-3.5 pr-4 rounded-full text-white text-sm font-medium shadow-sm active:scale-95 transition-all cursor-pointer border-none"
    :class="accentClasses[props.accent]"
  >
    <SvgIcon :name="props.icon" class="w-5 h-5 flex-shrink-0" />
    <slot />
  </button>
</template>
