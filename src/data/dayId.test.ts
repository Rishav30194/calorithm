import { describe, expect, it } from 'vitest'

import { checkinId, dayId, uuidV5, weightId } from './dayId'

// Expected values come from Postgres's extensions.uuid_generate_v5, which the days, weights, and
// checkins tables' CHECK constraints use, so the app and the database agree on every id.
describe('uuidV5', () => {
  it('matches Postgres for a known namespace and name', async () => {
    expect(await uuidV5('6ba7b811-9dad-11d1-80b4-00c04fd430c8', 'python.org')).toBe(
      '7af94e2b-4dd9-50f0-9c9a-8a48519bdef0',
    )
  })
})

const users = {
  alice: 'a0000000-0000-4000-8000-000000000001',
  bob: 'b0000000-0000-4000-8000-000000000002',
}

type IdCase = {
  kind: (userId: string, date: string) => Promise<string>
  ids: [keyof typeof users, string, string][]
}

// Each kind of row has its own id for the same user and date, the same on every device.
describe.each<IdCase>([
  {
    kind: dayId,
    ids: [
      ['alice', '2026-11-20', 'a7299a3c-0c31-50d1-b33c-727ad2d15782'],
      ['bob', '2026-11-20', '12de9922-5eb9-5831-a48b-ed52fabb6e22'],
      ['alice', '2026-11-21', 'da801a1e-e5fe-5cb2-b36f-6347ac238af7'],
    ],
  },
  {
    kind: weightId,
    ids: [
      ['alice', '2026-11-20', '798ab06f-16c7-5671-9a7c-c0241face483'],
      ['bob', '2026-11-20', '37b61985-9d9d-5b31-81f6-955febbafbc6'],
      ['alice', '2026-11-21', '4e6ef8b2-2549-5ac9-9182-88f5eb23ec9e'],
    ],
  },
  {
    kind: checkinId,
    ids: [
      ['alice', '2026-11-20', '8c3ca5ea-8894-5508-a86e-24807ecfb92b'],
      ['bob', '2026-11-20', '27202772-78bb-5755-a7e3-eba3a6f06b9d'],
      ['alice', '2026-11-27', '154fce82-1848-52c7-8c94-a7a415cb670e'],
    ],
  },
])('$kind.name', ({ kind, ids }) => {
  it.each(ids)('for %s on %s is %s, the id the database requires', async (user, date, id) => {
    expect(await kind(users[user], date)).toBe(id)
  })
})
