<script setup lang="ts">
// Спільна шапка сторінок розділу «Інформаційна база»:
// H1 + підзаголовок зліва, дії (CTA) справа, роздільна лінія знизу.
defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-4 mb-8 pb-4 border-b border-border">
    <div class="flex-1 min-w-[200px]">
      <h1 class="text-2xl font-bold text-text">{{ title }}</h1>
      <p v-if="subtitle" class="text-text-muted text-sm mt-1">{{ subtitle }}</p>
    </div>
    <slot name="actions" />
  </div>
</template>
