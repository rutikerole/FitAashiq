/** The reason to show the person when an action failed: never swallowed, never invented. */
export function reasonOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
