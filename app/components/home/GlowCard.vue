<script setup lang="ts">
defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <!-- The home page's card: shaped and lit like the remaining card, on a plain background -->
  <figure class="relative isolate overflow-hidden rounded-2xl bg-default p-4 shadow-lg shadow-emerald-600/15 ring-1 ring-green-500/20">
    <div class="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_85%_0%,rgb(92_204_133/0.16),transparent_50%)]" />

    <figcaption>
      <h3 class="text-2xl font-extrabold leading-tight tracking-tight">{{ title }}</h3>
      <p v-if="subtitle" class="text-sm font-semibold text-muted">{{ subtitle }}</p>
    </figcaption>

    <slot />
  </figure>
</template>
