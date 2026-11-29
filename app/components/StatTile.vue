<script setup lang="ts">
defineProps<{
  label: string
  // Text colour classes for the figure
  tone?: string
}>()
</script>

<template>
  <!-- A labelled figure, like the totals under the Home gauge. Goes inside a <dl>. -->
  <div class="flex min-w-0 flex-col justify-between gap-1 rounded-xl bg-gray-500/5 px-1 py-2 text-center dark:bg-white/5">
    <dt class="text-[10px] font-bold uppercase leading-tight tracking-wide text-muted">{{ label }}</dt>
    <dd class="text-lg font-extrabold leading-none tracking-tight tabular-nums max-[374px]:text-base" :class="tone ?? 'text-highlighted'">
      <slot />
    </dd>
  </div>
</template>
