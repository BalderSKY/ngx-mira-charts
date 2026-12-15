import { sameSize } from './size'

describe('sameSize', () => {
  const size = { width: 320, height: 160 }

  it('compares the widths and the heights', () => {
    expect(sameSize(size, { width: 320, height: 160 })).toBeTrue()
    expect(sameSize(size, { width: 321, height: 160 })).toBeFalse()
    expect(sameSize(size, { width: 320, height: 161 })).toBeFalse()
  })

  it('tells a size from none, and finds none and none the same', () => {
    expect(sameSize(size, null)).toBeFalse()
    expect(sameSize(null, size)).toBeFalse()
    expect(sameSize(null, null)).toBeTrue()
  })
})
