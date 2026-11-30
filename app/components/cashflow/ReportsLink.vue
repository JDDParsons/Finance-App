<!-- The way into the cash-flow summary (custom reports), from the cash flow page -->
<template>
  <NuxtLink
    to="/cashflow/reports"
    class="shimmer-card shimmer-gold flex items-center gap-4 rounded-2xl bg-default p-4 shadow-lg shadow-yellow-500/20 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500 active:scale-[0.99]"
  >
    <UIcon
      name="fa7-solid:sack-dollar"
      class="pointer-events-none absolute -bottom-5 right-6 size-28 -rotate-12 text-yellow-500/20"
      aria-hidden="true"
    />
    <span class="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-yellow-500/15 text-yellow-600 dark:text-yellow-400">
      <UIcon name="fa7-solid:sack-dollar" class="size-6" aria-hidden="true" />
    </span>
    <span class="relative min-w-0 flex-1">
      <span class="block text-xl font-extrabold leading-tight tracking-tight text-highlighted">Cash-flow summary</span>
      <span class="mt-0.5 block text-sm font-semibold text-muted">
        View your cash-flow for any date range and choose how to filter your report.
      </span>
    </span>
    <UIcon name="heroicons:chevron-right" class="relative size-5 shrink-0 text-muted" aria-hidden="true" />
  </NuxtLink>
</template>
