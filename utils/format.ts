// Hjälpfunktioner för formatering
// Används i Vue-komponenter och tester.

import { format, parseISO } from 'date-fns'
import { sv } from 'date-fns/locale'

/**
 * Formatera datum till läsbart format (svenska)
 * @param dateString ISO-datumsträng
 * @param fmt date-fns-format (standard: 'd MMM yyyy')
 */
export function formatDate(dateString: string | null | undefined, fmt = 'd MMM yyyy'): string {
  if (!dateString) return '–'
  try {
    return format(parseISO(dateString), fmt, { locale: sv })
  } catch {
    return dateString
  }
}

/**
 * Formatera datum+tid
 */
export function formatDateTime(dateString: string | null | undefined): string {
  return formatDate(dateString, 'd MMM yyyy HH:mm')
}

/**
 * Formatera minuter till timmar och minuter (t.ex. "2 h 30 min")
 * @param minutes Antal minuter
 */
export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return '0 min'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  if (m === 0) return `${h} h`
  return `${h} h ${m} min`
}

/**
 * Formatera belopp som valuta (svenska kronor som standard)
 * @param amount Belopp
 * @param currency Valutakod (standard: SEK)
 */
export function formatCurrency(amount: number | null | undefined, currency = 'SEK'): string {
  if (amount == null) return '–'
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount)
}

/**
 * Formatera filstorlek till läsbart format
 * @param bytes Antal bytes
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Generera projektetikett (ren funktion – ingen DB-koppling, används i tester)
 * @param orgCode Organisationskod (t.ex. "ABC")
 * @param year År (t.ex. 2026)
 * @param projectNo Löpnummer
 */
export function formatProjectLabel(orgCode: string, year: number, projectNo: number): string {
  return `${orgCode.toUpperCase()}-${year}-${String(projectNo).padStart(4, '0')}`
}

/**
 * Summera minuter från en lista tidposter
 */
export function sumMinutes(entries: Array<{ minutes: number }>): number {
  return entries.reduce((sum, e) => sum + e.minutes, 0)
}
