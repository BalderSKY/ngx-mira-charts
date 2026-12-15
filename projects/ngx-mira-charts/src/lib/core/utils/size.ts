/**
 * How wide and how tall something is, in px.
 *
 * @internal
 */
export type Size = { readonly width: number; readonly height: number }

/**
 * Whether two sizes are the same, or there's none yet in either place.
 *
 * @internal
 */
export function sameSize(a: Size | null, b: Size | null): boolean {
  return a?.width === b?.width && a?.height === b?.height
}
