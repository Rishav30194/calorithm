import { describe, expect, it, vi } from 'vitest'

import found from './fixtures/product-found.json'
import notFound from './fixtures/product-not-found.json'
import { lookupProduct, parseProductResponse, productUrl } from './lookup'

const respond = (status: number, body: unknown) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }))

describe('productUrl', () => {
  it('asks the pinned API version for only the fields the form uses', () => {
    expect(productUrl('3017620422003')).toBe(
      'https://world.openfoodfacts.org/api/v3.4/product/3017620422003?fields=code,product_name,brands,product_quantity_unit,nutriments',
    )
  })
})

describe('parseProductResponse', () => {
  it('reads a recorded product per 100 g', () => {
    expect(parseProductResponse(200, found)).toEqual({
      kind: 'found',
      product: {
        name: 'Nutella',
        servingSize: 100,
        servingUnit: 'g',
        kcal: 539,
        proteinG: 6.3,
        carbsG: 57.5,
        fatG: 30.9,
      },
    })
  })

  // A drink's values are per 100 ml; any other unit, or none, keeps g.
  it.each([
    ...['ml', 'mL', 'ML', 'l', 'L', 'cl', 'dl'].map((unit) => [unit, 'ml'] as const),
    ...['g', 'G', 'kg', undefined].map((unit) => [unit, 'g'] as const),
  ])('gives a product with the unit %s its values per 100 %s', (unit, servingUnit) => {
    const product = { ...found.product, product_quantity_unit: unit }
    expect(parseProductResponse(200, { ...found, product })).toMatchObject({
      product: { servingSize: 100, servingUnit },
    })
  })

  it('works out kcal from kJ when the label gives only kJ', () => {
    const product = { ...found.product, nutriments: { 'energy-kj_100g': 2252 } }
    expect(parseProductResponse(200, { ...found, product })).toMatchObject({
      kind: 'found',
      product: { kcal: 538, proteinG: null, carbsG: null, fatG: null },
    })
  })

  it('leaves out values the form would refuse, and rounds the rest', () => {
    const nutriments = {
      'energy-kcal_100g': 123.6,
      proteins_100g: 1200,
      carbohydrates_100g: -1,
      fat_100g: 0.04,
    }
    expect(
      parseProductResponse(200, { ...found, product: { ...found.product, nutriments } }),
    ).toMatchObject({
      kind: 'found',
      product: { kcal: 124, proteinG: null, carbsG: null, fatG: 0 },
    })
  })

  it('falls back to the brand for a name, and trims a long one to 100 characters', () => {
    const unnamed = { ...found.product, product_name: ' ', brands: 'Ferrero, Nutella' }
    expect(parseProductResponse(200, { ...found, product: unnamed })).toMatchObject({
      product: { name: 'Ferrero' },
    })
    const long = { ...found.product, product_name: 'x'.repeat(120) }
    expect(parseProductResponse(200, { ...found, product: long })).toMatchObject({
      product: { name: 'x'.repeat(100) },
    })
  })

  it.each([
    ['a recorded unknown code', 404, notFound, 'not_found'],
    [
      'a product with no name and no values',
      200,
      { ...found, product: { code: '1', product_name: '', brands: '', nutriments: {} } },
      'not_found',
    ],
    ['another status', 503, found, 'unreachable'],
    ['another shape', 200, { status: 'success' }, 'unreachable'],
    ['text', 200, 'not json', 'unreachable'],
  ])('reads %s as %s', (_case, status, body, kind) => {
    expect(parseProductResponse(status, body)).toEqual({ kind })
  })
})

describe('lookupProduct', () => {
  it('sends only the barcode, naming the app in X-User-Agent', async () => {
    const fetchFn = respond(200, found)

    expect(await lookupProduct('3017620422003', { fetch: fetchFn })).toMatchObject({
      kind: 'found',
    })
    const [url, init] = fetchFn.mock.calls[0] ?? []
    expect(url).toBe(productUrl('3017620422003'))
    expect(new Headers(init?.headers).get('X-User-Agent')).toMatch(
      /^Calorithm\/\S+ \(https:\/\/github\.com\/Rishav30194\/calorithm\)$/,
    )
    expect(init?.credentials).toBe('omit')
  })

  it.each([
    [
      'no network',
      {},
      () => vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')),
    ],
    [
      'a body that isn’t JSON',
      {},
      () => vi.fn<typeof fetch>().mockResolvedValue(new Response('<html>', { status: 200 })),
    ],
    // Only this case shortens the time limit, so a hang in the others fails the test.
    [
      'a timeout',
      { timeoutMs: 10 },
      () =>
        vi.fn<typeof fetch>(
          (_url, init) =>
            new Promise((_resolve, reject) => {
              init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
            }),
        ),
    ],
  ])('reports %s as unreachable', async (_case, options, makeFetch) => {
    const fetchFn = makeFetch()
    expect(await lookupProduct('1', { ...options, fetch: fetchFn })).toEqual({
      kind: 'unreachable',
    })
    expect(fetchFn).toHaveBeenCalledOnce()
  })
})
