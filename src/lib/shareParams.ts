/**
 * Adds a form value to a share link. A blank is written too when the field starts out filled in: otherwise reopening the link, or
 * reloading the page, would bring the starting figure back where the visitor had cleared it.
 */
export function setShared(qs: URLSearchParams, key: string, value: string, starting: string | undefined): void {
  if (value !== "" || (starting ?? "") !== "") qs.set(key, value);
}
