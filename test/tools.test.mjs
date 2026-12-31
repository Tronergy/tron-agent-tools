// Read-only tools and adapters. No network: every request goes to the answers below.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { afterEach, test } from 'node:test'
import { createTronTools, estimateFee } from '../dist/index.js'
import { toAiSdk, toElizaPlugin, toLangChain } from '../dist/adapters.js'

const FROM = 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8'
const TO = 'TAbVPKWCJpKZXJA9PHTYoFTimVXNpHZWu3'
const realFetch = globalThis.fetch
afterEach(() => void (globalThis.fetch = realFetch))

const hex = (value) => BigInt(value).toString(16).padStart(64, '0')
function answers({ receiver = 0, sender = 100_000_000, frozen = 0, trx = 50_000_000, rate = true, nodes = true } = {}) {
  const asked = []
  globalThis.fetch = async (url, init) => {
    url = String(url)
    asked.push(url)
    if (url.includes('/public/rate')) {
      return rate ? Response.json({ ok: true, priceTrx: '1.450000', quotedAt: '2026-12-31T00:00:00.000Z' }) : new Response('down', { status: 503 })
    }
    if (!nodes) return new Response('busy', { status: 429 })
    const body = JSON.parse(init.body)
    if (url.endsWith('/getchainparameters')) return Response.json({ chainParameter: [{ key: 'getEnergyFee', value: 100 }, { key: 'getTransactionFee', value: 1000 }] })
    if (url.endsWith('/getaccount')) return Response.json({ balance: trx })
    if (url.endsWith('/getaccountresource')) return Response.json({ freeNetLimit: 600 })
    if (body.function_selector.startsWith('transfer(')) return Response.json({ result: { result: true }, energy_used: receiver ? 64_285 : 130_285, constant_result: [hex(1)], transaction: { ret: [{}] } })
    if (body.function_selector.startsWith('isBlackListed')) return Response.json({ result: { result: true }, constant_result: [hex(frozen)] })
    const isSender = body.parameter.endsWith('5cbdd86a2fa8dc4bddd8a8f69dba48572eec07fb')
    return Response.json({ result: { result: true }, constant_result: [hex(isSender ? sender : receiver)] })
  }
  return asked
}
const tool = (name) => createTronTools().find((one) => one.name === name)

test('without your own setup there are two tools, and both only read', () => {
  assert.deepEqual(createTronTools().map(({ name, readOnly }) => [name, readOnly]), [
    ['estimate_usdt_tron_fee', true],
    ['check_usdt_tron_transfer', true],
  ])
})

test('the main entry never loads the code that pays', () => {
  for (const file of ['index', 'fee', 'transfer', 'adapters']) {
    assert.doesNotMatch(readFileSync(new URL(`../dist/${file}.js`, import.meta.url), 'utf8'), /ordering\/|broadcast|privateKey/)
  }
})

test('the fee doubles for a receiver without USDT', async () => {
  answers({ receiver: 0 })
  const empty = await estimateFee({ to: TO })
  assert.equal(empty.energyNeeded, 130_285)
  assert.equal(empty.burnTrx, 13.0285)
  assert.match(empty.rent.order, /#energy=131000$/)
  answers({ receiver: 5 })
  const holder = await estimateFee({ to: TO })
  assert.equal(holder.burnTrx, 6.4285)
  assert.match(holder.rent.order, /#energy=65000$/)
})

test('no price is ever made up', async () => {
  answers({ rate: false })
  assert.equal((await estimateFee({ to: TO })).rent, null)
  answers({ nodes: false })
  assert.match((await estimateFee({ to: TO })).error, /no usable answer/)
})

test('a wrong address asks nobody', async () => {
  const asked = answers()
  assert.match((await estimateFee({ to: TO.slice(0, -1) + '4' })).error, /not a valid/)
  assert.match((await tool('estimate_usdt_tron_fee').run({})).error, /Give to/)
  assert.equal(asked.length, 0)
})

test('the check stops an empty, frozen or poor sender', async () => {
  const run = (setup) => (answers(setup), tool('check_usdt_tron_transfer').run({ from: FROM, to: TO, amount: '25.5' }))
  assert.equal((await run()).ok, true)
  assert.match((await run({ sender: 1 })).problems.join(), /holds 0\.000001 USDT/)
  assert.match((await run({ frozen: 1 })).problems.join(), /frozen/)
  assert.match((await run({ trx: 1_000_000 })).problems.join(), /has 1 TRX/)
  const blind = await run({ nodes: false })
  assert.equal(blind.ok, false)
  assert.ok(blind.unknown.length > 0)
})

test('Vercel AI SDK: a model calls the tool and gets the answer', async () => {
  const { generateText, jsonSchema, stepCountIs, tool: aiTool } = await import('ai')
  const testing = await import('ai/test')
  const Model = Object.entries(testing).filter(([name]) => /^MockLanguageModelV\d+$/.test(name)).sort().at(-1)[1]
  answers()
  let turn = 0
  const usage = { inputTokens: { total: 1 }, outputTokens: { total: 1 } }
  const model = new Model({
    doGenerate: async () =>
      (turn += 1) === 1
        ? { content: [{ type: 'tool-call', toolCallId: '1', toolName: 'estimate_usdt_tron_fee', input: JSON.stringify({ to: TO }) }], finishReason: { unified: 'tool-calls' }, usage, warnings: [] }
        : { content: [{ type: 'text', text: 'done' }], finishReason: { unified: 'stop' }, usage, warnings: [] },
  })
  const result = await generateText({ model, tools: toAiSdk(createTronTools(), { tool: aiTool, jsonSchema }), stopWhen: stepCountIs(3), prompt: 'fee?' })
  assert.equal(result.steps[0].toolResults[0].output.burnTrx, 13.0285)
})

test('LangChain.js: the tool runs and refuses unknown input', async () => {
  const { tool: langChainTool } = await import('@langchain/core/tools')
  answers()
  const [fee] = toLangChain(createTronTools(), langChainTool)
  assert.equal(JSON.parse(await fee.invoke({ to: TO })).burnTrx, 13.0285)
  await assert.rejects(fee.invoke({ to: 5 }))
})

test('ElizaOS: the plugin registers in a real runtime and its action answers', async () => {
  const core = await import('@elizaos/core')
  const runtime = new core.AgentRuntime({ character: { name: 'Test', bio: ['test'], settings: {} }, logLevel: 'fatal' })
  await runtime.registerPlugin(toElizaPlugin(createTronTools()))
  const action = runtime.actions.find(({ name }) => name === 'ESTIMATE_USDT_TRON_FEE')
  assert.deepEqual(action.parameters.map(({ name, required }) => [name, required]), [['to', true]])
  answers()
  const said = []
  const result = await action.handler(runtime, {}, undefined, { parameters: { to: TO } }, async (content) => said.push(content.text))
  assert.equal(result.success, true)
  assert.equal(result.data.result.burnTrx, 13.0285)
  assert.equal(said.length, 1)
})

test('ElizaOS: only the owner is offered a tool that can spend', () => {
  const [action] = toElizaPlugin([{ ...createTronTools()[0], readOnly: false }]).actions
  assert.deepEqual(action.roleGate, { minRole: 'OWNER' })
})
