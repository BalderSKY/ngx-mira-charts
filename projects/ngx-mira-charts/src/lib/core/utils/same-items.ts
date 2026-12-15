/**
 * Whether two lists hold the same items, in the same order: the very same
 * ones, as `===` tells them. As a signal's `equal`, it keeps the list there is
 * when a new one comes with nothing changed in it.
 *
 * @internal
 */
export function sameItems<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index])
}
