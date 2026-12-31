// The tool that spends, on a stand-in for the shop. There is no key and no signature, and nothing can reach TRON.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { createOrderTool, createState } from '../dist/ordering.js'

const WALLET = 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8'
const OTHER = 'TAbVPKWCJpKZXJA9PHTYoFTimVXNpHZWu3'
const SHOP_WALLET = 'TCbTQGpXqd1Tcw3SuBQcAMqipVLkWTijnJ'
const real = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout }
const folder = mkdtempSync(join(tmpdir(), 'tron-agent-tools-'))
let shop
let file
let files = 0

before(() => void (globalThis.setTimeout = (run, ms = 0, ...rest) => real.setTimeout(run, ms / 100, ...rest)))
after(() => {
  Object.assign(globalThis, real)
  rmSync(folder, { recursive: true })
})
beforeEach(() => {
  file = join(folder, `${(files += 1)}.db`)
  createState(file)
  shop = { priceSun: 1_450_000, payTo: SHOP_WALLET, end: 'delivered', orders: new Map() }
  globalThis.fetch = async (url, init) => {
    const path = String(url).replace('https://apiv2.tronergy.io/api/energy_shop/public', '')
    assert.ok(path.startsWith('/'), `${url} is not the shop`)
    const body = init?.body && JSON.parse(init.body)
    if (path === '/quote') return Response.json({ ok: true, amountTrx: String(shop.priceSun / 1e6) })
    if (path === '/orders') {
      const order = {
        id: body.idempotencyKey, recipient: body.recipient, energyAmount: body.energyAmount, payTo: shop.payTo, amountSun: String(shop.priceSun),
        amountTrx: String(shop.priceSun / 1e6), expiresAt: new Date(Date.now() + 9e5).toISOString(), secondsLeftToPay: 900, state: 'awaiting_payment', final: false, refund: null,
      }
      shop.orders.set(order.id, order)
      return Response.json({ ok: true, order, accessToken: 'token' })
    }
    const order = shop.orders.get(path.split('/')[2].split('?')[0])
    if (path.includes('/payment')) {
      order.state = shop.end
      order.final = shop.end === 'delivered'
      if (shop.end === 'refund_owed') order.refund = { status: 'owed', amountTrx: order.amountTrx }
    }
    return Response.json({ ok: true, order })
  }
})

function setup({ limits, signer } = {}) {
  const log = { signed: [], errors: [] }
  const payouts = {
    one: { from: WALLET, energyAmount: 65_000 }, two: { from: WALLET, energyAmount: 65_000 }, three: { from: WALLET, energyAmount: 65_000 },
    big: { from: WALLET, energyAmount: 131_000 }, stranger: { from: OTHER, energyAmount: 65_000 },
  }
  const tool = createOrderTool({
    file,
    limits: { recipients: [WALLET], maxEnergy: 65_000, maxOrderSun: 2_000_000, maxDaySun: 3_000_000, payTo: SHOP_WALLET, ...limits },
    signer: { sign: async (order) => (log.signed.push(order.amountSun), { txID: String(log.signed.length).padStart(64, 'a') }), broadcast: async () => {}, ...signer },
    findPayout: async (id) => (Object.hasOwn(payouts, id) ? payouts[id] : undefined),
    onError: (error) => log.errors.push(error),
  })
  return { log, tool, order: (payoutId) => tool.run({ payoutId }) }
}

test('one payout pays once, also when the model asks again', async () => {
  const { order, log } = setup()
  assert.equal((await order('one')).state, 'delivered')
  assert.equal((await order('one')).state, 'delivered')
  assert.deepEqual(log.signed, ['1450000'])
})

test('ten calls at the same time pay once', async () => {
  const { order, log } = setup()
  await Promise.all(Array.from({ length: 10 }, () => order('one')))
  assert.equal(log.signed.length, 1)
})

test('the limit of the day holds over many payouts and a restart', async () => {
  const { order, log } = setup()
  await order('one')
  await order('two')
  assert.equal((await order('three')).error, 'LIMIT_DAY')
  const restarted = setup()
  assert.equal((await restarted.order('three')).error, 'LIMIT_DAY')
  assert.equal(log.signed.length + restarted.log.signed.length, 2)
})

test('price, size, wallet and pay-to address are checked before any payment', async () => {
  const { order, log } = setup()
  assert.equal((await order('big')).error, 'LIMIT_ENERGY')
  assert.equal((await order('stranger')).error, 'LIMIT_RECIPIENT')
  shop.priceSun = 2_500_000
  assert.equal((await order('one')).error, 'LIMIT_ORDER')
  shop.priceSun = 1_450_000
  shop.payTo = OTHER
  assert.equal((await order('two')).error, 'PAY_TO_CHANGED')
  assert.deepEqual(log.signed, [])
})

test('the model can only name a payout: extra fields and invented names change nothing', async () => {
  const { tool, log } = setup()
  assert.deepEqual(Object.keys(tool.inputSchema.properties), ['payoutId'])
  assert.equal((await tool.run({ payoutId: 'invented', recipient: OTHER, energyAmount: 131_000, maxOrderSun: 9e9 })).error, 'UNKNOWN_ID')
  assert.equal((await tool.run({ payoutId: '__proto__' })).error, 'UNKNOWN_ID')
  assert.match((await tool.run({})).error, /Give payoutId/)
  assert.equal(log.signed.length, 0)
})

test('after an open refund nothing new is bought', async () => {
  const { order, log } = setup()
  shop.end = 'refund_owed'
  assert.equal((await order('one')).state, 'refund_owed')
  assert.equal((await order('two')).error, 'REFUND_OPEN')
  assert.equal(log.signed.length, 1)
})

test('an error of the wallet goes to your log and not to the model', async () => {
  const secret = 'private key 0123'
  const { order, log } = setup({ signer: { sign: async () => { throw new Error(secret) } } })
  assert.doesNotMatch(JSON.stringify(await order('one')), /0123/)
  assert.equal(log.errors[0].message, secret)
})

test('it does not start without limits or a wallet', () => {
  assert.throws(() => setup({ limits: { maxDaySun: 0 } }), /BAD_LIMITS/)
  assert.throws(() => createOrderTool({ file }), /ordering needs/)
})
