import type { PlotArea } from '../types'
import { clamp } from './clamp'

/** A point in px within a chart's svg. */
export type Point = {
  readonly x: number
  readonly y: number
}

/**
 * How a line goes from one value to the next: straight, or along a smooth
 * curve that never overshoots the values (`monotone`).
 */
export type LineCurve = 'linear' | 'monotone'

/**
 * The svg path of a line through the points. The line breaks where a point is
 * null, and picks up again at the next one. Given the plot, it's cut right at
 * its sides.
 *
 * @internal
 */
export function linePath(
  points: ReadonlyArray<Point | null>,
  curve: LineCurve,
  plot?: PlotArea,
): string {
  return runsOf(points)
    .flatMap((run) => cutAtSides(knotsOf(run, curve), plot))
    .map(pathThrough)
    .join('')
}

/**
 * A point of an area: where its line goes, and `base`, the y its fill reaches
 * to under it, or over it, in px within the svg as the point's own.
 *
 * @internal
 */
export type AreaPoint = Point & { readonly base: number }

/**
 * The svg path of the area between a line through the points and their
 * bases: for each stretch of points between the nulls, the line, as
 * `linePath` draws it, then on to the base of its last point, back through
 * the bases on the same curve, and closed. Where a point is null, the area
 * breaks, as the line does, and given the plot, it's cut at its sides. What
 * d3-shape's `area` draws, with a `y0` per point.
 *
 * @internal
 */
export function areaPath(
  points: ReadonlyArray<AreaPoint | null>,
  curve: LineCurve,
  plot?: PlotArea,
): string {
  return runsOf(points)
    .flatMap((run) => {
      const bases = run.map(({ x, base }) => ({ x, y: base }))
      const lines = cutAtSides(knotsOf(run, curve), plot)
      // Cut at the same places, so in as many parts.
      const baseLines = cutAtSides(knotsOf(bases, curve), plot)

      // The bases go on from the end of the line, rather than start a path
      // of their own: their M becomes an L.
      return lines.map((line, part) => {
        const back = pathThrough([...baseLines[part]].reverse())

        return `${pathThrough(line)}L${back.slice(1)}Z`
      })
    })
    .join('')
}

// A point a line goes through, and where it's a curve, its slope there: how far
// it goes down for each px to the right.
type Knot = Point & { readonly slope?: number }

// The knots of a line through a run of points.
function knotsOf(run: readonly Point[], curve: LineCurve): readonly Knot[] {
  // Through two points, the curve is a straight line.
  if (curve === 'linear' || run.length < 3) return run

  const slopes = monotoneSlopes(run)

  return run.map(({ x, y }, index) => ({ x, y, slope: slopes[index] }))
}

// What shows of a line between the sides of the plot, cut right at them: in
// parts, where it leaves and comes back. It isn't left to a clip, as Chrome and
// Firefox draw the line of a curve that's many plots long straight, off its
// place by more than its width. And a line that's drawn in takes its time on
// the plot then, not on its way there.
function cutAtSides(
  knots: readonly Knot[],
  plot: PlotArea | undefined,
): ReadonlyArray<readonly Knot[]> {
  if (plot === undefined) return [knots]

  // To the hundredth of a px, as the path takes them: a knot right at a side
  // can miss it by the noise of floating point.
  const left = toHundredth(plot.left)
  const right = toHundredth(plot.left + plot.width)
  const keptX = ({ x }: Knot): number => clamp(toHundredth(x), left, right)
  const isOff = (knot: Knot): boolean => keptX(knot) !== toHundredth(knot.x)

  if (!knots.some(isOff)) return [knots]

  const segments = knots
    .slice(1)
    .flatMap<readonly [Knot, Knot]>((to, index) => {
      const from = knots[index]
      const start = isOff(from) ? knotAt(keptX(from), from, to) : from
      const end = isOff(to) ? knotAt(keptX(to), from, to) : to
      const isCut = start !== from || end !== to

      // All past a side, or but for its end: none of it shows.
      return isCut && keptX(start) === keptX(end) ? [] : [[start, end]]
    })

  return partsOf(segments)
}

// Joins a line's segments, each from one knot to the next, into its parts: one
// that starts at the very knot the last one ended at carries that part on, and
// any other starts a new one.
function partsOf(
  segments: ReadonlyArray<readonly [Knot, Knot]>,
): ReadonlyArray<readonly Knot[]> {
  return segments.reduce<Knot[][]>((parts, [start, end]) => {
    const part = parts.at(-1)

    if (part?.at(-1) === start) {
      part.push(end)
    } else {
      parts.push([start, end])
    }

    return parts
  }, [])
}

// Where a line is at an `x` on its way from one knot to the next, which it
// takes at an even pace along x. On a curve, de Casteljau's algorithm gives its
// slope there too.
function knotAt(x: number, from: Knot, to: Knot): Knot {
  const share = (x - from.x) / (to.x - from.x)
  const between = (a: number, b: number): number => a + (b - a) * share
  const bend = bendBetween(from, to)

  if (bend === null) return { x, y: between(from.y, to.y) }

  const [leaving, arriving] = bend
  const middle = between(leaving.y, arriving.y)
  const before = between(between(from.y, leaving.y), middle)
  const after = between(middle, between(arriving.y, to.y))

  return {
    x,
    y: between(before, after),
    slope: (3 * (after - before)) / (to.x - from.x),
  }
}

// The two points that bend the cubic Bézier from one knot to the next, a third
// of the way from each, along its slope; null where the line is straight.
function bendBetween(from: Knot, to: Knot): readonly [Point, Point] | null {
  if (from.slope === undefined || to.slope === undefined) return null

  const third = (to.x - from.x) / 3

  return [
    { x: from.x + third, y: from.y + third * from.slope },
    { x: to.x - third, y: to.y - third * to.slope },
  ]
}

function pathThrough(knots: readonly Knot[]): string {
  return knots
    .map((knot, index) => {
      if (index === 0) return `M${xy(knot)}`

      const bend = bendBetween(knots[index - 1], knot)

      return bend === null
        ? `L${xy(knot)}`
        : `C${[...bend, knot].map(xy).join(' ')}`
    })
    .join('')
}

// The stretches of points between the nulls.
function runsOf<T extends Point>(points: ReadonlyArray<T | null>): T[][] {
  const runs: T[][] = [[]]

  for (const point of points) {
    if (point) {
      runs[runs.length - 1].push(point)
    } else if (runs[runs.length - 1].length > 0) {
      runs.push([])
    }
  }

  return runs.filter((run) => run.length > 0)
}

/*
 * The slopes at the points, three or more, of a smooth curve through them that
 * keeps to the data: between two points it goes neither above nor below them,
 * so it makes up no peaks, and it's flat where the data turns. Steffen's
 * method ("A Simple Method for Monotonic Interpolation in One Dimension",
 * 1990), as d3-shape's curveMonotoneX draws it: a cubic Bézier per segment,
 * with the tangent at each point at most twice as steep as the gentler segment
 * beside it.
 */
function monotoneSlopes(points: readonly Point[]): readonly number[] {
  const chords = points
    .slice(1)
    .map((to, index) => chordBetween(points[index], to))
  const inner = chords
    .slice(1)
    .map((after, index) => innerSlope(chords[index], after))

  return [
    endSlope(chords[0], inner[0]),
    ...inner,
    endSlope(chords.at(-1)!, inner.at(-1)!),
  ]
}

// The straight line between two points of a curve, one right after the other:
// how far it goes along x, and its slope, or 0 where it goes nowhere along x.
type Chord = { readonly width: number; readonly slope: number }

function chordBetween(from: Point, to: Point): Chord {
  const width = to.x - from.x

  return { width, slope: width === 0 ? 0 : (to.y - from.y) / width }
}

// The slope of the curve at the point between two chords.
function innerSlope(before: Chord, after: Chord): number {
  // Each slope weighs by the width of the other chord: the narrower one's more.
  const mean =
    (before.slope * after.width + after.slope * before.width) /
    (before.width + after.width)
  const steepness = Math.min(
    Math.abs(before.slope),
    Math.abs(after.slope),
    0.5 * Math.abs(mean),
  )
  // Zero where the slopes have opposite signs: the curve is flat where the
  // data turns.
  const sign = Math.sign(before.slope) + Math.sign(after.slope)

  // Between two chords with no width, the mean is NaN: it's flat there too.
  return sign * steepness || 0
}

// The slope of the curve at one of its ends, by the chord there and the slope
// at the chord's inner end: the one that leaves the curve unbent there.
function endSlope(chord: Chord, inner: number): number {
  return (3 * chord.slope - inner) / 2
}

/**
 * A point as the paths take it: `x,y`, to the hundredth of a px.
 *
 * @internal
 */
export function xy(point: Point): string {
  return `${toHundredth(point.x)},${toHundredth(point.y)}`
}

/**
 * A number of px to the hundredth: as fine as a screen shows, and it keeps
 * the paths short.
 *
 * @internal
 */
export function toHundredth(value: number): number {
  return Math.round(value * 100) / 100
}
