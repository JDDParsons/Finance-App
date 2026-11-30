# Repository agent instructions

## Supabase workflow

- Use `npx supabase` for Supabase CLI commands in this repository.
- Treat the linked Supabase project as production unless the user says otherwise.
- Prefer versioned migrations for schema, RLS policy, trigger, view, and SQL function changes.
- Put schema changes in `supabase/migrations/` and keep them committed to git.
- Avoid ad hoc SQL for persistent schema changes unless the user explicitly asks for a one-off manual change.
- Before proposing or applying destructive database changes, explain the impact plainly.
- Keep `supabase/.temp/` untracked; it is local CLI state, not project source.
- Merging to `main` runs `supabase db push` against production (GitHub Action, no approval step). PRs to `main` get a `--dry-run` check.

## Migration guidance

- Use migrations for:
  - creating or altering tables
  - enabling or changing RLS
  - creating or replacing functions
  - triggers, indexes, views, and grants
- Name migrations descriptively so intent is obvious from git history.
- When changing existing database behavior, prefer a new forward migration over editing old migration history.

## Application workflow

- This is a Nuxt 4 single-page app with `srcDir: 'app'` and `ssr: false`.
- The app defaults to `app.baseURL = '/'`; `NUXT_APP_BASE_URL` can override it for subpath deployments. Keep route, asset, and PWA URLs derived from the configured base path. Vercel redirects legacy `/Finance-App` URLs to root URLs.
- Follow existing Nuxt and TypeScript patterns already present in the repo.
- Keep application data access behind the existing Nuxt server API. UI components and Pinia stores should call `app/composables/api/`, which call `server/api/` routes; routes delegate Supabase work to `server/utils/supabase/`.
- Keep feature work aligned to the existing domain split: auth, home, budgets, cashflow, savings, and accounts.
- Use `npm run build` and `npm test` as the validation commands after code changes.
- Local development: `.\run-app.ps1` (see README).

## Deprecated: statement upload

The CSV statement upload feature (`/upload`, `/upload/transactions`) and everything that exists only for it is **scheduled for removal**. Do not extend, fix, refactor, or add tests for it, and do not use it as a pattern for new work. If a change would touch it, prefer leaving it alone. The README section "Statement upload (legacy, scheduled for removal)" lists its full footprint. When removal is requested, delete that footprint and add a forward migration for its tables rather than editing old migrations.

## Architecture overview

- `app/pages/` holds route-level screens. The main authenticated areas are:
  - `/home` for summary dashboards and charts
  - `/budgets` and `/budgets/[id]` for budget management
  - `/cashflow` for income, expense, and transfer entry and history
  - `/profile` for the user's profile and sync status
  - `/settings` for a list of settings categories: `/settings/accounts` (account management) and `/settings/entities` (payment entities)
  - `/savings` for trailing savings summaries
  - `/upload` (deprecated, see above)
- Home, budgets, cashflow and savings share one look. The gradient card with the Budgify money tree (`home/RemainingCard.vue`) belongs to Home only. Elsewhere reuse `GlowCard.vue` (titled content cards), `StatTile.vue` (labelled figures, inside a `<dl>`) and `SegmentedControl.vue` (tabs and ranges).
- On mobile and tablet, Home's three charts are swiped through in `home/ChartCarousel.vue` (native scroll snapping; side by side on desktop, wrapping to two columns below the `xl` width). The third is the budget allocation pie (`home/BudgetAllocationCard.vue`, slices from `utils/allocationPie.ts`); it is not on the budgets page. On mobile and tablet, Cashflow is the daily activity calendar (`cashflow/DailySpendingCalendar.vue`, not on Home): there are no type tabs or month-long lists, and tapping a day opens `cashflow/DayTransactionsSheet.vue`, a bottom slide-over with that day's income, expenses and transfers and a button that adds to that day. Every kind of record needs a marker on the calendar, or its day looks empty. Desktop shows `cashflow/TransactionsTable.vue` instead.
- Custom reports (`/cashflow/reports`, opened from the blue `cashflow/ReportsLink.vue` card below the calendar, or below the table on desktop): expenses only, any date range (it starts on the selected month), filtered by budget (including "No budget"), payee (matched with `normalizeEntityKey`) and tag (any or all). `GET /api/reports/expenses?from=&to=` (`server/utils/supabase/reports.ts`) returns every expense in the range, reading past the database's 1000-row limit with `utils/fetchAllRows.ts`; use it for any query whose result must be complete. The other filters, the total and the filter choices are worked out in the browser (`utils/expenseReport.ts`), so they apply at once. The page is online-only, syncs the offline queue before loading, and loads again when the app's data changes. Report rows live in the `report` store and can be from any month: look expenses up with `findExpense` in the finance store, not `budgetHits`, in anything that shows an `ExpenseCard`.
- `app/app.vue` is the shell. It switches between `SideNav` on desktop and `BottomNav` on mobile. `SideNav` links to the deprecated upload page; `BottomNav` does not.
- Test login (`utils/testLogin.ts`, tested in `tests/test-login.test.mjs`; setup in the README) signs in to `test@budgify.ca` without a code, through `GET`/`POST /api/auth/test-login`. It is on only on Vercel previews with `NUXT_TEST_LOGIN_PASSWORD`, or in the Nuxt dev server against a local or private-network database, and always off in production. Keep it that way: the server decides, the routes take no input, the account is fixed, and they use the anon key. `supabase/seed.sql` is also run by hand on the production database, so it must only add rows for the test household and must never set a password; the public local password belongs only in `supabase/seed.local.sql`.
- `app/middleware/01.auth.global.ts` is the global auth gate. It resolves the session with `resolveSession()` (`app/composables/supabase/session.ts`): signed-out users stay on `/`, signed-in users are redirected from `/` to `/home`. A user who is signed in but cannot refresh an expired token because the device is offline still counts as signed in (see Offline support). It does not load data.
- Authentication is invite-only email OTP. `POST /api/auth/send-code` checks the `is_authorized_email` RPC with the service-role key before sending a code (`shouldCreateUser: false`). The browser verifies the code with `supabase.auth.verifyOtp` (`app/composables/supabase/auth.ts`).

### State and data loading

- Pinia stores in `app/stores/` are the primary state layer:
  - `profile` holds the current user's `Profile` row and `household_id`
  - `accounts` manages accounts plus latest `Account_Value` data
  - `finance` is the central budgeting/cashflow store and owns the selected month
  - `savings` holds trailing savings history
  - `transactionCreateModal` and `transactionView` hold UI state
- `app/composables/useAppData.ts` orchestrates loading. It calls `GET /api/bootstrap?year=&month=`, which returns profile, accounts, budgets, income, expenses (budget hits), transfers, available months and savings in one response, and hydrates all stores from it. It also handles refresh/polling, online/offline state, and the offline outbox. The set of write actions it registers is listed in `WRITE_ACTIONS`.
- Reuse stores for shared state instead of duplicating fetch logic inside pages.
- The month picker (`MonthSelector.vue`) heads the page: the month name on the left, a row below with Previous month and Next month buttons that step between the months that can be opened (`utils/monthNavigation.ts`). Between them, a blue Current month button returns to the current month and is disabled while it is selected. There is no page header. The month's row has the profile avatar (`ProfileAvatar.vue`) on its right; pages without the picker put the avatar on the right of their own top row. A page's first row uses `pt-page-top`. The greeting (`home/Greeting.vue`) is only on Home, inside `home/RemainingCard.vue` above the amount. In the installed iOS app, a fixed strip in `app.vue` (`data-status-bar-buffer`) covers the status bar area so scrolled content does not show behind it; it has no z-index so that modals cover it, and the page wrapper is `isolate`d so page content cannot stack above it. Pages whose content depends on the selected month (home, budgets and its subpages, cashflow, savings) place the picker at the top of the page body, outside any empty or loading state. A new such page must do the same, and mark what sits below the picker with `data-month-content`: when a month is picked with those buttons, the picker slides those elements in from the new month's side (`utils/monthSlide.ts`, off with reduced motion). Keep it to picked months: at launch the saved month loads behind the splash, and a slide then is the likely (unconfirmed) cause of a doubled header in the installed iOS app. The slide clips only the parent of what moves; do not change overflow on `html` or `body`. Month loads can overlap, so `selectMonth` and `revalidate` in `useAppData` drop results fetched before the latest month change (`latestMonthRequest`).

### Data access layers

- Browser: `app/composables/supabase/` is limited to the shared Supabase client (`client.ts`, a single instance, used for session and auth only), session helpers (`session.ts`) and auth helpers (`auth.ts`). Do not query data tables from the browser, and use `resolveSession()` instead of calling `getSession()` directly.
- Client API: `app/composables/api/use*Api.ts` call `apiFetch` (`app/composables/useApiToken.ts`), which attaches the user's access token as a Bearer header. `apiFetch` rejects requests while offline. `getApiToken` waits at most 8 seconds for a token and throws `SessionUnavailableError` (a connection problem, so creates are queued) or `NotAuthenticatedError` (the user must sign in).
- Server routes: `server/api/<domain>/...`. Each route calls `requireAuth(event)` (`server/utils/supabase/auth.ts`), which validates the token and returns a user-scoped Supabase client (anon key plus the caller's JWT, so RLS applies). Routes then call domain helpers in `server/utils/supabase/` (`budgets.ts`, `hits.ts`, `accounts.ts`, `profile.ts`, `transactions.ts`, plus `budget-errors.ts`). The service-role key is reserved for the login-code and keep-alive routes; don't use it elsewhere without a clear need.
- `server/middleware/01.api-cache-control.ts` sets `Cache-Control: private, no-store` on all `/api/` responses.
- Table names are capitalized (`Profile`, `Budgets`, `Budget_Period`, `Budget_Hit`, `Account`, `Account_Value`); preserve existing naming in queries and migrations unless intentionally changing the schema. Server helpers query the `finance-app` schema (for example `transactions.ts` uses `supabase.schema('finance-app')`).
- The app depends on `household_id` scoping. When creating rows, resolve the caller's household with `resolveHouseholdId` as existing routes do.

### Offline support

- `app/utils/offlineFinanceCache.client.ts` stores month snapshots, preferences and an outbox in IndexedDB (`budgify-offline`).
- `app/utils/offlineQueue.client.ts` queues expense, income and transfer changes: `createOrQueueOffline`, `editOrQueueOffline` and `deleteOrQueueOffline` (used by `useHitsApi`) send to `/api/hits`, `/api/income` and `/api/transfers`. On a network failure they queue an operation (entity, action, target id, payload) and return an optimistic row. A row that already has a queued entry is changed in the queue instead of being sent. Queued items replay (`replayOfflineOperations`) only while the app is open and online: on launch, on return to the foreground, when the browser reports it is online, and on the 5-minute refresh. Nothing replays while the app is closed, and background sync is not used.
- The pure queue rules live in `utils/offlineQueue.ts` (merging with `planEdit` and `planDelete`, replay order, `classifyReplayError`) with tests in `tests/offline-queue.test.mjs`. Keep new queue behavior there so it stays testable. Entries saved before operations existed have `kind` instead of `entity` and are read as creates by `normalizeOperation`.
- Idempotency: server routes validate `operationId` (`server/utils/offline-operation.ts`) and the `idempotent_budget_hit_creates` migration makes replays safe. Keep creates idempotent when changing these paths. Edits are plain overwrites, deleting a missing row succeeds, and updating a missing row answers 404 (`server/utils/supabase/missing-row.ts`) so a replayed edit of a row deleted elsewhere is dropped and shown as failed. Keep these routes safe to repeat.
- Signed-in state while offline: `resolveSession()` (decision logic in `utils/authSession.ts`) saves the user id on the device (`localStorage`, key `budgify:user-id`) whenever a valid session is seen. If Supabase cannot refresh an expired token because the network is unavailable, the session check takes longer than 4 seconds, or the browser is offline, the user counts as signed in as the saved user. The app then opens from the cache and entries can be queued. The saved id is not a credential and the server still enforces access. It is cleared on sign-out.
- Entity management (`/settings/entities`): an entity is the free-text `entity` on expense and income rows, grouped by a normalized key (`finance-app.entity_key`, mirrored by `normalizeEntityKey` in `utils/entities.ts`). `list_entities` and `rename_entity` are database functions behind `/api/entities` and `/api/entities/rename`; a merge is a rename to a name that already exists. The page asks for confirmation with a record count, syncs the offline queue first and refuses to rename while changes are waiting or failed, and is read-only offline (the list is built from saved months). Transfer rows are never touched.
- An expense is one component, `ExpenseCard.vue`, shown collapsed in lists and expanded in place when tapped (one at a time; tables use it with `modal`, always expanded). Expanding animates the spacing and fades hidden rows in (`ExpandRow.vue`), shows empty fields as "Add ..." prompts and bounces the card; a tap away collapses it unless a field is being edited or there are unsaved changes. Collapsed, the card hides the date and account, and notes and tags when empty, and shows only the first two lines of long notes (both cards). The expense card (not yet the income card) edits a draft: every field can be changed, and the green check in the bottom right corner (an edit icon while collapsed, which also expands) saves all changes in one `store.updateExpense` call; it only shows once something changed, beside a grey cancel icon that drops the draft and collapses. One inline editor is open at a time (what was typed stays in the draft); collapsing by other means drops unsaved changes. The creator shows under the tags, not indented. The date is a native date input laid over the text. Budget (the icon) and payee are picked into the draft; the payee uses `EntityField.vue` (`hide-trigger`), which reuses the create flow's entity picker (`CashflowCreateStepEntity`) and per-budget suggestions (`budgetAllEntities`). Delete is a swipe left on the card (pointer events, so a mouse drag works) that reveals a red Delete action, with the usual confirmation. Income is the same card for income records (`IncomeCard.vue`: payer instead of payee, `store.updateIncome` and `removeIncome`, a Scheduled badge for future dates); keep the two cards in step when changing either. Transfers still open straight into an edit form. The pills in the create flow (payee, note, budget, date, account) all use `TagPill.vue`: 12px text, as wide as its text up to a maximum width, an icon, outlined in blue when empty, filled light blue when filled, and the budget's own colour for the budget pill; long text is cut with an ellipsis.
- Tags (`utils/tags.ts`, `Tag` and `Budget_Hit_Tag` tables, migration `20261126120000_add_tags.sql`): expenses only, at most 3 per expense, shared by the household. Names are normalized to `#lowercase` by `finance-app.tag_name` and mirrored by `normalizeTagName`; keep the two in step. Tag tables are read-only to users; writes go through functions (`set_budget_hit_tags`, `create_expense_with_tags`, and `list_tags`, `rename_tag`, `recolor_tag`, `delete_tag` for Settings). Expense rows carry `tags` (names). A create or edit sends `tags` (names) and the server creates missing tags, so a queued expense never depends on a queued tag; an edit without `tags` keeps the tags. Tag details come back as `tag_details`, which the finance store merges into `store.tags` and removes from the row. Tags made offline are pending (`pending:<name>`) until saved and are not persisted in snapshots. In the UI, `TagField.vue` is the picker modal (tap a tag, type to create, Done saves; open it with `open()`), `TagChip.vue`/`TagChips.vue` show tags in their colors, the create flow has a Tags pill (expenses only), and `ExpenseCard.vue` has a tags row that saves through `commit({ tags })`. Income cards have no tags. The Settings page /settings/tags (online-only, queue synced first like entity rename) uses GET /api/tags/summary, PUT and DELETE /api/tags/[id].
- Expense, income and transfer creates, edits and deletes are queued. Everything else (budgets, accounts, profile) requires a connection, and `apiFetch` rejects those writes while offline. Conflicts: last write wins, a delete beats an edit, an edit of a row deleted elsewhere is dropped into the failed list.
- After a refresh the finance store re-applies queued changes to the loaded rows (`restoreOfflineOperation`), also when a cached month is opened offline, so a refresh never hides a change that has not synced.
- After each refresh while online, `useAppData` saves the current month and the two before it in the background (`precacheRecentMonths`, `saveOfflineMonthSnapshot`). They do not change which month opens on launch. Months you have not opened and that are older still fail offline.
- Sync status is decided in one place, `utils/syncStatus.ts` (`getSyncStatus`, tested in `tests/sync-status.test.mjs`), and read through `useSyncStatus`. The avatar chip (`ProfileAvatar.vue`), the status line on the profile page (`app/pages/profile/index.vue`) and any new indicator must use it so they agree. Offline is grey, syncing or waiting is blue, synced is green, and failed changes are amber. Fetching fresh data (`appData.refreshing`) counts as syncing. There is no sync banner: outside the profile page, the avatar chip is the only sign of sync status. A sync in progress turns the dot at the bottom left of the avatar blue and makes it pulse. Retry and Discard for failed changes are on the profile page.
- Offline, `fetchAll` in the finance store returns early once loaded, so cached and queued rows stay on screen instead of being replaced by an offline error.
- Icons must work offline: `icon.clientBundle` in `nuxt.config.ts` embeds them in the precached client bundle (`scan: true` plus an explicit list). A new icon name must be a literal string in `app/`, or be added to `icon.clientBundle.icons`; otherwise it will not render offline.
- App updates are applied only behind the splash screen (`utils/appUpdate.ts`, called from `app.vue`, tested in `tests/app-update.test.mjs`). At launch, `app.vue` runs the check alongside the data load and keeps the splash up until both are done, showing "Updating…" when there is a new version. The check gives up after 2.5 seconds and the download after 10; the update then waits for a later return or launch. On return to the foreground after at least 30 minutes in the background (`RESUME_UPDATE_AFTER_MS`), a version that had already downloaded is applied: the splash goes back up with "Updating…" and the page reloads. Any other return only starts a background check, and what it finds waits for a later qualifying return or launch. There is no unsaved-work check, so unsaved input is lost in that reload (accepted for a first pass; queued offline changes are kept). Never reload for an update in any other case, such as when a download finishes while the app is in use. The PWA uses `registerType: 'prompt'` without the module's client plugin, so there is no `$pwa`, and the app registers `sw.js` itself.
- The offline cache is cleared on sign-out. Cached data is tied to a user id and is rejected if it belongs to a different user.
- A rejected or missing login while syncing (a 401, or `NotAuthenticatedError`) clears only the in-memory data and the local login. The offline cache and outbox are kept, and queued entries replay after the same user signs in. Do not clear the outbox in this case.

### Persistence decision rule

- Use direct Supabase table queries in `server/utils/supabase/` for reads and single-table CRUD operations.
- Use a versioned PostgreSQL function called through `rpc()` when a workflow writes multiple tables and must succeed or fail atomically, or when check-then-write behavior has a concurrency risk.
- Use a database trigger only for an invariant that must hold regardless of which trusted entry point writes the row. Keep user-initiated workflows explicit rather than hiding them in triggers.
- Keep authorization inside security-definer functions by resolving `auth.uid()` to the caller's household and scoping every affected row to it. Use an empty `search_path`, fully qualified identifiers, minimal grants, and explicit errors.
- Keep Nuxt route contracts and UI orchestration in TypeScript; database functions should own transactional data changes, not presentation or external-service logic.

## Data behavior notes

- `Budget_Hit` stores both expenses and income; `type` distinguishes `Expense` from `Income`.
- Budget month views are period-based. Budget periods are owned by a month (`Budget_Period`). A month only shows budgets that have a period for it; previous-month budgets can be copied forward (`copy-previous`, `copy-preview`). Treat the migrations from `month_owned_budget_periods` onward as the source of truth for the exact rules.
- Income budgets and expense budgets share the budget model and are distinguished by type.
- Transfers between accounts are first-class records (`/api/transfers`) and can be created, edited and deleted.

## Testing

- `npm test` runs `node --test --experimental-strip-types tests/*.test.mjs`. Tests cover utilities in `utils/` and `app/utils/`, store/composable helpers, UI logic and the contents of migration SQL. Add a test alongside any new utility or migration behavior.
- There are no component, API-route, or database/RLS tests; do not assume those paths are covered.
