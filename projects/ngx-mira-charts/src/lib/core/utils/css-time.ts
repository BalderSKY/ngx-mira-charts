/**
 * The ms a CSS time stands for, `500ms` or `0.5s`, around spaces too; 0 for
 * a time below zero or something that isn't a time, such as `fast` or a
 * number without its unit, as an animation's duration takes them.
 *
 * @internal
 */
export function millisecondsOf(time: string): number {
  const text = time.trim().toLowerCase()
  const value = parseFloat(text)
  const ms = text.endsWith('ms')
    ? value
    : text.endsWith('s')
      ? value * 1000
      : NaN

  return ms > 0 ? ms : 0
}
