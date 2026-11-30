<script setup lang="ts">
const emit = defineEmits<{
  select: []
}>()
</script>

<template>
  <button
    type="button"
    class="group flex min-h-30 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-green-500/40 bg-green-500/5 px-4 py-5 text-center text-green-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-green-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-green-400"
    aria-label="Add a new budget"
    @click="emit('select')"
  >
    <span
      class="flex size-10 items-center justify-center rounded-full bg-linear-to-br from-green-500 to-emerald-700 text-white shadow-md shadow-emerald-600/25"
    >
      <UIcon name="heroicons-solid:plus" class="size-5" />
    </span>
    <span class="text-sm font-bold">Add budget</span>
  </button>
</template>
