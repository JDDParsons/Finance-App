<script setup lang="ts">
import { describeRemaining } from '../../../utils/remainingFunds'

const props = defineProps<{
  income: number
  expenses: number
  monthName: string
  firstName?: string | null
  loading?: boolean
}>()

const remaining = computed(() => describeRemaining(props))
</script>

<template>
  <div
    class="relative isolate overflow-hidden rounded-2xl bg-linear-to-br p-5 text-white shadow-lg transition-colors"
    :class="!loading && remaining.isOverspent
      ? 'from-amber-500 to-orange-600 shadow-orange-600/25'
      : 'from-green-500 to-emerald-700 shadow-emerald-600/25'"
  >
    <!-- A soft light behind the tree. A gradient over the whole card, because iOS
         can cut a blur filter off in a visible rectangle. -->
    <div class="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_85%_5%,rgb(255_255_255/0.18),transparent_55%)]" />
    <!-- Small enough to stay out from behind the white text, which it would hide -->
    <HomeMoneyTree class="pointer-events-none absolute bottom-0 right-2 -z-10 h-28 text-white max-[359px]:h-20" />

    <!-- Above the tree, so it can use the full width -->
    <HomeGreeting class="mb-3" :first-name="firstName" />

    <!-- Kept clear of the tree on the right -->
    <div class="flex min-h-24 flex-col justify-center pr-28">
      <p class="text-sm font-semibold text-white/90">{{ remaining.label }}</p>
      <USkeleton v-if="loading" class="mt-2 h-10 w-36 bg-white/30" />
      <p v-else class="text-4xl font-extrabold tracking-tight tabular-nums drop-shadow-md sm:text-5xl">
        <HomeCountUpAmount :amount="remaining.amount" />
      </p>
    </div>
  </div>
</template>
