import type { ChartDatum } from '../types'

/** @internal */
export function valueAt(datum: ChartDatum, key: string): unknown {
  return (datum as Record<string, unknown>)[key]
}

/**
 * The value under `key` as a number to plot, or null when there's nothing to
 * plot there: no value, null, NaN, an infinity, or something other than a
 * number. A -0, as `Math.round(-0.2)` gives, comes as 0, which reads "0".
 *
 * @internal
 */
export function numberAt(datum: ChartDatum, key: string): number | null {
  return finiteOrNull(valueAt(datum, key))
}

/**
 * The value under `key` as a number to place along a number axis: a number,
 * or a date's time in ms; null where there's nothing to place, as for an
 * invalid date, or for what `numberAt` gives null. A -0 comes as 0.
 *
 * @internal
 */
export function numberOrTimeAt(datum: ChartDatum, key: string): number | null {
  const value = valueAt(datum, key)

  return finiteOrNull(value instanceof Date ? value.getTime() : value)
}

// The value where it's a finite number, or else null. Adding 0 makes a -0 a 0.
function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value + 0 : null
}
