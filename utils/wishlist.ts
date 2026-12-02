// Wishlist items: things the household is considering buying. Shared by the server
// (to check what a request sends) and the app.

export type WishlistStatus = 'considering' | 'bought' | 'dropped'
export type WishlistVisibility = 'household' | 'personal'

export const WISHLIST_STATUSES: WishlistStatus[] = ['considering', 'bought', 'dropped']
export const WISHLIST_VISIBILITIES: WishlistVisibility[] = ['household', 'personal']
export const WISHLIST_NAME_MAX = 100
export const WISHLIST_DEFAULT_COLOR = '#ec4899'

export interface WishlistItem {
  id: string
  name: string
  amount: number
  color: string
  icon: string | null
  status: WishlistStatus
  visibility: WishlistVisibility
  created_by: string | null
  created_at: string
  client_operation_id?: string | null
  /** Set on a row that is waiting to sync, or that failed to sync. */
  pending_sync?: boolean
  sync_error?: string | null
}

/** What a create or an edit sends. An edit may send any part of it. */
export interface WishlistItemInput {
  name: string
  amount: number
  color: string
  icon: string | null
  visibility: WishlistVisibility
  status?: WishlistStatus
}

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/

export function isWishlistStatus(value: unknown): value is WishlistStatus {
  return typeof value === 'string' && (WISHLIST_STATUSES as string[]).includes(value)
}

export function isWishlistVisibility(value: unknown): value is WishlistVisibility {
  return typeof value === 'string' && (WISHLIST_VISIBILITIES as string[]).includes(value)
}

export type WishlistValidation<T> = { ok: true; value: T } | { ok: false; error: string }

function checkName(value: unknown): WishlistValidation<string> {
  if (typeof value !== 'string' || !value.trim()) return { ok: false, error: 'A name is required.' }
  const name = value.trim()
  if (name.length > WISHLIST_NAME_MAX) {
    return { ok: false, error: `A name can have at most ${WISHLIST_NAME_MAX} characters.` }
  }
  return { ok: true, value: name }
}

function checkAmount(value: unknown): WishlistValidation<number> {
  const amount = typeof value === 'string' && value.trim() ? Number(value) : value
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'The amount must be more than zero.' }
  }
  return { ok: true, value: Math.round(amount * 100) / 100 }
}

function checkIcon(value: unknown): WishlistValidation<string | null> {
  if (value === undefined || value === null || value === '') return { ok: true, value: null }
  if (typeof value !== 'string' || value.length > 100) return { ok: false, error: 'The icon is not valid.' }
  return { ok: true, value }
}

/** Checks the body of a create. Returns the cleaned item, or a message for the user. */
export function validateWishlistCreate(body: Record<string, unknown>): WishlistValidation<WishlistItemInput> {
  const name = checkName(body.name)
  if (!name.ok) return name
  const amount = checkAmount(body.amount)
  if (!amount.ok) return amount
  const color = body.color === undefined ? WISHLIST_DEFAULT_COLOR : body.color
  if (typeof color !== 'string' || !COLOR_PATTERN.test(color)) return { ok: false, error: 'The color is not valid.' }
  const icon = checkIcon(body.icon)
  if (!icon.ok) return icon
  const visibility = body.visibility === undefined ? 'household' : body.visibility
  if (!isWishlistVisibility(visibility)) return { ok: false, error: 'The visibility is not valid.' }
  // A create that was queued offline and then edited (marked bought, say) carries its status
  if (body.status !== undefined && !isWishlistStatus(body.status)) return { ok: false, error: 'The status is not valid.' }
  return {
    ok: true,
    value: {
      name: name.value,
      amount: amount.value,
      color,
      icon: icon.value,
      visibility,
      ...(body.status !== undefined ? { status: body.status as WishlistStatus } : {}),
    },
  }
}

/** Checks the body of an edit: any part may be sent, and only what is sent changes. */
export function validateWishlistEdit(body: Record<string, unknown>): WishlistValidation<Partial<WishlistItemInput>> {
  const changes: Partial<WishlistItemInput> = {}
  if (body.name !== undefined) {
    const name = checkName(body.name)
    if (!name.ok) return name
    changes.name = name.value
  }
  if (body.amount !== undefined) {
    const amount = checkAmount(body.amount)
    if (!amount.ok) return amount
    changes.amount = amount.value
  }
  if (body.color !== undefined) {
    if (typeof body.color !== 'string' || !COLOR_PATTERN.test(body.color)) {
      return { ok: false, error: 'The color is not valid.' }
    }
    changes.color = body.color
  }
  if (body.icon !== undefined) {
    const icon = checkIcon(body.icon)
    if (!icon.ok) return icon
    changes.icon = icon.value
  }
  if (body.visibility !== undefined) {
    if (!isWishlistVisibility(body.visibility)) return { ok: false, error: 'The visibility is not valid.' }
    changes.visibility = body.visibility
  }
  if (body.status !== undefined) {
    if (!isWishlistStatus(body.status)) return { ok: false, error: 'The status is not valid.' }
    changes.status = body.status
  }
  if (!Object.keys(changes).length) return { ok: false, error: 'Nothing to change.' }
  return { ok: true, value: changes }
}
