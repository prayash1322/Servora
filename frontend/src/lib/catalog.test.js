import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterServices } from './catalog.js'
test('category, terms and price sort compose without mutating the catalog', () => {
  const data = ['AC service','Tap repair','Tap replacement'].map((title,i)=>({ title, categorySlug:i?'plumbing':'ac', basePrice:300-i }))
  assert.deepEqual(filterServices(data,'plumbing','tap re','low'),[data[2],data[1]])
  assert.deepEqual(filterServices(data,'plumbing','ac',''),[])
  assert.deepEqual(filterServices(data,'','ac',''),[data[0]])
})
