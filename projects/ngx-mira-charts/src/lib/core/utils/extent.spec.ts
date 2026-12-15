import { extentOf, holdsZero, isWithin } from './extent'

describe('extentOf', () => {
  it('runs from the lowest of the values to the highest, whatever their order', () => {
    expect(extentOf([3, -2, 7, 0])).toEqual([-2, 7])
    expect(extentOf([7, 3, -2])).toEqual([-2, 7])
  })

  it('starts and ends at a value alone', () => {
    expect(extentOf([4])).toEqual([4, 4])
  })

  it('gives none without values', () => {
    expect(extentOf([])).toBeNull()
  })
})

describe('isWithin', () => {
  it('finds a value between the ends, or at one of them', () => {
    expect([0, 12, 24].every((value) => isWithin([0, 24], value))).toBeTrue()
    expect([-0.1, 24.1].some((value) => isWithin([0, 24], value))).toBeFalse()
  })

  // 0.1 * 3 is 0.30000000000000004.
  it('takes a value past an end by the noise of floating point as right at it', () => {
    expect(isWithin([0, 0.3], 0.1 * 3)).toBeTrue()
    expect(isWithin([-0.3, 0], -0.1 * 3)).toBeTrue()
    expect(isWithin([0, 0.3], 0.3001)).toBeFalse()
  })

  it('finds the one value of a domain of a single value', () => {
    expect(isWithin([5, 5], 5)).toBeTrue()
    expect(isWithin([5, 5], 5.1)).toBeFalse()
  })
})

describe('holdsZero', () => {
  it('finds zero between the ends, or at one of them', () => {
    expect(holdsZero([-5, 5])).toBeTrue()
    expect(holdsZero([0, 5])).toBeTrue()
    expect(holdsZero([-5, 0])).toBeTrue()
  })

  it('finds none past them, or without any', () => {
    expect(holdsZero([1, 5])).toBeFalse()
    expect(holdsZero([-5, -1])).toBeFalse()
    expect(holdsZero(null)).toBeFalse()
  })
})
