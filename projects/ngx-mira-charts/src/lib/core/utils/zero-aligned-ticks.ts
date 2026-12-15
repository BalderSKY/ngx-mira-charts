import { type Extent, holdsZero } from './extent'
import { withoutNoise } from './noise'
import {
  askedCount,
  roundIncrement,
  roundOut,
  tickAt,
  ticksBetween,
} from './round-steps'
import {
  type LinearTicks,
  type ValueAxis,
  bareTicks,
  fittedExtent,
  hasEnd,
  ownTicks,
  ticksRoundedOut,
} from './ticks'

// How many steps two y axes on the same steps take in all, at the fewest and
// at the most, for each tick their count asks for, rounded up: 4 to 8 for 5,
// about as many as `linearTicks` gives one axis, 4 to 7.
const FEWEST_STEPS_PER_TICK = 0.7
const MOST_STEPS_PER_TICK = 1.5

// How much closer together a side's ticks come where its values would have
// none beside them, as it puts its zero where the other side holds its own.
const CLOSER_BY = 1.5

// Whole steps below zero and above it.
type StepSplit = {
  readonly below: number
  readonly above: number
}

// Values laid out on whole steps below zero and above it: the step, as
// `tickIncrement` gives it, and the share of the axis' height they fill.
type StepLayout = StepSplit & {
  readonly increment: number
  readonly filled: number
}

/**
 * Round ticks for the two y axes, the left one and the right one, with zero
 * at the same height on both. Where the ticks each takes by itself already
 * put it there, as when the values on both sides are all above zero, each
 * side keeps those, as many as its own count asks for. Otherwise both sides
 * take the same number of steps below zero, and the same number above it, so
 * each tick on one side lines up with one on the other. Each side takes the
 * smallest round step, 1, 2 or 5 times a power of ten, that holds its values.
 * In all, they take about as many steps as `linearTicks` gives for the two
 * counts on average, laid out so that the side whose values fill less of the
 * height fills as much of it as it can; on a tie, with fewer steps, then with
 * fewer below zero.
 *
 * A side where nothing tells how far it runs, with no values other than zero,
 * has no round ticks to take: its domain puts zero at the same height as the
 * other side's, the longer of its two sides of zero 1 long, and it has a tick
 * at zero alone where its values are all zero, and none without values. With
 * no such height to take, as beside another such side, it runs from 0 to 1.
 *
 * A side that's given an end, or that leaves zero out, can't move its zero: it
 * keeps the ticks it takes by itself, and the other one puts its zero at the
 * same height, however little of it that leaves its values, with round ticks
 * of its own that line up at zero alone: about as many as its count asks for,
 * or up to half as many again, where values on a side of zero would have none
 * but zero's beside them. The other one keeps its own ticks too
 * where it can't: with no zero beside it, with values on a side of zero where
 * there's no room beside it, or where it can't move its zero either.
 *
 * @internal
 */
export function zeroAlignedTicks(
  left: ValueAxis,
  right: ValueAxis,
): { left: LinearTicks; right: LinearTicks } {
  const leftOwn = ownTicks(left)
  const rightOwn = ownTicks(right)

  if (leftOwn === null || rightOwn === null) {
    return {
      left: leftOwn ?? bareTicksBeside(left, rightOwn),
      right: rightOwn ?? bareTicksBeside(right, leftOwn),
    }
  }

  const leftValues = movableExtent(left)
  const rightValues = movableExtent(right)

  if (leftValues === null || rightValues === null) {
    return {
      left: followingTicks(leftValues, left.count, rightOwn) ?? leftOwn,
      right: followingTicks(rightValues, right.count, leftOwn) ?? rightOwn,
    }
  }

  if (shareBelowZero(leftOwn) === shareBelowZero(rightOwn)) {
    return { left: leftOwn, right: rightOwn }
  }

  const count = (askedCount(left.count) + askedCount(right.count)) / 2

  return sharedStepTicks(leftValues, rightValues, count)
}

// What a side has where nothing tells how far it runs, as `bareTicks` gives it,
// but with zero where the `other` side's ticks have it, the longer of its two
// sides of zero 1 long. A side that's given an end keeps its own domain, and so
// does one with no such place to take.
function bareTicksBeside(
  axis: ValueAxis,
  other: LinearTicks | null,
): LinearTicks {
  const bare = bareTicks(axis)
  const lead = other?.domain ?? null

  if (hasEnd(axis) || !holdsZero(lead)) return bare

  const longer = Math.max(-lead[0], lead[1])

  return { ...bare, domain: [lead[0] / longer, lead[1] / longer] }
}

// What an axis fits, as `fittedExtent` gives it, where it can put its zero
// anywhere; null for one that can't, as it's given an end, or leaves zero out.
function movableExtent(axis: ValueAxis): Extent | null {
  const values = fittedExtent(axis)

  return !hasEnd(axis) && holdsZero(values) ? values : null
}

// The ticks of a side that can move its zero, over `values`, which hold it,
// with zero at the height where the other side, which can't, has its own. Null
// for a side that can't move, with no `values`, and where there's no such
// height: with no zero in the other side's domain, or no room in it on a side
// of zero where there are values. However little room there is will do: bars
// that grow from two lines, and a line that dips under the other side's zero,
// would tell of values that aren't there, where short bars and a flat line
// don't. Where the values on a side of zero have no tick but zero's beside
// them, the ticks come closer, if that gives them one.
function followingTicks(
  values: Extent | null,
  count: number,
  { domain: lead }: LinearTicks,
): LinearTicks | null {
  if (values === null || !holdsZero(lead)) return null

  const times = Math.max(
    timesToReach(values[0], lead[0]),
    timesToReach(values[1], lead[1]),
  )

  if (times === Infinity) return null

  const asked = stretchedTicks(lead, times, count)

  if (marksValues(asked, values)) return asked

  const closer = stretchedTicks(lead, times, count * CLOSER_BY)

  return marksValues(closer, values) ? closer : asked
}

// Round ticks over a domain that holds zero, made so many times as long, with
// zero where it was. The longer side of zero is rounded out to a tick, and the
// shorter one goes along: rounded out too, it would take a whole step, and
// stretch the longer one for it.
function stretchedTicks(
  domain: Extent,
  times: number,
  count: number,
): LinearTicks {
  const longer = domain[1] >= -domain[0] ? 1 : 0
  const stretched = (by: number): Extent => [
    withoutNoise(domain[0] * by),
    withoutNoise(domain[1] * by),
  ]

  return ticksRoundedOut(stretched(times), count, (reached, increment) =>
    stretched(roundOut(reached, increment)[longer] / domain[longer]),
  )
}

// Whether each end of the values has a tick on its side of zero: an end at
// zero has zero's own.
function marksValues({ ticks }: LinearTicks, values: Extent): boolean {
  return values.every((end) =>
    ticks.some((tick) => Math.sign(tick) === Math.sign(end)),
  )
}

// How many times as long one side of zero, which ends at `end`, has to be to
// reach `value` on that side: none for a value at zero, and Infinity where the
// side has no length to stretch.
function timesToReach(value: number, end: number): number {
  return value === 0 ? 0 : Math.abs(value / end)
}

// The share of the height below zero, in ticks with one at zero and at each
// end. Shares of whole numbers of steps that are the same fraction divide to
// the same number, so they compare exactly.
function shareBelowZero({ ticks }: LinearTicks): number {
  return ticks.filter((tick) => tick < 0).length / (ticks.length - 1)
}

// Both sides on the same steps below zero and above it, as many in all as
// `count`, 1 or more, asks for: the layout whose emptier side is fullest, and
// of those, the first, with the fewest steps, then the fewest below zero.
function sharedStepTicks(
  left: Extent,
  right: Extent,
  count: number,
): { left: LinearTicks; right: LinearTicks } {
  const [bestLeft, bestRight] = stepSplits(count)
    .map((split) => [layoutOn(left, split), layoutOn(right, split)] as const)
    .reduce((best, pair) =>
      emptierFill(pair) > emptierFill(best) ? pair : best,
    )

  return { left: ticksOn(bestLeft), right: ticksOn(bestRight) }
}

// The ways to split the steps two y axes share between the two sides of zero,
// for `count` ticks, 1 or more: from `FEWEST_STEPS_PER_TICK` times the count in
// all to `MOST_STEPS_PER_TICK` times it, the fewest first, and of as many, the
// fewest below zero first. One step below zero at least, and one above it: a
// side has values below zero and a side has values above it, or the ticks each
// takes by itself would have put zero at the bottom of both, or at the top. The
// most is 2 steps or more, so there's always a way.
function stepSplits(count: number): readonly StepSplit[] {
  const fewest = Math.ceil(count * FEWEST_STEPS_PER_TICK)
  const most = Math.ceil(count * MOST_STEPS_PER_TICK)

  return Array.from(
    { length: most - fewest + 1 },
    (_, more) => fewest + more,
  ).flatMap((steps) =>
    Array.from({ length: steps - 1 }, (_, before) => ({
      below: before + 1,
      above: steps - before - 1,
    })),
  )
}

// A side's values on whole steps below zero and above it, one or more of
// each, with the smallest round step that holds them.
function layoutOn([min, max]: Extent, split: StepSplit): StepLayout {
  const { below, above } = split
  const increment = roundIncrement(Math.max(-min / below, max / above))
  const filled = (max - min) / tickAt(below + above, increment)

  return { below, above, increment, filled }
}

// The share of the height the values fill on the side they fill less of.
function emptierFill([left, right]: readonly [StepLayout, StepLayout]): number {
  return Math.min(left.filled, right.filled)
}

// The domain and the ticks of steps below zero and above it.
function ticksOn({ below, above, increment }: StepLayout): LinearTicks {
  const domain: Extent = [-tickAt(below, increment), tickAt(above, increment)]

  return { domain, ticks: ticksBetween(domain, increment) }
}
