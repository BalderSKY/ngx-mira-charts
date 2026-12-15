/**
 * The slot each item takes in the palette, the place of its color there,
 * from 0. An item with a slot in `previous` keeps it, and each new item
 * takes the first slot no item has, in the order the items come. So no two
 * items share a slot, and an item keeps its slot, and its color, while the
 * items around it come and go: an item that leaves frees its slot for the
 * next one that comes, and one that comes back is a new one. With no
 * `previous`, as on a chart's first render, the items take the slots in their
 * order: 0, 1, 2…
 *
 * Items are told apart by identity, as the keys of a `Map` are: a series
 * created again, as in an `@if`, is a new item. An item that comes twice
 * takes one slot, at its first place.
 *
 * @internal
 */
export function paletteSlots<T>(
  items: readonly T[],
  previous: ReadonlyMap<T, number> = new Map(),
): ReadonlyMap<T, number> {
  const distinct = [...new Set(items)]
  const newcomers = distinct.filter((item) => !previous.has(item))
  const kept = new Set(distinct.map((item) => previous.get(item)))
  // Of as many slots as there are items: those that stay keep one each, which
  // leaves enough for the new ones.
  const free = distinct.map((_, slot) => slot).filter((slot) => !kept.has(slot))
  const given = new Map(newcomers.map((item, rank) => [item, free[rank]]))

  return new Map(
    distinct.map((item) => [item, previous.get(item) ?? given.get(item)!]),
  )
}
