<template>
  <nav class="fixed top-0 left-0 bottom-0 w-56 border-r border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 flex flex-col z-50">

    <div class="flex flex-col flex-1 gap-1 px-3 pt-8">
      <NuxtLink
        v-for="item in navigation"
        :key="item.label"
        :to="item.to"
        class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        active-class="bg-primary-50 dark:bg-primary-900/30 text-primary-500 dark:text-primary-400 font-medium"
      >
        <UIcon :name="item.icon" class="w-5 h-5 shrink-0" />
        <span class="text-sm">{{ item.label }}</span>
      </NuxtLink>
      <!-- Not available yet -->
      <div
        class="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-gray-500 opacity-40 dark:text-gray-400"
        aria-disabled="true"
        title="Coming soon"
        data-nav-disabled
      >
        <UIcon name="fa7-solid:gift" class="w-5 h-5 shrink-0" />
        <span class="text-sm">Wishlist</span>
      </div>
    </div>
    <div class="px-3 pb-3">
      <NuxtLink
        to="/profile"
        class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
        active-class="bg-primary-50 dark:bg-primary-900/30 text-primary-500 dark:text-primary-400 font-medium"
        :aria-label="`Profile. ${syncStatus.label}`"
      >
        <ProfileAvatar nav />
        <span class="text-sm">Profile</span>
      </NuxtLink>
    </div>
    <div class="px-3 pb-6">
      <button
        class="fab w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-primary-500 hover:bg-primary-600 transition-colors text-white font-medium text-sm"
        :class="{ 'fab--pressing': isPressing }"
        @click="openTransactionModal"
        @mousedown="isPressing = true"
        @mouseup="isPressing = false"
        @mouseleave="isPressing = false"
        aria-label="Add transaction"
      >
        <UIcon name="heroicons:plus-solid" class="size-4" />
        Add Transaction
      </button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { useTransactionCreateModalStore } from '~/stores/transactionCreateModal'

const transactionModal = useTransactionCreateModalStore()
const route = useRoute()

function openTransactionModal() {
  const budgetId = route.path.match(/^\/budgets\/([^/]+)\/?$/)?.[1]
  transactionModal.open(undefined, budgetId)
}

const navigation = [
  { label: 'Home', icon: 'heroicons:home-solid', to: '/home' },
  { label: 'Budgets', icon: 'heroicons:rectangle-stack-solid', to: '/budgets' },
  { label: 'Cashflow', icon: 'heroicons-solid:arrows-right-left', to: '/cashflow' },
  { label: 'Savings', icon: 'streamline-flex:decent-work-and-economic-growth-solid', to: '/savings' },
  { label: 'Upload', icon: 'heroicons-solid:arrow-up-tray', to: '/upload' },
]

const syncStatus = useSyncStatus()
const isPressing = ref(false)
</script>

<style scoped>
.fab {
  will-change: transform;
}

.fab--pressing {
  transform: scale(0.96);
}
</style>
