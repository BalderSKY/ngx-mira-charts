import type { ChartDatum } from '../types'
import { numberAt } from './data'
import { withoutNoise } from './noise'

/**
 * A series' value at a datum, and where it sits along y, in the values' own
 * units, for the y scale of the series' side to place, the chart's `yScale`
 * or `rightYScale`: from `start`, where it rests, to `end`. Alone, a value
 * rests on zero; in a stack, on the values before it.
 */
export type Span = {
  /**
   * The number under the series' key, as one to plot; null where a series in
   * a stack has none, and rests there with no height.
   */
  readonly value: number | null
  /**
   * Where the value rests: zero, or the end of the value before it in its
   * stack, on its side of zero.
   */
  readonly start: number
  /**
   * Where it ends: `start` plus the value, so below `start` for a value
   * below zero, and at `start` where there's no value. In a stack, `start`
   * and `end` are rounded to 12 significant digits, so read `value` for the
   * value itself.
   */
  readonly end: number
}

/**
 * A series to stack: the key of its values, and its stack, if it's in one.
 *
 * @internal
 */
export type StackMember = {
  readonly dataKey: string
  readonly stackId?: string
}

/**
 * Where the values of each series sit along y: a span per datum, for each
 * series in the order they come. What d3-shape's `stack` does, with the
 * values split by sign, as its `stackOffsetDiverging` splits them.
 *
 * - A series without a `stackId` rests on zero: it runs from zero to each
 *   value, and is null where it has none, so it breaks there.
 * - Series with the same `stackId` stack, in the order they come. A value
 *   above zero rests on the end of the last value above zero before it, and
 *   a value below zero on the end of the last one below zero, so the two
 *   sides never overlap.
 * - A zero, and a datum where a series in a stack has no value, rest on the
 *   side the series goes: above zero for a series with a value above it,
 *   below for one with values below zero only, and for a series of zeros, on
 *   its stack's side, above zero if any series of the stack goes there. A
 *   datum with no value has no height there, so the values after it rest
 *   where they would on a zero. A series in a stack with no value at all is
 *   null throughout, as it would be alone.
 * - The starts and ends in a stack are rounded to 12 significant digits,
 *   past which sums of decimals carry the noise of floating point.
 *
 * @internal
 */
export function stackSpans(
  data: readonly ChartDatum[],
  series: readonly StackMember[],
): Array<Array<Span | null>> {
  const members = series.map(({ dataKey, stackId }) => ({
    stackId,
    values: data.map((datum) => numberAt(datum, dataKey)),
  }))

  return members.map(({ stackId, values }) => {
    // With no value at all, a series in a stack has nothing to show: rather
    // than an area that lies along the series before it, as a dataKey with a
    // typo would give, it breaks throughout, as it would alone.
    if (stackId === undefined || values.every((value) => value === null)) {
      return loneSpans(values)
    }

    const stack = members
      .filter((member) => member.stackId === stackId)
      .map((member) => member.values)

    return stackedSpans(values, stack)
  })
}

// A series' value at each datum, or null where it has none to plot.
type Values = ReadonlyArray<number | null>

// The spans of a series without a stack: from zero to each value, with a break
// where there's none.
function loneSpans(values: Values): Array<Span | null> {
  return values.map((value) =>
    value === null ? null : { value, start: 0, end: value },
  )
}

// The spans of a series in its `stack`, the values of each series there, its
// own among them, as the very same list: each value rests on those before it,
// on its side of zero.
function stackedSpans(values: Values, stack: readonly Values[]): Span[] {
  const before = stack.slice(0, stack.indexOf(values))
  const zerosAbove = restsZerosAbove(values, stack)

  return values.map((value, index) => {
    const isAbove = value === null || value === 0 ? zerosAbove : value > 0
    const start = sumOnSide(before, index, isAbove)
    const end = start + (value ?? 0)

    // The sums themselves keep their noise, so the rounding doesn't build up:
    // rounded on the way, three thirds would come to 0.999999999999.
    return { value, start: withoutNoise(start), end: withoutNoise(end) }
  })
}

// Whether the zeros of a series in a stack, and its missing values, rest above
// zero: they do where the series has a value there, and in a series of zeros
// alone, where any series of the stack has.
function restsZerosAbove(values: Values, stack: readonly Values[]): boolean {
  return (
    values.some(isAboveZero) ||
    (!values.some(isBelowZero) &&
      stack.some((others) => others.some(isAboveZero)))
  )
}

// What the values of several series come to at a datum on one side of zero,
// above it or below: those on the other side add nothing.
function sumOnSide(
  series: readonly Values[],
  index: number,
  isAbove: boolean,
): number {
  const onSide = isAbove ? Math.max : Math.min

  return series.reduce((sum, values) => sum + onSide(values[index] ?? 0, 0), 0)
}

function isAboveZero(value: number | null): boolean {
  return value !== null && value > 0
}

function isBelowZero(value: number | null): boolean {
  return value !== null && value < 0
}
