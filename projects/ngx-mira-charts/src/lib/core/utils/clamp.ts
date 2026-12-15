/**
 * `value`, kept between `min` and `max`: one past either of them goes at it.
 * Where `max` is below `min`, with nothing between them, it's `min`.
 *
 * @internal
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
