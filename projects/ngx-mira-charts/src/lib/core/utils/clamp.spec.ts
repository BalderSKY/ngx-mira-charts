import { clamp } from './clamp'

describe('clamp', () => {
  it('keeps a value between the ends, or at one of them, as it is', () => {
    expect(clamp(5, -10, 10)).toBe(5)
    expect(clamp(-10, -10, 10)).toBe(-10)
    expect(clamp(10, -10, 10)).toBe(10)
  })

  it('takes a value past an end to that end', () => {
    expect(clamp(-12, -10, 10)).toBe(-10)
    expect(clamp(12, -10, 10)).toBe(10)
  })

  it('takes every value to min where max is below it', () => {
    expect([-12, 0, 12].map((value) => clamp(value, 10, -10))).toEqual([
      10, 10, 10,
    ])
  })
})
