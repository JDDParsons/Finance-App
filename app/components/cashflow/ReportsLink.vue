<!-- The way into custom reports, from the cash flow page -->
<template>
  <NuxtLink
    to="/cashflow/reports"
    class="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br from-blue-500 to-indigo-700 p-4 text-white shadow-lg shadow-blue-600/25 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 active:scale-[0.99]"
  >
    <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_0%,rgb(255_255_255/0.22),transparent_55%)]" />
    <span class="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-white/15">
      <UIcon name="heroicons:document-chart-bar" class="size-6" aria-hidden="true" />
    </span>
    <span class="relative min-w-0 flex-1">
      <span class="block text-xl font-extrabold leading-tight tracking-tight">Custom reports</span>
      <span class="mt-0.5 block text-sm font-semibold text-white/85">
        Total your expenses for any dates, filtered by budget, payee and tag.
      </span>
    </span>
    <UIcon name="heroicons:chevron-right" class="relative size-5 shrink-0 text-white/80" aria-hidden="true" />
  </NuxtLink>
</template>
