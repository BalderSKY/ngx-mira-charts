import type { Extent } from './extent'
import { NOISE } from './noise'

// Where a raw step moves up to the next round one: 1, 2, 5 or 10 times a
// power of ten, whichever is closest. The thresholds of d3-array's ticks().
const E10 = Math.sqrt(50)
const E5 = Math.sqrt(10)
const E2 = Math.sqrt(2)

/**
 * The step between round ticks as a whole number: the step itself when it's
 * 1 or more, minus its inverse when it's less (-10 for 0.1). Whole numbers
 * keep the ticks exact: 3 / 10 is 0.3, where 3 * 0.1 is 0.30000000000000004.
 * The same rule as d3-array's tickIncrement().
 *
 * @internal
 */
export function tickIncrement([min, max]: Extent, count: number): number {
  const raw = (max - min) / askedCount(count)
  const power = Math.floor(Math.log10(raw))
  const error = raw / 10 ** power
  const factor = error >= E10 ? 10 : error >= E5 ? 5 : error >= E2 ? 2 : 1

  return incrementOf(factor, power)
}

/**
 * A count of ticks as the ticks take it: one for a count below one, or one
 * that isn't a finite number.
 *
 * @internal
 */
export function askedCount(count: number): number {
  return Number.isFinite(count) ? Math.max(1, count) : 1
}

/**
 * The smallest round step that's `raw` or more, as `tickIncrement` gives a
 * step, give or take its `NOISE`.
 *
 * @internal
 */
export function roundIncrement(raw: number): number {
  const power = Math.floor(Math.log10(raw))
  const error = raw / 10 ** power
  const factor = [1, 2, 5].find((round) => error <= round * (1 + NOISE)) ?? 10

  return incrementOf(factor, power)
}

// A step of `factor` times ten to the `power`, as `tickIncrement` gives it.
function incrementOf(factor: number, power: number): number {
  return power >= 0 ? factor * 10 ** power : -(10 ** -power) / factor
}

/**
 * The value `steps` steps from zero: the steps times the step, or over its
 * inverse, as `tickIncrement` gives it: 3 / 10, not 3 * 0.1.
 *
 * @internal
 */
export function tickAt(steps: number, increment: number): number {
  return increment > 0 ? steps * increment : steps / -increment
}

// How many steps from zero a value is, with a fraction between two ticks:
// `tickAt` run backwards.
function stepsAt(value: number, increment: number): number {
  return increment > 0 ? value / increment : value * -increment
}

/**
 * The domain with each end moved out to a tick, or left at one.
 *
 * @internal
 */
export function roundOut([min, max]: Extent, increment: number): Extent {
  return [
    tickAt(Math.floor(stepsAt(min, increment)), increment),
    tickAt(Math.ceil(stepsAt(max, increment)), increment),
  ]
}

/**
 * A tick at each whole number of steps from zero that's within the two ends:
 * the number times the step, or over its inverse, as `tickIncrement` gives
 * it. The numbers at the ends are rounded, then moved in where that took them
 * past an end, as d3-array's ticks() does: rounded up, -0.0006 * 5000 makes
 * -2, as the product is -2.9999999999999996, and the tick at the end would go.
 * Each tick is made from the first number plus the ticks before it, so a
 * first number of -0 still makes a tick of 0, which reads "0", not "-0".
 *
 * @internal
 */
export function ticksBetween([min, max]: Extent, increment: number): number[] {
  const nearMin = Math.round(stepsAt(min, increment))
  const nearMax = Math.round(stepsAt(max, increment))
  const lowestSteps = tickAt(nearMin, increment) < min ? nearMin + 1 : nearMin
  const highestSteps = tickAt(nearMax, increment) > max ? nearMax - 1 : nearMax

  // With no tick within the ends, `highestSteps` is `lowestSteps` less one.
  return Array.from({ length: highestSteps - lowestSteps + 1 }, (_, before) =>
    tickAt(lowestSteps + before, increment),
  )
}
