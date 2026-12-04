<script setup lang="ts">
useHead({ title: 'Monthly breakdown | Budgify' })
</script>

<template>
  <div class="min-h-screen">
    <UContainer class="max-w-none">
      <div class="pt-page-top">
        <MonthSelector />
      </div>

      <div data-month-content class="pb-28 pt-4 lg:pb-6">
        <h1 class="mb-3 text-xl font-extrabold text-highlighted">Monthly breakdown</h1>
        <HomeMonthBreakdown />
      </div>
    </UContainer>
  </div>
</template>
