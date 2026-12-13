import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { gtinCheckDigit, parseBarcode, upcEToUpcA } from './barcode'

// A code's body with its check digit appended.
const withCheck = (body: string): string => `${body}${gtinCheckDigit(body)}`

const digits = (length: number) =>
  fc
    .array(fc.integer({ min: 0, max: 9 }), { minLength: length, maxLength: length })
    .map((d) => d.join(''))

const validCode = fc
  .constantFrom(8, 12, 13, 14)
  .chain((length) => digits(length - 1).map(withCheck))

describe('gtinCheckDigit', () => {
  it('matches published codes', () => {
    // EAN-13, UPC-A, and EAN-8 examples from GS1's check digit calculator.
    expect(gtinCheckDigit('629104150021')).toBe('3')
    expect(gtinCheckDigit('03600029145')).toBe('2')
    expect(gtinCheckDigit('9638507')).toBe('4')
  })
})

describe('parseBarcode', () => {
  const stored = (barcode: string) => ({ ok: true, barcode })
  const refused = (reason: 'format' | 'check_digit') => ({ ok: false, reason })

  it.each([
    {
      rule: 'accepts an EAN-13 code as it is',
      typed: '6291041500213',
      result: stored('6291041500213'),
    },
    { rule: 'accepts an EAN-8 code as it is', typed: '96385074', result: stored('96385074') },
    {
      rule: 'stores a 12-digit UPC-A code as its EAN-13 form, so both scans find the same food',
      typed: '036000291452',
      result: stored('0036000291452'),
    },
    {
      rule: 'drops the leading zero of a 14-digit code that is an EAN-13 code',
      typed: '06291041500213',
      result: stored('6291041500213'),
    },
    {
      rule: 'stores an EAN-8 code padded to 12 digits as its 8',
      typed: '000096385074',
      result: stored('96385074'),
    },
    {
      rule: 'stores an EAN-8 code padded to 13 digits as its 8',
      typed: '0000096385074',
      result: stored('96385074'),
    },
    {
      rule: 'stores an EAN-8 code padded to 14 digits as its 8',
      typed: '00000096385074',
      result: stored('96385074'),
    },
    // 01234505 fails as EAN-8, so it's read as the UPC-E code a scan would expand.
    {
      rule: 'reads a typed UPC-E code as its expanded form when it isn’t a valid EAN-8 code',
      typed: '01234505',
      result: stored('0012000003455'),
    },
    {
      rule: 'refuses a UPC-E code with a wrong check digit',
      typed: '01234504',
      result: refused('check_digit'),
    },
    {
      rule: 'ignores spaces and hyphens around and between digits',
      typed: ' 629 1041-500213 ',
      result: stored('6291041500213'),
    },
    { rule: 'refuses nothing typed', typed: '', result: refused('format') },
    { rule: 'refuses a letter', typed: '62910415002a3', result: refused('format') },
    { rule: 'refuses 7 digits', typed: '1234567', result: refused('format') },
    { rule: 'refuses 10 digits', typed: '1234567890', result: refused('format') },
    { rule: 'refuses 15 digits', typed: '123456789012345', result: refused('format') },
    // As the database's check would refuse them.
    { rule: 'refuses non-Latin digits', typed: '٦٢٩١٠٤١٥٠٠٢١٣', result: refused('format') },
    {
      rule: 'refuses a code whose check digit is wrong',
      typed: '6291041500214',
      result: refused('check_digit'),
    },
  ])('$rule', ({ typed, result }) => {
    expect(parseBarcode(typed)).toEqual(result)
  })

  it('accepts every code with a correct check digit, as 8, 13, or 14 digits', () => {
    fc.assert(
      fc.property(validCode, (code) => {
        const result = parseBarcode(code)
        expect(result.ok).toBe(true)
        if (result.ok) expect([8, 13, 14]).toContain(result.barcode.length)
      }),
    )
  })

  it('gives the same result for a code parsed again', () => {
    fc.assert(
      fc.property(validCode, (code) => {
        const first = parseBarcode(code)
        if (!first.ok) return
        expect(parseBarcode(first.barcode)).toEqual(first)
      }),
    )
  })

  it('refuses any code with one digit changed', () => {
    fc.assert(
      fc.property(validCode, fc.nat(), fc.integer({ min: 1, max: 9 }), (code, at, shift) => {
        const index = at % code.length
        const changed = (Number(code[index]) + shift) % 10
        const typo = `${code.slice(0, index)}${changed}${code.slice(index + 1)}`
        // An 8-digit typo starting 0 or 1 can be a valid UPC-E code instead.
        fc.pre(!(typo.length === 8 && /^[01]/.test(typo)))
        expect(parseBarcode(typo)).toEqual({ ok: false, reason: 'check_digit' })
      }),
    )
  })
})

describe('upcEToUpcA', () => {
  // The last of the six middle digits picks one of the four patterns; a code that isn't UPC-E
  // has none.
  it.each([
    ['01234505', '012000003455'],
    ['01234531', '012300000451'],
    ['01234548', '012340000058'],
    ['01234565', '012345000065'],
    ['21234565', null],
    ['0123456', null],
    ['0123456a', null],
  ])('expands %s to %s', (code, expanded) => {
    expect(upcEToUpcA(code)).toBe(expanded)
  })

  it('keeps the number system and check digit, so a valid UPC-E code parses', () => {
    fc.assert(
      fc.property(fc.constantFrom('0', '1'), digits(6), (system, middle) => {
        const expanded = upcEToUpcA(`${system}${middle}0`)
        if (expanded === null) throw new Error('not expanded')
        const body = expanded.slice(0, 11)
        const code = upcEToUpcA(`${system}${middle}${gtinCheckDigit(body)}`)
        expect(code === null ? null : parseBarcode(code).ok).toBe(true)
        expect(code?.[0]).toBe(system)
      }),
    )
  })
})
