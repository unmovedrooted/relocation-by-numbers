/**
 * Adds a form value to a share link. A blank is written too when the field starts out filled in: otherwise reopening the link, or
 * reloading the page, would bring the starting figure back where the visitor had cleared it.
 */
export function setShared(qs: URLSearchParams, key: string, value: string, starting: string | undefined): void {
  if (value !== "" || (starting ?? "") !== "") qs.set(key, value);
}

/** Fills a form from a link. A blank counts, since it is a field the visitor cleared; a key the link leaves out keeps the starting figure. */
export function readShared(qs: URLSearchParams, fields: readonly (readonly [string, (value: string) => void])[]): void {
  for (const [key, set] of fields) {
    const value = qs.get(key);
    if (value !== null) set(value);
  }
}
