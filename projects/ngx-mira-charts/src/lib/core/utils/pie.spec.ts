import { middleAngle, polarOf, radiusOf, sliceAngles, slicePath } from './pie'

const TAU = 2 * Math.PI

// Decimals above zero at many magnitudes, the same on every run: a
// Park–Miller generator, exact in a double.
function decimals(seed: number, count: number): number[] {
  let state = seed

  return Array.from({ length: count }, () => {
    state = (state * 16_807) % 2_147_483_647

    return (state / 2_147_483_647) * 10 ** ((state % 9) - 4)
  })
}

describe('sliceAngles', () => {
  it('gives each value its share of the circle, from 12 o’clock round, in their order', () => {
    expect(sliceAngles([1, 1, 2])).toEqual([
      { start: 0, end: Math.PI / 2 },
      { start: Math.PI / 2, end: Math.PI },
      { start: Math.PI, end: TAU },
    ])
  })

  it('gives a value that is not above zero, or none, no slice and no room', () => {
    expect(sliceAngles([1, null, 0, -1, 1])).toEqual([
      { start: 0, end: Math.PI },
      null,
      null,
      null,
      { start: Math.PI, end: TAU },
    ])
  })

  it('gives a value alone the whole circle', () => {
    expect(sliceAngles([5])).toEqual([{ start: 0, end: TAU }])
    expect(sliceAngles([null, 0.25, -3])).toEqual([
      null,
      { start: 0, end: TAU },
      null,
    ])
  })

  it('gives no slices to values that add up past the largest number, and halves to two that add up to just under it', () => {
    expect(sliceAngles([1e308, 1e308, null])).toEqual([null, null, null])
    expect(sliceAngles([8e307, 8e307])).toEqual([
      { start: 0, end: Math.PI },
      { start: Math.PI, end: TAU },
    ])
  })

  it('gives no slices without a value above zero', () => {
    expect(sliceAngles([0, null, -2])).toEqual([null, null, null])
    expect(sliceAngles([])).toEqual([])
  })

  it('starts each slice where the one before ends, and ends the last at the whole circle exactly', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const values = decimals(seed, 1 + (seed % 12))
      const slices = sliceAngles(values).filter((slice) => slice !== null)

      expect(slices[0]?.start).withContext(`seed ${seed}`).toBe(0)
      slices.slice(1).forEach((slice, index) => {
        expect(slice.start).withContext(`seed ${seed}`).toBe(slices[index].end)
      })
      expect(slices.at(-1)?.end).withContext(`seed ${seed}`).toBe(TAU)
    }
  })
})

describe('middleAngle', () => {
  it('gives the angle half-way from the start of a slice to its end', () => {
    expect(middleAngle({ start: 0, end: Math.PI })).toBe(Math.PI / 2)
    expect(middleAngle({ start: 1, end: 4 })).toBe(2.5)
  })
})

describe('radiusOf', () => {
  it('takes a number as px', () => {
    expect(radiusOf(40, 200)).toBe(40)
    expect(radiusOf(-5, 200)).toBe(-5)
  })

  it('takes text with a number as px', () => {
    expect(radiusOf('40', 200)).toBe(40)
    expect(radiusOf(' 12.5 ', 200)).toBe(12.5)
  })

  it('takes text with a % as a share of the room', () => {
    expect(radiusOf('60%', 200)).toBe(120)
    expect(radiusOf(' 12.5% ', 200)).toBe(25)
  })

  it('takes nothing, and what is not a radius, as none', () => {
    for (const value of [
      undefined,
      null,
      NaN,
      Infinity,
      '',
      ' ',
      '%',
      ' %',
      'auto',
      '40px',
      '60 %%',
      'Infinity',
      '-Infinity%',
      '1e400',
    ]) {
      expect(radiusOf(value, 200)).withContext(String(value)).toBeNull()
    }
  })
})

describe('slicePath', () => {
  // The whole circle of radius 100, as two halves.
  const circle = 'M0,-100A100,100,0,1,1,0,100A100,100,0,1,1,0,-100Z'

  it('draws a slice from the middle out to its radius, clockwise between its angles from 12 o’clock', () => {
    expect(slicePath(0, 100, { start: 0, end: Math.PI / 2 })).toBe(
      'M0,0L0,-100A100,100,0,0,1,100,0Z',
    )
    expect(slicePath(0, 100, { start: Math.PI / 2, end: Math.PI })).toBe(
      'M0,0L100,0A100,100,0,0,1,0,100Z',
    )
  })

  // An arc's center is worked out from its ends: past a quarter of the
  // circle, their rounding moves it.
  it('goes round past a quarter of the circle a quarter at most at a time', () => {
    expect(slicePath(0, 100, { start: 0, end: Math.PI })).toBe(
      'M0,0L0,-100A100,100,0,0,1,100,0A100,100,0,0,1,0,100Z',
    )
    expect(slicePath(0, 100, { start: 0, end: (3 * Math.PI) / 2 })).toBe(
      'M0,0L0,-100A100,100,0,0,1,100,0A100,100,0,0,1,0,100' +
        'A100,100,0,0,1,-100,0Z',
    )
    expect(slicePath(0, 100, { start: 0, end: Math.PI / 2 + 0.2 })).toBe(
      'M0,0L0,-100A100,100,0,0,1,77.42,-63.3A100,100,0,0,1,98.01,19.87Z',
    )
  })

  it('draws a slice of the whole circle as the circle, from wherever it starts', () => {
    expect(slicePath(0, 100, { start: 0, end: 2 * Math.PI })).toBe(circle)
    expect(slicePath(0, 100, { start: 1, end: 1 + 2 * Math.PI })).toBe(circle)
  })

  // The ends of its arc would meet, and an arc whose ends meet draws nothing.
  it('draws a slice short of the whole circle by less than a hundredth of a px as the circle', () => {
    expect(slicePath(0, 100, { start: 0, end: 2 * Math.PI - 1e-9 })).toBe(
      circle,
    )
    expect(slicePath(0, 100, { start: 0, end: 2 * Math.PI - 0.001 })).toBe(
      'M0,0L0,-100A100,100,0,0,1,100,-0.02A100,100,0,0,1,0.05,100' +
        'A100,100,0,0,1,-100,0.07A100,100,0,0,1,-0.1,-100Z',
    )
  })

  it('draws a slice thinner than a hundredth of a px with no width, not as the circle', () => {
    expect(slicePath(0, 100, { start: 1, end: 1 + 1e-9 })).toBe(
      'M0,0L84.15,-54.03A100,100,0,0,1,84.15,-54.03Z',
    )
  })

  it('rounds to hundredths of a px', () => {
    expect(slicePath(0, 33.333, { start: 0, end: 1 })).toBe(
      'M0,0L0,-33.33A33.33,33.33,0,0,1,28.05,-18.01Z',
    )
    expect(slicePath(12.344, 33.333, { start: 0, end: 2 * Math.PI })).toBe(
      'M0,-33.33A33.33,33.33,0,1,1,0,33.33A33.33,33.33,0,1,1,0,-33.33Z' +
        'M0,-12.34A12.34,12.34,0,1,0,0,12.34A12.34,12.34,0,1,0,0,-12.34Z',
    )
  })

  it('draws a slice of the ring between its radii, back along the hole', () => {
    expect(slicePath(50, 100, { start: 0, end: Math.PI / 2 })).toBe(
      'M0,-100A100,100,0,0,1,100,0L50,0A50,50,0,0,0,0,-50Z',
    )
  })

  it('takes the bigger radius as the outer edge', () => {
    expect(slicePath(100, 50, { start: 0, end: Math.PI / 2 })).toBe(
      'M0,-100A100,100,0,0,1,100,0L50,0A50,50,0,0,0,0,-50Z',
    )
  })

  it('goes back along the hole the other way, a quarter at most at a time', () => {
    expect(slicePath(50, 100, { start: 0, end: (3 * Math.PI) / 2 })).toBe(
      'M0,-100A100,100,0,0,1,100,0A100,100,0,0,1,0,100' +
        'A100,100,0,0,1,-100,0L-50,0' +
        'A50,50,0,0,0,0,50A50,50,0,0,0,50,0A50,50,0,0,0,0,-50Z',
    )
  })

  it('draws a slice of the whole ring as the ring, its hole going round the other way', () => {
    expect(slicePath(50, 100, { start: 0, end: 2 * Math.PI })).toBe(
      'M0,-100A100,100,0,1,1,0,100A100,100,0,1,1,0,-100Z' +
        'M0,-50A50,50,0,1,0,0,50A50,50,0,1,0,0,-50Z',
    )
  })

  // Its hole's ends meet, but its edge's don't: one arc round the hole would
  // draw nothing, and fill it.
  it('keeps the hole of a slice a hair short of the whole ring', () => {
    expect(slicePath(10, 100, { start: 0, end: 2 * Math.PI - 0.0002 })).toBe(
      'M0,-100A100,100,0,0,1,100,0A100,100,0,0,1,0.01,100' +
        'A100,100,0,0,1,-100,0.01A100,100,0,0,1,-0.02,-100L0,-10' +
        'A10,10,0,0,0,-10,0A10,10,0,0,0,0,10A10,10,0,0,0,10,0' +
        'A10,10,0,0,0,0,-10Z',
    )
  })

  it('draws a slice from the middle with a hole of less than a hundredth of a px', () => {
    expect(slicePath(0.004, 100, { start: 0, end: Math.PI / 2 })).toBe(
      'M0,0L0,-100A100,100,0,0,1,100,0Z',
    )
  })
})

describe('polarOf', () => {
  it('gives the angle clockwise from 12 o’clock, from 0 up to the whole circle, and the distance', () => {
    expect(
      [
        [0, -10],
        [10, 0],
        [0, 10],
        [-10, 0],
      ].map(([x, y]) => polarOf(x, y)),
    ).toEqual([
      { angle: 0, distance: 10 },
      { angle: Math.PI / 2, distance: 10 },
      { angle: Math.PI, distance: 10 },
      { angle: (3 * Math.PI) / 2, distance: 10 },
    ])
    // At 0,0 itself, any angle will do.
    expect(polarOf(0, 0).distance).toBe(0)
  })
})
