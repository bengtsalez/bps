// Unit-test: tidminutsberäkningar
// Testar formatMinutes() och sumMinutes() utan databaskoppling.

import { describe, it, expect } from 'vitest'
import { formatMinutes, sumMinutes } from '../../utils/format'

describe('formatMinutes', () => {
  it('visar 0 min för noll minuter', () => {
    expect(formatMinutes(0)).toBe('0 min')
  })

  it('visar bara minuter om under en timme', () => {
    expect(formatMinutes(30)).toBe('30 min')
    expect(formatMinutes(59)).toBe('59 min')
  })

  it('visar bara timmar om inga minuter', () => {
    expect(formatMinutes(60)).toBe('1 h')
    expect(formatMinutes(120)).toBe('2 h')
    expect(formatMinutes(480)).toBe('8 h')
  })

  it('visar timmar och minuter', () => {
    expect(formatMinutes(90)).toBe('1 h 30 min')
    expect(formatMinutes(125)).toBe('2 h 5 min')
    expect(formatMinutes(495)).toBe('8 h 15 min')
  })

  it('hanterar negativa värden som 0', () => {
    expect(formatMinutes(-1)).toBe('0 min')
  })
})

describe('sumMinutes', () => {
  it('summerar minuter från tidposter', () => {
    const entries = [
      { minutes: 30 },
      { minutes: 60 },
      { minutes: 45 },
    ]
    expect(sumMinutes(entries)).toBe(135)
  })

  it('returnerar 0 för tom lista', () => {
    expect(sumMinutes([])).toBe(0)
  })

  it('hanterar en enda post', () => {
    expect(sumMinutes([{ minutes: 90 }])).toBe(90)
  })

  it('ignorerar inga poster med 0 minuter', () => {
    const entries = [
      { minutes: 0 },
      { minutes: 60 },
      { minutes: 0 },
    ]
    expect(sumMinutes(entries)).toBe(60)
  })
})
