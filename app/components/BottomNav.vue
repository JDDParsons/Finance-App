<template>
  <nav class="fixed bottom-0 left-0 right-0 border-t border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 pb-safe">
    <div class="flex justify-around items-center h-[4.25rem]">
      <!-- Left nav items -->
      <NuxtLink
        v-for="item in leftNav"
        :key="item.label"
        :to="item.to"
        class="flex min-w-0 flex-1 flex-col items-center gap-1 text-gray-500"
        active-class="text-primary-500"
      >
        <UIcon :name="item.icon" class="w-6 h-6" />
        <span class="text-[11px]">{{ item.label }}</span>
      </NuxtLink>

      <!-- Center FAB, in a slot as wide as the button so it clears its neighbours -->
      <div class="flex w-16 shrink-0 justify-center">
        <button
          class="fab -mt-7 flex size-16 items-center justify-center rounded-full border-4 border-white bg-primary-500 shadow-lg shadow-green-600/30 transition-transform hover:bg-primary-600 dark:border-gray-900"
          :class="{ 'fab--pressing': isPressing }"
          @click="openTransactionModal"
          @mousedown="isPressing = true"
          @mouseup="isPressing = false"
          @mouseleave="isPressing = false"
          @touchstart.passive="isPressing = true"
          @touchend="isPressing = false"
          aria-label="Add transaction"
        >
          <!-- A thick plus with round ends -->
          <svg viewBox="0 0 24 24" class="size-7 text-white" fill="none" stroke="currentColor" stroke-width="3.25" stroke-linecap="round" aria-hidden="true">
            <path d="M12 5.5v13M5.5 12h13" />
          </svg>
        </button>
      </div>

      <!-- Right nav items -->
      <NuxtLink
        v-for="item in rightNav"
        :key="item.label"
        :to="item.to"
        class="flex min-w-0 flex-1 flex-col items-center gap-1 text-gray-500"
        active-class="text-primary-500"
      >
        <UIcon :name="item.icon" class="w-6 h-6" />
        <span class="text-[11px]">{{ item.label }}</span>
      </NuxtLink>

      <!-- Not available yet: not a link, and faded -->
      <div
        class="flex min-w-0 flex-1 cursor-not-allowed flex-col items-center gap-1 text-gray-500 opacity-40"
        aria-disabled="true"
        title="Coming soon"
        data-nav-disabled
      >
        <UIcon name="fa7-solid:gift" class="w-6 h-6" />
        <span class="text-[11px]">Wishlist</span>
      </div>

      <!-- The profile icon, with the sync status dot, on the far right -->
      <NuxtLink
        to="/profile"
        class="flex min-w-0 flex-1 flex-col items-center gap-1 text-gray-500"
        active-class="text-primary-500"
        :aria-label="`Profile. ${syncStatus.label}`"
      >
        <ProfileAvatar nav icon />
        <span class="text-[11px]">Profile</span>
      </NuxtLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
const route = useRoute()

const syncStatus = useSyncStatus()

const leftNav = [
  { label: 'Home', icon: 'heroicons:home-solid', to: '/home' },
  { label: 'Budgets', icon: 'heroicons:rectangle-stack-solid', to: '/budgets' },
  { label: 'Cashflow', icon: 'heroicons-solid:arrows-right-left', to: '/cashflow' },
]

const rightNav = [
  { label: 'Savings', icon: 'streamline-flex:decent-work-and-economic-growth-solid', to: '/savings' },
]

const isPressing = ref(false)

function openTransactionModal() {
  const budgetId = route.path.match(/^\/budgets\/([^/]+)\/?$/)?.[1]
  transactionModal.open(undefined, budgetId)
}

const transactionModal = useTransactionCreateModalStore()
</script>

<style scoped>
.fab {
  will-change: transform, box-shadow;
}

.fab--pressing {
  transform: scale(0.92);
  animation: pulse-ring 0.7s ease-out infinite;
}

@keyframes pulse-ring {
  0% {
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.55), 0 8px 20px rgba(22, 163, 74, 0.3);
  }
  70% {
    box-shadow: 0 0 0 14px rgba(34, 197, 94, 0), 0 8px 20px rgba(22, 163, 74, 0.3);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0), 0 8px 20px rgba(22, 163, 74, 0.3);
  }
}
</style>
