// Unit-test: projektetikett-formatering
// Testar formatProjectLabel() utan databaskoppling.

import { describe, it, expect } from 'vitest'
import { formatProjectLabel } from '../../utils/format'

describe('formatProjectLabel', () => {
  it('formaterar korrekt med 4-siffrig nollpadding', () => {
    expect(formatProjectLabel('ABC', 2026, 1)).toBe('ABC-2026-0001')
    expect(formatProjectLabel('ABC', 2026, 42)).toBe('ABC-2026-0042')
    expect(formatProjectLabel('ABC', 2026, 999)).toBe('ABC-2026-0999')
    expect(formatProjectLabel('ABC', 2026, 1000)).toBe('ABC-2026-1000')
  })

  it('konverterar org_code till versaler', () => {
    expect(formatProjectLabel('abc', 2026, 1)).toBe('ABC-2026-0001')
    expect(formatProjectLabel('bygg', 2026, 5)).toBe('BYGG-2026-0005')
  })

  it('hanterar olika år korrekt', () => {
    expect(formatProjectLabel('ORG', 2024, 1)).toBe('ORG-2024-0001')
    expect(formatProjectLabel('ORG', 2030, 1)).toBe('ORG-2030-0001')
  })

  it('hanterar höga löpnummer', () => {
    expect(formatProjectLabel('XYZ', 2026, 10000)).toBe('XYZ-2026-10000')
    expect(formatProjectLabel('XYZ', 2026, 99999)).toBe('XYZ-2026-99999')
  })
})
