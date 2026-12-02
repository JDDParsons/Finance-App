<script setup lang="ts">
import { useProfileStore } from '~/stores/profile'
import { storeToRefs } from 'pinia'

const profileStore = useProfileStore()
const { profile } = storeToRefs(profileStore)

const props = defineProps<{
  // The smaller avatar of a nav item, which is itself the link to the profile
  nav?: boolean
  // A profile icon in place of the picture, still with the sync status dot
  icon?: boolean
}>()

const syncStatus = useSyncStatus()
// A ring that ripples out from the blue dot while the app is syncing.
const syncingDotClass = 'motion-safe:animate-pulse motion-safe:after:absolute motion-safe:after:inset-0 motion-safe:after:rounded-full motion-safe:after:bg-info motion-safe:after:animate-ping'

const profileInitial = computed(() => {
  return profile.value?.first_name?.charAt(0)?.toUpperCase() || '?'
})
</script>

<template>
  <UChip
    class="shrink-0"
    :color="syncStatus.color"
    :size="props.nav ? 'lg' : '2xl'"
    position="bottom-left"
    inset
    :ui="{ base: syncStatus.state === 'syncing' ? syncingDotClass : '' }"
  >
    <UIcon v-if="props.icon" name="fa7-solid:user" class="block h-6 w-6" aria-hidden="true" />
    <component
      :is="props.nav ? 'span' : resolveComponent('NuxtLink')"
      v-else
      v-bind="props.nav ? {} : { to: '/profile' }"
      class="inline-flex items-center justify-center overflow-hidden rounded-full ring-1 ring-gray-200 transition-opacity hover:opacity-90 dark:ring-gray-700"
      :class="props.nav ? 'h-6 w-6' : 'h-9 w-9'"
      :aria-label="`Open profile. ${syncStatus.label}`"
      :title="syncStatus.label"
    >
      <img
        v-if="profile?.avatar_link"
        :src="profile.avatar_link"
        alt="Profile"
        class="h-full w-full object-cover"
      />
      <span
        v-else
        class="inline-flex h-full w-full items-center justify-center bg-primary-100 font-bold text-primary-700 dark:bg-primary-900 dark:text-primary-300"
        :class="props.nav ? 'text-xs' : 'text-sm'"
      >
        {{ profileInitial }}
      </span>
    </component>
  </UChip>
</template>
