// Lists show one expanded card at a time. A card with an unsaved receipt photo is
// held open, since retaking a photo is more work than retyping a field.
export function useHeldCards() {
  return useState<string[]>('held-cards', () => [])
}

export function useSingleExpanded() {
  const expandedId = ref<string | null>(null)
  const held = useHeldCards()
  const isHeld = computed(() => !!expandedId.value && held.value.includes(expandedId.value))

  function setExpanded(id: string, open: boolean) {
    if (isHeld.value && (id !== expandedId.value || !open)) return
    if (open) expandedId.value = id
    else if (expandedId.value === id) expandedId.value = null
  }

  return { expandedId, setExpanded, isHeld }
}
