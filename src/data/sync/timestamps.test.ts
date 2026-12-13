import { describe, expect, it } from 'vitest'

import { isCursor, isUuid, normalizeTimestamp, overlapStart } from './timestamps'

describe('normalizeTimestamp', () => {
  // Rewrites Postgres timestamps into the format every engine must parse.
  it.each([
    ['microseconds', '2026-11-20T10:00:00.123456+00:00', '2026-11-20T10:00:00.123+00:00'],
    ['a space and a short offset', '2026-11-20 10:00:00.5+00', '2026-11-20T10:00:00.500+00:00'],
    ['an offset without a colon', '2026-11-20T10:00:00+0530', '2026-11-20T10:00:00.000+05:30'],
    ['Z', '2026-11-20T10:00:00Z', '2026-11-20T10:00:00.000Z'],
    // Only the format is checked here; overlapStart refuses the impossible date.
    ['an impossible date', '2026-13-40T99:00:00Z', '2026-13-40T99:00:00.000Z'],
  ])('reads a timestamp with %s', (_case, text, expected) => {
    expect(normalizeTimestamp(text)).toBe(expected)
  })

  it.each([
    ['text', 'not a time'],
    ['filter syntax', '2026-11-20T10:00:00Z,id.neq.x'],
  ])('rejects %s', (_case, text) => {
    expect(normalizeTimestamp(text)).toBeNull()
  })
})

describe('overlapStart', () => {
  it.each([
    ['microseconds', '2026-11-20T10:00:00.123456+00:00', '2026-11-20T09:59:00.123Z'],
    ['a space and a short offset', '2026-11-20 10:00:00.5+00', '2026-11-20T09:59:00.500Z'],
    ['an offset without a colon', '2026-11-20T10:00:00+0530', '2026-11-20T04:29:00.000Z'],
    ['Z', '2026-11-20T10:00:00Z', '2026-11-20T09:59:00.000Z'],
  ])('starts a minute early from a Postgres timestamp with %s', (_case, text, expected) => {
    expect(overlapStart(text)).toBe(expected)
  })

  it.each([
    ['text', 'not a time'],
    ['an impossible date', '2026-13-40T99:00:00Z'],
  ])('returns null for %s', (_case, text) => {
    expect(overlapStart(text)).toBeNull()
  })
})

describe('isUuid', () => {
  it.each([
    ['a UUID', 'a0000000-0000-4000-8000-000000000001', true],
    ['an upper-case UUID', 'A0000000-0000-4000-8000-000000000001', true],
    ['other text', 'x', false],
    ['a UUID with filter syntax', 'a0000000-0000-4000-8000-000000000001,user_id.neq.x', false],
  ])('gives %s %s', (_case, text, expected) => {
    expect(isUuid(text)).toBe(expected)
  })
})

describe('isCursor', () => {
  const id = 'a0000000-0000-4000-8000-000000000001'
  const updatedAt = '2026-11-20T10:00:00.123456+00:00'

  it.each([
    ['a readable timestamp and a UUID', { updatedAt, id }, true],
    ['an id that isn’t a UUID', { updatedAt, id: 'x' }, false],
    ['an unreadable timestamp', { updatedAt: 'yesterday', id }, false],
  ])('gives a cursor with %s %s', (_case, cursor, expected) => {
    expect(isCursor(cursor)).toBe(expected)
  })
})
