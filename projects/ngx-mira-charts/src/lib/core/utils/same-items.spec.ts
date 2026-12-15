import { sameItems } from './same-items'

describe('sameItems', () => {
  it('finds lists with the same items in the same order the same', () => {
    expect(sameItems(['a', 'b'], ['a', 'b'])).toBeTrue()
    expect(sameItems([0, null, 40], [0, null, 40])).toBeTrue()
    expect(sameItems([], [])).toBeTrue()
  })

  it('tells apart lists with another item, or in another order', () => {
    expect(sameItems(['a', 'b'], ['c', 'b'])).toBeFalse()
    expect(sameItems(['a', 'b'], ['a', 'c'])).toBeFalse()
    expect(sameItems(['a', 'b'], ['b', 'a'])).toBeFalse()
    expect(sameItems([0, 40], [null, 40])).toBeFalse()
  })

  it('tells a list from its start alone', () => {
    expect(sameItems(['a', 'b'], ['a'])).toBeFalse()
    expect(sameItems(['a'], ['a', 'b'])).toBeFalse()
    expect(sameItems(['a', undefined], ['a'])).toBeFalse()
  })

  it('tells apart items that only look alike', () => {
    expect(sameItems([{ x: 0 }], [{ x: 0 }])).toBeFalse()
  })
})
