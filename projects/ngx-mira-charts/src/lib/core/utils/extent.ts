import { NOISE } from './noise'

/**
 * Two ends of a stretch of numbers: values for a domain, px for a range.
 *
 * @internal
 */
export type Extent = readonly [number, number]

/**
 * From the lowest of the values to the highest; null without any.
 *
 * @internal
 */
export function extentOf(values: readonly number[]): Extent | null {
  if (!values.length) return null

  return [
    values.reduce((min, value) => Math.min(min, value)),
    values.reduce((max, value) => Math.max(max, value)),
  ]
}

/**
 * Whether a value is between the two ends of a domain, or at one of them, give
 * or take the noise of floating point.
 *
 * @internal
 */
export function isWithin([min, max]: Extent, value: number): boolean {
  const slack = (max - min) * NOISE

  return value >= min - slack && value <= max + slack
}

/**
 * Whether zero is between the two ends, or at one of them.
 *
 * @internal
 */
export function holdsZero(ends: Extent | null): ends is Extent {
  return ends !== null && ends[0] <= 0 && ends[1] >= 0
}
