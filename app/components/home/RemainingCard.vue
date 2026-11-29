<script setup lang="ts">
import { describeRemaining } from '../../../utils/remainingFunds'

const props = defineProps<{
  income: number
  expenses: number
  monthName: string
  loading?: boolean
}>()

const remaining = computed(() => describeRemaining(props))
</script>

<template>
  <HeroCard :label="remaining.label" :warning="remaining.isOverspent" :loading="loading">
    <HomeCountUpAmount :amount="remaining.amount" />
  </HeroCard>
</template>
