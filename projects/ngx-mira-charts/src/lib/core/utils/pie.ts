import { type Point, toHundredth, xy } from './path'

// The whole circle, in radians.
const TAU = 2 * Math.PI

/**
 * Where a slice of a pie starts and ends: angles in radians, clockwise from
 * 12 o'clock.
 *
 * @internal
 */
export type SliceAngles = {
  readonly start: number
  readonly end: number
}

/**
 * The angles of a slice for each value, in the order of the values: from 12
 * o'clock clockwise, each value takes its share of their sum out of the
 * whole circle, the next one starting where it ends, and the last one ending
 * where the first starts. A value that isn't above zero, or null, has no
 * slice and takes no room; and values that add up past the largest number,
 * about 1.8e308, have none. d3-shape's `pie`, unsorted, gives the same
 * angles, but for a slice with no width where a value isn't above zero, and
 * a last slice that ends a hair off the whole circle.
 *
 * @internal
 */
export function sliceAngles(
  values: ReadonlyArray<number | null>,
): ReadonlyArray<SliceAngles | null> {
  const total = values.reduce<number>(
    (sum, value) => (value !== null && value > 0 ? sum + value : sum),
    0,
  )

  // A sum past the largest number leaves no shares to give: the last slice
  // would end at NaN.
  if (total === Infinity) return values.map(() => null)

  // The values before the slice, added in the same order as the total, so
  // the last slice ends at the whole circle exactly.
  let before = 0

  return values.map((value) => {
    if (value === null || value <= 0) return null

    const start = (before / total) * TAU

    before += value

    return { start, end: (before / total) * TAU }
  })
}

/**
 * The angle in the middle of a slice, half-way from its start to its end.
 *
 * @internal
 */
export function middleAngle({ start, end }: SliceAngles): number {
  return (start + end) / 2
}

/**
 * A radius in px as it's given: px, as a number or as text such as `"40"`,
 * or a share of `room`, as text such as `"60%"`; null where it's none of
 * them, as `"auto"`, `""`, `NaN` or null.
 *
 * @internal
 */
export function radiusOf(
  value: number | string | null | undefined,
  room: number,
): number | null {
  if (value == null) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null

  const text = value.trim()
  const share = text.endsWith('%')
  const number = share ? text.slice(0, -1) : text

  // `Number` takes '' as 0, as of `"%"`, and `parseFloat` takes '40px' as
  // 40: neither is a radius.
  if (number === '') return null

  const radius = Number(number)

  if (!Number.isFinite(radius)) return null

  return share ? (radius / 100) * room : radius
}

/**
 * The svg path of a slice of a pie around 0,0: from the middle out to `outer`,
 * or, with an `inner` radius, the slice of the ring between the two, whichever
 * is bigger the outer edge. A slice of the whole circle is the circle, or the
 * ring. What d3-shape's `arc` draws.
 *
 * @internal
 */
export function slicePath(
  inner: number,
  outer: number,
  slice: SliceAngles,
): string {
  const { start, end } = slice
  const hole = Math.min(inner, outer)
  const rim = Math.max(inner, outer)
  // A hole the path would write as 0, to the hundredth of a px, is none.
  const hasHole = toHundredth(hole) !== 0

  // Drawn as the whole circle, or the whole ring, with no edge across it
  // from the middle out. A slice whose ends meet that isn't past half the
  // circle is too thin to show.
  if (isWholeCircle(rim, slice)) {
    // The hole goes round the other way, so it stays empty.
    return circlePath(rim, 1) + (hasHole ? circlePath(hole, 0) : '')
  }

  const edge = `${xy(onCircle(rim, start))}${arcsAlong(rim, start, end)}`

  return hasHole
    ? `M${edge}L${xy(onCircle(hole, end))}${arcsAlong(hole, end, start)}Z`
    : `M0,0L${edge}Z`
}

/**
 * Whether a slice of a pie around 0,0, out to `radius`, is the whole circle:
 * past half of it, with ends that meet to the hundredth of a px the path
 * takes. `slicePath` draws it as the circle.
 *
 * @internal
 */
export function isWholeCircle(
  radius: number,
  { start, end }: SliceAngles,
): boolean {
  return (
    end - start > Math.PI &&
    xy(onCircle(radius, start)) === xy(onCircle(radius, end))
  )
}

// The whole circle of `radius` around 0,0, from 12 o'clock and back to it:
// clockwise with a `sweep` of 1, as an arc takes it, or the other way with 0.
// In two halves, as an arc whose ends meet draws nothing.
function circlePath(radius: number, sweep: 0 | 1): string {
  const r = toHundredth(radius)
  const half = `A${r},${r},0,1,${sweep},0,`

  return `M0,${-r}${half}${r}${half}${-r}Z`
}

// The arcs along a circle of `radius` around 0,0, from the angle `from` to
// `to`, clockwise where `to` comes after `from`: as many as it takes for none
// to span more than a quarter of the circle. The browser works an arc's
// center out from its ends, which the path rounds to the hundredth of a px:
// that moves an arc past half the circle by up to its radius, one of half
// the circle by a px or two, and a quarter by a hundredth of a px.
function arcsAlong(radius: number, from: number, to: number): string {
  const r = toHundredth(radius)
  const sweep = to >= from ? 1 : 0
  const count = Math.ceil(Math.abs(to - from) / (Math.PI / 2))
  const step = (to - from) / count

  return Array.from(
    { length: count },
    (_, piece) =>
      `A${r},${r},0,0,${sweep},${xy(onCircle(radius, from + step * (piece + 1)))}`,
  ).join('')
}

/**
 * The point at `angle` on a circle of `radius` around 0,0, in radians
 * clockwise from 12 o'clock, as a pie's slices go: the svg's y runs down.
 *
 * @internal
 */
export function onCircle(radius: number, angle: number): Point {
  return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) }
}

/**
 * Where the point `x`,`y` is around 0,0, as `onCircle` takes it: its angle in
 * radians clockwise from 12 o'clock, from 0 up to the whole circle, and its
 * distance.
 *
 * @internal
 */
export function polarOf(
  x: number,
  y: number,
): { readonly angle: number; readonly distance: number } {
  return {
    angle: (Math.atan2(x, -y) + TAU) % TAU,
    distance: Math.hypot(x, y),
  }
}
