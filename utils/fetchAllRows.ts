export interface RowPage<T> {
  data: T[] | null
  error: unknown
  count: number | null
}

/**
 * Reads every row of a query. The database returns at most 1000 rows for one
 * request, so a long date range read in one go would be cut short without saying
 * so. `readPage` gets the rows from `from` to `to` and the exact total count.
 */
export async function fetchAllRows<T>(
  readPage: (from: number, to: number) => PromiseLike<RowPage<T>>,
  pageSize = 1000,
): Promise<T[]> {
  const rows: T[] = []

  for (;;) {
    const { data, error, count } = await readPage(rows.length, rows.length + pageSize - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    // The server's limit can be lower than the page asked for, so the total decides.
    if (!data?.length || rows.length >= (count ?? 0)) return rows
  }
}
