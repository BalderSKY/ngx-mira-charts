import type { Extent } from '../lib/core/utils/extent'
import type { ValueAxis } from '../lib/core/utils/ticks'

/**
 * An axis of values that takes in zero, and is given no ends, with about 5
 * ticks, unless it's told otherwise.
 */
export function valueAxis(
  extent: Extent | null,
  asked: Partial<Omit<ValueAxis, 'extent'>> = {},
): ValueAxis {
  return { extent, count: 5, includeZero: true, ...asked }
}
