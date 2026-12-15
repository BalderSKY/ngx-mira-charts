import { millisecondsOf } from './css-time'

describe('millisecondsOf', () => {
  it('reads ms and seconds', () => {
    expect(millisecondsOf('500ms')).toBe(500)
    expect(millisecondsOf('0.5s')).toBe(500)
    // As a production build's CSS minifier writes 500ms: `.5s`.
    expect(millisecondsOf('.5s')).toBe(500)
    expect(millisecondsOf('2s')).toBe(2000)
    expect(millisecondsOf('1e3ms')).toBe(1000)
  })

  it('reads a time around spaces, and its unit in capitals', () => {
    expect(millisecondsOf(' 300ms ')).toBe(300)
    expect(millisecondsOf('300MS')).toBe(300)
    expect(millisecondsOf('1.5S')).toBe(1500)
  })

  it('takes no time from 0s, a time below zero, or what is not a time', () => {
    expect(millisecondsOf('0s')).toBe(0)
    expect(millisecondsOf('0ms')).toBe(0)
    expect(millisecondsOf('-1s')).toBe(0)
    expect(millisecondsOf('500')).toBe(0)
    expect(millisecondsOf('fast')).toBe(0)
    expect(millisecondsOf('')).toBe(0)
  })
})
