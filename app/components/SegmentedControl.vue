<script setup lang="ts" generic="T extends string | number">
defineProps<{
  options: Array<{ value: T, label: string }>
  selected: T
  label: string
}>()

const emit = defineEmits<{
  select: [value: T]
}>()
</script>

<template>
  <div class="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-gray-500/10 p-1 dark:bg-white/5" role="group" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="cursor-pointer rounded-full px-3 py-1.5 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
      :class="option.value === selected
        ? 'bg-linear-to-br from-green-500 to-emerald-700 text-white shadow-md shadow-emerald-600/25'
        : 'text-muted hover:text-highlighted'"
      :aria-pressed="option.value === selected"
      @click="emit('select', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
